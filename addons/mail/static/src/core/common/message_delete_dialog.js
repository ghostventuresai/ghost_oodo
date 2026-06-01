import { Message } from "@mail/core/common/message_model";
import { Component, props, types } from "@odoo/owl";

import { Dialog } from "@web/core/dialog/dialog";
import { discussComponentRegistry } from "./discuss_component_registry";

export class MessageDeleteDialog extends Component {
    static components = { Dialog };
    static template = "mail.MessageDeleteDialog";
    props = props({
        close: types.function(),
        /** @type {import("models").Message} message */
        message: types.instanceOf(Message),
        onConfirm: types.function(),
    });

    get messageComponent() {
        return discussComponentRegistry.get("Message");
    }

    onClickConfirm() {
        this.props.onConfirm();
        this.props.close();
    }
}

discussComponentRegistry.add("MessageDeleteDialog", MessageDeleteDialog);
