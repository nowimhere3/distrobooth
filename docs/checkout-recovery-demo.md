# Park a demo cart

**Try it:** Discover → Try checkout → choose Monthly and apply FIRST20 → Park this cart. Reload or navigate away. Open Cart → Resume checkout. Review the recalculated amount, then simulate a purchase or walk away. For an expiry test, open Seller lab → Expire offer now before resuming. Remove the expired coupon to continue at full price.

The action moves a single unlinked marketplace basket to a local slot. It saves catalog IDs, a monthly billing flag and a FIRST20 flag, not prices, names, coupon input text, email, referral codes, provider details or marketing consent. The slot only works in the same browser and storage context. Storage-disabled previews are temporary. A missing item or plan blocks resumption. Clear the slot explicitly to start over. Another active cart is never replaced. Direct and referred checkouts cannot be parked. Existing carts of unknown origin also cannot be parked; start a new unlinked marketplace basket. Use a single tab: browser storage is not a cross-tab transaction service.

## Seller lab → Cart recovery

Counts cover activity in this browser since reset, not unique customers, passive site traffic, abandonment, net sales or measured incremental revenue.

- **Parked:** one attempt per explicit save. Clearing an attempt doesn't remove historical counts.
- **Resumed:** the parked items moved back into an empty cart. A new save starts another attempt.
- **Converted:** a resumed basket reached a test purchase with the same items and source. Switching billing, editing the coupon or reviewing payment does not interrupt the attempt. Starting a fresh checkout, changing items or opening a referral ends attribution to this recovery. The purchase step remains counted after a refund; seller sales are a separate measure.

No automatic reminders, links to send, external requests, price locks or charges. The demo does not recover carts across devices. Real recovery would require separate server-side authorization and pricing checks, retention controls, consent review and testable attribution rules before enabling any messaging.

## Verify

```sh
node --test tests/*.test.cjs
python tools/bundle.py /tmp/recovery.html
python tests/recovery.py /tmp/recovery.html
python tests/smoke.py /tmp/recovery.html
```

Browser tests require Python Playwright and Chromium (set CHROMIUM to the executable if necessary).
