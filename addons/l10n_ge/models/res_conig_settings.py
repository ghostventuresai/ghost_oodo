from odoo import fields, models


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    customer_advance_tax_id = fields.Many2one(
        related='company_id.customer_advance_tax_id',
        readonly=False,
    )
