import { patch } from "@web/core/utils/patch";
import { AdditionalIdentifiersButton } from "@account/components/additional_identifiers/additional_identifiers";

patch(AdditionalIdentifiersButton.prototype, {
    get identifiersInDropdown() {
        const typesInUse = Object.keys(this.state.identifiers);

        const hasSaudiIdentifier = typesInUse.some((identifier) => identifier.startsWith("SA_"));

        return Object.entries(this.state.metadata)
            .filter(([identifierType]) => {
                if (typesInUse.includes(identifierType)) {
                    return false;
                }
                if (hasSaudiIdentifier && identifierType.startsWith("SA_")) {
                    return false;
                }
                return true;
            })
            .map(([k, v]) => ({
                identifierType: k,
                label: v.label || k,
                help: v.help || "",
                sequence: v.sequence || 100,
            }))
            .sort((a, b) => a.sequence - b.sequence);
    },
});
