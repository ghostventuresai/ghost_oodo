# Part of Odoo. See LICENSE file for full copyright and licensing details.

import pprint

from odoo import http
from odoo.http import request

from odoo.addons.payment.logging import get_payment_logger

_logger = get_payment_logger(__name__)


class PayUController(http.Controller):
    _return_url = "/payment/payu/return"
    _webhook_url = "/payment/payu/webhook"

    @http.route(_return_url, type="http", auth="public", methods=["GET"])
    def payu_return_from_checkout(self, **data):
        """Process the payment data sent by PayU after redirection.

        :param dict data: The payment data.
        """
        _logger.info("Handling redirection from PayU with data:\n%s", pprint.pformat(data))
        tx_sudo = request.env["payment.transaction"].sudo()._search_by_reference("payu", data)
        if tx_sudo:
            tx_sudo._process("payu", data)
        return request.redirect("/payment/status")
