import { BuilderAction } from '@html_builder/core/builder_action';
import { Plugin } from '@html_editor/plugin';
import { rpc } from '@web/core/network/rpc';
import { registry } from '@web/core/registry';

export class DynamicSnippetCategoryItemOptionPlugin extends Plugin {
    static id = 'dynamicSnippetCategoryItemOptionPlugin';
    resources = {
        builder_actions: { SetCategoryImageAction,  SetCategoryOverlayColorAction, },
    }
}

export class SetCategoryImageAction extends BuilderAction {
    static id = 'setCategoryImage';
    static dependencies = ['media', 'builderOptions'];

    setup() {
        this.canTimeout = false;
    }

    async apply({ editingElement: el }) {
        const categoryId = el.dataset.categoryId;
        const categoryImage = el.querySelector('[name="category_image"]');
        if (!categoryImage) return;
        await this.dependencies.media.openMediaDialog({
            node: categoryImage,
            onlyImages: true,
            noDocuments: true,
            save: async (selectedImageEl, selectedMedia) => {
                rpc('/snippets/category/set_image', {
                    category_id: parseInt(categoryId),
                    attachment_id: selectedMedia[0]['id'],
                });
                if (!(selectedImageEl instanceof HTMLImageElement)) return;
                categoryImage.replaceWith(selectedImageEl);
                this.dependencies['builderOptions'].updateContainers(selectedImageEl);
            },
        });
    }
}

export class SetCategoryOverlayColorAction extends BuilderAction {
    static id = 'setCategoryOverlayColor';

    setup() {
        this.preview = false;
        this.canTimeout = false;
    }

    async apply({ editingElement: el, value, isPreviewing }) {
        const overlay = el;

        if (!overlay) {
            return;
        }

        // Live preview
        overlay.style.background = value;

        // Do not save during hover preview
        if (isPreviewing) {
            return;
        }

        const categoryItem = el.closest('[data-category-id]');
        const categoryId = categoryItem?.dataset.categoryId;

        if (!categoryId || !value) {
            return;
        }

        try {
            await rpc('/snippets/category/set_overlay_color', {
                category_id: parseInt(categoryId),
                overlay_color: value,
            });
        } catch (error) {
            console.error(
                'Failed to save category overlay color:',
                error
            );
        }
    }
}

registry.category('website-plugins').add(
    DynamicSnippetCategoryItemOptionPlugin.id, DynamicSnippetCategoryItemOptionPlugin,
);
