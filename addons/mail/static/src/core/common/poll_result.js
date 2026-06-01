import { Component, props, types } from "@odoo/owl";

import { MailPollModel } from "@mail/core/common/mail_poll_model";

export class PollResult extends Component {
    static template = "mail.PollResult";
    props = props({
        /** @type {import("models").MailPollModel} poll */
        poll: types.instanceOf(MailPollModel),
    });

    onClickViewPoll() {
        this.env.messageHighlight.highlightMessage(
            this.props.poll.start_message_id,
            this.props.poll.start_message_id.thread
        );
    }
}
