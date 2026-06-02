import { registry } from "@web/core/registry";
import { SaleOrderLineProductField, saleOrderLineProductField } from "@sale/js/sale_product_field";

export const saleOrderTemplateProductField = {
    ...saleOrderLineProductField,
    component: SaleOrderLineProductField,
    fieldDependencies: [
        { name: "is_configurable_product", type: "boolean" },
        { name: "product_template_attribute_value_ids", type: "many2many" },
        { name: "currency_id", type: "many2one" },
    ],
};

registry.category("fields").add("so_template_product_many2one", saleOrderTemplateProductField);
