# Part of Odoo. See LICENSE file for full copyright and licensing details.

import hashlib

from odoo import models
from odoo.tools.urls import urljoin

from odoo.addons.payment import utils as payment_utils
from odoo.addons.payment.logging import get_payment_logger
from odoo.addons.payment_payu import const
from odoo.addons.payment_payu.controllers.main import PayUController

_logger = get_payment_logger(__name__)


class PaymentTransaction(models.Model):
    _inherit = "payment.transaction"

    # === BUSINESS METHODS - PRE-PROCESSING === #

    def _get_specific_processing_values(self, processing_values):
        """Override of payment to return PayU-specific processing values.

        Note: self.ensure_one() from `_get_processing_values`

        :param dict processing_values: The generic processing values of the transaction
        :return: The dict of provider-specific processing values
        :rtype: dict
        """
        res = super()._get_specific_processing_values(processing_values)
        if self.provider_code != "payu":
            return res

        return {**res, "payload": self._payu_prepare_request_payload()}

    def _payu_prepare_request_payload(self):
        """Prepare the payload to send to PayU."""
        base_url = self.provider_id.get_base_url()
        first_name, last_name = payment_utils.split_partner_name(self.partner_name)
        payload = {
            "key": self.provider_id.payu_key_id,
            "txnid": self.reference,
            "amount": self.amount,
            "productinfo": "Odoo Payment",
            "firstname": first_name,
            "lastname": last_name,
            "email": self.partner_email,
            "phone": self.partner_phone,
            "surl": urljoin(base_url, PayUController._return_url),
            "furl": urljoin(base_url, PayUController._return_url),
            "enforce_paymethod": const.PAYMENT_METHODS_MAPPING.get(self.payment_method_id.code, ""),
        }
        # PayU requires the hash to be generated with the merchant salt at the end of the string
        hash_string = "|".join([
            payload["key"],
            payload["txnid"],
            str(payload["amount"]),
            payload["productinfo"],
            payload["firstname"],
            payload["email"],
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            self.provider_id.payu_merchant_salt,
        ])
        payload["hash"] = hashlib.sha512(hash_string.encode("utf-8")).hexdigest().lower()
        return payload
