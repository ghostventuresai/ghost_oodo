import { TabHeader, TabPanel, Tabs } from "@mail/core/common/tabs";
import { MailPollModel } from "@mail/core/common/mail_poll_model";
import { attClassObjectToString } from "@mail/utils/common/format";
import { onExternalClick } from "@mail/utils/common/hooks";

import { Component, props, types } from "@odoo/owl";

import { Dialog } from "@web/core/dialog/dialog";
import { useChildRef, useService } from "@web/core/utils/hooks";

export class PollVotesPanel extends Component {
    static components = { Dialog, Tabs, TabHeader, TabPanel };
    static template = "mail.PollVotesPanel";
    props = props({
        "close?": types.function(),
        /** @type {import("models").MailPollModel} poll */
        poll: types.instanceOf(MailPollModel),
    });

    setup() {
        super.setup(...arguments);
        this.store = useService("mail.store");
        this.ui = useService("ui");
        this.tabsRef = useChildRef();
        onExternalClick(this.tabsRef, (ev) => {
            if (ev.target && !ev.target.closest(".modal-header")) {
                this.props.close?.();
            }
        });
    }

    /** @param {import("models").MailPollOptionModel} option */
    onTabPanelVisible(option) {
        option.fetchPollVotesCached.fetch();
    }

    get contentClass() {
        return attClassObjectToString({
            "h-50 d-flex": true,
            "position-absolute top-100 start-0": this.store.useMobileView,
        });
    }
}
