import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { convertCSSColorToRgba, rgbaToHex } from "@web/core/utils/colors";
import { BuilderAction } from "@html_builder/core/builder_action";

const HEADER_OVERLAY_PRESET_NUMBERS = [1, 2, 3, 4, 5];
const HEADER_OVERLAY_PRESET_SELECTOR = ".o_cc1, .o_cc2, .o_cc3, .o_cc4, .o_cc5";

/**
 * @typedef { Object } WebsitePageConfigOptionShared
 * @property { WebsitePageConfigOptionPlugin['setDirty'] } setDirty
 * @property { WebsitePageConfigOptionPlugin['setFooterVisible'] } setFooterVisible
 * @property { WebsitePageConfigOptionPlugin['getVisibilityItem'] } getVisibilityItem
 * @property { WebsitePageConfigOptionPlugin['getFooterVisibility'] } getFooterVisibility
 * @property { WebsitePageConfigOptionPlugin['doesPageOptionExist'] } doesPageOptionExist
 */

export class WebsitePageConfigOptionPlugin extends Plugin {
    static id = "websitePageConfigOptionPlugin";
    static dependencies = ["history", "visibility", "builderActions"];
    static shared = [
        "setDirty",
        "setFooterVisible",
        "getVisibilityItem",
        "getFooterVisibility",
        "doesPageOptionExist",
        "getTarget",
    ];
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        builder_actions: {
            SetWebsiteHeaderVisibilityAction,
            RecomputeWebsiteHeaderOverlayPresetAction,
            SetWebsiteFooterVisibleAction,
            SetPageWebsiteDirtyAction,
            SetWebsiteBreadcrumbVisibilityAction,
        },
        on_target_shown_handlers: this.onTargetVisibilityToggle.bind(this, true),
        on_target_hidden_handlers: this.onTargetVisibilityToggle.bind(this, false),
        on_ready_to_save_document_handlers: this.onSave.bind(this),
    };

    /**
     * Returns the HTML element corresponding to the given type.
     *
     * @param {'header' | 'breadcrumb'} type The element type to retrieve.
     * @returns {HTMLElement | null} The matching element or null if not found.
     */
    getTarget(type) {
        if (type === "header") {
            return this.document.querySelector("#wrapwrap > header");
        } else if (type === "breadcrumb") {
            return this.document.querySelector("#wrapwrap div.o_page_breadcrumb");
        }
        return null;
    }

    /**
     * Get the current visibility state of the target element.
     *
     * @param {'header' | 'breadcrumb'} type The target element type.
     * @returns {'regular' | 'overTheContent' | 'hidden'} The visibility state.
     */
    getVisibilityItem(type) {
        const el = this.getTarget(type);
        const isHidden = el.classList.contains("o_snippet_invisible");
        let isOverlay = null;
        if (type === "header") {
            isOverlay = this.document
                .getElementById("wrapwrap")
                .classList.contains("o_header_overlay");
        } else if (type === "breadcrumb") {
            isOverlay = this.document
                .querySelector("main")
                .classList.contains("o_breadcrumb_overlay");
        }
        return isOverlay ? "overTheContent" : isHidden ? "hidden" : "regular";
    }

    getFooterVisibility() {
        return this.document
            .querySelector("#wrapwrap > footer")
            .classList.contains("o_snippet_invisible");
    }

    /**
     * Get the color value (class or inline style) of the target element.
     *
     * @param {'header' | 'breadcrumb'} type The target element type.
     * @param {String} attribute CSS property to check.
     * @param {String | String[]} classPrefix Class prefix(es) to match (e.g.
     * "bg-" | "text-" | "o_cc")
     * @returns {String | null} Matching class name | hex color | null.
     */
    getColorValue(type, attribute, classPrefix) {
        const el = this.getTarget(type);
        const classPrefixes = Array.isArray(classPrefix) ? classPrefix : [classPrefix];
        const rawInlineValue = el.style.getPropertyValue(attribute).trim();
        const inlineValue = rawInlineValue ? rgbaToHex(rawInlineValue) : null;
        const colorCombinationClass = [...el.classList].find((cls) => /^o_cc\d+$/.test(cls));
        if (classPrefixes.includes("o_cc")) {
            const pageOptionName = type === "header" ? "header_color" : "breadcrumb_color";
            const pageOptionInput = this.document.querySelector(
                `input.o_page_option_data[name='${pageOptionName}']`
            );
            const savedColorCombination = pageOptionInput?.value?.split("|", 1)?.[0];
            const effectiveColorCombination = colorCombinationClass || savedColorCombination;
            if (effectiveColorCombination?.match(/^o_cc\d+$/)) {
                // Keep the color combination and optionally store the custom
                // override color with it.
                return inlineValue && inlineValue !== "#"
                    ? `${effectiveColorCombination}|${inlineValue}`
                    : effectiveColorCombination;
            }
        }
        const matchingClass =
            (classPrefixes.includes("o_cc") && colorCombinationClass) ||
            [...el.classList].find((cls) =>
                classPrefixes.some((prefix) => prefix && cls.startsWith(prefix))
            );
        return matchingClass || inlineValue;
    }

    setDirty(isPreviewing) {
        if (isPreviewing) {
            return;
        }
        this.isDirty = true;
    }

    onSave() {
        if (!this.isDirty) {
            return;
        }

        const pageOptions = {
            footer_visible: () => !this.getFooterVisibility(),
        };

        const headerEl = this.document.querySelector("#wrapwrap > header");
        if (headerEl) {
            const headerItem = this.getVisibilityItem("header");
            Object.assign(pageOptions, {
                header_overlay: () => headerItem === "overTheContent",
                header_color: () =>
                    this.getColorValue("header", "background-color", ["o_cc", "bg-"]),
                header_text_color: () => this.getColorValue("header", "color", "text-"),
                header_visible: () => headerItem !== "hidden",
            });
        }

        const breadcrumbEl = this.document.querySelector("#wrapwrap div.o_page_breadcrumb");
        if (breadcrumbEl) {
            const breadcrumbItem = this.getVisibilityItem("breadcrumb");
            Object.assign(pageOptions, {
                breadcrumb_overlay: () => breadcrumbItem === "overTheContent",
                breadcrumb_color: () =>
                    this.getColorValue("breadcrumb", "background-color", ["o_cc", "bg-"]),
                breadcrumb_text_color: () => this.getColorValue("breadcrumb", "color", "text-"),
                breadcrumb_visible: () => breadcrumbItem !== "hidden",
            });
        }

        const args = {};
        for (const [pageOptionName, valueGetter] of Object.entries(pageOptions)) {
            if (this.doesPageOptionExist(pageOptionName)) {
                args[pageOptionName] = valueGetter();
            }
        }

        const mainObject = this.services.website.currentWebsite.metadata.mainObject;
        return Promise.all([this.services.orm.write(mainObject.model, [mainObject.id], args)]);
    }

    doesPageOptionExist(pageOptionName) {
        return this.document.querySelector(
            `[data-main-object]:has(input.o_page_option_data[name='${pageOptionName}'])`
        );
    }

    setFooterVisible(show) {
        const footerEl = this.document.querySelector("#wrapwrap > footer");
        footerEl.classList.toggle("d-none", !show);
        footerEl.classList.toggle("o_snippet_invisible", !show);
        this.dependencies.visibility.onOptionVisibilityUpdate(footerEl, show);
    }

    onTargetVisibilityToggle(show, target) {
        if (show && target.matches("#wrapwrap > header")) {
            this.dependencies.builderActions.applyAction("setWebsiteHeaderVisibility", {
                editingElement: target,
                value: "regular",
                isPreviewing: false,
            });
        }
        if (show && target.matches(".o_page_breadcrumb")) {
            this.dependencies.builderActions.applyAction("setWebsiteBreadcrumbVisibility", {
                editingElement: target,
                value: "regular",
                isPreviewing: false,
            });
        }
        if (show && target.matches("#wrapwrap > footer")) {
            this.dependencies.builderActions.applyAction("setWebsiteFooterVisible", {
                editingElement: target,
                isPreviewing: false,
            });
        }
    }
}
export class BaseWebsitePageConfigAction extends BuilderAction {
    static id = "baseWebsitePageConfig";
    static dependencies = ["websitePageConfigOptionPlugin", "domObserver", "visibility"];
    setup() {
        this.websitePageConfig = this.dependencies.websitePageConfigOptionPlugin;
        this.visibility = this.dependencies.visibility;
        this.domObserver = this.dependencies.domObserver;
        this.headerVisibilityHandlers = this.getVisibilityHandlers("header");
        this.breadcrumbVisibilityHandlers = this.getVisibilityHandlers("breadcrumb");
    }

    getVisibilityHandlers(type) {
        return {
            overTheContent: () => {
                this.setOverlay(type, true);
                this.setVisible(type, false);
            },
            regular: () => {
                this.setOverlay(type, false);
                this.setVisible(type, false);
                this.resetColor(type);
                this.resetTextColor(type);
            },
            hidden: () => {
                this.setOverlay(type, false);
                this.setVisible(type, true);
                this.resetColor(type);
                this.resetTextColor(type);
            },
        };
    }

    /**
     * Apply or remove "Over the Content" mode for the target element.
     *
     * @param {'header' | 'breadcrumb'} type The element type to update.
     * @param {boolean} shouldApply true to enable, false to disable.
     */
    setOverlay(type, shouldApply) {
        const selector = type === "header" ? "#wrapwrap" : type === "breadcrumb" ? "main" : null;
        const el = this.document.querySelector(selector);
        el.classList.toggle(`o_${type}_overlay`, shouldApply);
    }

    /**
     * Toggle the visibility of a target element and update the plugin's
     * visibility state.
     *
     * @param {'header' | 'breadcrumb'} type The element type to toggle.
     * @param {boolean} shouldHide true to hide, false to show.
     */
    setVisible(type, shouldHide) {
        const el = this.websitePageConfig.getTarget(type);
        el.classList.toggle("d-none", shouldHide);
        el.classList.toggle("o_snippet_invisible", shouldHide);
        this.visibility.onOptionVisibilityUpdate(el, !shouldHide);
    }

    async autoApplyHeaderOverlayContrast() {
        const token = (this._headerOverlayContrastToken || 0) + 1;
        this._headerOverlayContrastToken = token;
        const headerEl = this.websitePageConfig.getTarget("header");
        if (!headerEl) {
            return;
        }
        const firstSectionEl = this.getFirstSection();
        if (!firstSectionEl) {
            return;
        }
        const presetFromSection = this.getTopZonePresetFromClasses(firstSectionEl);
        const presetNumberFromSection = this.getPresetNumber(presetFromSection);
        const backgroundColor = presetFromSection
            ? this.getPresetBackgroundColor(presetNumberFromSection)
            : this.getHeaderBackdropColor(firstSectionEl);
        if (
            token !== this._headerOverlayContrastToken ||
            this.websitePageConfig.getVisibilityItem("header") !== "overTheContent" ||
            !backgroundColor
        ) {
            return;
        }
        const bestPreset = presetFromSection || this.getBestMatchingPreset(backgroundColor);
        if (!bestPreset) {
            return;
        }
        const classesToRemove = [...headerEl.classList].filter(
            (cls) => cls.startsWith("bg-") || cls === "o_cc" || /^o_cc\d+$/.test(cls)
        );
        if (classesToRemove.length) {
            headerEl.classList.remove(...classesToRemove);
        }
        headerEl.classList.add("o_cc", bestPreset);
        headerEl.style.setProperty("background-color", "rgba(0, 0, 0, 0)");
    }

    getFirstSection() {
        const wrapEl = this.document.getElementById("wrap");
        if (!wrapEl) {
            return null;
        }
        for (const child of wrapEl.children) {
            if (child.tagName?.toLowerCase() === "section") {
                return child;
            }
            const nestedSection = child.querySelector("section");
            if (nestedSection) {
                return nestedSection;
            }
        }
        return null;
    }

    getTopZonePresetFromClasses(sectionEl) {
        const sectionPreset = this.getPresetFromClassName(sectionEl.className);
        if (sectionPreset) {
            return sectionPreset;
        }
        const sectionRect = sectionEl.getBoundingClientRect();
        const headerRect = this.websitePageConfig.getTarget("header")?.getBoundingClientRect();
        const probeHeight = Math.max(80, Math.round((headerRect?.height || 80) * 1.5));
        const probeBottom = sectionRect.top + Math.min(probeHeight, sectionRect.height);

        const presetEls = [...sectionEl.querySelectorAll(HEADER_OVERLAY_PRESET_SELECTOR)].filter(
            (el) => {
                const rect = el.getBoundingClientRect();
                return (
                    rect.width > 0 &&
                    rect.height > 0 &&
                    rect.bottom > sectionRect.top &&
                    rect.top < probeBottom
                );
            }
        );
        if (!presetEls.length) {
            return null;
        }
        const topMostPresetEl = presetEls.sort(
            (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top
        )[0];
        return this.getPresetFromClassName(topMostPresetEl.className);
    }

    getPresetFromClassName(className = "") {
        const match = className.match(/\bo_cc([1-5])\b/);
        return match ? `o_cc${match[1]}` : null;
    }

    getPresetNumber(presetClass = "") {
        if (typeof presetClass !== "string") {
            return null;
        }
        const match = presetClass.match(/^o_cc([1-5])$/);
        return match ? parseInt(match[1], 10) : null;
    }

    getHeaderBackdropColor(sectionEl) {
        const sectionRect = sectionEl.getBoundingClientRect();
        const headerRect = this.websitePageConfig.getTarget("header")?.getBoundingClientRect();
        const y = Math.min(
            sectionRect.bottom - 1,
            Math.max(
                sectionRect.top + 1,
                sectionRect.top + Math.round((headerRect?.height || 80) * 0.5)
            )
        );
        const xPositions = [0.2, 0.5, 0.8].map((ratio) =>
            Math.max(
                sectionRect.left + 1,
                Math.min(sectionRect.right - 1, sectionRect.left + sectionRect.width * ratio)
            )
        );
        const sampledColors = xPositions
            .map((x) => this.getColorAtPointInSection(sectionEl, x, y))
            .filter(Boolean);
        if (sampledColors.length) {
            return this.averageColors(sampledColors);
        }
        return this.getFallbackColor(sectionEl);
    }

    getColorAtPointInSection(sectionEl, x, y) {
        const headerEl = this.websitePageConfig.getTarget("header");
        const stack = this.document.elementsFromPoint(x, y);
        for (const el of stack) {
            if (el === headerEl) {
                continue;
            }
            if (el !== sectionEl && !sectionEl.contains(el)) {
                continue;
            }
            const preset = this.getPresetFromClassName(el.className);
            if (preset) {
                const presetColor = this.getPresetBackgroundColor(this.getPresetNumber(preset));
                if (presetColor) {
                    return presetColor;
                }
            }
            const color = this.getRepresentativeBackgroundColor(el);
            if (color) {
                return color;
            }
        }
        return null;
    }

    getRepresentativeBackgroundColor(el) {
        const style = getComputedStyle(el);
        const gradientColor = this.getLastGradientColor(style.backgroundImage);
        if (gradientColor) {
            return gradientColor;
        }
        return this.getRgbColor(style.backgroundColor, { blendOnWhite: true });
    }

    getLastGradientColor(backgroundImage = "") {
        if (!backgroundImage || !backgroundImage.includes("gradient(")) {
            return null;
        }
        const matches = backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g) || [];
        for (let i = matches.length - 1; i >= 0; i--) {
            const color = this.getRgbColor(matches[i], { blendOnWhite: true });
            if (color) {
                return color;
            }
        }
        return null;
    }

    getRgbColor(cssColor = "", { blendOnWhite = false } = {}) {
        const rgba = convertCSSColorToRgba(cssColor);
        if (!rgba || rgba.opacity <= 0) {
            return null;
        }
        if (!blendOnWhite || rgba.opacity >= 100) {
            return { red: rgba.red, green: rgba.green, blue: rgba.blue };
        }
        const alpha = rgba.opacity / 100;
        return {
            red: Math.round(rgba.red * alpha + 255 * (1 - alpha)),
            green: Math.round(rgba.green * alpha + 255 * (1 - alpha)),
            blue: Math.round(rgba.blue * alpha + 255 * (1 - alpha)),
        };
    }

    averageColors(colors) {
        const sums = colors.reduce(
            (acc, color) => {
                acc.red += color.red;
                acc.green += color.green;
                acc.blue += color.blue;
                return acc;
            },
            { red: 0, green: 0, blue: 0 }
        );
        return {
            red: Math.round(sums.red / colors.length),
            green: Math.round(sums.green / colors.length),
            blue: Math.round(sums.blue / colors.length),
        };
    }

    getFallbackColor(sectionEl) {
        let node = sectionEl;
        while (node && node !== this.document.documentElement) {
            const color = this.getRgbColor(getComputedStyle(node).backgroundColor, {
                blendOnWhite: true,
            });
            if (color) {
                return color;
            }
            node = node.parentElement;
        }
        return { red: 255, green: 255, blue: 255 };
    }

    getBestMatchingPreset(color) {
        const targetLuminance = this.getLuminance(color);
        let bestPreset = null;
        let smallestDiff = Infinity;
        for (const preset of HEADER_OVERLAY_PRESET_NUMBERS) {
            const presetColor = this.getPresetBackgroundColor(preset);
            if (!presetColor) {
                continue;
            }
            const luminanceDiff = Math.abs(this.getLuminance(presetColor) - targetLuminance);
            if (luminanceDiff < smallestDiff) {
                smallestDiff = luminanceDiff;
                bestPreset = `o_cc${preset}`;
            }
        }
        return bestPreset;
    }

    getPresetBackgroundColor(presetNumber) {
        if (!presetNumber) {
            return null;
        }
        const style = getComputedStyle(this.document.documentElement);
        let value = style.getPropertyValue(`--o-cc${presetNumber}-bg`).trim();
        const seen = new Set();
        while (value.startsWith("var(")) {
            const varName = value.match(/var\((--[^),\s]+)/)?.[1];
            if (!varName || seen.has(varName)) {
                break;
            }
            seen.add(varName);
            value = style.getPropertyValue(varName).trim();
        }
        return this.getRgbColor(value);
    }

    getLuminance(color) {
        const toLinear = (channel) => {
            const value = channel / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        };
        return (
            0.2126 * toLinear(color.red) +
            0.7152 * toLinear(color.green) +
            0.0722 * toLinear(color.blue)
        );
    }

    /**
     * Remove any background color class or inline style from the given
     * target element.
     *
     * @param {'header' | 'breadcrumb'} type The element type to reset.
     */
    resetColor(type) {
        const el = this.websitePageConfig.getTarget(type);
        el.style.removeProperty("background-color");
        const classes = [...el.classList].filter(
            (cls) => cls.startsWith("bg-o-color-") || cls === "o_cc" || /^o_cc\d+$/.test(cls)
        );
        if (classes.length) {
            el.classList.remove(...classes);
        }
    }

    /**
     * Remove any text color class or inline style from the given
     * target element.
     *
     * @param {'header' | 'breadcrumb'} type The element type to reset.
     */
    resetTextColor(type) {
        const el = this.websitePageConfig.getTarget(type);
        el.style.removeProperty("color");
        const classes = [...el.classList].filter((cls) => cls.startsWith("text-o-color-"));
        if (classes.length) {
            el.classList.remove(...classes);
        }
    }
}
export class SetWebsiteHeaderVisibilityAction extends BaseWebsitePageConfigAction {
    static id = "setWebsiteHeaderVisibility";
    apply({ editingElement, value: headerPositionValue, isPreviewing }) {
        const lastValue = this.websitePageConfig.getVisibilityItem("header");
        this.domObserver.applyCustomMutation({
            apply: () => this.headerVisibilityHandlers[headerPositionValue](),
            revert: () => this.headerVisibilityHandlers[lastValue](),
        });
        if (
            !isPreviewing &&
            headerPositionValue === "overTheContent" &&
            lastValue !== "overTheContent"
        ) {
            this.autoApplyHeaderOverlayContrast();
        }

        this.websitePageConfig.setDirty(isPreviewing);
    }
    isApplied({ editingElement, value }) {
        return this.websitePageConfig.getVisibilityItem("header") === value;
    }
}
export class SetWebsiteBreadcrumbVisibilityAction extends BaseWebsitePageConfigAction {
    static id = "setWebsiteBreadcrumbVisibility";
    isApplied({ value }) {
        return this.websitePageConfig.getVisibilityItem("breadcrumb") === value;
    }
    apply({ value, isPreviewing }) {
        const lastValue = this.websitePageConfig.getVisibilityItem("breadcrumb");
        this.domObserver.applyCustomMutation({
            apply: () => this.breadcrumbVisibilityHandlers[value](),
            revert: () => this.breadcrumbVisibilityHandlers[lastValue](),
        });
        this.websitePageConfig.setDirty(isPreviewing);
    }
}
export class RecomputeWebsiteHeaderOverlayPresetAction extends BaseWebsitePageConfigAction {
    static id = "recomputeWebsiteHeaderOverlayPreset";
    async apply({ isPreviewing }) {
        if (this.websitePageConfig.getVisibilityItem("header") !== "overTheContent") {
            return;
        }
        await this.autoApplyHeaderOverlayContrast();
        this.websitePageConfig.setDirty(isPreviewing);
    }
}
export class SetWebsiteFooterVisibleAction extends BaseWebsitePageConfigAction {
    static id = "setWebsiteFooterVisible";
    isApplied({ editingElement }) {
        return !this.websitePageConfig.getFooterVisibility();
    }
    apply({ editingElement, isPreviewing }) {
        this.websitePageConfig.setFooterVisible(true);
        this.websitePageConfig.setDirty(isPreviewing);
    }
    clean({ editingElement, isPreviewing }) {
        this.websitePageConfig.setFooterVisible(false);
        this.websitePageConfig.setDirty(isPreviewing);
    }
}

export class SetPageWebsiteDirtyAction extends BaseWebsitePageConfigAction {
    static id = "setPageWebsiteDirty";
    apply({ editingElement, isPreviewing }) {
        this.websitePageConfig.setDirty(isPreviewing);
    }
}

registry
    .category("website-plugins")
    .add(WebsitePageConfigOptionPlugin.id, WebsitePageConfigOptionPlugin);
