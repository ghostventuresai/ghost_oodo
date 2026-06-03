import { registry } from "@web/core/registry";
import { DomainField, domainField } from "@web/views/fields/domain/domain_field";
import { MassMailingDomainSelector } from "./mass_mailing_domain_selector";
import { useService } from "@web/core/utils/hooks";
import { _t } from "@web/core/l10n/translation";
import { useState } from "@web/owl2/utils";
import { onWillUpdateProps } from "@odoo/owl";

/**
 * Domain field that toggles `use_exclusion_list` instead of
 * changing the domain to include archived records.
 *
 * Also provides a save button that allows to save a crafted
 * domain by the user as a dynamic list (mailing.filter).
 */
export class MassMailingDomainField extends DomainField {
    static template = "mass_mailing.MassMailingDomainField";
    static props = {
        ...DomainField.props,
        ableToSave: { type: Boolean, optional: true },
    };
    static defaultProps = {
        ...super.defaultProps,
        ableToSave: false,
    };
    static components = {
        DomainSelector: MassMailingDomainSelector,
    };

    setup() {
        super.setup();
        this.actionService = useService("action");
        this.state = useState({
            ...super.state,
            showSaveButton: this.props.ableToSave && this.props.record.data.mailing_domain !== "[]",
        });
        onWillUpdateProps((np) => this.onPropsUpdated(np));
    }

    async onPropsUpdated(props) {
        const saveButtonEl = document.querySelector("o_mass_mailing_save_dynamic_list_btn");
        if (!props.ableToSave && !saveButtonEl) {
            return;
        }
        const domain = props.record.data.mailing_domain;
        this.state.showSaveButton = this.props.ableToSave && domain !== "[]";
    }

    async onSaveDynamicListButtonClick() {
        const record = this.props.record;
        if (!record.resId || record.isDirty) {
            await record.save();
        }
        const mailingId = record.resId;
        const modelId = record.data.mailing_model_id.id;
        const domain = this.getDomain();
        this.actionService.doAction({
            name: "Save As a Dynamic List",
            type: "ir.actions.act_window",
            res_model: "mailing.filter",
            views: [[false, "form"]],
            target: "new",
            context: {
                form_view_ref: "mass_mailing.mailing_filter_view_form_save_new",
                default_mailing_model_id: modelId,
                default_mailing_domain: domain,
                mailing_id: mailingId,
            },
        });
    }

    updateUseExclusionList(value) {
        this.props.record.update({ use_exclusion_list: value });
    }
}

export const massMailingDomainField = {
    ...domainField,
    component: MassMailingDomainField,
    supportedOptions: [
        ...domainField.supportedOptions,
        {
            label: _t("Display the `Save as a Dynamic List` button"),
            name: "able_to_save",
            type: "boolean",
        },
    ],
    extractProps: (fieldInfo, dynamicInfo) => ({
        ...domainField.extractProps(fieldInfo, dynamicInfo),
        ableToSave: fieldInfo.options.able_to_save || false,
    }),
};

registry.category("fields").add("mass_mailing_domain", massMailingDomainField);
