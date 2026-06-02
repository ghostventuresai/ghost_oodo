from odoo import api, fields, models


class AccountMove(models.Model):
    _inherit = "account.move"

    is_withhold_entry = fields.Boolean(
        string="Is Withhold Entry",
        help="Technical field used to identify the journal entries created for withhold taxes.",
        compute="_compute_is_withhold_entry",
    )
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

    @api.depends('origin_payment_id.payment_category')
    def _compute_is_withhold_entry(self):
        for move in self:
            move.is_withhold_entry = bool(
                move.move_type == 'entry'
                and move.origin_payment_id
                and move.origin_payment_id.payment_category == 'withhold'
            )

    @api.depends(
        "invoice_line_ids.tax_ids",
        "invoice_line_ids.price_unit",
        "invoice_line_ids.quantity",
        "invoice_line_ids.discount",
        "line_ids.matched_debit_ids",
        "line_ids.matched_credit_ids",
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

                payable_lines = move.line_ids.filtered(
                    lambda l: l.account_type == "liability_payable"
                )
                for payable_line in payable_lines:
                    partials = (
                        payable_line.matched_debit_ids
                        | payable_line.matched_credit_ids
                    )

                    for partial in partials:
                        counterpart_line = (
                            partial.credit_move_id
                            if partial.debit_move_id == payable_line
                            else partial.debit_move_id
                        )
                        counterpart_move = counterpart_line.move_id

                        # payment move contains withholding journal items
                        wth_lines = counterpart_move.line_ids.filtered(
                            lambda l: l.is_withhold_line
                        )

                        if wth_lines:
                            withholding_deducted += abs(
                                sum(wth_lines.mapped("balance"))
                            )

            move.withholding_to_be_amount = withholding_to_be
            move.withholding_deducted_amount = withholding_deducted

            move.withholding_residual_amount = move.withholding_to_be_amount - move.withholding_deducted_amount

    @api.depends("amount_residual", "withholding_residual_amount")
    def _compute_withholding_net_residual_amount(self):
        for move in self:
            if move.amount_residual:
                move.withholding_net_residual_amount = move.amount_residual - move.withholding_residual_amount
            else:
                move.withholding_net_residual_amount = 0.0

    def _compute_payments_widget_reconciled_info(self):
        super()._compute_payments_widget_reconciled_info()
        for move in self:
            if move.invoice_payments_widget:
                payments_widget = move.invoice_payments_widget
                if move.state == 'posted' and move.is_invoice(include_receipts=True):
                    reconciled_partials = move._get_all_reconciled_invoice_partials()
                    for i, reconciled_partial in enumerate(reconciled_partials):
                        if reconciled_partial['aml'].move_id.is_withhold_entry:
                            payments_widget['content'][i].update({
                                'is_withhold': True,
                            })
                        else:
                            payments_widget['content'][i].update({
                                'is_withhold': False,
                            })
                move.invoice_payments_widget = payments_widget
