# Optional checkout add-ons (order bumps)

**Seller Lab → Checkout add-on** controls one sandbox offer: an enabled switch, applicable listing, add-on name, and one-time price. The initial demo offers a $7 Creator Launch Checklist on Cutroom. Nothing is preselected. On a different listing, the extra is hidden unless the applicable listing is in that buyer’s cart. Seller changes affect future checkout only; receipts retain their original item and price.

**Try it:** select Cutroom Monthly, apply `FIRST20`, and check the $7 add-on. The breakdown shows $15 main item, −$3 first-payment coupon, +$7 optional item, and $19 due today. Unchecking restores $12. Renewals remain $15; there is no add-on renewal. Without the checkbox, the extra is not charged. You can still skip the separate post-purchase offer or earn its discount through the Viral Upsell.

| Rule | In the sandbox |
| --- | --- |
| Opt-in | One unchecked checkbox after showing the name, price, and one-time terms. Buyer can remove it with one click before purchase. |
| Pricing authority | Only the currently enabled offer ID from the engine counts. If the offer has changed or no longer applies, require fresh consent. The receipt snapshots the accepted item and price in cents. |
| Coupons and rewards | Coupon discounts the eligible main item only. The checkout extra never affects the Viral Upsell balance or pricing. |
| Affiliate commission | Compute commission on the qualifying main SKU’s net initial charge only. Exclude the checkout extra. |
| Fees, tax, billing | No real charge, tax, processor fee, marketplace fee, separate delivery, or provider integration. A real provider might assess its fees on the full capture; do not infer fees from the demo. |
| Refunds | An original-order refund reverses the original capture, including this one-time extra, and existing affiliate reversals still apply. No add-on-only refund or later renewal refund is implemented. |

For a real integration, compute the complete basket and versioned add-on offer on the server, including customer-facing taxes. Before authorizing provider checkout, persist the quote with the exact line the buyer chose, after showing the final total and recurring terms; if the offer changes, present the new terms and request fresh consent instead of silently updating them. Use one provider idempotency key per authorized checkout and persist verified captures and refunds as amount-bearing immutable entries. Separate the main recurring invoice item from the initial-only add-on. Allocate tax, fee and refund effects to line items and keep affiliate commission rules explicit. Enforce tenant and catalog ownership server-side and ensure entitlements/delivery occur only after verified payment.
