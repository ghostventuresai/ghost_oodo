import { MessageCardList } from "@mail/core/common/message_card_list";
import { ActionPanel } from "@mail/discuss/core/common/action_panel";

import { Component, props, types, useEffect } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";

/**
 * @typedef {Object} Props
 * @property {import("@mail/core/common/thread_model").Thread} thread
 * @property {string} [className]
 * @extends {Component<Props, Env>}
 */
export class PinnedMessagesPanel extends Component {
    static components = {
        MessageCardList,
        ActionPanel,
    };
    static template = "discuss.PinnedMessagesPanel";

    props = props({
        "close?": types.function(),
        channel: types.object(),
        "className?": types.string(),
    });
    setup() {
        super.setup();
        useEffect(() => this.props.channel.fetchPinnedMessages());
    }

    /**
     * Get the message to display when nothing is pinned on this channel.
     */
    get emptyText() {
        return _t("This channel doesn't have any pinned messages.");
    }
}
