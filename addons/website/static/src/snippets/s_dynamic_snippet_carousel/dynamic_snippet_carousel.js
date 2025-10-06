import { DynamicSnippet } from "@website/snippets/s_dynamic_snippet/dynamic_snippet";
import { registry } from "@web/core/registry";

import { utils as uiUtils } from "@web/core/ui/ui_service";

const DEFAULT_NUMBER_OF_ELEMENTS = 4;
const DEFAULT_NUMBER_OF_ELEMENTS_IN_TITLE_LEFT = 2;

export class DynamicSnippetCarousel extends DynamicSnippet {
    static selector = ".s_dynamic_snippet_carousel";

    setup() {
        super.setup();
        this.templateKey = "website.s_dynamic_snippet.carousel";
    }

    getQWebRenderOptions() {
        const renderOptions = super.getQWebRenderOptions(...arguments);
        if (!uiUtils.isSmall()) {
            const { numberOfElements, numberOfRecords } = this.el.dataset;
            const elementsCount =
                !this.el.querySelector(".container-fluid") &&
                this.el.querySelector(".s_dynamic_snippet_title_aside")
                    ? DEFAULT_NUMBER_OF_ELEMENTS_IN_TITLE_LEFT
                    : parseInt(numberOfElements) || DEFAULT_NUMBER_OF_ELEMENTS;
            renderOptions.chunkSize = Math.min(parseInt(numberOfRecords), elementsCount);
            // To ensure dataset numberOfElements is consistent with the actual
            // number of elements. Kept for backward compatibility.
            this.el.dataset.numberOfElements = elementsCount;
        }
        const isSingleScroll = this.el.classList.contains("o_carousel_multi_items");
        const scrollMode =
            isSingleScroll && renderOptions.data.length > renderOptions.chunkSize
                ? "single"
                : "all";
        return Object.assign(renderOptions, {
            interval: parseInt(this.el.dataset.carouselInterval),
            rowPerSlide: parseInt(uiUtils.isSmall() ? 1 : this.el.dataset.rowPerSlide || 1),
            scrollMode: scrollMode,
        });
    }
}

registry
    .category("public.interactions")
    .add("website.dynamic_snippet_carousel", DynamicSnippetCarousel);
