# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo import models, fields, api
from odoo.addons.account_edi_ubl_cii.tools.ubl_cii_formats import XML_FORMATS_METADATA
from odoo.addons.account.tools.partner_identifiers import (
    ISO_IDENTIFIERS_METADATA,
    format_participant_identifier,
    pick_preferred_identifier,
    validate_identifier,
)


class ResPartner(models.Model):
    _inherit = 'res.partner'

    invoice_edi_format = fields.Selection(
        selection_add=[
            ('facturx', "France (FacturX)"),
            ('ubl_bis3', "EU Standard (Peppol Bis 3.0)"),
            ('zugferd', "Germany (ZUGFeRD)"),
            ('xrechnung', "Germany (XRechnung)"),
            ('nlcius', "Netherlands (NLCIUS)"),
            ('ubl_a_nz', "Australia (BIS Billing 3.0 A-NZ)"),
            ('ubl_sg', "Singapore (BIS Billing 3.0 SG)"),
        ],
    )
    is_ubl_format = fields.Boolean(compute='_compute_is_ubl_format')
    is_peppol_edi_format = fields.Boolean(compute='_compute_is_peppol_edi_format')  # TODO remove in master
    ubl_endpoint = fields.Char(
        string="UBL Endpoint",
        compute='_compute_ubl_endpoint',
        inverse='_inverse_ubl_endpoint',
        store=True,
        readonly=False,
        tracking=True,
        help="Identifier embedded in the generated UBL XML's cbc:EndpointID "
             "and used as the routing key when sending via Peppol/Nemhandel. "
             "Format: <EAS>:<value> (e.g. 0208:0477472701).",
    )
    display_ubl_endpoint = fields.Boolean(compute='_compute_display_ubl_endpoint')

    @api.depends_context('company')
    @api.depends('ubl_endpoint')
    def _compute_display_ubl_endpoint(self):
        # TO OVERRIDE
        for partner in self:
            partner.display_ubl_endpoint = False

    @api.model
    def _get_ubl_cii_formats(self):
        return list(self._get_ubl_cii_formats_info().keys())

    @api.model
    def _get_ubl_cii_formats_info(self):
        return XML_FORMATS_METADATA

    @api.model
    def _get_ubl_cii_formats_by_country(self):
        formats_info = self._get_ubl_cii_formats_info()
        countries = {country for format_val in formats_info.values() for country in (format_val.get('countries') or [])}
        return {
            country_code: [
                format_key
                for format_key, format_val in formats_info.items() if country_code in (format_val.get('countries') or [])
            ]
            for country_code in countries
        }

    def _get_suggested_ubl_cii_edi_format(self):
        self.ensure_one()
        format_mapping = self._get_ubl_cii_formats_by_country()
        country_code = self.commercial_partner_id._deduce_country_code()
        if country_code in format_mapping:
            formats_by_country = format_mapping[country_code]
            # return the format with the smallest sequence
            if len(formats_by_country) == 1:
                return formats_by_country[0]
            # Prefer xrechnung when the partner has a Leitweg-ID (B2G in Germany).
            if self.commercial_partner_id._get_additional_identifier('DE_LTW'):
                return 'xrechnung'
            formats_info = self._get_ubl_cii_formats_info()
            return min(formats_by_country, key=lambda e: formats_info[e].get('sequence', 100))  # we use a sequence of 100 by default
        return False

    def _get_ubl_cii_edi_format(self):
        self.ensure_one()
        return self.invoice_edi_format or self._get_suggested_ubl_cii_edi_format()

    def _get_suggested_peppol_edi_format(self):
        self.ensure_one()
        suggested_format = self.commercial_partner_id._get_suggested_ubl_cii_edi_format()
        return suggested_format if suggested_format in self.env['res.partner']._get_peppol_formats() else 'ubl_bis3'

    def _get_peppol_edi_format(self):
        self.ensure_one()
        return self.invoice_edi_format or self._get_suggested_peppol_edi_format()

    @api.model
    def _get_peppol_formats(self):
        formats_info = self._get_ubl_cii_formats_info()
        return [
            format_key
            for format_key, format_vals in formats_info.items()
            if 'peppol' in (format_vals.get('supported_networks') or [])
        ]

    @api.depends_context('company')
    @api.depends('invoice_edi_format')
    def _compute_is_ubl_format(self):
        for partner in self:
            partner.is_ubl_format = partner.invoice_edi_format in self._get_ubl_cii_formats()

    @api.depends_context('company')
    @api.depends('invoice_edi_format')
    def _compute_is_peppol_edi_format(self):
        for partner in self:
            partner.is_peppol_edi_format = partner.invoice_edi_format in self._get_peppol_formats()

    @api.depends('country_code', 'vat', 'additional_identifiers')
    def _compute_ubl_endpoint(self):
        """Maintain `ubl_endpoint` as the partner's routing identifier.

        - Empty value → fill with the lowest-sequence identifier carrying a Peppol EAS,
          enriching `_get_all_identifiers()` so deductions (BE_VAT → BE_EN, DK_VAT → DK_CVR)
          are eligible to win even when the user only typed the VAT.
        - Non-empty with an EAS outside our registry → preserve (user knows their corner case).
        - Non-empty with an EAS inside our registry: update when the current identifier is no
          longer present on the partner (country change, identifier cleared) or when a strictly
          lower-sequence candidate becomes available (e.g. typing FR_SIRET upgrades from FR_VAT).
          Otherwise keep the user's explicit choice.
        """
        for partner in self:
            current = partner.ubl_endpoint or ''
            cur_eas, _sep, cur_value = current.partition(':') if current else ('', '', '')
            cur_meta = ISO_IDENTIFIERS_METADATA.get(cur_eas) if cur_eas else None
            if cur_eas and cur_meta is None:
                continue
            identifiers = partner._get_all_identifiers(enrich=True)
            candidate = pick_preferred_identifier(
                identifiers,
                filter_func=lambda k, v, m: m.get('scheme') and v,
                sort_key=lambda k, v, m: (m.get('sequence', 100), k),
            )
            if not candidate:
                continue
            if not current:
                partner.ubl_endpoint = format_participant_identifier(candidate['key'], candidate['value'])
                continue
            cur_key = (cur_meta or {}).get('key')
            cur_still_valid = cur_key and identifiers.get(cur_key) == cur_value
            cur_seq = (cur_meta or {}).get('sequence', 100)
            if not cur_still_valid or candidate.get('sequence', 100) < cur_seq:
                partner.ubl_endpoint = format_participant_identifier(candidate['key'], candidate['value'])

    def _inverse_ubl_endpoint(self):
        """Keep `additional_identifiers` synced for country-specific EN keys.

        We deliberately don't sync generic identifiers like EAN_GLN: setting
        ``ubl_endpoint='0088:X'`` means "route via GLN X", not "this partner's GLN is X".
        Back-writing EAN_GLN would otherwise pollute downstream consumers
        (e.g. UBL DeliveryLocation/ID, which reads ``global_location_number``).
        """
        for partner in self:
            endpoint = partner.ubl_endpoint
            if not endpoint or ':' not in endpoint:
                continue
            eas, _sep, value = endpoint.partition(':')
            meta = ISO_IDENTIFIERS_METADATA.get(eas)
            if not meta or not value:
                continue
            key = meta['key']
            if meta.get('category') != 'EN' or not (meta.get('countries') or []):
                # generic / non-EN keys (EAN_GLN, IBAN, LEI, …) are routing-only
                continue
            validation = validate_identifier(key, value)
            if validation['valid'] and not partner._get_additional_identifier(key):
                partner._set_additional_identifier(key, validation['value'])

    @api.model
    def _get_edi_builder(self, invoice_edi_format):
        meta = self._get_ubl_cii_formats_info().get(invoice_edi_format) or {}
        if builder_class := meta.get('builder_class'):
            return self.env[builder_class]
        return None
