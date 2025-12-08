import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { ClassAction } from "@html_builder/core/core_builder_action_plugin";

export class ContentWidthOptionPlugin extends Plugin {
    static id = "contentWidthOption";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        builder_actions: {
            SetContainerWidthAction,
        },
    };
}

export class SetContainerWidthAction extends ClassAction {
    static id = "setContainerWidth";
    apply({ isPreviewing, editingElement, params: { mainParam: className } }) {
        super.apply(...arguments);
        editingElement.classList.toggle("o_container_preview", isPreviewing);
        const dynamicSnippetEl = editingElement.closest(".s_dynamic");
        const dynamicSnippetCarouselEl = dynamicSnippetEl?.querySelector(".carousel");
        if (!dynamicSnippetCarouselEl) {
            return;
        }
        dynamicSnippetEl.dataset.numberOfElements =
            className !== "container-fluid" &&
            dynamicSnippetEl.querySelector(".s_dynamic_snippet_title_aside")
                ? "2"
                : "4";
        // Ensure carousel recomputes its min-height on content-width change.
        dynamicSnippetCarouselEl?.dispatchEvent(new CustomEvent("content_changed"));
    }
}

registry.category("website-plugins").add(ContentWidthOptionPlugin.id, ContentWidthOptionPlugin);
