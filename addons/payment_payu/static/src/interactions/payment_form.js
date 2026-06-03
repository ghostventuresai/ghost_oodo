/* global bolt */

import { loadJS } from "@web/core/assets";
import { patch } from "@web/core/utils/patch";

import { PaymentForm } from "@payment/interactions/payment_form";

patch(PaymentForm.prototype, {
    // #=== DOM MANIPULATION ===#

    /**
     * Prepare the inline form of PayU for direct payment.
     *
     * @override method from payment.payment_form
     * @private
     * @param {number} providerId - The id of the selected payment option's provider.
     * @param {string} providerCode - The code of the selected payment option's provider.
     * @param {number} paymentOptionId - The id of the selected payment option
     * @param {string} paymentMethodCode - The code of the selected payment method, if any.
     * @param {string} flow - The online payment flow of the selected payment option
     * @return {void}
     */
    async _prepareInlineForm(providerId, providerCode, paymentOptionId, paymentMethodCode, flow) {
        if (providerCode !== "payu") {
            await super._prepareInlineForm(...arguments);
            return;
        }

        // Overwrite the flow of the selected payment method.
        this._setPaymentFlow("direct");
    },

    /**
     * Process PayU's implementation of the direct payment flow.
     *
     * @override method from payment.payment_form
     * @private
     * @param {string} providerCode - The code of the selected payment option's provider.
     * @param {number} paymentOptionId - The id of the selected payment option.
     * @param {string} paymentMethodCode - The code of the selected payment method, if any.
     * @param {object} processingValues - The processing values of the transaction.
     * @return {void}
     */
    async _processDirectFlow(providerCode, paymentOptionId, paymentMethodCode, processingValues) {
        if (providerCode !== "payu") {
            super._processDirectFlow(...arguments);
            return;
        }

        const radio = document.querySelector('input[name="o_payment_radio"]:checked');
        const providerState = this._getProviderState(radio);
        const sdkUrl =
            providerState === "enabled"
                ? "https://jssdk.payu.in/bolt/bolt.min.js"
                : "https://jssdk-uat.payu.in/bolt/bolt.min.js";

        await loadJS(sdkUrl);

        const handlers = {
            responseHandler: (BOLT) => {
                if (BOLT.response.txnStatus === "SUCCESS") {
                    window.location = "/payment/status";
                } else {
                    window.reload();
                }
            },
            catchException: (BOLT) => {
                console.error("Exception:", BOLT);
                this._displayErrorDialog("Error processing payment:", BOLT.message);
            },
        };

        const { payload } = processingValues;

        try {
            debugger;
            bolt.launch(payload, handlers);
            debugger;
        } catch (error) {
            console.error(error);
            this._displayErrorDialog("PayU Error:", error.message);
        }
    },
});
