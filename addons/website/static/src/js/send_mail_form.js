import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";

/**
 * Return the default recipient email used when a form has no explicit recipient.
 * Prefer the current website company's email, then fallback to the current user's email.
 *
 * @returns {Promise<string>}
 */
export async function getDefaultEmailTo({ services }) {
    const companyId = services.website?.currentWebsite?.company_id;
    let defaultEmailTo = "";
    if (companyId) {
        const companies = await services.orm.cache().read("res.company", [companyId], ["email"]);
        defaultEmailTo = companies[0].email;
    }
    if (!defaultEmailTo && user.userId) {
        const users = await services.orm.cache().read("res.users", [user.userId], ["email"]);
        defaultEmailTo = users[0].email;
    }
    return defaultEmailTo || "";
}

registry.category("website.form_editor_actions").add("send_mail", {
    formFields: [
        {
            type: "char",
            custom: true,
            required: true,
            fillWith: "name",
            name: "name",
            string: _t("Your Name"),
        },
        {
            type: "tel",
            custom: true,
            fillWith: "phone",
            name: "phone",
            string: _t("Phone Number"),
        },
        {
            type: "email",
            modelRequired: true,
            fillWith: "email",
            name: "email_from",
            string: _t("Your Email"),
        },
        {
            type: "char",
            custom: true,
            fillWith: "parent_name",
            name: "company",
            string: _t("Your Company"),
        },
        {
            type: "char",
            modelRequired: true,
            name: "subject",
            string: _t("Subject"),
        },
        {
            type: "text",
            custom: true,
            required: true,
            name: "description",
            string: _t("Your Question"),
        },
    ],
    fields: [
        {
            name: "email_to",
            type: "char",
            required: true,
            string: _t("Recipient Emails"),
            getDefaultValue: getDefaultEmailTo,
            help: _t("Add multiple emails separated by commas"),
        },
    ],
});
