# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

import json

from odoo import _
from odoo.http import request
from odoo.addons.website.controllers.form import WebsiteForm


class WebsiteNewsletterForm(WebsiteForm):

    def _handle_website_form(self, model_name, **kwargs):
        if model_name == 'mailing.contact':
            list_ids = kwargs.get('list_ids')
            if not list_ids:
                return json.dumps({'error': _('Mailing List(s) not found!')})
            list_ids = [int(x) for x in list_ids.split(',')]
            private_list_ids = request.env['mailing.list'].sudo().search([
                ('id', 'in', list_ids), ('is_public', '=', False)])
            if private_list_ids:
                return json.dumps({
                    'error': _('You cannot subscribe to the following list anymore : %s',
                               ', '.join(private_list_ids.mapped('name')))
                })
        return super()._handle_website_form(model_name, **kwargs)

    def insert_record(self, request, model_sudo, values, custom, meta=None):
        model_name = model_sudo.model
        res = super().insert_record(request, model_sudo, values, custom, meta=meta)
        if model_name != 'mailing.contact' or request.env.user.is_public:
            return res
        contact_sudo = request.env['mailing.contact'].sudo().browse(res)
        if (
            request.env.user.partner_id not in contact_sudo.partner_ids
            and contact_sudo.email_normalized == request.env.user.partner_id.email_normalized
        ):
            contact_sudo.partner_ids |= request.env.user.partner_id
        return res
