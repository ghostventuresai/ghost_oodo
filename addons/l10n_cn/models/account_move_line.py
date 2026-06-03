from odoo import fields, models


class AccountMoveLine(models.Model):
    _inherit = "account.move.line"

    l10n_cn_output_vat_offset_account_id = fields.Many2one(
        comodel_name='account.account',
        string="Output VAT Offset Account",
    )
    l10n_cn_expense_account_id = fields.Many2one(
        comodel_name='account.account',
        string="Expense Account",
    )
    l10n_cn_balance_deduction_ids = fields.One2many(
        comodel_name='balance.deduction',
        inverse_name='move_line_id'
    )

    def action_open_form_view_balance_deduction(self):
        return {
            'name': 'Balance Deduction',
            'type': 'ir.actions.act_window',
            'res_model': 'account.move.line',
            'view_mode': 'form',
            'view_id': self.env.ref('l10n_cn.view_move_line_form_balance_deduction').id,
            'res_id': self.id,
            'target': 'new',
        }
