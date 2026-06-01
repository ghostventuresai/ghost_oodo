import { Component, props, types } from "@odoo/owl";
import { MessageCardList } from "./message_card_list";
import { MessageSearchState } from "@mail/core/common/message_search_hook";
import { Thread } from "@mail/core/common/thread_model";
import { _t } from "@web/core/l10n/translation";

export class SearchMessageResult extends Component {
    static template = "mail.SearchMessageResult";
    static components = { MessageCardList };
    props = props({
        /** @type {ReturnType<typeof import("@mail/core/common/message_search_hook").useMessageSearch>} messageSearch */
        messageSearch: types.instanceOf(MessageSearchState),
        "onClickJump?": types.function(),
        /** @type {import("models").Thread} thread */
        thread: types.instanceOf(Thread),
    });

    get MESSAGE_FOUND() {
        if (this.props.messageSearch.messages.length === 0) {
            return false;
        }
        if (this.props.messageSearch.count === 1) {
            return _t("1 message found");
        }
        return _t("%s messages found", this.props.messageSearch.count);
    }

    onLoadMoreVisible() {
        const msgs = this.props.messageSearch.messages;
        if (!msgs?.length) {
            return;
        }
        this.props.messageSearch.loadMore(Math.min(...msgs.map((m) => m.id)));
    }
}
