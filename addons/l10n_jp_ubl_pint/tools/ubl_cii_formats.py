from odoo.addons.account_edi_ubl_cii.tools.ubl_cii_formats import XML_FORMATS_METADATA


XML_FORMATS_METADATA.update({
    'pint_jp': {
        'supported_networks': ['peppol'],
        'process_types': ['billing'],
        'document_types': ['invoice', 'credit_note'],
        'countries': ['JP'],
        'module': 'l10n_jp_ubl_pint',
        'builder_class': 'account.edi.xml.pint_jp',
    },
})
