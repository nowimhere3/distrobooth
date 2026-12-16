# Referral funnel health

In **Seller lab → Campaign report**, choose a listing. **Referral funnel health** reads the existing browser-local demo ledger, and its link selector lets you inspect a single email-signup link without changing that link's reward configuration. Link labels are local (Link 1, Link 2, etc.); they aren't shareable codes. The lead records and timeline below the panel still show the whole listing.

| Count | Meaning |
| --- | --- |
| Link opens | Recorded opens of email-signup referral links. One actor can trigger several opens. Rejected opens, affiliate visits and retired purchase-based links aren't included. |
| Accepted signups | Distinct fictional identities with a pending or qualified signup. |
| Pending | Accepted signups still awaiting simulated verification. These don't earn signup credit. |
| Verified | Accepted signups the demo now counts as qualified. |
| Blocked records | Individual records currently denied credit, grouped by the ledger's reason. This can include repeated attempts or previously accepted signups on reversed orders. |
| Identified demo visitors | Shown only for a scope with hybrid links. Distinct fictional identities in recorded hybrid visits, including historical visits. This is not a reward balance: the cap and replacement rules apply separately. |

The verification meter is verified ÷ accepted, not visits ÷ signups or a measure of unique real people. There is no meter before the first accepted signup. Refunding a demo order can cause its signups to lose credit without erasing historical opens. Affiliate sales, archived purchases, product discovery views and arbitrary event-log counts are not added to the funnel. The oldest pending signup link opens the existing simulation, which doesn't send email.

## Verify

Run `node --test tests/*.test.cjs`. For browser checks at widths 1280, 390 and 320, run `python3 tests/funnel_health.py` with Playwright/Chromium installed (or set `CHROMIUM`), optionally passing an offline preview built by `tools/bundle.py`. These checks use fictional UI interactions on loopback or a file, not production traffic.
