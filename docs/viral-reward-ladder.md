# Set a reward ladder

In **Seller lab → Campaign product**, choose a listing, then edit the **Reward ladder**. Try two verified signups for 35% off and four for free. Save, then use **Test this campaign → Create my email signup link**. The $20 upgrade becomes $13 at two and free at four. The test buttons simulate separate signups; the alternative friend flow lets you try verification one at a time.

- Defaults: five verified signups for 50% off, ten for free. Use whole numbers: 1–99 percent, 1–100 signups and a strictly later free goal. Invalid changes cannot be saved. Only the optional post-purchase add-on changes, not the first sale, monthly bill or affiliate commission.
- The seller preview shows draft terms. Save before changing products, modes or views. A link snapshots its mode and values at creation, not checkout. A newly created link uses the saved product settings. Revisiting an existing link retains its original terms, even after configuration changes. Older email links without a snapshot keep the default terms. Old purchase-based links remain retired.
- In email mode, verified unique signups count. In Hybrid, multiply the first threshold by ten to get the point target. At least one verified signup is still required. Each verified signup contributes ten points; eligible distinct demo visitors contribute at most ten points in total, and a verified signup replaces that person's visitor credit. The free goal always requires the full verified signup count. No purchase is needed.
- The upgrade button and simulated capture both use the engine's progress calculation. Existing receipts retain their captured price. A refund disables the order's reward link.

This is a single-browser, single-tab rehearsal with fictional identities. No mail or money moves. It does not enforce live authorization or synchronize tabs. Production would need server-owned, versioned campaign terms, consent and verification records, deduplication, refund handling, and transactional price confirmation.

Run Node tests with `node --test tests/*.test.cjs`. Use `python tools/bundle.py /tmp/ladder.html` then run both `python tests/ladder.py /tmp/ladder.html` and `python tests/smoke.py /tmp/ladder.html` with Playwright and Chromium installed. Set CHROMIUM to your browser executable if needed.
