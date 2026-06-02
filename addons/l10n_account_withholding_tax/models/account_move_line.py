from odoo import fields, models


class AccountMoveLine(models.Model):
    _inherit = 'account.move.line'

    is_withhold_line = fields.Boolean(
        string="Is Withhold Line",
    )
