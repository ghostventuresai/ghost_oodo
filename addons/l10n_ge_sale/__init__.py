from . import models
from . import wizard


def post_init_hook(env):
    """Set the default Georgian customer advance tax on existing companies."""
    tax_id = env["ir.model.data"]._xmlid_to_res_id(
        "account.3_ge_vat_sale_18_adv",
        raise_if_not_found=False,
    )
    env["res.company"].search([("account_fiscal_country_id.code", "=", "GE")]).write(
        {"customer_advance_tax_id": tax_id},
    )
