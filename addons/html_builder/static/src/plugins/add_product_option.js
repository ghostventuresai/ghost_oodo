import { BaseOptionComponent } from "@html_builder/core/base_option_component";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";

export class AddProductOption extends BaseOptionComponent {
    static id = "add_product_option";
    static template = "html_builder.AddProductOption";
    static LABELS = {
        product: { row: _t("Product"), button: _t("Add Product") },
        achievement: { row: _t("Achievements"), button: _t("Add item") },
    };
    static props = {
        buttonApplyTo: { type: String, optional: true },
        productSelector: { type: String, optional: true },
        labelKey: { type: String, optional: true },
    };
    static defaultProps = {
        labelKey: "product",
    };

    get rowLabel() {
        return this.constructor.LABELS[this.props.labelKey].row;
    }

    get buttonLabel() {
        return this.constructor.LABELS[this.props.labelKey].button;
    }
}

registry.category("builder-options").add(AddProductOption.id, AddProductOption);
