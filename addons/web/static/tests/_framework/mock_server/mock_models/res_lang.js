import { ServerModel } from "../mock_model";
import * as fields from "../mock_fields";

export class ResLang extends ServerModel {
    _name = "res.lang";

    create_uid = fields.Many2one({ relation: "res.user" });

    _records = [
        {
            id: 1,
            name: "English",
            code: "en_US",
        },
        {
            id: 2,
            name: "Français",
            code: "fr_BE",
        },
        {
            id: 3,
            name: "Español",
            code: "es_ES",
        },
    ];
}
