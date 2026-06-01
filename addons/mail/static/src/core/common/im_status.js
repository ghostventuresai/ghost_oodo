import { Component, props, types } from "@odoo/owl";
import { ChannelMember } from "@mail/discuss/core/common/channel_member_model";
import { MailGuest } from "@mail/core/common/mail_guest_model";
import { ResPartner } from "@mail/core/common/res_partner_model";
import { ResUsers } from "@mail/core/common/res_users_model";
import { Typing } from "@mail/discuss/typing/common/typing";
import { attClassObjectToString } from "@mail/utils/common/format";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";

export const imStatusDataRegistry = registry.category("mail.im_status_data");

imStatusDataRegistry.add(
    "mail",
    {
        condition: () => true,
        icon: {
            online: "fa fa-circle",
            away: "fa fa-adjust",
            busy: "fa fa-minus-circle",
            offline: "fa fa-circle-o",
            default: "fa fa-question-circle",
        },
        title: {
            online: _t("User is online"),
            away: _t("User is idle"),
            busy: _t("User is busy"),
            offline: _t("User is offline"),
            default: _t("No IM status available"),
        },
    },
    { sequence: 100 }
);

imStatusDataRegistry.add(
    "bot",
    {
        condition: ({ persona }) => persona?.isBot,
        icon: "fa fa-heart o-xsmaller o-pt-0_5",
        title: _t("User is a bot"),
    },
    { sequence: 90 }
);

export class ImStatus extends Component {
    static template = "mail.ImStatus";
    static components = { Typing };
    props = props(
        {
            "className?": types.string(),
            /** @type {import("models").ChannelMember} member */
            "member?": types.instanceOf(ChannelMember),
            /** @type {import("models").ResPartner|import("models").MailGuest} persona */
            "persona?": types.or([types.instanceOf(ResPartner), types.instanceOf(MailGuest)]),
            "size?": types.string(),
            "style?": types.string(),
            "typing?": types.boolean(),
            /** @type {import("models").ResUsers} user */
            "user?": types.instanceOf(ResUsers),
        },
        { className: "", size: "lg", style: "", typing: true }
    );

    setup() {
        super.setup();
        this.attClassObjectToString = attClassObjectToString;
    }

    get persona() {
        return this.props.user?.partner_id || this.props.persona || this.props.member?.persona;
    }

    get showTypingIndicator() {
        return this.props.typing && this.props.member?.isTypingUi;
    }

    get class() {
        return attClassObjectToString({
            [`o-mail-ImStatus d-flex ${this.colorClass} ${this.props.className}`]: true,
            "o-fs-small": !this.persona?.isBot,
            [`rounded-circle bg-transparent ${this.icon}`]: !this.showTypingIndicator,
            "rounded-pill": this.showTypingIndicator,
        });
    }

    get activeImStatusData() {
        return imStatusDataRegistry
            .getAll()
            .find((r) =>
                r.condition({ member: this.props.member, persona: this.persona, user: this.user })
            );
    }

    get icon() {
        const data = this.activeImStatusData;
        return data.icon[this.persona.imStatusUI] || data.icon.default || data.icon;
    }

    get title() {
        const data = this.activeImStatusData;
        return data.title[this.persona.imStatusUI] || data.title.default || data.title;
    }

    get colorClass() {
        switch (this.persona.imStatusUI) {
            case "bot":
            case "online":
                return "text-success";
            case "away":
                return "o-yellow";
            case "busy":
                return "text-danger";
            case "offline":
                return "text-700 opacity-75";
            default:
                return "opacity-75";
        }
    }

    get user() {
        return this.props.user || this.persona?.main_user_id;
    }
}
