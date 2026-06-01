from odoo import api, fields, models


class AccountMove(models.Model):
    _inherit = 'account.move'

    l10n_pl_vat_b_spv = fields.Boolean(
        string='B_SPV',
        help="Transfer of a single-purpose voucher effected by a taxable person acting on his/its own behalf",
    )
    l10n_pl_vat_b_spv_dostawa = fields.Boolean(
        string='B_SPV_Dostawa',
        help="Supply of goods and/or services covered by a single-purpose voucher to a taxpayer",
    )
    l10n_pl_vat_b_mpv_prowizja = fields.Boolean(
        string='B_MPV_Prowizja',
        help="Supply of agency and other services pertaining to the transfer of a single-purpose voucher",
    )
    l10n_pl_mpp = fields.Boolean(
        string='MPP',
        compute='_compute_mpp',
        default=False, store=True, copy=False,
        help="Split Payment Mechanism, indicates if a split payment is necessary",
    )
    l10n_pl_mpp_mode = fields.Selection([
        ('auto', 'Automatic'),
        ('manual', 'Manual'),
    ], default='auto', copy=False,
    )
    l10n_pl_is_currency_PLN = fields.Boolean(
        compute='_compute_is_currency_PLN',
    )

    @api.depends('country_code')
    def _compute_show_taxable_supply_date(self):
        super()._compute_show_taxable_supply_date()
        for move in self.filtered(lambda m: m.country_code == 'PL' and m.move_type != 'entry' and (m.state == 'draft' or m.taxable_supply_date)):
            move.show_taxable_supply_date = True

    @api.depends('country_code')
    def _compute_taxable_supply_date_placeholder(self):
        super()._compute_taxable_supply_date_placeholder()
        for move in self.filtered(lambda m: m.country_code == 'PL'):
            move.taxable_supply_date_placeholder = self.env._("Invoice Date")

    @api.depends('amount_total', 'invoice_line_ids', 'invoice_line_ids.product_id')
    def _compute_mpp(self):
        for move in self:
            if move.l10n_pl_mpp_mode == 'manual':
                continue
            if move.amount_total >= 15000 or move._contains_subject_to_split_payment_product():
                move.l10n_pl_mpp = True

    def _contains_subject_to_split_payment_product(self):
        for line in self.invoice_line_ids:
            if line.product_id.l10n_pl_subject_to_split_payment or line.product_id.categ_id.l10n_pl_subject_to_split_payment:
                return True
        return False

    @api.depends('currency_id')
    def _compute_is_currency_PLN(self):
        for move in self:
            move.l10n_pl_is_currency_PLN = move.currency_id.name == 'PLN'

    def _get_accounting_date_source(self):
        self.ensure_one()
        if self.country_code == 'PL' and self.taxable_supply_date:
            return self.taxable_supply_date
        return super()._get_accounting_date_source()

    def _get_invoice_currency_rate_date(self):
        self.ensure_one()
        if self.country_code == 'PL' and self.taxable_supply_date:
            return self.taxable_supply_date
        return super()._get_invoice_currency_rate_date()

    def write(self, vals):
        """
        When the user explicitly changes the value of the MPP field,
        deactivate the automatic computation of the field.
        When the user saves an invoice, raise a warning if:
            * The invoice total amount is > 15000,
            * The invoice contains at least one subject to split payment product,
            * And the MPP is not checked (unchecked by the user)
        """
        if 'l10n_pl_mpp' in vals:
            vals['l10n_pl_mpp_mode'] = 'manual'

        if vals.get('l10n_pl_mpp') or self.env.context.get('skip_warning'):
            ctx = dict(self.env.context, skip_warning=True)
            return super(AccountMove, self.with_context(ctx)).write(vals)

        for move in self:
            if (not move.l10n_pl_mpp) and move.amount_total >= 15000 and move._contains_subject_to_split_payment_product():
                self.env['bus.bus']._sendone(self.env.user.partner_id, 'simple_notification', {
                    'type': 'warning',
                    'title': self.env._("Warning"),
                    'message': self.env._("Split Payment is legally mandatory for transactions exceeding 15,000 PLN involving sensitive goods. Proceeding without MPP may expose you to a 30% VAT penalty."),
                    'sticky': True,
                })

        return super().write(vals)
