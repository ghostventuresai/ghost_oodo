{
    'name': "Georgia - Accounting",
    'category': "Accounting/Localizations/Account Charts",
    'summary': "Georgian accounting localization package",
    'countries': ['GE'],
    'description': """
This module provides the basic accounting configuration required to use Odoo Accounting in Georgia, including:
==================================================================================================================
* Georgian chart of accounts
* Tax groups and taxes
* Fiscal Positions
* Georgian tax reports:
    - VAT Report
    - Withholding Tax Report

The module is designed to provide a standard accounting setup for companies operating in Georgia and can be extended further based on specific business or legal requirements.
    """,
    'author': "Odoo S.A.",
    'depends': [
        'account',
        'l10n_account_withholding_tax',
        'sale_management',
    ],
    'demo': [
        'views/res_config_sttings_views.xml',
        'demo/demo_company.xml',
    ],
    'data': [
        'data/account_tax_report_data.xml',
        'data/account_tax_report_withholding_data.xml',
    ],
    'license': "LGPL-3",
}
