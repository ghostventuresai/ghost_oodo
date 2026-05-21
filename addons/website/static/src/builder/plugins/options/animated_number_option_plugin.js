import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { closestElement, descendants } from "@html_editor/utils/dom_traversal";
import { ClassAction } from "@html_builder/core/core_builder_action_plugin";
import { _t } from "@web/core/l10n/translation";
import { formatsSpecs } from "@html_editor/utils/formatting";

const NON_EDITABLE_ANIMATED_NUMBER_SELECTOR = '.s_animated_number_value[contenteditable="false"]';

class AnimatedNumberOptionPlugin extends Plugin {
    static id = "animatedNumberOption";
    static dependencies = ["selection"];

    /** @type {import("plugins").WebsiteResources} */
    resources = {
        so_content_addition_selectors: [".s_animated_number"],
        is_unremovable_selectors: ".s_animated_number_display, .s_animated_number_value",
        builder_actions: {
            ToggleTitleAnimatedNumberAction,
        },
        format_selection_overrides: this.formatAnimatedNumber.bind(this),
        is_node_format_only_predicates: this.isNonEditableFormatNode.bind(this),
    };

    isNonEditableFormatNode(node) {
        return !!closestElement(node, NON_EDITABLE_ANIMATED_NUMBER_SELECTOR);
    }

    formatAnimatedNumber(formatName, formattedNodes, { applyStyle, formatProps }) {
        const formatSpec = formatsSpecs[formatName];
        if (!formatSpec) {
            return;
        }
        const fieldNodes = new Set(
            this.dependencies.selection
                .getTargetedNodes()
                .map((n) => closestElement(n, ".s_animated_number_value"))
                .filter(Boolean)
        );
        for (const fieldNode of fieldNodes) {
            if (applyStyle) {
                if (formatName === "setFontSizeClassName") {
                    // In the default format flow, previous font-size classes are cleaned
                    // before applying the new one. Reproduce that cleanup here since
                    // this snippet uses a format override path.
                    formatSpec.removeStyle(fieldNode);
                }
                formatSpec.addStyle(fieldNode, formatProps);
            } else {
                formatSpec.removeStyle(fieldNode);
            }
            [fieldNode, ...descendants(fieldNode)].forEach((node) => formattedNodes.add(node));
        }
    }
}

export class ToggleTitleAnimatedNumberAction extends ClassAction {
    static id = "toggleTitleAnimatedNumber";

    isApplied({ editingElement, value }) {
        if (!value) {
            return !editingElement.querySelector(".s_animated_number_label");
        } else {
            return true;
        }
    }
    apply({ editingElement, value }) {
        if (!value) {
            editingElement.querySelector(".s_animated_number_label")?.remove();
        } else if (!editingElement.querySelector(".s_animated_number_label")) {
            const titleEl = document.createElement("div");
            titleEl.classList.add(
                "s_animated_number_label",
                "d-flex",
                "justify-content-center",
                "align-items-center"
            );
            const h2El = document.createElement("h2");
            h2El.textContent = _t("Clients");
            titleEl.append(h2El);
            editingElement.prepend(titleEl);
        }
    }
}

registry.category("website-plugins").add(AnimatedNumberOptionPlugin.id, AnimatedNumberOptionPlugin);
