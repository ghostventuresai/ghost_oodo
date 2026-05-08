{
    'name': "Georgia - Sale",
    'category': "Accounting/Localizations",
    'summary': "Sale Integration for Georgian localization",
    'description': """
This module extends the Georgian localization with automation for down payment invoices.
==================================================================================================================

- Adds support for Georgian down payment accounting flows.
- Automatically applies the configured Customer Advance tax on down payment invoices.
- Uses the Georgian 18% Advance tax by default for down payments created from sales orders.

The module is designed to work alongside the l10n_ge module, which provides the necessary tax and chart of accounts configuration for Georgia.
    """,
    'author': "Odoo S.A.",
    'depends': [
        'sale_management', 'l10n_ge',
    ],
    'data': [
        'views/res_config_settings_views.xml',
    ],
    'post_init_hook': 'post_init_hook',
    'auto_install': True,
    'license': "LGPL-3",
}
