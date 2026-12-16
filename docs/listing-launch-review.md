# Listing launch rehearsal

**Seller lab → Submit a launch.** Use a fictional product. Save a name as a first draft or enter a name, a short buyer benefit and a whole-dollar one-time price to submit directly. Only saved fields survive a page change. All records remain in this browser, subject to local storage availability.

1. Try “Quiet Edit” for $29. Save the draft, then choose **Edit launch** and add “Remove awkward pauses from recordings.”
2. Submit and scroll to **Launch review**. You now play the reviewer. Ask for a clearer buyer benefit. The requested field must change before resubmission, even if you save a draft in between.
3. Try “Help podcasters trim dead air from interviews.” Resubmit, approve the new preview and reload. No public product, real decision, payment, or scheduling results.

Legacy submissions appear as pending. Readiness checks are mechanical, not quality, safety or identity checks. The manual reviewer can return a name or a buyer benefit for revision. Only pending versions accept decisions; approval closes the rehearsal. Start a fresh draft to explore another version. Form actions check the record version and the local draft list before saving. This is not server-side concurrency control: use one tab at a time. No assets, personal details, messages or seller credentials are required.

[Product Hunt’s page-building guide](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page) informed the distinction between preparation and review. This demo uses its own checks, no external service and no automated visibility promises. A real queue needs authenticated seller and reviewer permissions, atomically versioned submissions, a moderation history and a distinct release approval.

Run `node --test tests/*.test.cjs` and, with Python Playwright and Chromium installed, `python tests/launch_review.py` plus `python tests/smoke.py`. Optional first argument to each Python test: bundled offline HTML. Set CHROMIUM if using a custom executable.
