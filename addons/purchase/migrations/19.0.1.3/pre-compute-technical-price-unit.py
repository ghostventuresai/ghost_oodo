# -*- coding: utf-8 -*-

from odoo.upgrade import util


def migrate(cr, version):
    util.create_column(cr, "purchase_order_line", "technical_price_unit", "float8")
    util.explode_execute(
        cr,
        """
        UPDATE purchase_order_line pol
           SET technical_price_unit = price_unit
         WHERE technical_price_unit IS NULL
           AND {parallel_filter}
        """,
        table="purchase_order_line",
        alias="pol",
    )
