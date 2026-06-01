import { Component, props, types } from "@odoo/owl";
import { Country } from "@mail/core/common/country_model";

export class CountryFlag extends Component {
    static template = "mail.CountryFlag";
    props = props({
        "class?": types.string(),
        /** @type {import("models").Country} country */
        country: types.instanceOf(Country),
    });
}
