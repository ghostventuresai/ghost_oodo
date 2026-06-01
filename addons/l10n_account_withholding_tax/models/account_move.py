from odoo import api, fields, models


class AccountMove(models.Model):
    _inherit = "account.move"

    withholding_to_be_amount = fields.Monetary(
        string="Withhold To Be",
        compute="_compute_withholding_amounts",
        store=True,
        currency_field="currency_id",
    )

    withholding_deducted_amount = fields.Monetary(
        string="Withhold Deducted",
        compute="_compute_withholding_amounts",
        store=True,
        currency_field="currency_id",
    )

    withholding_residual_amount = fields.Monetary(
        string="Withhold Due",
        compute="_compute_withholding_amounts",
        store=True,
        currency_field="currency_id",
    )

    withholding_net_residual_amount = fields.Monetary(
        string="Net Due Amount",
        compute="_compute_withholding_net_residual_amount",
        store=True,
        currency_field="currency_id",
    )

    @api.depends(
        "invoice_line_ids.tax_ids",
        "invoice_line_ids.price_unit",
        "invoice_line_ids.quantity",
        "invoice_line_ids.discount",
        "amount_total",
        "payment_state",
    )
    def _compute_withholding_amounts(self):
        AccountTax = self.env["account.tax"]

        for move in self:
            withholding_to_be = 0.0
            withholding_deducted = 0.0

            if move.is_invoice(include_receipts=True):
                for line in move.invoice_line_ids.filtered(lambda l: l.tax_ids):
                    withholding_taxes = line.tax_ids.filtered(
                        lambda t: t.is_withholding_tax_on_payment
                    )

                    if not withholding_taxes:
                        continue

                    base_line = AccountTax._prepare_base_line_for_taxes_computation(
                        line,
                        tax_ids=withholding_taxes,
                        price_unit=line.price_unit * (1 - (line.discount or 0.0) / 100.0),
                        quantity=line.quantity,
                        currency_id=move.currency_id,
                        calculate_withholding_taxes=True,
                    )

                    AccountTax._add_tax_details_in_base_line(
                        base_line,
                        move.company_id,
                    )

                    AccountTax._round_base_lines_tax_details(
                        [base_line],
                        move.company_id,
                    )

                    tax_details = base_line.get("tax_details", {})
                    taxes_data = tax_details.get("taxes_data", [])

                    for tax_data in taxes_data:
                        tax = tax_data.get("tax")

                        if tax and tax.is_withholding_tax_on_payment:
                            withholding_to_be += abs(
                                tax_data.get("tax_amount_currency", 0.0)
                            )

                # ======================================
                # Already deducted through payments
                # ======================================

                payments = move.matched_payment_ids.filtered(
                    lambda p: p.state != 'draft'
                )
                if payments and hasattr(
                    self.env["account.payment"],
                    "withholding_line_ids",
                ):
                    withholding_deducted = sum(
                        payments.mapped("withholding_line_ids.amount")
                    )

            move.withholding_to_be_amount = withholding_to_be
            move.withholding_deducted_amount = withholding_deducted
            move.withholding_residual_amount = (
                withholding_to_be - withholding_deducted
            )

    @api.depends("amount_residual", "withholding_residual_amount")
    def _compute_withholding_net_residual_amount(self):
        for move in self:
            if move.amount_residual:
                move.withholding_net_residual_amount = move.amount_residual - move.withholding_residual_amount
            else:
                move.withholding_net_residual_amount = 0.0
