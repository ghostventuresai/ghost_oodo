# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import http
from odoo.fields import Domain
from odoo.http import request
from odoo.tools.sql import SQL

from odoo.addons.mail.tools.discuss import Store, mail_route


class SearchController(http.Controller):
    @mail_route("/discuss/search", methods=["POST"], type="jsonrpc", auth="public")
    def search(self, term, limit=10):
        name_ilike = Domain([("name", "ilike", term), ("channel_type", "!=", "chat")])
        priority_conditions = [
           name_ilike & Domain("is_member", "=", True),
        ]
        member_based_types = request.env["discuss.channel"]._member_based_naming_channel_types()
        if term and member_based_types:
            matching_named_members_query = SQL(
                """
                    SELECT channel.id
                      FROM discuss_channel channel
                     WHERE channel.channel_type IN %(types)s
                       AND channel.name = ''
                       AND channel.default_display_mode IS DISTINCT FROM 'video_full_screen'
                       AND EXISTS (
                           SELECT 1
                             FROM (
                                 SELECT member.partner_id, member.guest_id
                                   FROM discuss_channel_member member
                                  WHERE member.channel_id = channel.id
                               ORDER BY member.id
                                  LIMIT 3
                             ) name_members
                        LEFT JOIN res_partner ON res_partner.id = name_members.partner_id
                        LEFT JOIN mail_guest ON mail_guest.id = name_members.guest_id
                            WHERE res_partner.name ILIKE %(term)s
                               OR mail_guest.name ILIKE %(term)s
                        )
                """,
                types=tuple(member_based_types),
                term=f"%{term}%",
            )
            priority_conditions.append(Domain("id", "in", matching_named_members_query))
        priority_conditions.append(name_ilike)
        channels = request.env["discuss.channel"]
        for domain in priority_conditions:
            remaining_limit = limit - len(channels)
            if remaining_limit <= 0:
                break
            # We are using _search to avoid the default order that is
            # automatically added by the search method. "Order by" makes the query
            # really slow.
            query = channels._search(
                Domain("id", "not in", channels.ids) & domain,
                limit=remaining_limit,
            )
            channels |= channels.browse(query)
        store = Store().add(channels, "_store_channel_fields")
        request.env["res.partner"]._search_for_channel_invite(store, search_term=term, limit=limit)
        return store
