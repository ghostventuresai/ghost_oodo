import { onWillStart } from "@odoo/owl";
import { Domain, InvalidDomainError } from "@web/core/domain";
import { EvaluationError } from "@web/core/py_js/py_builtin";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useRecordObserver } from "@web/model/relational_model/utils";
import { useState } from "@web/owl2/utils";
import {
    many2ManyTagsField,
    Many2ManyTagsField,
} from "@web/views/fields/many2many_tags/many2many_tags_field";

/**
 * This is a custom many2many widget, which is created to be
 * specifically used in the context of the `mailing.mailing` model,
 * that displays the total number of recipients of the selected
 * items/lists.
 *
 * **NOTE:** The added feature of this widget only works for mailing
 * models; models that have the field `_mailing_enabled = True`,
 * (expect for the `mailing.list` model). If another model is passed
 * in, the widget will behave just like the normal `many2many` widget.
 */
export class Many2ManyTagsCountField extends Many2ManyTagsField {
    static template = "mass_mailing.Many2ManyTagsCountField";

    setup() {
        super.setup();
        this.orm = useService("orm");
        this.state = useState({
            ...super.state,
            recipientsCount: 0,
            showRecipientsCount: false,
        });
        onWillStart(async () => {
            this.state.showRecipientsCount = this.props.record.data.mailing_filter_ids.count > 0;
            await this.updateRecipientsCount(this.props.record);
        });
        useRecordObserver(async (record) => {
            this.state.showRecipientsCount = this.props.record.data.mailing_filter_ids.count > 0;
            await this.updateRecipientsCount(record);
        });
    }

    async updateRecipientsCount(record) {
        const resModel = record.data.mailing_model_name;
        if (resModel && resModel != "mailing.list") {
            const domain = this.getEvaluatedDomain(record);
            if (!domain.isInvalid) {
                this.state.recipientsCount = await this.orm.silent.searchCount(resModel, domain);
            }
        }
    }

    getEvaluatedDomain(record) {
        const domainStr = record.data.mailing_domain || "[]";
        try {
            const domain = new Domain(domainStr).toList();
            return domain;
        } catch (error) {
            if (error instanceof InvalidDomainError || error instanceof EvaluationError) {
                return { isInvalid: true };
            }
            throw error;
        }
    }
}

export const many2ManyTagsCountField = {
    ...many2ManyTagsField,
    component: Many2ManyTagsCountField,
};

registry.category("fields").add("many2many_tags_count", many2ManyTagsCountField);
