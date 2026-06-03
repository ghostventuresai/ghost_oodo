import { BaseOptionComponent } from "@html_builder/core/utils";
import { Plugin } from "@html_editor/plugin";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";

export class BlogPageOption extends BaseOptionComponent {
    static template = "website_blog.BlogPageOption";
    static selector = "main:has(#o_wblog_post_main)";
    static title = _t("Blog Page");
    static groups = ["website.group_website_designer"];
    static editableOnly = false;
}

export class BlogPageOptionPlugin extends Plugin {
    static id = "blogPageOption";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        builder_options: [BlogPageOption],
<<<<<<< efb61944ee515975ee2a8f28cd32d2d27a7a212c
        content_not_editable_selectors: [
            ".o_list_cover",
            "#o_wblog_post_footer .o_wblog_post_name, #o_wblog_post_footer .o_wblog_post_subtitle",
        ],
        not_activable_element_selectors: ["#o_wblog_post_footer .o_record_cover_image"],
||||||| 261b15953ca89657644f52d1cb9ecda6e3b686c5
        content_not_editable_selectors: [
            "#o_wblog_post_footer .o_wblog_post_name, #o_wblog_post_footer .o_wblog_post_subtitle",
        ],
        not_activable_element_selectors: ["#o_wblog_post_footer .o_record_cover_image"],
=======
>>>>>>> 9f870f98cc0466fe963781612b1db0ec03eba5d8
    };
}

registry.category("website-plugins").add(BlogPageOptionPlugin.id, BlogPageOptionPlugin);
