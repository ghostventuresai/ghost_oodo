import { listView } from "@web/views/list/list_view";
import { registry } from "@web/core/registry";
import { IrAttachmentDownload } from "@mail/views/web/attachment/ir_attachment_download";
import { ListController } from "@web/views/list/list_controller";


class IrAttachmentListController extends IrAttachmentDownload(ListController) {}

export const irAttachmentListView = {
    ...listView,
    Controller: IrAttachmentListController,
};

registry.category("views").add("ir_attachment_list", irAttachmentListView);
