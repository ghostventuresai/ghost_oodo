# Part of Odoo. See LICENSE file for full copyright and licensing details.

import json
from urllib.parse import urlencode

from odoo.tests import Form, HttpCase, tagged

from odoo.addons.sale_stock.tests.common import TestSaleStockCommon


@tagged("-at_install", "post_install")
class TestReturnOrderController(TestSaleStockCommon, HttpCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.env.company.allow_spontaneous_returns = True
        cls.portal_user = cls._create_new_portal_user()
        cls.warehouse = cls.env["stock.warehouse"].search(
            [("company_id", "=", cls.env.company.id)], limit=1
        )

    def setUp(self):
        super().setUp()
        self.sale_order = self._so_deliver(
            self.product_a, quantity=2, partner=self.portal_user.partner_id
        )
        self.sale_order._portal_ensure_token()

    def _download_return_label(self, sale_order=None, access_token=None, quantity=1.0):
        sale_order = sale_order or self.sale_order
        move = sale_order.order_line[:1].move_ids[:1]
        url_params = {
            "access_token": access_token or sale_order.access_token,
            "return_details": json.dumps({str(move.id): quantity}),
            "return_reason_id": self.env["return.reason"].search([], limit=1).id,
        }
        return self.url_open(
            f"/my/orders/{sale_order.id}/download_return_label?{urlencode(url_params)}",
            allow_redirects=False,
        )

    def _get_return_data(self, sale_order=None, access_token=None):
        sale_order = sale_order or self.sale_order
        return self.url_open(
            "/my/order/return_data",
            json={
                "params": {
                    "order_id": sale_order.id,
                    "access_token": access_token or sale_order.access_token,
                }
            },
            allow_redirects=False,
        )

    def _make_return(self, picking, quantity_to_return):
        return_picking = picking._create_return()
        return_picking.move_ids[0].quantity = quantity_to_return
        return_picking.move_ids[0].picked = True
        return_picking._action_done()
        return return_picking.move_ids

    def test_return_order_content(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        response = self._get_return_data()
        result = response.json()["result"]
        self.assertTrue(result["returnable_lines"])
        self.assertEqual(
            result["download_label_url"], f"/my/orders/{self.sale_order.id}/download_return_label"
        )
        self.assertTrue(result["return_reasons"])

    def test_return_order_invalid_access_token_redirects_to_my(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        private_sale_order = self._so_deliver(self.product_a, quantity=2, partner=self.partner_a)
        private_sale_order._portal_ensure_token()

        return_data_response = self._get_return_data(
            private_sale_order, access_token="invalid-token"
        )
        self.assertEqual(return_data_response.status_code, 200)
        self.assertIn("303 SEE OTHER", return_data_response.json()["result"])

        download_response = self._download_return_label(
            private_sale_order, access_token="invalid-token"
        )
        self.assertEqual(download_response.status_code, 303)
        self.assertTrue(download_response.headers["Location"].endswith("/my"))

    def test_partial_return_remaining_delivered_qty(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        sale_order = self._so_deliver(
            self.product_a, quantity=5, partner=self.portal_user.partner_id
        )
        sale_order._portal_ensure_token()
        self._make_return(sale_order.picking_ids, 2)

        response = self._get_return_data(sale_order)
        returnable_lines = response.json()["result"]["returnable_lines"]

        self.assertEqual(len(returnable_lines), 1)
        self.assertEqual(returnable_lines[0]["remaining_delivered_qty"], 3)

    def test_fully_returned_line_is_not_returnable(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        self._make_return(self.sale_order.picking_ids, 2)

        response = self._get_return_data()
        returnable_lines = response.json()["result"]["returnable_lines"]

        self.assertFalse(returnable_lines)

    def test_multiple_pickings_are_returnable_separately(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        sale_order = self._so_deliver(
            self.product_a, quantity=5, picking=False, partner=self.portal_user.partner_id
        )
        sale_order._portal_ensure_token()
        picking = sale_order.picking_ids
        picking.move_ids.write({"quantity": 2, "picked": True})
        backorder_action = picking.button_validate()
        Form.from_action(self.env, backorder_action).save().process()
        backorder = picking.backorder_ids
        backorder.move_ids.write({"quantity": 3, "picked": True})
        backorder.button_validate()

        response = self._get_return_data(sale_order)
        returnable_lines = response.json()["result"]["returnable_lines"]
        done_pickings = sale_order.picking_ids.filtered(
            lambda p: p.state == "done" and p.picking_type_code == "outgoing"
        )

        self.assertEqual(len(returnable_lines), 2)
        self.assertEqual(
            {line["picking_name"] for line in returnable_lines}, set(done_pickings.mapped("name"))
        )
        self.assertEqual(
            sorted(line["remaining_delivered_qty"] for line in returnable_lines), [2, 3]
        )

    def test_download_return_label(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        response = self._download_return_label()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers.get("Content-Type"), "application/pdf")
        content_disposition = response.headers.get("Content-Disposition")
        self.assertTrue(f"{self.sale_order.name}.pdf" in content_disposition)

    def test_download_return_label_missing_params(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        move = self.sale_order.order_line[:1].move_ids[:1]
        return_reason = self.env["return.reason"].search([], limit=1)
        cases = [
            {"access_token": self.sale_order.access_token, "return_reason_id": return_reason.id},
            {
                "access_token": self.sale_order.access_token,
                "return_details": json.dumps({str(move.id): 1.0}),
            },
        ]

        for params in cases:
            with self.subTest(params=params):
                response = self.url_open(
                    f"/my/orders/{self.sale_order.id}/download_return_label?{urlencode(params)}",
                    allow_redirects=False,
                )
                self.assertEqual(response.status_code, 400)

    def test_download_return_label_logs_product_name_and_quantity(self):
        self.authenticate(self.portal_user.login, self.portal_user.login)
        self._download_return_label(quantity=2.0)
        message = self.sale_order.message_ids.filtered(
            lambda m: "return label has been downloaded" in (m.body or "").lower()
        )[:1]

        self.assertTrue(message)
        self.assertIn("2 x", message.body)
        self.assertIn(self.product_a.name, message.body)
