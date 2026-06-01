import { LinkPreview } from "@mail/core/common/link_preview";
import { MessageLinkPreview } from "@mail/core/common/message_link_preview_model";

import { Component, props, types } from "@odoo/owl";

export class MessageLinkPreviewList extends Component {
    static components = { LinkPreview };
    static template = "mail.MessageLinkPreviewList";
    props = props({
        /** @type {import("models").MessageLinkPreview[]} messageLinkPreviews */
        messageLinkPreviews: types.array(types.instanceOf(MessageLinkPreview)),
    });
}
