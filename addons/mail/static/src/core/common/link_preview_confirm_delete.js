import { useSubEnv } from "@web/owl2/utils";
import { MessageLinkPreview } from "@mail/core/common/message_link_preview_model";
import { Component, props, types } from "@odoo/owl";

import { Dialog } from "@web/core/dialog/dialog";
import { useService } from "@web/core/utils/hooks";

export class LinkPreviewConfirmDelete extends Component {
    static components = { Dialog };
    static template = "mail.LinkPreviewConfirmDelete";
    props = props({
        close: types.function(),
        /** @type {typeof import("@mail/core/common/link_preview").LinkPreview} LinkPreview */
        LinkPreview: types.function(),
        /** @type {import("models").MessageLinkPreview} messageLinkPreview */
        messageLinkPreview: types.instanceOf(MessageLinkPreview),
    });

    setup() {
        super.setup();
        this.store = useService("mail.store");
        useSubEnv({ inLinkPreviewConfirmDelete: true });
    }

    onClickOk() {
        this.props.messageLinkPreview.hide();
        this.props.close();
    }

    onClickDeleteAll() {
        this.props.messageLinkPreview.message_id.hideAllLinkPreviews();
        this.props.close();
    }

    onClickCancel() {
        this.props.close();
    }
}
