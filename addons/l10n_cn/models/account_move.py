# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, Command, fields, models, _
from odoo.exceptions import ValidationError
from odoo.fields import Domain

try:
    from cn2an import an2cn
except ImportError:
    an2cn = None


class AccountMove(models.Model):
    _inherit = 'account.move'

    fapiao = fields.Char(string='Fapiao Number', copy=False, tracking=True)
    vat_differential_taxation = fields.Selection(
        selection=[
            ('full_amount_fapiao', 'Full Amount Fapiao'),
            ('net_amount_fapiao', 'Net Amount Fapiao')
        ],
        string="VAT Differential Taxation"
    )
    output_vat_offset_move_id = fields.Many2one(
        string="Output VAT Offset Move",
        comodel_name='account.move',
    )

    @api.constrains('fapiao')
    def _check_fapiao(self):
        for record in self:
            if record.fapiao and not record.fapiao.isdecimal():
                raise ValidationError(_("Please enter a correct fapiao number."))

    @api.model
    def check_cn2an(self):
        return an2cn

    @api.model
    def _convert_to_amount_in_word(self, number):
        """Convert number to ``amount in words`` for Chinese financial usage."""
        if not self.check_cn2an():
            return None
        return an2cn(number, 'rmb')

    def _count_attachments(self):
        domains = [[('res_model', '=', 'account.move'), ('res_id', '=', self.id)]]
        statement_ids = self.line_ids.mapped('statement_id')
        payment_ids = self.line_ids.mapped('payment_id')
        if statement_ids:
            domains.append([('res_model', '=', 'account.bank.statement'), ('res_id', 'in', statement_ids.ids)])
        if payment_ids:
            domains.append([('res_model', '=', 'account.payment'), ('res_id', 'in', payment_ids.ids)])
        return self.env['ir.attachment'].search_count(Domain.OR(domains))

    def action_post(self):
        entry_to_create = []
        for move in self.filtered(lambda move: move.country_code == 'CN' and move.vat_differential_taxation == 'net_amount_fapiao'):
            line_vals = []
            for line in move.invoice_line_ids:
                if len(line.tax_ids) != 1 or line.tax_ids.amount_type != 'percent' or not line.tax_ids.amount:
                    raise ValidationError(self.env._("Each line must have exactly one tax with a Percentage computation type and a non-zero tax amount."))
                if len(line.l10n_cn_balance_deduction_ids) == 0:
                    raise ValidationError(self.env._("Please provide Balance Deduction Information for all applicable invoice lines before confirming the invoice."))

                tax_amount = line.tax_ids[0].amount / 100
                deduct_amount = sum(bdl.deduct_amount for bdl in line.l10n_cn_balance_deduction_ids)
                balance = deduct_amount / ((1 + tax_amount) * tax_amount)
                line_vals.extend([
                    move._prepare_move_line_vals_for_bdl(line.name, line.l10n_cn_output_vat_offset_account_id, debit=balance),
                    move._prepare_move_line_vals_for_bdl(line.name, line.l10n_cn_expense_account_id, credit=balance),
                ])

            entry_to_create.append({
                'source_move': move,
                'line_vals': line_vals
            })

        res = super().action_post()

        if entry_to_create:
            journal_id = self.env.ref(f'account.{self.company_id.id}_general').id
            for data in entry_to_create:
                move = data['source_move']
                entry = self.env['account.move'].create({
                    'journal_id': journal_id,
                    'currency_id': move.currency_id.id,
                    'date': move.date,
                    'move_type': 'entry',
                    'ref': move.name,
                    'line_ids': [
                        Command.create(line_val)
                        for line_val in data['line_vals']
                    ],
                })
                move.output_vat_offset_move_id = entry.id
                entry.action_post()

        return res

    def _prepare_move_line_vals_for_bdl(self, name, account_id, credit=0, debit=0):
        return {
            'name': name,
            'partner_id': self.partner_id.id,
            'account_id': account_id.id,
            'debit': debit,
            'credit': credit,
            'date': self.date,
            'currency_id': self.currency_id.id,
        }

    def open_output_vat_offset_entries(self):
        self.ensure_one()
        return {
            'type': 'ir.actions.act_window',
            'name': _("Output VAT Offset Entries"),
            'res_model': 'account.move.line',
            'domain': [('id', 'in', self.output_vat_offset_move_id.line_ids.ids)],
            'views': [(self.env.ref('account.view_move_line_tree').id, 'list')],
            'context': {
                'expand': True,
            }
        }
