import { CALL_GRID_LAYOUT } from "@mail/discuss/call/common/call_layout";

import { Component } from "@odoo/owl";

import { Dialog } from "@web/core/dialog/dialog";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";

/** @typedef {import("@mail/discuss/call/common/call_layout").CallLayout} CallLayout */

/**
 * @typedef {Object} LayoutOption
 * @property {CallLayout} value layout identifier.
 * @property {string} label translated display name.
 * @property {boolean} [featured] whether to flag the option as the recommended default.
 */

/**
 * "Adjust view" dialog letting the user pick the meeting grid layout, cap the number of tiles
 * and hide tiles without video. The grid layout and tile cap are persisted in user settings.
 *
 * @extends {Component<{ channel: import("models").DiscussChannel, close?: () => void }, Env>}
 */
export class AdjustViewDialog extends Component {
    static components = { Dialog };
    static props = ["channel", "close?"];
    static template = "discuss.AdjustViewDialog";

    setup() {
        super.setup();
        this.store = useService("mail.store");
        this.rtc = useService("discuss.rtc");
    }

    /** @returns {LayoutOption[]} selectable layout options, in display order. */
    get layoutOptions() {
        return [
            { value: CALL_GRID_LAYOUT.AUTO, label: _t("Auto"), featured: true },
            { value: CALL_GRID_LAYOUT.TILED, label: _t("Tiled") },
            { value: CALL_GRID_LAYOUT.SPOTLIGHT, label: _t("Spotlight") },
            { value: CALL_GRID_LAYOUT.SIDEBAR, label: _t("Sidebar") },
            { value: CALL_GRID_LAYOUT.DISCUSS, label: _t("Discuss") },
        ];
    }

    /**
     * @param {LayoutOption["value"]} value layout the row represents.
     * @returns {boolean} whether the row matches the persisted layout.
     */
    isSelected(value) {
        return this.store.settings.callLayout === value;
    }

    /**
     * @param {LayoutOption["value"]} value chosen layout; "discuss" exits fullscreen instead of
     *  being persisted.
     * @returns {void}
     */
    onSelectLayout(value) {
        if (value === CALL_GRID_LAYOUT.DISCUSS) {
            this.rtc.exitFullscreen();
            this.props.close?.();
            return;
        }
        this.store.settings.callLayout = value;
    }

    /**
     * Mirror {@link CallSettings.onChangeShowOnlyVideo}: persist the toggle and drop the spotlight of
     * sessions that have no video so a video-less participant is not left focused.
     *
     * @param {Event} ev change event of the "hide tiles without video" switch.
     * @returns {void}
     */
    onChangeShowOnlyVideo(ev) {
        const showOnlyVideo = ev.target.checked;
        this.store.settings.showOnlyVideo = Boolean(showOnlyVideo);
        if (showOnlyVideo) {
            this.store.allActiveRtcSessions
                ?.filter((rtcSession) => !rtcSession.videoStream)
                .forEach((rtcSession) => (rtcSession.channel.activeRtcSession = undefined));
        }
    }
}
