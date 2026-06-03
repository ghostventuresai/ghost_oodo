from odoo.exceptions import ValidationError
from odoo.tests import tagged
from odoo.addons.account.tests.common import AccountTestInvoicingCommon


@tagged('post_install', '-at_install')
class TestGlobalLocationNumber(AccountTestInvoicingCommon):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.partner = cls.env['res.partner'].create({
            'name': 'Test Partner GLN',
            'country_id': cls.env.ref('base.fr').id,
        })

    def test_identifier_proxy_gln(self):
        """ Test the "proxy" field (compute/inverse on the JSON) behavior. """
        self.partner.global_location_number = '9780471117094'
        self.assertEqual(self.partner.additional_identifiers, {'EAN_GLN': '9780471117094'})
        self.partner.global_location_number = False
        self.assertFalse(self.partner.additional_identifiers)

        self.partner._set_additional_identifier('EAN_GLN', '9780471117094')
        self.assertEqual(self.partner.additional_identifiers, {'EAN_GLN': '9780471117094'})
        self.partner.global_location_number = ''
        self.assertFalse(self.partner.additional_identifiers)

        with self.assertRaisesRegex(ValidationError, "Invalid identifier: EAN/GLN."):
            self.partner.global_location_number = 'wrong_gln'
