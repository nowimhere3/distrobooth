# First-purchase reward: checkout rehearsal

In **Seller lab**, select a **Campaign product**, then **Enable first-purchase reward** under its report. Choose **Try first purchase** or open that listing’s **Refer for a discount · Demo** button with no affiliate or referral source.

For a $39 Cutroom license:

1. **Review now** shows $39. Go back without confirming. Nothing is reserved or charged.
2. **Simulate signup** creates one pending slot. **Verify demo signup** qualifies it. Only the four fixed, sequential synthetic email slots exist; visits never qualify. Two verified slots unlock $19.50. Four unlock a free license.
3. Leave and reopen in the same browser, or review the current total. The final button explicitly confirms the displayed demo amount. No gateway or token is used at any price. Resuming after confirmation shows the same simulated receipt. **Start a new rehearsal** clears that product's round.
4. Disabling the feature hides the listing entry and blocks its route without losing progress. Restoring it resumes that product. Resetting the local demo clears all rounds.

Only a single one-time license is rehearsed. No coupons, subscriptions, bumps, affiliates, commissions, post-purchase credits, shipping or fulfillment. No live links, names, addresses, messages or traffic. One independent round per SKU in browser storage at `marketplace.first-reward.v1`; numbers are **not** added to orders or lead reports. Storage restrictions can make this temporary. The standard checkout is unchanged.

**Before production:** replace these synthetic steps with server-verified, consented, deduplicated signups and an authenticated first-order eligibility check. Bind quote revision, product, customer, amount, expiry and campaign in an atomic, idempotent redemption. No payment authorization while waiting; provide an explicit final acceptance and a no-provider free fulfillment path. Browser storage is neither a trust boundary nor a concurrent transaction store.

Checks: `node --test tests/*.test.cjs`, `python tools/bundle.py preview.html`, then `python tests/first_reward.py preview.html` and `python tests/smoke.py preview.html` with Playwright and Chromium. Set CHROMIUM to a browser binary if needed.
