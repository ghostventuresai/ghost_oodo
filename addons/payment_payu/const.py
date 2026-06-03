# Part of Odoo. See LICENSE file for full copyright and licensing details.

# The currencies supported by PayU, in ISO 4217 format.
SUPPORTED_CURRENCIES = ["INR"]

# The codes of the payment methods to activate when PayU is activated.
DEFAULT_PAYMENT_METHOD_CODES = {
    # Primary payment methods
    "card",
    "netbanking",
    "upi",
    # Brand payment methods
    "amex",
    "mastercard",
    "rupay",
    "visa",
}

# Mapping of payment method codes to PayU codes.
PAYMENT_METHODS_MAPPING = {
    "card": "creditcard | debitcard",
    "emi_india": "emi",
    "netbanking": "netbanking",
    "paylater_india": "bnpl",
    "upi": "upi",
    "wallets_india": "cashcard",
}
