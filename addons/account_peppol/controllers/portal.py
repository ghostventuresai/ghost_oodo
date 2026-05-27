# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _
from odoo.http import request

from odoo.addons.account.controllers.portal import PortalAccount as CustomerPortal
from odoo.addons.account.models.company import PEPPOL_LIST
from odoo.addons.account_peppol.tools.partner_identifiers import REGISTRABLE_EAS


class PortalAccount(CustomerPortal):

    # ------------------------------------------------------------
    # My Account
    # ------------------------------------------------------------

    def _prepare_my_account_rendering_values(self, *args, **kwargs):
        rendering_values = super()._prepare_my_account_rendering_values(*args, **kwargs)
        if request.env.company.peppol_can_send:
            rendering_values['invoice_sending_methods'].update({'peppol': _("by Peppol")})
            rendering_values.update({
                'peppol_eas_list': dict(REGISTRABLE_EAS),
            })
        return rendering_values

    def _validate_address_values(self, address_values, *args, **kwargs):
        # EXTENDS 'portal'
        # Compose the two portal inputs (peppol_eas + peppol_endpoint) into the
        # single ubl_endpoint field expected by the model.
        if (peppol_eas := address_values.pop('peppol_eas', None)) and (peppol_endpoint := address_values.pop('peppol_endpoint', None)):
            address_values['ubl_endpoint'] = f"{peppol_eas}:{peppol_endpoint}"
        else:
            address_values.pop('peppol_eas', None)
            address_values.pop('peppol_endpoint', None)

        invalid_fields, missing_fields, error_messages = super()._validate_address_values(
            address_values, *args, **kwargs
        )

        if address_values.get('invoice_sending_method') == 'peppol':
            ubl_endpoint = address_values.get('ubl_endpoint')
            edi_format = address_values.get('invoice_edi_format')
            if request.env['res.country'].browse(int(address_values.get('country_id'))).code not in PEPPOL_LIST:
                invalid_fields.add('country_id')
                address_values['country_id'] = 'error'
                error_messages.append(_("That country is not available for Peppol."))
            if not ubl_endpoint or ':' not in ubl_endpoint:
                invalid_fields.add('invalid_peppol_endpoint')
                error_messages.append(_("The Peppol endpoint must be set (EAS code and value)."))
            elif request.env['res.partner']._get_peppol_verification_state(ubl_endpoint, edi_format) != 'valid':
                invalid_fields.add('invalid_peppol_config')
                error_messages.append(_("If you want to be invoiced by Peppol, your configuration must be valid."))

        return invalid_fields, missing_fields, error_messages
