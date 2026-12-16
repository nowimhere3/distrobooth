# A seller page between checkout and an optional upgrade

Try **Seller lab → Sell anywhere → Cutroom → After checkout → Seller page preview**. Use **Try direct checkout** and simulate the original purchase. The next screen rehearses a page by the fictional maker. Pick an option:

- **See referral rewards** opens the normal email-signup reward flow. Nothing is enrolled automatically.
- **Review add-on** returns to the standard offer. Only a later explicit choice can add a simulated purchase.
- **Skip and view receipt** leaves the original order intact.

This preview is a local app route, **not** a hosted seller integration. Nothing is sent anywhere. No reminder, enrollment, external page, real account, payment or live token is involved. The setting defaults off for each product; the first cart item determines the upgrade. Orders originating from a buyer reward link keep the normal receipt path. The campaign shortcut still goes directly to the referral exercise.

## What the demo checks

A new eligible capture stores a single-use reference with the order, transaction, first item, upgrade and a 15-minute rehearsal window. The link fragment carries only opaque random text; no buyer identifiers, price, return URL or product details. The page reads the product from the demo catalog and price from the existing rewards engine. A return checks the reference again, consumes it and switches to one of three fixed local routes. A malformed, expired, replayed, mismatched, refunded or already-upgraded reference does not advance. A closed preview never cancels the original order: open **Orders** to find its receipt or the normal optional upgrade. The time limit is for the handoff only, not a discount timer.

The browser state, clock and order history are editable. This is a single-tab exercise, not proof of authorization; opening a second tab can show stale state. The existing local offer and receipt routes are still accessible separately. Only the existing upgrade operation records a simulated capture, and it returns the previous upgrade on repeat attempts.

## Production requirements before any external use

- Confirm payment on a trusted server using a verified provider event and provider-side status, seller account, currency, amount and order reconciliation. A return page is not payment proof. Deduplicate delivery and charge records.
- Use an authenticated buyer session, a server-generated opaque exchange code and a signed, short-lived server-side grant bound to seller, buyer session, original order and offer version. Limit the destination to an approved seller origin. Provide no arbitrary redirects, personal or payment data in links, or user-controlled price fields.
- On return, recheck identity, grant signature, expiry, audience, original settlement, refund and upgrade eligibility. Atomically consume the single-use grant. Resolve price, currency, eligibility and referral progress on the platform. Show the final terms and require explicit purchase confirmation. Use idempotent capture and refund processing with a unique order/upgrade constraint.
- Keep receipt and original item access independent of seller-site uptime. Offer a safe route back even if the seller page fails.

Run the Node suite and both browser scripts (tests/smoke.py and tests/handoff.py) using the same optional offline bundle argument.
