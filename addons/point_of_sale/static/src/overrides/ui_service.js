import { getMediaQueryLists, SIZES, utils } from "@web/core/ui/ui_service";
import { patch } from "@web/core/utils/patch";
import { isIosApp, isIOS } from "@web/core/browser/feature_detection";

let MEDIAS = getMediaQueryLists();

patch(utils, {
    getSize() {
        if (!MEDIAS) {
            MEDIAS = getMediaQueryLists();
        }
        return MEDIAS.findIndex((media) => media.matches);
    },

    isSmall(ui = {}) {
        return (ui.size || utils.getSize()) <= SIZES.MD;
    },
});

if (isIosApp() || isIOS()) {
    window.addEventListener("orientationchange", () => {
        // On iOS, cached MediaQueryList objects do not update their `matches` value after
        // a device rotation. Invalidating MEDIAS here forces a fresh evaluation on the
        // next getSize() call, ensuring the correct breakpoint is returned.
        MEDIAS = null;
    });
}
