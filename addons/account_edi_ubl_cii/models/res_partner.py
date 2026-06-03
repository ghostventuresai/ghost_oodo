# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo import models, fields, api
from odoo.addons.account_edi_ubl_cii.tools.ubl_cii_formats import XML_FORMATS_METADATA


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
        tracking=True,
        help="Manual routing override embedded in the UBL XML's cbc:EndpointID and used as the "
             "routing key when sending via Peppol/Nemhandel. Empty by default; when empty the "
             "EndpointID is derived on the fly from the partner's identifiers. "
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

    @api.onchange('ubl_endpoint')
    def _onchange_ubl_endpoint_company_warning(self):
        """Warn when manually editing the routing endpoint of a partner that represents a company:
        for companies the endpoint is normally set at Peppol/Nemhandel registration time."""
        if self.ubl_endpoint and self.env['res.company'].sudo().search_count(
            [('partner_id', '=', self._origin.id)], limit=1,
        ):
            return {
                'warning': {
                    'title': self.env._("Company routing endpoint"),
                    'message': self.env._(
                        "This partner represents a company. Its UBL endpoint is normally set "
                        "automatically when registering to Peppol or Nemhandel; editing it "
                        "manually may break the e-invoicing routing."
                    ),
                },
            }

    @api.model
    def _get_edi_builder(self, invoice_edi_format):
        meta = self._get_ubl_cii_formats_info().get(invoice_edi_format) or {}
        if builder_class := meta.get('builder_class'):
            return self.env[builder_class]
        return None
