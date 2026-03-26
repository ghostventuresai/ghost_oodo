import { accountTaxHelpers } from "@account/helpers/account_tax";

export function removeAllServiceFeeLines(order) {
    for (const line of order.serviceFeeLines) {
        line.delete();
    }
}

/**
 * Compute and apply the service fee line on an order.
 *
 * This is shared between pos_store (event-listener driven) and
 * self_order_service (useLayoutEffect driven) so that the business logic
 * lives in one place.
 *
 * @param {import("@point_of_sale/app/models/pos_order").PosOrder} order
 * @param {Object} models  – the models registry (data.models)
 */
export function updateServiceFee(order, models) {
    if (order?.state !== "draft") {
        return;
    }

    if (!order?.preset_id?.service_fee) {
        removeAllServiceFeeLines(order);
        return;
    }

    const preset = order.preset_id;
    const serviceFeeProduct = preset?.service_fee_product_id;

    const lines = order.getOrderlines();
    const serviceFeeApplicableLines = lines.filter((line) => line.isServiceFeeApplicable());

    if (serviceFeeApplicableLines.length === 0) {
        removeAllServiceFeeLines(order);
        return;
    }

    const baseLines = serviceFeeApplicableLines.map((line) =>
        accountTaxHelpers.prepare_base_line_for_taxes_computation(
            line,
            line.prepareBaseLineForTaxesComputationExtraValues()
        )
    );

    let priceUnit;
    if (preset.service_fee_type === "percent") {
        if (preset.service_fee_based_on === "pre_discount") {
            baseLines.forEach((line) => {
                line.discount = 0;
            });
        }
        accountTaxHelpers.add_tax_details_in_base_lines(baseLines, order.company_id);
        accountTaxHelpers.round_base_lines_tax_details(baseLines, order.company_id);
        const amount = preset.service_fee_amount * 100;
        const serviceFeeBaseLines = accountTaxHelpers.reduce_base_lines_to_target_amount(
            baseLines,
            order.company_id,
            preset.service_fee_type,
            amount,
            {
                grouping_function: (base_line) => ({
                    grouping_key: { product_id: serviceFeeProduct },
                    raw_grouping_key: { product_id: serviceFeeProduct.id },
                }),
            }
        );

        if (serviceFeeBaseLines.length === 0) {
            removeAllServiceFeeLines(order);
            return;
        }
        priceUnit = serviceFeeBaseLines.reduce((sum, line) => sum + line.price_unit, 0);
    } else {
        priceUnit = preset.service_fee_amount;
    }

    const existingLine = order.lines.find((l) => l.product_id?.id === serviceFeeProduct?.id);
    if (existingLine) {
        if (order.serviceFeeLines.length > 1) {
            for (const line of order.serviceFeeLines) {
                if (line.id !== existingLine.id) {
                    line.delete();
                }
            }
        }
        existingLine.setUnitPrice(priceUnit);
    } else {
        removeAllServiceFeeLines(order);
        models["pos.order.line"].create({
            order_id: order,
            product_id: serviceFeeProduct,
            price_unit: priceUnit,
            tax_ids: serviceFeeProduct.product_tmpl_id.taxes_id.map((tax) => ["link", tax]),
            product_tmpl_id: serviceFeeProduct.product_tmpl_id,
            qty: 1,
            price_type: "manual",
            // course_id is only available when pos_restaurant is installed
            course_id: order.hasCourses?.() ? order.getLastCourse() : undefined,
        });
    }
}
