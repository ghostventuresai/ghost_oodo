import { kanbanView } from "@web/views/kanban/kanban_view";
import { registry } from "@web/core/registry";
import { IrAttachmentDownload } from "@mail/views/web/attachment/ir_attachment_download";
import { KanbanController } from "@web/views/kanban/kanban_controller";


class IrAttachmentKanbanController extends IrAttachmentDownload(KanbanController) {}

export const irAttachmentKanbanView = {
    ...kanbanView,
    Controller: IrAttachmentKanbanController,
};

registry.category("views").add("ir_attachment_kanban", irAttachmentKanbanView);
