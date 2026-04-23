# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo import api, fields, models

FINAL_CONSUMER_VAT = '222222222222'  # 'Consumidor Final', the generic partner used in B2C

# Colombian person identification documents reported in additional_identifiers.
CO_PERSON_IDENTIFIERS = ['CO_CC', 'CO_RC', 'CO_TI', 'CO_TE', 'CO_CE', 'CO_NIUP', 'CO_PEP', 'CO_PPT', 'PASSPORT']

# Map a Colombian identifier to its DIAN identification type code (catalog used in the EDI
# documents and the exogenous reports). The NIT lives on `vat` and is resolved separately.
CO_FOREIGN_ID_DIAN_CODE = '42'   # Documento de identificación extranjero (typed foreign id)
CO_FOREIGN_VAT_DIAN_CODE = '50'  # NIT de otro país (foreign tax number on `vat`)
CO_IDENTIFIER_TO_DIAN_CODE = {
    'CO_NIT': '31',
    'CO_CC': '13',
    'CO_RC': '11',
    'CO_TI': '12',
    'CO_TE': '21',
    'CO_CE': '22',
    'CO_NIUP': '91',
    'CO_PEP': '47',
    'CO_PPT': '48',
    'PASSPORT': '41',
}


class ResPartner(models.Model):
    _inherit = 'res.partner'

    l10n_co_dian_code = fields.Char(
        string='CO Identification Type Code',
        compute='_compute_l10n_co_identification',
        store=True,
        readonly=True,
        help='DIAN identification type code (catálogo 06) derived from the partner identifiers.',
    )
    l10n_co_id_number = fields.Char(
        string='CO Identification Number',
        compute='_compute_l10n_co_identification',
        store=True,
        readonly=True,
        help='Identification number reported on Colombian documents, taken from the VAT (NIT) or '
             'the corresponding additional identifier.',
    )

    @api.depends('vat', 'country_id', 'additional_identifiers')
    def _compute_l10n_co_identification(self):
        for partner in self:
            partner.l10n_co_dian_code = partner._l10n_co_get_dian_code()
            partner.l10n_co_id_number = partner._l10n_co_get_id_number()

    @api.depends('vat', 'country_id', 'additional_identifiers')
    def _compute_is_company(self):
        co_partners = self.filtered(lambda p: p.country_code == 'CO')
        # 'Consumidor Final' is a person regardless of its (placeholder) vat.
        consumidor_final = self.env.ref('l10n_co_edi.consumidor_final_customer', raise_if_not_found=False) \
            or self.env['res.partner']
        for partner in co_partners - consumidor_final:
            person_marker, _value = partner._get_mapped_additional_identifier_data(CO_PERSON_IDENTIFIERS)
            # A Colombian partner is a company when identified by a NIT (a vat, no person marker).
            partner.is_company = bool(partner.vat) and not person_marker
        super(ResPartner, self - co_partners)._compute_is_company()

    def _l10n_co_get_identifier_types(self):
        """ CO-applicable additional identifier keys, resolved dynamically from the centralized
        catalog so identifiers added there are picked up without touching this module. """
        return self.get_available_additional_identifiers_metadata('CO').keys()

    def _l10n_co_get_id_number(self):
        """ Identification number reported on CO documents: the NIT stored on ``vat`` (or a foreign
        ``vat``) or, for person documents, the corresponding additional identifier. """
        return self._get_additional_identifier_number(self._l10n_co_get_identifier_types(), fallback_vat=True)

    def _l10n_co_get_id_label(self):
        """ Label of the partner's primary identification (NIT, Cédula de ciudadanía, …) for use on
        CO documents. Empty when nothing is set. """
        return self._get_additional_identifier_label(
            self._l10n_co_get_identifier_types(), domestic_country='CO', domestic_label='NIT',
        )

    def _l10n_co_get_dian_code(self):
        """ Return the DIAN identification type code (catálogo 06) for this partner.

        Resolution order:
            1. A CO person identifier (CC, RC, TI, …) or Passport → its mapped code.
            2. A typed identifier from another country → '42' (foreign document).
            3. A foreign partner identified only by a ``vat`` → '50' (NIT de otro país).
            4. A CO partner with a ``vat`` → '31' (NIT).
            5. Otherwise → '' (empty recordset or no identification).

        Returns '' on an empty recordset, matching callers that run on ``move.partner_id``
        mid-``create`` before the partner is assigned.
        """
        if not self:
            return ''
        identifier_type, _value = self._get_mapped_additional_identifier_data(CO_IDENTIFIER_TO_DIAN_CODE)
        if identifier_type:
            return CO_IDENTIFIER_TO_DIAN_CODE[identifier_type]
        if self._get_foreign_additional_identifier_data()[0]:
            return CO_FOREIGN_ID_DIAN_CODE
        if self.vat and self.country_code and self.country_code != 'CO':
            return CO_FOREIGN_VAT_DIAN_CODE
        if self.vat and self.country_code == 'CO':
            return CO_IDENTIFIER_TO_DIAN_CODE['CO_NIT']
        return ''
