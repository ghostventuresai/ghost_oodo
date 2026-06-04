# Part of Odoo. See LICENSE file for full copyright and licensing details.
from datetime import timedelta

from odoo import models, fields


class AccountMoveLine(models.Model):
    _inherit = "account.move.line"

    def _get_rate_date(self):
        # EXTENDS 'account'
        self.ensure_one()
        if self.move_id.country_code == 'SK':
            base_date = self.move_id.taxable_supply_date or self.move_id.date or fields.Date.context_today(self)
            return base_date - timedelta(days=1)
        return super()._get_rate_date()
