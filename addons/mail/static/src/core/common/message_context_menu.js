import { useRef } from "@web/owl2/utils";
import { Component, props, types } from "@odoo/owl";
import { useForwardRefToParent, useService } from "@web/core/utils/hooks";
import { ActionList } from "./action_list";
import { useMessageActions } from "./message_actions";
import { Dropdown } from "@web/core/dropdown/dropdown";

export class MessageContextMenu extends Component {
    static template = "mail.MessageContextMenu";
    static components = { ActionList, Dropdown };
    store = useService("mail.store");
    props = props({
        anchorRef: types.function(),
        dropdownState: types.object(),
        message: types.instanceOf(this.store["mail.message"].Class),
        "thread?": types.instanceOf(this.store["mail.thread"].Class),
    });

    setup() {
        super.setup();
        useForwardRefToParent("anchorRef");
        this.store = useService("mail.store");
        this.anchor = useRef("anchorRef");
        this.isMessageContextMenu = true;
        this.messageActions = useMessageActions({
            message: () => this.props.message,
            thread: () => this.props.thread,
        });
    }
}
