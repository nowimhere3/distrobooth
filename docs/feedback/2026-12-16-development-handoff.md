# Development feedback: first end-to-end software offer

**Date:** 2026-12-16  
**Status:** Product feedback and proposed acceptance criteria. This document does not approve implementation or live commerce.

## Product intent

DistroBooth is the selling and distribution side of the idea-to-income story. Sideline Coach is a separate building tool. The checkout, buyer growth and affiliate experiences should share DistroBooth's data model, without requiring a separate referral service. Sellers choose the reward and verified signup thresholds. The first purchase and an optional upgrade are distinct transactions.

## Proposed next milestone

Ship one cohesive, test-only journey for one believable software offer: seller configures the offer → buyer explicitly completes a test purchase → initial access is issued → buyer can decline the normal paid upgrade and choose to share → a different browser verifies a new signup → the correct reward becomes available → explicit redemption. Keep the receipt and original access reachable without taking or sharing the upsell. Treat optional pre-purchase discounts as a separate path and experiment, not a requirement for completing this first milestone.

Current `main` is a browser-local simulation. Inventory the [review branches](https://github.com/nowimhere3/distrobooth/branches) before designing new work, especially [reward terms](https://github.com/nowimhere3/distrobooth/tree/feature/viral-reward-ladder), [checkout disclosures](https://github.com/nowimhere3/distrobooth/tree/feature/recurring-checkout-disclosure), [license lifecycle](https://github.com/nowimhere3/distrobooth/tree/feature/license-entitlements), [delivery](https://github.com/nowimhere3/distrobooth/tree/feature/checkout-delivery-demo), and [JV page kit](https://github.com/nowimhere3/distrobooth/tree/feature/jv-page-kit). Verify their behavior independently. Do not blindly merge overlapping checkout and engine changes.

## Attribution decision to design, not assume

Keep two independent records: **buyer reward credit** for a verified qualifying signup, and **commercial attribution** for an eligible paid sale. Preserve the original affiliate as provenance when a referred buyer creates a share link. A proposed default is that commission inheritance stays off unless the seller enables it. Even when enabled, email verification awards no affiliate cash. If a later purchase earns a commission, resolve one direct commercial recipient under a documented precedence/window policy, plus at most one optional recruiting sponsor share under the offer's rules. Never infer eligibility from an editable URL parameter.

## Acceptance checks for the design

- Reward terms are frozen for an accepted offer. Pending, duplicate and self-referrals do not earn credit. Replays do not double-credit a reward, commission or entitlement. Buyer reward status and sale commission status are separately explainable.
- Cover no origin affiliate, inheritance off/on, later competing affiliate touch, expiry, and reversal after a referred sale refund. Define what a refund of the origin order means separately. No retroactive rebill after a reward is claimed.
- Test identities, billing, commissions, events and software access are isolated from live state. Zero-price redemption does not send a charge. A paid grant requires validated provider capture before any production rollout. Define refunds, cancellations, paid-through access and seller revocation under an explicit policy.
- Seller can supply separate sales and JV URLs; sandbox uses fictional links. Affiliate account creation is one-time; any offer-level approval is a separate decision. A sale page builder and public discovery improvements are not blockers for the first workflow.

**Open:** provider choice and eligibility; role and tax responsibilities; consent and verification implementation; affiliate precedence and expiry; renewal and upsell commissions; license grace period and offline limits; any real payout or pricing terms. Resolve those before enabling live commerce.
