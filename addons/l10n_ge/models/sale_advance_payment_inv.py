from odoo import Command, models


class SaleAdvancePaymentInv(models.TransientModel):
    _inherit = 'sale.advance.payment.inv'

    def _prepare_down_payment_invoice_line_values(self, order, so_line, account):
        vals = super()._prepare_down_payment_invoice_line_values(order, so_line, account)

        advance_tax = order.company_id.customer_advance_tax_id or None
        if advance_tax:
            vals['tax_ids'] = [Command.set(advance_tax.ids)]

        return vals
