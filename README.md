# Marketplace and checkout lab

A working static prototype for discovering independently made software, selling from a listing or an existing landing page, and offering an optional earned upgrade **after** an ordinary purchase. All listings, identities, votes, orders and earnings are fictional. No provider SDK, API keys, charge, payout, email, external analytics or actual fulfillment. Don't enter real personal information.

## Run

Open `site/index.html` in a modern browser, or serve that directory locally:

```sh
python3 -m http.server 8080 --directory site --bind 127.0.0.1
```

Visit [the local demo](http://127.0.0.1:8080/). No app dependencies or build step. To make a single offline HTML file, run `python3 tools/bundle.py preview.html`. For a static **demo** deploy, use the contents of `site/` at the hosting root. Relative assets and fragment routes support subdirectories, including GitHub Pages project URLs. A Pages deployment can publish `site/` as its generated artifact or the root of a separate publishing branch. Do not publish API keys or any customer records. Do not use this preview as a live shop.

**Rebrand once:** change `BRAND` in [site/config.js](site/config.js). The name, heading line and accent color are separate from storage keys, link codes and order IDs. The sample catalog is in the same file. The featured Cutroom illustration is original inline SVG in [site/app.js](site/app.js). No third-party images or fonts are loaded.

## Three quick walkthroughs

1. **Discover → checkout → earned upgrade.** Search or filter eight launches, save or upvote, open a product and add it to the cart. Or click **Try checkout** for a fresh $39 demo order. Pick Stripe or PayPal (both simulated), then complete the purchase. The receipt already exists. Buy the normal $20 upgrade, skip everything, or choose **Not now · See referral option**. Creating a link is optional. Try **Visit as a friend**, complete a purchase and click **View referrer progress**. Simulate the remaining sales to see $10 at five and free at ten. Claiming an upgrade requires an explicit click. The first cart item defines the optional upgrade in this demo.
2. **Affiliates → two-tier sale.** From a fresh demo, sign up as Sam. Test Sam’s affiliate invite and let Jo explicitly accept Sam or join independently. Test Jo’s **sales** link and buy Cutroom as Alex. With Sam as sponsor, **Seller lab** shows Jo $7.80 (20%) and Sam $1.95 (5%) on that $39 item. Without a sponsor only Jo’s amount appears. No reward for enrollment, no signup fee, no deeper commission. Refund the sale to reverse both. Only fictional aliases are available.
3. **Seller lab → sell anywhere.** Choose a product, test its direct checkout link or copy it for a sales page. Separate links for affiliates and buyers avoid mixing up sales commissions and earned upgrades. Rehearse a launch submission (stored privately in the current browser as a draft), inspect order, commission and event records, or use the two-step **Reset local demo**. Reset before repeating examples with the same buyer and product.

## What the simulation does and does not prove

- Data lives in localStorage for this browser origin, with temporary in-memory fallback. Keep the walkthrough in one tab. Other devices and private browsers cannot verify these codes. On a different device the item can still be viewed, but a local code earns no credit. Links are copied manually. Nothing is posted or sent. Disclose potential rewards when sharing.
- One active link per checkout: the latest tracked product visit in the session sets the code. Only that item qualifies. A direct seller checkout or fresh **Try checkout** starts a new basket and clears attribution. Reloading during checkout may drop session-only attribution. Re-open the sales link to retry.
- The first simulated captured purchase of a product by a distinct eligible alias counts, not a visit, signup, upgrade, self-referral, or repeat. A refunded first order cannot be replayed for new credit. Refunds remove qualifying sales and invalidate links from reversed orders; an already redeemed discount can trigger manual review, never a rebill. The test engine uses cents, duplicate checkout keys and a single immediate sponsor.
- A static browser cannot securely establish identity, handle concurrent writes, prevent tampering or prove payment. Do not rely on it for cross-user referral tracking. Production requires server-side identities, durable ledger, tenant isolation, offer snapshots, verified payment events, fraud checks and provider onboarding. See the [commerce engine research and build plan](docs/commerce-engine-notes.md) for platform comparisons, license considerations and payment boundaries.

## Tests

```sh
node --test tests/engine.test.cjs
python3 tools/bundle.py preview.html
python3 tests/smoke.py preview.html
```

The engine tests use only Node built-ins (tested with Node 24). Browser tests require Python Playwright with Chromium installed, or set `CHROMIUM` to a compatible executable. They run on a loopback subdirectory and optionally the bundled file at desktop and phone widths. Live processor, cross-device, third-party hosting and payout tests are intentionally outside this demo.
