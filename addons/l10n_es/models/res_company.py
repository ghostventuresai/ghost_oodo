from odoo import fields, models


class ResCompany(models.Model):
    _inherit = 'res.company'

    l10n_es_simplified_invoice_limit = fields.Float(
        string="Simplified Invoice limit amount",
        help="Over this amount is not legally possible to create a simplified invoice",
        default=400,
    )

    l10n_es_general_chart_type = fields.Selection(
        selection=[
            ('smes', 'SMES'),
            ('full', 'Completo'),
            ('abbreviated', 'Abreviado')
        ],
        string="Tipo de Plan Contable",
        help="Select which accounting plan do you wish to apply",
        default='smes'
    )

    def write(self, vals):
        res = super().write(vals)
        if 'l10n_es_general_chart_type' in vals:
            for company in self:
                self.env['account.chart.template'].with_company(company)._l10n_es_manage_dynamic_accounts(company)
        return res
