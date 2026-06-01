import { Component, props, types } from "@odoo/owl";

import { Thread } from "@mail/core/common/thread_model";

export class Priority extends Component {
    static template = "mail.Priority";
    props = props({
        /** @type {import("models").Thread} thread */
        thread: types.instanceOf(Thread),
    });

    get priorityDefinition() {
        return Object.fromEntries(this.props.thread.priority_definition);
    }

    get maxStar() {
        return Math.max(...Object.keys(this.priorityDefinition).map(Number));
    }

    get priority() {
        return Number(this.props.thread.priority);
    }

    get label() {
        return this.priorityDefinition[this.priority];
    }
}
