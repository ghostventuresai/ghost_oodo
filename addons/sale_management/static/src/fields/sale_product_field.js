import { serializeDateTime, today } from "@web/core/l10n/dates";
import { ProductConfiguratorDialog } from "@sale/js/product_configurator_dialog/product_configurator_dialog";
import { applyProduct, SaleOrderLineProductField } from '@sale/js/sale_product_field';
import { patch } from '@web/core/utils/patch';

patch(SaleOrderLineProductField.prototype, {
    _getAdditionalDialogProps() {
        const props = super._getAdditionalDialogProps();
        const isOptionalLine = this.env.shouldCollapse?.(this.props.record, 'is_optional');
        props.options = {
            showQuantity: !isOptionalLine,
            showPrice: !isOptionalLine,
        };
        return props;
    },

    _prepareNewLineData(line, product) {
        const data = super._prepareNewLineData(line, product);
        if (this.env.shouldCollapse?.(line, 'is_optional')) {
            data.quantity = 0;
        }
        return data;
    },

    async _openProductConfigurator(edit = false, selectedComboItems = []) {
        if (this.props.record.resModel !== 'sale.order.template.line') {
            return super._openProductConfigurator(edit, selectedComboItems);
        }

        const templateRecord = this.props.record.model.root;
        const templateLine = this.props.record.data;
        const ptavIds = this._getVariantPtavIds(templateLine);
        let customPtavs = [];

        if (edit) {
            ptavIds.push(...this._getNoVariantPtavIds(templateLine));
            customPtavs = await this._getCustomPtavs(templateLine);
        }

        this.dialog.add(ProductConfiguratorDialog, {
            productTemplateId: templateLine.product_template_id.id,
            ptavIds: ptavIds,
            customPtavs: customPtavs,
            quantity: templateLine.product_uom_qty,
            productUOMId: templateLine.product_uom_id && templateLine.product_uom_id.id,
            companyId: templateRecord.data.company_id && templateRecord.data.company_id.id,
            currencyId: templateLine.currency_id && templateLine.currency_id.id,
            soDate: serializeDateTime(today()),
            selectedComboItems: selectedComboItems,
            edit: edit,
            save: async (mainProduct, optionalProducts) => {
                const linesList = templateRecord.data.sale_order_template_line_ids;
                const proms = !selectedComboItems.length
                    ? [applyProduct(this.props.record, mainProduct)]
                    : [];

                for (const [i, product] of optionalProducts.entries()) {
                    const index =
                        linesList.records.indexOf(this.props.record)
                        + selectedComboItems.length
                        + i;
                    const line = await linesList.addNewRecordAtIndex(index, { mode: 'readonly' });
                    const productData = this._prepareNewLineData(line, product);
                    proms.push(applyProduct(line, productData));
                }

                await Promise.all(proms);
                this._onProductUpdate();
            },
            discard: () => {
                if (!selectedComboItems.length) {
                    templateRecord.data.sale_order_template_line_ids.delete(this.props.record);
                }
            },
        });
    },
});
