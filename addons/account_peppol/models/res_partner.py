# Part of Odoo. See LICENSE file for full copyright and licensing details.

import logging
import requests
from lxml import etree
from hashlib import md5
from urllib import parse

from odoo import api, fields, models
from odoo.addons.account_peppol.tools.demo_utils import handle_demo
from odoo.addons.account_peppol.tools.peppol_iap_connector import PeppolIAPConnector
from odoo.addons.account.models.company import PEPPOL_LIST
from odoo.addons.account.tools.partner_identifiers import (
    ISO_IDENTIFIERS_METADATA,
    format_participant_identifier,
)

TIMEOUT = 10
PEPPOL_CACHE_TTL_DAYS = 7
_logger = logging.getLogger(__name__)



class ResPartner(models.Model):
    _inherit = 'res.partner'

    invoice_sending_method = fields.Selection(
        selection_add=[('peppol', 'by Peppol')],
    )
    available_peppol_sending_methods = fields.Json(compute='_compute_available_peppol_sending_methods')
    available_peppol_edi_formats = fields.Json(compute='_compute_available_peppol_edi_formats')
    peppol_verification_state = fields.Selection(
        selection=[
            ('not_verified', 'Unchecked'),
            ('not_valid', 'Partner is not on Peppol'),  # does not exist on Peppol at all
            ('not_valid_format', 'Partner cannot receive format'),  # registered on Peppol but cannot receive the selected document type
            ('valid', 'Partner is on Peppol'),
        ],
        string='Peppol status',
        company_dependent=True,
    )
    peppol_metadata = fields.Json(string="Peppol metadata")  # Cache of the last successful SMP/SML lookup.

    @api.onchange('invoice_edi_format', 'ubl_endpoint')
    def _onchange_verify_peppol_status(self):
        if not self.commercial_partner_id:
            # avoid issue when commercial_partner_id is on the view
            self._compute_commercial_partner()
        self.button_account_peppol_check_partner_endpoint()

    # -------------------------------------------------------------------------
    # COMPUTE METHODS
    # -------------------------------------------------------------------------

    @api.depends_context('company')
    @api.depends('company_id')
    def _compute_available_peppol_sending_methods(self):
        methods = dict(self._fields['invoice_sending_method'].selection)
        if self.env.company.country_code not in PEPPOL_LIST:
            methods.pop('peppol')
        self.available_peppol_sending_methods = list(methods)

    @api.depends_context('company')
    @api.depends('invoice_sending_method')
    def _compute_available_peppol_edi_formats(self):
        for partner in self:
            if partner.invoice_sending_method == 'peppol':
                partner.available_peppol_edi_formats = self._get_peppol_formats()
            else:
                partner.available_peppol_edi_formats = list(dict(self._fields['invoice_edi_format'].selection))

    # -------------------------------------------------------------------------
    # HELPERS
    # -------------------------------------------------------------------------

    def _peppol_get_possible_identifiers(self, enrich=False):
        """All `<EAS>:<value>` identifiers this partner could be reached at on Peppol."""
        self.ensure_one()
        identifiers = set()
        for key, value in self._get_all_identifiers(enrich=enrich).items():
            if peppol_id := format_participant_identifier(key, value):
                identifiers.add(peppol_id)
        return sorted(
            identifiers,
            key=lambda endpoint: ISO_IDENTIFIERS_METADATA.get(endpoint.partition(':')[0], {}).get('sequence', 100),
        )

    def _peppol_lookup(self, peppol_identifier):
        """Single SMP/SML lookup through Odoo's Peppol proxy (returns dict or None)."""
        self.ensure_one()
        return PeppolIAPConnector.lookup(self.env, peppol_identifier)

    def _peppol_find_partner_on_network(self):
        """Probe every possible identifier; return the first SMP hit (or None)."""
        self.ensure_one()
        for peppol_identifier in self._peppol_get_possible_identifiers(enrich=True):
            if info := self._peppol_lookup(peppol_identifier):
                return info
        return None

    def _peppol_sync_partner_metadata(self, force=False):
        """Refresh ``peppol_metadata`` when missing or older than the TTL.

        ``force=True`` re-queries regardless of the cached ``checked_at``. The
        TTL timestamp lives inside the JSON so we don't need a separate field.
        """
        self.ensure_one()
        metadata = self.peppol_metadata or {}
        if not force and (checked_at_str := metadata.get('checked_at')):
            try:
                checked_at = fields.Datetime.from_string(checked_at_str)
            except (TypeError, ValueError):
                checked_at = None
            if checked_at and checked_at > fields.Datetime.subtract(fields.Datetime.now(), days=PEPPOL_CACHE_TTL_DAYS):
                return
        info = self._peppol_find_partner_on_network() or {}
        info['checked_at'] = fields.Datetime.to_string(fields.Datetime.now())
        self.peppol_metadata = info

    @api.model
    def _get_participant_info(self, edi_identification):
        # DEPRECATED: Peppol moved from CNAME to NAPTR DNS records
        hash_participant = md5(edi_identification.lower().encode()).hexdigest()
        endpoint_participant = parse.quote_plus(f"iso6523-actorid-upis::{edi_identification}")
        edi_mode = self.env.company._get_peppol_edi_mode()
        sml_zone = 'acc.edelivery' if edi_mode == 'test' else 'edelivery'
        smp_url = f"http://B-{hash_participant}.iso6523-actorid-upis.{sml_zone}.tech.ec.europa.eu/{endpoint_participant}"

        try:
            response = requests.get(smp_url, timeout=TIMEOUT)
            response.raise_for_status()
        except requests.exceptions.RequestException as e:
            _logger.debug(e)
            return None
        return etree.fromstring(response.content)

    @api.model
    @handle_demo
    def _check_peppol_participant_exists(self, participant_info, edi_identification):
        service_href = ''
        if isinstance(participant_info, dict):
            participant_identifier = participant_info.get('identifier', '')
            if services := participant_info.get('services', []):
                service_href = services[0].get('href', '')
        else:
            # DEPRECATED: we now use Odoo peppol API to fetch participant info and get a json response
            # keeping this branch for compatibility
            participant_identifier = participant_info.findtext('{*}ParticipantIdentifier') or ''
            service_metadata = participant_info.find('.//{*}ServiceMetadataReference')
            if service_metadata is not None:
                service_href = service_metadata.attrib.get('href', '')

        # all Belgian companies are pre-registered on hermes-belgium, so they will
        # technically have an existing SMP url but they are not real Peppol participants
        # NOTE: peppol identifier must be case insensitive
        return edi_identification.lower() == participant_identifier.lower() and 'hermes-belgium' not in service_href

    @api.model
    def _peppol_lookup_participant(self, edi_identification):
        """NAPTR DNS peppol participant lookup through Odoo's Peppol proxy"""
        company = self.env.company
        if (edi_mode := company._get_peppol_edi_mode()) == 'demo':
            return

        proxy_type = company._get_peppol_proxy_type()
        origin = self.env['account_edi_proxy_client.user']._get_proxy_urls()[proxy_type][edi_mode]
        query = parse.urlencode({'peppol_identifier': edi_identification.lower()})
        api_endpoint = self.env['account_edi_proxy_client.user']._get_peppol_proxy_endpoint('1/lookup', proxy_type=proxy_type)
        endpoint = f'{origin}{api_endpoint}?{query}'

        try:
            response = requests.get(endpoint, timeout=TIMEOUT)
        except requests.exceptions.RequestException as e:
            _logger.debug("failed to query peppol participant %s: %s", edi_identification, e)
            return

        try:
            decoded_response = response.json()
        except ValueError:
            _logger.error('invalid JSON response %s when querying peppol participant %s', response.status_code, edi_identification)
            return

        if error := decoded_response.get('error'):
            if error.get('code') != 'NOT_FOUND':
                _logger.error('error when querying peppol participant %s: %s', edi_identification, error.get('message', 'unknown error'))
            return

        if not response.ok:
            _logger.error('unsuccessful response %s when querying peppol participant %s', response.status_code, edi_identification)
            return

        return decoded_response.get('result')

    def _check_document_type_support(self, participant_info, ubl_cii_format, process_type='billing'):
        edi_builder = self._get_edi_builder(ubl_cii_format)
        expected_customization_id = edi_builder._get_customization_id(process_type=process_type)
        if isinstance(participant_info, dict):
            return any(expected_customization_id in (service.get('document_id') or '') for service in participant_info.get('services', []))

        # DEPRECATED: participant_info as XML fetched directly from SMP
        service_references = participant_info.findall(
            '{*}ServiceMetadataReferenceCollection/{*}ServiceMetadataReference'
        )
        for service in service_references:
            if expected_customization_id in parse.unquote_plus(service.attrib.get('href', '')):
                return True
        return False

    def _update_peppol_state_per_company(self, vals=None):
        partners = self.env['res.partner']
        if vals is None:
            partners = self.filtered(lambda p: all([p.ubl_endpoint, p.is_ubl_format, p.country_code in PEPPOL_LIST]))
        elif {'ubl_endpoint', 'invoice_edi_format'}.intersection(vals.keys()):
            partners = self.filtered(lambda p: p.country_code in PEPPOL_LIST)

        all_companies = None
        for partner in partners.sudo():
            if partner.company_id:
                partner.button_account_peppol_check_partner_endpoint(company=partner.company_id)
                continue

            if all_companies is None:
                # We only check it for companies that are actually using Peppol.
                can_send = self.env['account_edi_proxy_client.user']._get_can_send_domain()
                all_companies = self.env['res.company'].sudo().search([
                    ('account_peppol_proxy_state', 'in', can_send),
                ])

            for company in all_companies:
                partner.button_account_peppol_check_partner_endpoint(company=company)

    # -------------------------------------------------------------------------
    # LOW-LEVEL METHODS
    # -------------------------------------------------------------------------

    @api.model_create_multi
    def create(self, vals_list):
        res = super().create(vals_list)
        if res:
            res._update_peppol_state_per_company()
        return res

    def _compute_ubl_endpoint(self):
        # EXTENDS account_edi_ubl_cii.
        # Don't recompute on partners corresponding to registered companies: their
        # routing identifier is locked in at Peppol-registration time.
        partners_not_to_recompute = self._get_partners_to_skip_peppol_computation()
        partners_to_recompute = self.browse([partner.id for partner in self if partner._origin not in partners_not_to_recompute])
        super(ResPartner, partners_to_recompute)._compute_ubl_endpoint()

    # -------------------------------------------------------------------------
    # BUSINESS ACTIONS
    # -------------------------------------------------------------------------

    def button_account_peppol_check_partner_endpoint(self, company=None):
        """ A basic check for whether a participant is reachable at the partner's
        ``ubl_endpoint`` (``<EAS>:<value>``). The SML (Service Metadata Locator)
        assigns a DNS name to each Peppol participant which resolves into the SMP
        (Service Metadata Publisher).
        """
        self.ensure_one()
        if not company:
            company = self.env.company

        self_partner = self.with_company(company)
        if not self_partner.ubl_endpoint:
            return False
        old_value = self_partner.peppol_verification_state
        new_value = self._get_peppol_verification_state(
            self_partner.ubl_endpoint,
            self_partner._get_peppol_edi_format(),
        )
        if old_value != new_value:
            self_partner.peppol_verification_state = new_value
            if old_value != new_value:
                self._track_add(
                    initial_values={self.id: {'peppol_verification_state': old_value}},
                    end_values={self.id: {'peppol_verification_state': new_value}},
                )
        return False

    @api.model
    @handle_demo
    def _get_peppol_verification_state(self, ubl_endpoint, invoice_edi_format, process_type='billing'):
        if not ubl_endpoint or invoice_edi_format not in self._get_peppol_formats():
            return 'not_verified'

        edi_identification = ubl_endpoint.lower()
        participant_info = self._peppol_lookup_participant(edi_identification)
        if participant_info is None:
            return 'not_valid'
        is_participant_on_network = self._check_peppol_participant_exists(participant_info, edi_identification)
        if not is_participant_on_network:
            return 'not_valid'
        if self._check_document_type_support(participant_info, invoice_edi_format, process_type=process_type):
            return 'valid'
        return 'not_valid_format'

    def _get_frontend_writable_fields(self):
        frontend_writable_fields = super()._get_frontend_writable_fields()
        frontend_writable_fields.update({'ubl_endpoint'})

        return frontend_writable_fields

    def _get_mandatory_billing_address_fields(self, country_sudo, **kwargs):
        mandatory_fields = super()._get_mandatory_billing_address_fields(country_sudo, **kwargs)

        sending_method = kwargs.get('invoice_sending_method')
        if sending_method == 'peppol':
            mandatory_fields.update({'peppol_eas', 'peppol_endpoint', 'invoice_edi_format'})

        return mandatory_fields

    def _get_partners_to_skip_peppol_computation(self):
        return self.env['res.company'].search([
            ('account_peppol_proxy_state', 'in', self.env['account_edi_proxy_client.user']._get_can_send_domain()),
        ]).mapped('partner_id')

    @api.model
    def _get_peppol_proxy_identification_info(self, peppol_eas, peppol_endpoint):
        # Return tuple `(proxy_type, peppol_identifier)` where `peppol_identifier` is in form "{scheme}:{identifier}"
        if not peppol_eas or not peppol_endpoint:
            return None, ""
        return 'peppol', f"{peppol_eas}:{peppol_endpoint}"
