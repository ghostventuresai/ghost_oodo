# Part of Odoo. See LICENSE file for full copyright and licensing details.

import re

from odoo import fields, models

# Sri Lanka Tax Invoice Sequence Format Constants
# Format: YYMMM_QQQQ_XXXXX (max 40 characters total)
# YY: Last 2 digits of year
# MMM: First 3 uppercase letters of month name
# QQQQ: Alphanumeric code from journal (1-15 chars)
# XXXXX: Numeric serial number (continuous by default)

LK_MONTH_ABBR = {
    1: 'JAN',
    2: 'FEB',
    3: 'MAR',
    4: 'APR',
    5: 'MAY',
    6: 'JUN',
    7: 'JUL',
    8: 'AUG',
    9: 'SEP',
    10: 'OCT',
    11: 'NOV',
    12: 'DEC',
}
LK_MONTH_BY_ABBR = {month_abbr: month_number for month_number, month_abbr in LK_MONTH_ABBR.items()}
# Regex to parse LK tax invoice serial numbers: YYMMM_QQQQ_XXXXX
LK_TAX_INVOICE_REGEX = re.compile(
    r'^(?P<year>\d{2})(?P<month_abbr>[A-Z]{3})_(?P<qqqq>[A-Za-z0-9]{1,15})_(?P<seq>\d+)(?P<suffix>\D*?)$',
)
LK_TAX_INVOICE_FORMAT = '{year:0{year_length}d}{month_abbr}_{qqqq}_{seq:0{seq_length}d}{suffix}'
LK_TAX_INVOICE_MAX_LENGTH = 40


class AccountMove(models.Model):
    _inherit = 'account.move'

    @staticmethod
    def _l10n_lk_get_vat_digits(vat):
        return ''.join(ch for ch in (vat or '') if ch.isdigit())

    def _l10n_lk_is_tax_invoice_company(self):
        self.ensure_one()
        vat_digits = self._l10n_lk_get_vat_digits(self.company_id.vat)
        return (
                self.company_id.account_fiscal_country_id.code == 'LK'
                and len(vat_digits) == 13
                and vat_digits[-4:] != '0000'
        )

    def _get_last_sequence_domain(self, relaxed=False):
        where_string, param = super()._get_last_sequence_domain(relaxed)
        if (
                not relaxed
                and self.country_code == 'LK'
                and self.is_sale_document(include_receipts=True)
                and not self.is_refund()
                and not self.journal_id.payment_sequence
                and not self.journal_id.is_self_billing
                and 'anti_regex' in param
        ):
            where_string = where_string.replace(" AND sequence_prefix !~ %(anti_regex)s ", " ")
            param.pop('anti_regex', None)
        return where_string, param

    def _sequence_matches_date(self):
        self.ensure_one()
        if not (
                self.country_code == 'LK'
                and self.is_sale_document(include_receipts=True)
                and not self.is_refund()
                and not self.journal_id.payment_sequence
                and not self.journal_id.is_self_billing
                and self.name
        ):
            return super()._sequence_matches_date()

        match = LK_TAX_INVOICE_REGEX.match(self.name or '')
        if not match:
            return super()._sequence_matches_date()

        move_date = fields.Date.to_date(self[self._sequence_date_field])
        if not move_date:
            return True

        return (
                int(match['year']) == self._truncate_year_to_length(move_date.year, len(match['year']))
                and LK_MONTH_BY_ABBR.get(match['month_abbr']) == move_date.month
        )

    def _get_starting_sequence(self):
        self.ensure_one()
        if not (
                self.country_code == 'LK'
                and self.is_sale_document(include_receipts=True)
                and not self.is_refund()
                and not self.journal_id.payment_sequence
                and not self.journal_id.is_self_billing
        ):
            return super()._get_starting_sequence()

        move_date = self.date or self.invoice_date or fields.Date.context_today(self)
        # Use journal code as QQQQ, defaulting to 'SEQ' if not set
        qqqq = (self.journal_id.code or 'SEQ').upper()
        return f"{move_date.strftime('%y')}{LK_MONTH_ABBR[move_date.month]}_{qqqq}_00000"

    def _deduce_sequence_number_reset(self, name):
        if (
                self
                and self.country_code == 'LK'
                and self.is_sale_document(include_receipts=True)
                and not self.is_refund()
                and not self.journal_id.payment_sequence
                and not self.journal_id.is_self_billing
                and LK_TAX_INVOICE_REGEX.match(name or '')
        ):
            return 'never'
        return super()._deduce_sequence_number_reset(name)

    def _get_sequence_format_param(self, previous):
        if not (
                self
                and self.country_code == 'LK'
                and self.is_sale_document(include_receipts=True)
                and not self.is_refund()
                and not self.journal_id.payment_sequence
                and not self.journal_id.is_self_billing
        ):
            return super()._get_sequence_format_param(previous)

        match = LK_TAX_INVOICE_REGEX.match(previous or '')
        if not match:
            return super()._get_sequence_format_param(previous)

        # Validate month abbreviation
        month_abbr = match['month_abbr']
        if month_abbr not in LK_MONTH_BY_ABBR:
            return super()._get_sequence_format_param(previous)

        # Validate QQQQ length
        qqqq = match['qqqq']
        if len(qqqq) > 15:
            return super()._get_sequence_format_param(previous)

        format_values = {
            'year': int(match['year']),
            'year_length': len(match['year']),
            'year_end': 0,
            'year_end_length': 0,
            'month': LK_MONTH_BY_ABBR[month_abbr],
            'month_abbr': month_abbr,
            'qqqq': qqqq,
            'seq': int(match['seq']),
            'seq_length': len(match['seq']),
            'suffix': match['suffix'] or '',
        }
        return LK_TAX_INVOICE_FORMAT, format_values

    def _get_next_sequence_format(self):
        format_string, format_values = super()._get_next_sequence_format()
        if (
                self
                and self.country_code == 'LK'
                and self.is_sale_document(include_receipts=True)
                and not self.is_refund()
                and not self.journal_id.payment_sequence
                and not self.journal_id.is_self_billing
                and format_string == LK_TAX_INVOICE_FORMAT
        ):
            move_date = self.date or self.invoice_date or fields.Date.context_today(self)
            format_values['year'] = self._truncate_year_to_length(move_date.year, format_values['year_length'])
            format_values['month'] = move_date.month
            format_values['month_abbr'] = LK_MONTH_ABBR[move_date.month]
            # Validate that the resulting invoice number doesn't exceed max length
            formatted = format_string.format(**format_values)
            if len(formatted) > LK_TAX_INVOICE_MAX_LENGTH:
                self._raise_sequence_invalid(
                    f"Invoice serial number exceeds {LK_TAX_INVOICE_MAX_LENGTH} characters: {formatted}"
                )
        return format_string, format_values
