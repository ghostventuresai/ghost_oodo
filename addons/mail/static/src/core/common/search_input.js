import { useLayoutEffect, useState } from "@web/owl2/utils";
import { SearchState } from "@mail/utils/common/hooks";
import { Component, props, types } from "@odoo/owl";
import { useAutofocus, useForwardRefToParent } from "@web/core/utils/hooks";

let nextId = 0;

/**
 * Standard search input UI for Discuss: icon prefix that swaps to a spinner
 * while {@link useSearch} is loading, with an optional trailing slot for
 * action buttons (e.g. Invite, Create).
 *
 * The `search` state must be owned by the parent — call `useSearch(...)` in
 * the parent's setup and pass the result here. SearchInput intentionally does
 * not own the hook so parents can read `searchTerm`/`results`/`loading` from
 * their own JS (filters, getters, callbacks) without a forwarding indirection.
 *
 */
export class SearchInput extends Component {
    static template = "mail.SearchInput";
    props = props(
        {
            "accesskey?": types.string(),
            /** @type {boolean | Parameters<typeof useAutofocus>[0]} autofocus */
            "autofocus?": types.or([types.boolean(), types.object()]),
            "classNames?": types.string(),
            /** @type {import("@web/core/utils/hooks").Ref} inputRef */
            "inputRef?": types.function(),
            "loadingDelay?": types.number(),
            "onClear?": types.function(),
            "onKeydown?": types.function(),
            "placeholder?": types.string(),
            /** @type {ReturnType<typeof import("@mail/utils/common/hooks").useSearch>} search */
            search: types.instanceOf(SearchState),
        },
        { autofocus: false, loadingDelay: 200 }
    );

    setup() {
        super.setup();
        this.uniqueId = `mail.SearchInput.${nextId++}`;
        this.spinner = useState({ visible: false });
        useLayoutEffect(
            () => {
                if (!this.props.search.loading) {
                    this.spinner.visible = false;
                    return;
                }
                const timer = setTimeout(
                    () => (this.spinner.visible = true),
                    this.props.loadingDelay
                );
                return () => clearTimeout(timer);
            },
            () => [this.props.search.loading]
        );
        this.inputRef = useForwardRefToParent("inputRef");
        if (this.props.autofocus) {
            const opts = typeof this.props.autofocus === "object" ? this.props.autofocus : {};
            useAutofocus({ ...opts, refName: "inputRef" });
        }
    }
}
