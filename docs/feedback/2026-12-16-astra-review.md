# Astra 6.3 High: independent DistroBooth review

**Date:** 2026-12-16  
**Status:** Read-only review and proposed next Play. No implementation or deployment approved by this note.

Astra reviewed the two feedback documents and inspected the [checkout engine on the pinned main baseline](https://github.com/nowimhere3/distrobooth/blob/d4853c33b1efd4350a15c7c44e393e2e28bb49cc/site/engine.js#L149-L212).

## What Astra found in the code

1. **Checkout accepts one referral code.** A buyer’s reward link cannot independently preserve the originating affiliate’s potential sale attribution through that same field. Keep buyer signup credit and commercial sale attribution separate.
2. **Reward progress selects the first matching link per order.** With multiple products in a cart, this can tie progress to the wrong upgrade. Bind rewards to an explicit offer and product, and test mixed carts.

## Recommended next Play

Map the overlapping review branches and design one two-browser test before merging. The first buyer makes a test purchase, declines a paid upgrade, keeps the original receipt and access, and can opt into a seller-defined referral reward. In a separate browser, a second person verifies a new signup. The first buyer gets one reward credit; neither affiliate nor sponsor is paid for the signup. Only a later eligible captured sale can earn a commission.

Test no origin affiliate, inheritance on and off, a competing later affiliate touch, expiry, duplicate events, mixed carts, and refunds. Keep marketing consent separate. Preserve originating affiliate provenance, but treat **inheritance off by default** as a proposal, not an approved rule.

## Guardrails

Keep the test isolated from real payments, email, analytics and licenses. Review external sales/JV URL handling and verify that sold software actually enforces revoked access before a live rollout.
