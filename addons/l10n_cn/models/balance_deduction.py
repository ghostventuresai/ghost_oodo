from odoo import fields, models


class BalanceDeduction(models.Model):
    _name = 'balance.deduction'
    _description = 'Balance Deduction Information'

    move_line_id = fields.Many2one(comodel_name='account.move.line', required=True)

    voucher_type = fields.Selection(
        selection=[
            ('digital_e_fapiao', 'Digital E-Fapiao'),
            ('special_vat_fapiao', 'Special VAT Fapiao'),
            ('general_vat_fapiao', 'General VAT Fapiao'),
            ('business_tax_fapiao', 'Business Tax Fapiao'),
            ('fiscal_receipt', 'Fiscal Receipt'),
            ('court_ruling', 'Court Ruling'),
            ('deed_tax_payment_certificate', 'Deed Tax Payment Certificate'),
            ('other_invoices', 'Other Invoices'),
            ('other_proof_of_deduction', 'Other Proof of Deduction'),
        ],
        string='Voucher Type'
    )

    voucher_total = fields.Monetary(string='Voucher Total')
    deduct_amount = fields.Monetary(string='Deduct Amount')

    e_fapiao_number = fields.Char(string='E-Fapiao Number')
    receipt_code = fields.Char(string='Receipt Code')
    receipt_number = fields.Char(string='Receipt Number')
    issue_date = fields.Date(string='Issue Date')
    remarks = fields.Text(string='Remarks')

    currency_id = fields.Many2one(
        'res.currency',
        string='Currency',
        default=lambda self: self.env.company.currency_id,
        required=True,
    )
