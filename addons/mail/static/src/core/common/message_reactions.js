import { useRef } from "@web/owl2/utils";
import { Component, props, types } from "@odoo/owl";
import { Message } from "@mail/core/common/message_model";

import { useMessageActions } from "@mail/core/common/message_actions";
import { MessageReactionList } from "@mail/core/common/message_reaction_list";
import { QuickReactionMenu } from "@mail/core/common/quick_reaction_menu";
import { useService } from "@web/core/utils/hooks";
import { useEmojiPicker } from "@web/core/emoji_picker/emoji_picker";
import { isMobileOS } from "@web/core/browser/feature_detection";

export class MessageReactions extends Component {
    static template = "mail.MessageReactions";
    static components = { MessageReactionList, QuickReactionMenu };
    props = props({
        /** @type {import("models").Message} message */
        message: types.instanceOf(Message),
        openReactionMenu: types.function(),
    });

    setup() {
        super.setup();
        this.store = useService("mail.store");
        this.ui = useService("ui");
        this.addRef = useRef("add");
        this.isMobileOS = isMobileOS();
        this.messageActions = useMessageActions({ message: () => this.props.message });
        this.emojiPicker = useEmojiPicker(this.addRef, {
            onSelect: (emoji) => {
                const reaction = this.props.message.reactions.find(
                    ({ content, personas }) =>
                        content === emoji && this.props.message.effectiveSelf.in(personas)
                );
                if (!reaction) {
                    this.props.message.react(emoji);
                }
            },
        });
    }
}
