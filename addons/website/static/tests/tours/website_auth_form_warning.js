import {
    registerWebsitePreviewTour,
    clickOnSave,
    clickOnEditAndWaitEditMode,
} from "@website/js/tours/tour_utils";

/** Steps to open user dropdown and logout, click sign-in. */
function logoutAndGoToLoginSteps() {
    return [
        {
            content: "Open the dropdown menu",
            trigger: ":iframe #o_main_nav .dropdown.o_no_autohide_item > a.dropdown-toggle",
            run: "click",
        },
        {
            content: "Click on logout button",
            trigger: ":iframe #o_logout",
            expectUnloadPage: true,
            run: "click",
        },
        {
            content: "click the sign in button to check for public user",
            trigger: "#o_main_nav .o_no_autohide_item > a",
            expectUnloadPage: true,
            run: "click",
        },
    ];
}

/** Steps to verify warning is visible and button is disabled for logged-in user. */
function warningShownSteps(formSelector, message) {
    return [
        {
            content: "Warning message is shown",
            trigger: `:iframe ${formSelector} p:contains('${message}')`,
        },
        {
            content: "Submit button is disabled",
            trigger: ":iframe .oe_login_buttons > button[type='submit']:disabled",
        },
    ];
}

/** Steps to verify warning is removed and button is enabled in edit mode. */
function warningRemovedInEditModeSteps(formSelector, message) {
    return [
        {
            content: "Warning is removed in edit mode",
            trigger: `:iframe ${formSelector}:not(:has(p:contains('${message}')))`,
        },
        {
            content: "Submit button is enabled in edit mode",
            trigger: ":iframe .oe_login_buttons > button[type='submit']:not([disabled])",
        },
    ];
}

/** Steps to verify warning is absent and button is enabled for public user. */
function warningNotShownSteps(formSelector, message) {
    return [
        {
            content: "Warning is not shown for public user",
            trigger: `${formSelector}:not(:has(p:contains('${message}')))`,
        },
        {
            content: "Submit button is enabled for public user",
            trigger: ".oe_login_buttons > button[type='submit']:not([disabled])",
        },
    ];
}

registerWebsitePreviewTour("auth_login_warning", { url: "/web/login" }, () => [
    ...warningShownSteps(".oe_login_form", "You are already logged in."),
    ...clickOnEditAndWaitEditMode(),
    ...warningRemovedInEditModeSteps(".oe_login_form", "You are already logged in."),
    ...clickOnSave(),
    ...logoutAndGoToLoginSteps(),
    ...warningNotShownSteps(".oe_login_form", "You are already logged in."),
]);

registerWebsitePreviewTour("auth_signup_warning", { url: "/web/signup" }, () => [
    ...warningShownSteps(".oe_signup_form", "You are already signed in."),
    ...clickOnEditAndWaitEditMode(),
    ...warningRemovedInEditModeSteps(".oe_signup_form", "You are already signed in."),
    ...clickOnSave(),
    ...logoutAndGoToLoginSteps(),
    {
        content: "Click sign up link",
        trigger: ".oe_login_buttons > a",
        expectUnloadPage: true,
        run: "click",
    },
    ...warningNotShownSteps(".oe_signup_form", "You are already signed in."),
]);
