import { useState } from "@web/owl2/utils";
import { Component, props, types } from "@odoo/owl";

import { KeepLast } from "@web/core/utils/concurrency";
import { memoize } from "@web/core/utils/functions";

/**
 * @typedef {Object} Props
 * @property {string} src
 * @property {string} [alt]
 * @property {string} [class]
 * @property {string} [loading]
 * @property {((event: Event) => void)} [onLoad]
 * @property {((event: Event) => void)} [onClick]
 * @property {boolean} [paused]
 * @property {string} [style]
 * @extends {Component<Props, Env>}
 */
export class Gif extends Component {
    static template = "mail.Gif";
    static components = {};
    props = props({
        "alt?": types.string(),
        "class?": types.string(),
        "loading?": types.string(),
        "onClick?": types.function(),
        "onLoad?": types.function(),
        "paused?": types.boolean(),
        src: types.string(),
        "style?": types.string(),
    });

    generateGifSnapshot = memoize((src) => {
        const { promise: gifSnapshotPromise, resolve: resolveGifSnapshot } =
            Promise.withResolvers();
        const image = document.createElement("img");
        if (new URL(src).origin !== location.origin) {
            image.crossOrigin = "anonymous";
        }
        image.src = src;
        image.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = image.width;
            canvas.height = image.height;
            canvas.getContext("2d").drawImage(image, 0, 0, image.width, image.height);
            resolveGifSnapshot(canvas.toDataURL("image/gif"));
        };
        return gifSnapshotPromise;
    });

    setup() {
        this.state = useState({ snapshot: null });
        this.keepLast = new KeepLast();
    }

    onLoad() {
        this.props.onLoad?.(...arguments);
        this.keepLast
            .add(this.generateGifSnapshot(this.props.src))
            .then((snapshot) => (this.state.snapshot = snapshot));
    }
}
