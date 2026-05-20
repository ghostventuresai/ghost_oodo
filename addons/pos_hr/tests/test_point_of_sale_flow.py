# Part of Odoo. See LICENSE file for full copyright and licensing details.

from unittest.mock import patch

import odoo
from odoo.addons.point_of_sale.tests.common import TestPointOfSaleCommon
from odoo.exceptions import UserError


@odoo.tests.tagged('post_install', '-at_install')
class TestPointOfSaleFlow(TestPointOfSaleCommon):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        cls.employee_1 = cls.env['hr.employee'].create({
            'name': 'Test Employee 1',
        })
        cls.employee_2 = cls.env['hr.employee'].create({
            'name': 'Test Employee 2',
        })

    def test_pos_hr_session_name_gap(self):
        self.pos_config.open_ui()
        session = self.pos_config.current_session_id
        session.set_opening_control(0, None)
        current_session_name = session.name
        session.action_pos_session_closing_control()

        self.pos_config.open_ui()
        session = self.pos_config.current_session_id

        def _message_post_patch(*_args, **_kwargs):
            raise UserError('Test Error')

        with patch.object(self.env.registry.models['pos.session'], "message_post", _message_post_patch):
            with self.assertRaises(UserError):
                session.set_opening_control(0, None)

        session.set_opening_control(0, None)
        self.assertEqual(int(session.name.split('/')[1]), int(current_session_name.split('/')[1]) + 1)

    def test_employee_chatter_with_tracked_order(self):
        """
        Tests that when changing the session's employee mid session,
        the message in the chatter created with the track order setting
        will reflect this change and not keep the old employee
        """
        self.pos_config.order_edit_tracking = True
        self.pos_config.open_ui()
        current_session = self.pos_config.current_session_id
        current_session.employee_id = self.employee_1
        order = self.PosOrder.create({
            'company_id': self.env.company.id,
            'session_id': current_session.id,
            'partner_id': self.partner1.id,
            'employee_id': self.employee_1.id,
            'lines': [odoo.Command.create({
                'name': 'OL/0001',
                'product_id': self.product3.id,
                'price_unit': 100,
                'qty': 5.0,
                'price_subtotal': 500.0,
                'price_subtotal_incl': 500.0,
            })],
            'amount_total': 500.0,
            'amount_tax': 0.0,
            'amount_paid': 0.0,
            'amount_return': 0.0,
        })
        current_session.employee_id = self.employee_2
        order.lines[0].write({'qty': 3.0})
        self.assertIn(self.employee_2.name, order.message_ids[0].body)
