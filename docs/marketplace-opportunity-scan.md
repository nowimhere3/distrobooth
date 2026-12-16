# Marketplace opportunity scan and experiments

Evidence checked at kickoff, December 16, 2026. This is a prioritization aid, not a market-size estimate or a claim of “world’s first.” Reddit examples are individual reports, not representative data. Incentivized referrals should be disclosed and no automation should message contacts.

## What to borrow without cloning a competitor

| Source | What is already familiar | DistroBooth opportunity to test |
|---|---|---|
| [Product Hunt](https://help.producthunt.com/en/articles/17734306-1-how-product-hunt-works) | Time-bound launch exposure and a lasting listing. | Make a listing useful before its launch day: a short demo, clear who it's for, support/refund requirements, honest launch dates and one path to checkout. No implied traffic guarantee. |
| [AppSumo seller program](https://sell.appsumo.com/) | Distribution for independent software, including AI-built products. | Support a seller-owned checkout and subscription product rather than assuming a listing or a lifetime deal is the product. |
| [Gumroad Discover](https://gumroad.com/help/article/79-gumroad-discover) | Discovery can complement a seller's own traffic. | Record marketplace, standalone checkout, buyer referral, and affiliate attribution separately instead of conflating all inbound traffic. |
| [ThriveCart](https://thrivecart.com/features/) | Order bumps, sales funnels, checkout, and affiliate-oriented tooling. | Let the original payment complete and keep the optional earned upsell concept distinct from a normal offer or pre-payment bump. |
| [JVZoo affiliate approval](https://blog.jvzoo.com/how-to-get-approved-jvzoo-affiliate/) | Joining an affiliate platform and permission to market an offer are different. | One enrollment, then offer-specific links or approval, clear attribution, and a transparent refund window; no commission for signup. |
| [Keygen documentation](https://keygen.sh/docs/) | Software licensing and entitlements are a specialized category. | Prototype checkout events and seller revocation cleanly; evaluate a dedicated engine rather than putting "production licensing" in browser JavaScript. |

## Independent builder pain signals

- A [launch diary](https://www.reddit.com/r/micro_saas/comments/1ylq3cm/less_than_a_month_after_launch_my_tiny_mac_app/) reports weak marketplace attention alongside sales from a mix of channels. It is one builder's account, but illustrates why a sale source, a qualified lead, and a launch vote should be different events. **Build:** a lightweight launch checklist and source breakdown.
- A [self-hosted licensing discussion](https://www.reddit.com/r/selfhosted/comments/wln0j1/looking_for_selfhosted_alternative_to_keygensh/) asks for key issuance and validation tied to payment status. It is older, not a proof of current market demand. **Build:** paid-through, refund and seller-revoke test paths; validate willingness to adopt with current sellers before choosing infrastructure.
- A [signup-abuse discussion](https://www.reddit.com/r/SaaS/comments/1kpzu7p/got_hit_by_100_bot_signups_in_15_minslesson/) reports unexpected fake traffic and noisy signup figures. **Build:** separate viewed, pending, verified, blocked and reversed in seller reporting. IP overlap is a flag, not evidence by itself. Never reward raw traffic in production without an approved identity/privacy design.

## Three honest growth tests

1. **Earn versus buy, without interrupting checkout.** Compare a normal paid upsell with the same paid upsell plus a clearly separate referral option after the main sale. Hold offer/price and campaign eligibility steady. Primary outcome is verified qualifying leads per eligible completed base order; guardrails are paid upsell take rate, gross margin after reward/redemption, refund rate, and blocked rate. A copied link is not a lead. Don't count repeat buyers or qualifying leads again across modes.
2. **Be useful before you ask customers to share.** Try a plain link against a short personal message template that explains the product and discloses the buyer's possible reward. Compare verified signups per shared-link landing session, not link copies. Provide copy buttons, not auto-mail or auto-post.
3. **Build → launch → sell.** Test a “Build Your Software” placeholder and a “Ready to sell?” path with two audiences separately: a first-time indie builder and a seller with a working app. Watch whether they can find the right next action and explain who gets paid, which actions count, and what the sandbox does not do. Never imply cross-account integrations that don't exist.

Measure baselines before making lift claims. Once there is a real traffic sample, plan an observation window and sample size tied to a meaningful effect, avoid stopping on early spikes, and separate organic launch traffic from seller or affiliate traffic. This branch records opportunity evidence only; it does not change the live demo.
