import { plugin, Plugin } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { TranslationButton, TranslateModel } from "@web/views/fields/translation/translation";

class TranslateTransifex extends Plugin {
    static id = "translate_transifex";
    model = plugin(TranslateModel);

    setup() {
        this.model.terms_menu_items.use((lang, term, options) => {
            if (!term || !term.transifex_url) {
                return;
            }
            return {
                transifex_url: term.transifex_url,
                label: options?.withTemplate ? null : _t("Contribute"),
                template: "transifex.translate.contribute",
                onSelected: () => window.open(term.transifex_url),
            };
        });
    }
}

TranslationButton.Plugins.push(TranslateTransifex);
