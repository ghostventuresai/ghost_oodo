from odoo.addons.account.controllers.portal import PortalAccount
from odoo.addons.account.tools.partner_identifiers import validate_identifier
from odoo.http import request


class L10nMAPortalAccount(PortalAccount):

    def _validate_address_values(self, address_values, partner_sudo, address_type, *args, **kwargs):
        # The MA portal address form submits the ICE as a flat ``ma_ice`` input;
        # fold it into ``additional_identifiers['MA_ICE']`` so the partner model
        # stores it in its structured JSON.
        if (ice_number := address_values.pop('ma_ice', None)):
            address_values.setdefault('additional_identifiers', {})['MA_ICE'] = ice_number
        invalid_fields, missing_fields, error_messages = super()._validate_address_values(address_values, partner_sudo, address_type, *args, **kwargs)
        country_id = address_values.get('country_id')
        country = request.env['res.country'].browse(country_id)
        if country and country.code == 'MA':
            additional = address_values.get('additional_identifiers') or {}
            ice_number = additional.get('MA_ICE')
            if ice_number and not validate_identifier('MA_ICE', ice_number)['valid']:
                invalid_fields.update({'ma_ice'})
                error_messages.append(request.env._("ICE number should consist of 15 digits."))
        return invalid_fields, missing_fields, error_messages
