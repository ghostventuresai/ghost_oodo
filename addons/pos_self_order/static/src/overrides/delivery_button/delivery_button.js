import { useEffect, useState } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { DeliveryButton } from "@point_of_sale/app/components/delivery_button/delivery_button";
import { SnoozeDialog } from "@point_of_sale/app/components/popups/product_info_popup/snooze_dialog/snooze_dialog";

patch(DeliveryButton.prototype, {
    setup() {
        super.setup();
        this.state = useState({
            countdown: "",
            activeSelfSnoozedRecord: this.selfSnoozedRecord,
        });

        useEffect(
            () => {
                // If self-service items are currently snoozed, calculate the remaining countdown time and refresh it every minute.
                if (this.state.activeSelfSnoozedRecord) {
                    [this.state.countdown, this.state.activeSelfSnoozedRecord] =
                        this.pos.updateCountdown(this.state.activeSelfSnoozedRecord);
                    const interval = setInterval(() => {
                        [this.state.countdown, this.state.activeSelfSnoozedRecord] =
                            this.pos.updateCountdown(this.state.activeSelfSnoozedRecord);
                    }, 1000);
                    return () => {
                        clearInterval(interval);
                    };
                }
            },
            () => [this.state.activeSelfSnoozedRecord]
        );
    },
    get selfSnoozedRecord() {
        return this.pos.snoozedProductTracker.state.activeSnoozes.find((s) => s.is_self_snoozed);
    },
    get ongoingSelfOrders() {
        return this.pos.models["pos.order"].filter(
            (o) => ["mobile", "kiosk"].includes(o.source) && o.state == "draft"
        ).length;
    },
    async snoozeSelfOrdering() {
        // If already snoozed, unsnooze self-order service.
        if (this.state.activeSelfSnoozedRecord) {
            this.pos.openSnoozeDialog({
                snoozedItem: this.state.activeSelfSnoozedRecord,
                onReset: () => {
                    this.state.activeSelfSnoozedRecord = undefined;
                    this.state.countdown = "";
                },
            });
            return;
        }

        // Snooze self-order service for a specific time.
        this.pos.dialog.add(SnoozeDialog, {
            name: "Self Order Services",
            onSave: async (hours) => {
                const snoozePayload = this.pos.prepareSnoozePayload(undefined, hours, {
                    isSelfSnoozed: true,
                });
                this.state.activeSelfSnoozedRecord = (
                    await this.pos.data.create("pos.snooze", [snoozePayload])
                )[0];
                await this.pos.data.call("pos.config", "update_self_order", [this.pos.config.id]);
            },
        });
    },
});
