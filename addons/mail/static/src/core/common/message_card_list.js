import { useSubEnv } from "@web/owl2/utils";
import { Message } from "@mail/core/common/message";
import { Message as MessageModel } from "@mail/core/common/message_model";
import { MessageSearchState } from "@mail/core/common/message_search_hook";
import { Thread } from "@mail/core/common/thread_model";
import { useVisible } from "@mail/utils/common/hooks";

import { Component, props, types } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";

export class MessageCardList extends Component {
    static components = { Message };
    static template = "mail.MessageCardList";
    props = props({
        "emptyText?": types.string(),
        "loadMore?": types.boolean(),
        /** @type {ReturnType<typeof import("@mail/core/common/message_search_hook").useMessageSearch>} messageSearch */
        "messageSearch?": types.instanceOf(MessageSearchState),
        /** @type {import("models").Message[]} messages */
        messages: types.array(types.instanceOf(MessageModel)),
        mode: types.string(),
        "onClickJump?": types.function(),
        "onLoadMoreVisible?": types.function(),
        "showEmpty?": types.boolean(),
        /** @type {import("models").Thread} thread */
        thread: types.instanceOf(Thread),
    });

    setup() {
        super.setup();
        this.ui = useService("ui");
        this.store = useService("mail.store");
        useSubEnv({ messageCard: true });
        useVisible("load-more", (isVisible) => {
            if (isVisible) {
                this.props.onLoadMoreVisible?.();
            }
        });
    }

    /**
     * Highlight the given message and scrolls to it. In small mode, the
     * pin/search menus are closed beforewards
     *
     * @param {import('@mail/core/common/message_model').Message} message
     */
    async onClickJump(message) {
        this.props.onClickJump?.();
        if (this.ui.isSmall || this.env.inChatWindow || this.env.inMeetingView) {
            this.env.pinMenu?.close();
            this.env.searchMenu?.close();
            this.env.inMeetingView?.openChat();
        }
        // Give the time for menus to close before scrolling to the message.
        await new Promise((resolve) => setTimeout(() => requestAnimationFrame(resolve)));
        await this.env.messageHighlight?.highlightMessage(message);
    }

    onClickUnpin(message) {
        (message.channel_id || message.thread)?.messageUnpin(message);
    }

    get emptyText() {
        return this.props.emptyText ?? _t("No messages found");
    }
}
