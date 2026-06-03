import { useSubEnv } from "@web/owl2/utils";
import { registry } from "@web/core/registry";
import { formView } from "@web/views/form/form_view";
import { useBus, useService } from "@web/core/utils/hooks";
import { FormController } from "@web/views/form/form_controller";
import { onMounted, proxy, useEffect } from "@odoo/owl";

class MailingPreviewFormController extends FormController {
    setup() {
        super.setup();
        this.ui = useService("ui");
        const displayState = proxy({
            isMobileMode: this.ui.isSmall || this.props.context.is_default_mobile_mode,
            isSmall: this.ui.isSmall,
        });

        useSubEnv({ displayState });

        useBus(this.ui.bus, "resize", () => {
            displayState.isSmall = this.ui.isSmall;
            if (displayState.isSmall) {
                displayState.isMobileMode = true;
            }
        });

        const toggleTransparency = () => {
            const contentRoot = document.querySelector(".modal-content");
            if (!contentRoot) {
                displayState.isMobileMode;
                return;
            }
            if (displayState.isMobileMode) {
                contentRoot.classList.add("o_mm_preview_transparent_form");
            } else {
                contentRoot.classList.remove("o_mm_preview_transparent_form");
            }
        };

        onMounted(() => toggleTransparency());
        useEffect(() => toggleTransparency());
    }
}

registry.category("views").add("mailing_preview_form_view", {
    ...formView,
    Controller: MailingPreviewFormController,
});
