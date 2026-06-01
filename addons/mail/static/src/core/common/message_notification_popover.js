import { Component, props, types } from "@odoo/owl";
import { Message } from "@mail/core/common/message_model";

export class MessageNotificationPopover extends Component {
    static template = "mail.MessageNotificationPopover";
    props = props({
        "close?": types.function(),
        /** @type {import("models").Message} message */
        message: types.instanceOf(Message),
    });
}
