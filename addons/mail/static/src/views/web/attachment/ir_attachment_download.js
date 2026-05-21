import { _t } from "@web/core/l10n/translation";
import { download } from "@web/core/network/download";
import { serializeDate } from "@web/core/l10n/dates";

const { DateTime } = luxon;

const MAX_DOWNLOAD_FILES = 20;

export const IrAttachmentDownload = (component) =>
    class extends component {
        async onDownload() {
            const root = this.model.root;
            const validAttachments = root.selection.filter(att => att.data.type === "binary");
            const invalidAttachments = root.selection.filter(att => att.data.type !== "binary");
            const notificationMessage = [];
            if (validAttachments.length > MAX_DOWNLOAD_FILES) {
                notificationMessage.push(_t("Only the first %s files will be downloaded.", MAX_DOWNLOAD_FILES));
            }
            if (invalidAttachments.length) {
                notificationMessage.push(_t("Only files type attachments will be downloaded."));
            }
            if (root.isDomainSelected) {
                notificationMessage.push(_t("Only the selected files will be downloaded."));
            }
            const data = {};
            var url = "/web/content";
            if (validAttachments.length === 1) {
                data['id'] = validAttachments[0].resId;
            } else {
                data['file_ids'] = validAttachments.slice(0, MAX_DOWNLOAD_FILES).map((r) => r.resId);
                data['zip_name'] = `attachments-${serializeDate(DateTime.now())}.zip`;
                url = "/mail/attachment/zip";
            }
            await download({data: data, url: url});
            for (const message of notificationMessage) {
                this.env.services.notification.add(message, {
                    type: "warning",
                });
            }
        }
        /**
         * @override
         */
        getStaticActionMenuItems() {
            return {
                ...super.getStaticActionMenuItems(),
                downloadAttachments: {
                    isAvailable: () => this.model.root.selection.some(a => a.data.type === "binary"),
                    sequence: 15,
                    icon: "fa fa-download",
                    description: _t("Download"),
                    callback: () => this.onDownload(),
                },
            };
        }
    };
