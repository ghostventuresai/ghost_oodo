from odoo.tools import xml_translate, SQL
from odoo.tests.common import tagged, HttpCase


@tagged("-at_install", "post_install")
class TestTranslation(HttpCase):

    @property
    def backend_url(self):
        return f"/odoo/{self.main_record._name}/{self.main_record.id}"

    def _fetch_raw_values(self, record, fields):
        fields = ", ".join(SQL.identifier(f) for f in fields)
        table = SQL.identifier(record._table)
        q = f"select {fields} from {table} where id = %(id)s"
        self.env.cr.execute(q, id=record.id)
        return self.env.cr.fetchone()

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.Model = cls.env["translatable.cases"]
        langs = ["fr_FR", "es_ES"]
        cls.langs = langs
        for lang in langs:
            cls.env["res.lang"]._activate_lang(lang)

        base_xml = """<div>
                <span>%(code)s</span>
                <span t-attf-class="some-class" title="%(code)s"/>
            </div>"""


        cls.templates = {
            "html": base_xml,
            "text": "%(code)s",
            "xml": base_xml,
        }

        values = {}
        for fname in cls.templates:
            lang_vals = {}
            for lang in langs:
                lang_vals[lang] = cls.templates[fname].format(code=lang)
            values[fname] = lang_vals
        cls.main_record = cls.Model.create(values)

    def test_sanity(self):
        self.assertEqual(self.Model._fields["text"].translate, True)
        self.assertEqual(self.Model._fields["html"].translate, True)
        self.assertEqual(self.Model._fields["xml"].translate, xml_translate)

        record = self.main_record
        db_vals = self._fetch_raw_values(record, ["html", "text", "xml"])
        print(db_vals)
