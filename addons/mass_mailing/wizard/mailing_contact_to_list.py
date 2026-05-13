# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import fields, models
from odoo.exceptions import UserError


class MailingContactToList(models.TransientModel):
    _name = 'mailing.contact.to.list'
    _description = "Add (Mailing) Contacts to Mailing List"

    contact_ids = fields.Many2many('mailing.contact', string='Mailing Contacts')
    partner_ids = fields.Many2many('res.partner', string='Contacts')
    mailing_list_id = fields.Many2one('mailing.list', string='Mailing List', required=True)

    def action_add_contacts(self):
        if self.partner_ids:
            if self.contact_ids:
                raise UserError(self.env._('This action should be used with a single kind of Contacts as input.'))
            return self._action_add_res_partners()

        return self._action_add_mailing_contacts()

    def _action_add_mailing_contacts(self):
        """Add Mailing Contacts to the mailing list and go to the list."""
        self._add_contacts_to_mailing_list()

        action = self.env['ir.actions.actions']._for_xml_id('mass_mailing.action_view_mass_mailing_lists')
        action.update({
            'res_id': self.mailing_list_id.id,
            'target': 'current',
            'views': [[False, 'form']],
        })
        return action

    def _action_add_res_partners(self):
        """Add Partners to the mailing list and notify."""
        context = {"default_list_ids": self.mailing_list_id.id}
        self.contact_ids = self.env['mailing.contact'].with_context(context)._from_partners(self.partner_ids)
        nb_subscribed, nb_opt_out = self._add_contacts_to_mailing_list()
        if nb_subscribed:
            notification_type = 'success'
            message = (
                self.env._("%(count)s contacts added to your lists!", count=nb_subscribed)
                if len(self.contact_ids) > 1
                else self.env._("Contact added to your lists!")
            )
        else:
            notification_type = 'info'
            message = self.env._("0 contacts added to your lists.")
        if nb_ignored := (len(self.contact_ids) - nb_subscribed):
            if nb_ignored - nb_opt_out:
                message += (
                    self.env._("\n\n%(count)s contacts already subscribed.", count=nb_ignored - nb_opt_out)
                    if len(self.contact_ids) > 1
                    else self.env._("Contact already subscribed.")
                )
            if nb_opt_out:
                message += (
                    self.env._("\n\n%(count)s contacts ignored (already opted out).", count=nb_opt_out)
                    if len(self.contact_ids) > 1
                    else self.env._("Contact already opted out.")
                )
        return {
            'type': 'ir.actions.client',
            'tag': 'display_notification',
            'params': {
                'type': notification_type,
                'message': message,
                'sticky': False,
                'next': {'type': 'ir.actions.act_window_close'}
            }
        }

    def _add_contacts_to_mailing_list(self):
        self.ensure_one()
        contacts_with_subscriptions = self.contact_ids.filtered(lambda c: c in self.mailing_list_id.contact_ids)
        contacts_opted_out = contacts_with_subscriptions.filtered('opt_out')
        contacts_to_add = self.contact_ids - contacts_with_subscriptions
        self.mailing_list_id.write({
            'subscription_ids': [
                (0, 0, {
                    'contact_id': contact.id,
                    'list_id': self.mailing_list_id.id,
                }) for contact in contacts_to_add
            ]
        })
        return len(contacts_to_add), len(contacts_opted_out)
