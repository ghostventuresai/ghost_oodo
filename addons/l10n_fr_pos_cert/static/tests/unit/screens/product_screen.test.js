import { test, expect } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

test("remove old unit price from discount orderline", async () => {
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);

    const discountProduct = store.models["product.template"].get(5);
    store.config.discount_product_id = discountProduct;

    await store.addLineToOrder(
        { product_tmpl_id: store.models["product.template"].get(1), price: 40 },
        order
    );
    const manualLine = order.lines[order.lines.length - 1];
    manualLine.price_type = "manual";

    await store.addLineToOrder({ product_tmpl_id: discountProduct }, order);
    const discountLine = order.lines.find((l) => l.product_id.id === discountProduct.id);

    const showOldPrice = (line) =>
        line.price_type === "manual" &&
        (!store.config.discount_product_id ||
            line.product_id.id !== store.config.discount_product_id.id);

    expect(showOldPrice(manualLine)).toBe(true);
    expect(showOldPrice(discountLine)).toBe(false);
});
