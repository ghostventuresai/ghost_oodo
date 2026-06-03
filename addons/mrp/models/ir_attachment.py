from odoo import api, models


class IrAttachment(models.Model):
    _inherit = 'ir.attachment'

    @api.model_create_multi
    def create(self, vals_list):
        attachments = super().create(vals_list)
        for attachment in attachments:
            if attachment.res_model == 'mrp.bom' and attachment.res_id:
                bom = self.env['mrp.bom'].browse(attachment.res_id)
                if bom.exists() and bom.product_tmpl_id:
                    attachment.copy({
                        'res_model': 'product.template',
                        'res_id': bom.product_tmpl_id.id,
                    })
        return attachments
