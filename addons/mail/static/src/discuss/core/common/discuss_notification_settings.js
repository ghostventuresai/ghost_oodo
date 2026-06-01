import { _t } from "@web/core/l10n/translation";
import { useState } from "@web/owl2/utils";
import { Component } from "@odoo/owl";
import { isAndroidApp, isIosApp } from "@web/core/browser/feature_detection";
import { useService } from "@web/core/utils/hooks";

export class DiscussNotificationSettings extends Component {
    static props = {};
    static template = "mail.DiscussNotificationSettings";

    setup() {
        this.store = useService("mail.store");
        this.state = useState({
            selectedDuration: false,
        });
    }

    onChangeMessageSound() {
        this.store.settings.messageSound = !this.store.settings.messageSound;
    }

    get PUSHNOTIFS() {
        return [
            {
                label: "channel_push",
                name: _t("Channels"),
                value: this.store.settings.channel_push,
            },
            {
                label: "chat_push",
                name: _t("Direct Messages"),
                value: this.store.settings.chat_push,
            },
            {
                label: "inbox_push",
                name: _t("Inbox"),
                value: this.store.settings.inbox_push,
            },
        ];
    }

    get canSendPushNotification() {
        return window.Notification?.permission === "granted" || isIosApp() || isAndroidApp();
    }
}
