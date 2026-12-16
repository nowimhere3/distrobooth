# Marketplace and checkout lab

A working static prototype for discovering independently made software, selling from a listing or an existing landing page, and offering an optional earned upgrade **after** an ordinary purchase. All listings, identities, votes, orders and earnings are fictional. No provider SDK, API keys, charge, payout, email, external analytics or actual fulfillment. Don't enter real personal information.

## Run

Open `site/index.html` in a modern browser, or serve that directory locally:

```sh
python3 -m http.server 8080 --directory site --bind 127.0.0.1
```

Visit [the local demo](http://127.0.0.1:8080/). No app dependencies or build step. To make a single offline HTML file, run `python3 tools/bundle.py preview.html`. For a static **demo** deploy, use the contents of `site/` at the hosting root. Relative assets and fragment routes support subdirectories, including GitHub Pages project URLs. A Pages deployment can publish `site/` as its generated artifact or the root of a separate publishing branch. Do not publish API keys or any customer records. Do not use this preview as a live shop.

**Rebrand once:** change `BRAND` in [site/config.js](site/config.js). The name, heading line and accent color are separate from storage keys, link codes and order IDs. The sample catalog is in the same file. The featured Cutroom illustration is original inline SVG in [site/app.js](site/app.js). No third-party images or fonts are loaded.

## Quick walkthroughs

1. **Discover → checkout → earned upgrade.** Search or filter eight launches, save or upvote, open a product and add it to the cart. Or click **Try checkout** for a fresh $39 demo order. Pick Stripe or PayPal (both simulated), then complete the purchase. The receipt already exists. Buy the normal $20 upgrade, skip everything, or choose **Refer for a discount**. Creating a link is optional. Try **Visit as a friend**, complete and verify a fictional email signup, then click **View referrer progress**. No purchase is required for the friend. Simulate the remaining signups to see $10 at five and free at ten. Claiming an upgrade requires an explicit click. The first cart item defines the optional upgrade in this demo.
2. **Affiliates → two-tier sale.** From a fresh demo, sign up as Sam without choosing a product. On the **Affiliate dashboard**, open Sam’s optional invite and let Jo explicitly accept Sam as sponsor or join independently. From Jo’s dashboard card, choose **Create a product link**, pick Cutroom, and generate a link. Jo can do the same for any other eligible listing without re-enrolling. Test Jo’s Cutroom **sales** link and buy as Alex. With Sam as sponsor, **Seller lab** shows Jo $7.80 (20%) and Sam $1.95 (5%) on that $39 item. Without a sponsor only Jo’s amount appears. No reward for enrollment, no signup fee, no deeper commission. Refund the sale to reverse both. Only fictional aliases are available.
3. **Seller lab → sell anywhere.** Choose a product, test its direct checkout link or copy it for a sales page. Separate links for affiliates and buyers avoid mixing up sales commissions and earned upgrades. Rehearse a launch submission (stored privately in the current browser as a draft), inspect order, commission and event records, or use the two-step **Reset local demo**. Reset before repeating examples with the same buyer and product.

4. **Viral Upsell preview → verified signup.** From Discover, click **Try the Viral Upsell** to start from a simulated completed Sprout purchase. Opt into a share link, visit as a friend and submit a fictional alias. A signup is pending until you simulate verified email. Enter the same alias on a second signup to see a duplicate blocked. **Seller lab → Campaign report** separates **Leads Generated** (pending/qualified), **Leads Blocked** (a decision and reason) and **Campaign Timeline** (also includes non-qualifying visits). Verified unique emails are the default; no credit for views or purchases alone. An optional **Hybrid demo** setting applies to new links only: ten points per verified signup, one point per identified unique demo visitor (ten visit points max per link). Verification replaces the visit point. Anonymous views and repeats do not earn points. Half price requires 50 points and at least one verified signup. Free still requires ten verified signups. Both modes reward a *one-time add-on*, never a monthly subscription or the original order.
5. **Cutroom billing and launch pricing.** Choose the $39 one-time license or $15/month. At checkout, try `FIRST20`: $31.20 for the one-time purchase or $12 for the first month only, then $15/month. `EXPIRED20` demonstrates a rejected code; unknown codes are rejected too. The receipt shows the coupon computation and test subscription controls. Simulate a monthly renewal at full rate, then cancel and verify no further renewals are possible. There are no real billing jobs or charges. In **Seller lab → Cutroom launch offer**, save a real local cutoff or explicitly set ten minutes from now for a quick test. The stored cutoff does not reset on refresh and makes `FIRST20` invalid when it expires. The offer can be explicitly expired or removed for another test. Existing orders and renewals are unaffected.

## What the simulation does and does not prove

- Data lives in localStorage for this browser origin, with temporary in-memory fallback. Keep the walkthrough in one tab. Other devices and private browsers cannot verify these codes. On a different device the item can still be viewed, but a local code earns no credit. Links are copied manually. Nothing is posted or sent. Disclose potential rewards when sharing.
- One active link per checkout: the latest tracked product visit in the session sets the code. Only that item qualifies. A direct seller checkout or fresh **Try checkout** starts a new basket and clears attribution. Reloading during checkout may drop session-only attribution. Re-open the sales link to retry.
- For affiliate attribution, the first simulated captured purchase of a product by a distinct eligible alias counts, not a visit, signup, upgrade, self-referral, or repeat. A refunded first order cannot be replayed for new credit. Refunds reverse affiliate credit and invalidate links from reversed earning orders. Legacy purchase-only reward links are retired; an existing order can mint a new email signup link, while older purchases are preserved under **Legacy purchase records** and never count as email signups. Already claimed rewards remain intact; no automatic rebill. The test engine uses cents, duplicate checkout keys and a single immediate sponsor. Affiliate commissions are calculated on the eligible item’s net initial payment, never on signups, add-ons or renewals. No actual payments have been integrated.
- A static browser cannot securely establish identity, handle concurrent writes, prevent tampering or prove payment. Do not rely on it for cross-user referral tracking. Production requires server-side identities, durable ledger, tenant isolation, offer snapshots, verified payment events, fraud checks and provider onboarding. See the [commerce engine research and build plan](docs/commerce-engine-notes.md) for platform comparisons, license considerations and payment boundaries.

## Seller lab → Sell anywhere → Preview JV Page Kit

Choose a demo product or append `#/jv/cutroom` to the running demo URL. Compare the two seller-hosted destinations:

- **Sales page** for buyers. The seller presents the product and places checkout behind the Buy button. Direct checkout resets affiliate attribution in this sandbox. To rehearse an attributed sale, use an affiliate’s tracked product link in the same browser instead.
- **JV page** for potential affiliates. The sample brief gives the target audience, a demonstration idea, pricing, commission rules and placeholders for launch details and links. **Select Markdown** highlights the draft for manual copying into your editor. Nothing is published, uploaded or sent.

Affiliates enroll once. Requesting permission to promote a particular offer is a proposed step, not another registration. All demo offers are open. The two seller addresses are inert examples, not hosting, an upload service or cross-domain tracking. The draft uses fictional catalog information and the demo commission rates, never a browser URL, invite code or order record.

Design references: [JVZoo’s launch calendar](https://blog.jvzoo.com/how-to-use-jvzoo-launch-calendar/) distinguishes sales and JV page URLs and describes requests for promotion. [WarriorPlus Shared Products](https://help.warriorplus.com/en/articles/15295784-what-are-shared-products-and-how-can-i-use-them) lists a separate optional JV Details URL. Those examples inform the page split, not the sample rates.

## Tests

```sh
node --test tests/*.test.cjs
python3 tools/bundle.py preview.html
python3 tests/smoke.py preview.html
```

The engine tests use only Node built-ins (tested with Node 24). Browser tests require Python Playwright with Chromium installed, or set `CHROMIUM` to a compatible executable. They run on a loopback subdirectory and optionally the bundled file at desktop and phone widths. Live processor, cross-device, real verification/delivery, third-party hosting and payout tests are intentionally outside this demo.
