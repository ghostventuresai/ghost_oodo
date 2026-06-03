from odoo import fields, models


class ResCompany(models.Model):
    _inherit = 'res.company'

    customer_advance_tax_id = fields.Many2one(
        'account.tax',
        help='Tax automatically applied on down payment/deferred revenue invoice lines.',
    )
