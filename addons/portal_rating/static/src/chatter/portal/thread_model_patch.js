import { Thread } from "@mail/core/common/thread_model";

import { patch } from "@web/core/utils/patch";

patch(Thread.prototype, {
    setup() {
        super.setup();
        this.selectedRating = false;
    },

    getFetchParams() {
        const params = super.getFetchParams(...arguments);
        if (this.store.isRatingChatter) {
            params["rating_include"] = true;
            if (this.store.isReviewChatter && this.selectedRating) {
                params["rating_value"] = this.selectedRating;
            }
        }
        return params;
    },

    async fetchMoreMessages() {
        if (this.store.isReviewChatter) {
            return;
        }
        return super.fetchMoreMessages(...arguments);
    },

    async loadAround() {
        if (this.store.isReviewChatter) {
            return;
        }
        return super.loadAround(...arguments);
    },

    async _loadOlderReviews() {
        const limit = this.store.FETCH_LIMIT;
        const before = this.messages.find((m) => Number.isInteger(m.id))?.id;
        const fetched = await this._withBumpedFetchLimit(() =>
            super.fetchMessages({ fetchParams: { before } })
        );
        const hasMore = fetched.length > limit;
        this.loadOlder = hasMore;
        const toAdd = hasMore ? fetched.slice(1) : fetched;
        this.messages = [...toAdd, ...this.messages];
    },

    async fetchNewMessages(options = {}) {
        if (!this.store.isReviewChatter) {
            return super.fetchNewMessages(...arguments);
        }
        const limit = this.store.FETCH_LIMIT;
        await this._withBumpedFetchLimit(() => super.fetchNewMessages(options));
        const hasMore = this.messages.length > limit;
        this.loadOlder = hasMore;
        if (hasMore) {
            this.messages = this.messages.slice(-limit);
        }
    },

    async fetchMessages(options = {}) {
        if (!this.store.isReviewChatter || this._reviewFetchBumped) {
            return super.fetchMessages(...arguments);
        }
        return this._withBumpedFetchLimit(() => super.fetchMessages(options));
    },

    async _withBumpedFetchLimit(fn) {
        const origLimit = this.store.FETCH_LIMIT;
        this._reviewFetchBumped = true;
        this.store.FETCH_LIMIT = origLimit + 1;
        try {
            return await fn();
        } finally {
            this._reviewFetchBumped = false;
            this.store.FETCH_LIMIT = origLimit;
        }
    },
});
