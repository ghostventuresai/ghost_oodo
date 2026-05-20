import { patch } from "@web/core/utils/patch";
import { BomOverviewExtraBlock } from "@mrp/components/bom_overview_extra_block/mrp_bom_overview_extra_block";

patch(BomOverviewExtraBlock, {
    props: {
        ...BomOverviewExtraBlock.props,
        hasSubcontractCol: { type: Boolean, optional: true },
    },
});

patch(BomOverviewExtraBlock.prototype, {
    get hasSubcontractCol() {
        return this.props.hasSubcontractCol ?? false;
    },
});
