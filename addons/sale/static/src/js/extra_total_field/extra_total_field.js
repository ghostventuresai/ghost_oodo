import { Component } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
export class ExtraTotalsField extends Component {
    static template = "sale.ExtraTotalsField";

    static props = {
        ...standardFieldProps,
    };

    get totals() {
        return this.props.record.data[this.props.name] || {
            currency_id: false,
            groups: [],
        };
    }

    get groups() {
        const mergedGroups = new Map();

        for (const group of (this.totals.groups || [])) {
            const key = group.name || "__default__";

            if (!mergedGroups.has(key)) {
                mergedGroups.set(key, {
                    ...group,
                    lines: [...(group.lines || [])],
                });
            } else {
                mergedGroups.get(key).lines.push(
                    ...(group.lines || [])
                );
            }
        }

        return [...mergedGroups.values()].sort(
            (a, b) => (a.sequence || 0) - (b.sequence || 0)
        );
    }
}

registry.category("fields").add("sale-extra-totals",{
    component:ExtraTotalsField
});
