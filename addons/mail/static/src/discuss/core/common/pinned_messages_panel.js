import { MessageCardList } from "@mail/core/common/message_card_list";
import { ActionPanel } from "@mail/discuss/core/common/action_panel";
import { DiscussChannel } from "@mail/discuss/core/common/discuss_channel_model";

import { Component, onWillStart, onWillUpdateProps, props, types } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";

export class PinnedMessagesPanel extends Component {
    static components = {
        MessageCardList,
        ActionPanel,
    };
    static template = "discuss.PinnedMessagesPanel";
    props = props({
        /** @type {import("models").DiscussChannel} channel */
        channel: types.instanceOf(DiscussChannel),
        "className?": types.string(),
        "close?": types.function(),
    });

    setup() {
        super.setup();
        onWillStart(() => {
            this.props.channel.fetchPinnedMessages();
        });
        onWillUpdateProps((nextProps) => {
            if (nextProps.channel.notEq(this.props.channel)) {
                nextProps.channel.fetchPinnedMessages();
            }
        });
    }

    /**
     * Get the message to display when nothing is pinned on this channel.
     */
    get emptyText() {
        return _t("This channel doesn't have any pinned messages.");
    }
}
