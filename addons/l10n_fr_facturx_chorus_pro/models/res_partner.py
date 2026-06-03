from odoo import fields, models


class ResPartner(models.Model):
    _inherit = 'res.partner'

    fr_send_through_chorus_pro = fields.Boolean(
        string="Route via Chorus Pro",
        help="When set, invoices to this French public entity are routed through Chorus Pro "
             "(AIFE) instead of directly to the partner's own Peppol endpoint.",
    )
