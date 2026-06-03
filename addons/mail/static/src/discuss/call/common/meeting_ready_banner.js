import { openChannelInvitationDialog } from "@mail/discuss/core/common/channel_invitation";

import { Component, signal, types as t } from "@odoo/owl";

import { useService } from "@web/core/utils/hooks";

/**
 * Bottom-left "Your Meeting is Ready" banner shown while the current user is alone in the
 * call. It surfaces the permanent share link and a shortcut to invite people, and hides itself
 * once another participant joins or when the user dismisses it.
 *
 * @extends {Component<{}, Env>}
 */
export class MeetingReadyBanner extends Component {
    static template = "discuss.MeetingReadyBanner";
    static props = {};

    /** @type {import("@odoo/owl").Signal<boolean>} whether the user manually dismissed the banner. */
    dismissed = signal(false, { type: t.boolean() });

    setup() {
        super.setup();
        this.store = useService("mail.store");
        this.rtc = useService("discuss.rtc");
    }

    /** @returns {import("models").DiscussChannel|undefined} channel hosting the call. */
    get channel() {
        return this.store.rtc.channel;
    }

    /** @returns {boolean} whether the banner should be visible. */
    get show() {
        return Boolean(
            this.channel &&
                !this.rtc.isPipMode &&
                !this.dismissed() &&
                this.channel.rtc_session_ids.length <= 1
        );
    }

    /** @returns {void} */
    onClickAddOthers() {
        openChannelInvitationDialog(this.env, this.channel);
    }

    /** @returns {void} */
    onClickClose() {
        this.dismissed.set(true);
    }

    /** @returns {void} */
    onClickCopy() {
        this.channel.copyInvitationLink();
    }
}
