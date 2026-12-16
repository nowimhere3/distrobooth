# Compare two tools before checkout

Open Discover. Under Discover launches search for `MP3` and select **Compare** on Waveform. Clear search, select **Monthly available** and compare Cutroom. The second selection opens a side-by-side comparison. Escape or Close returns to the calling button. Use a remove button in the comparison strip to free a slot, or press a selected item's button again. A pair remains available across filter changes and in-page navigation, but not a reload, reset or new tab.

- Case-insensitive terms must all occur somewhere in the listing details, including requirements and optional extras. Category or Saved, search and billing filters intersect. No-match reset leaves comparison choices intact.
- The $25 limit and Lowest price use the one-time USD list price. Monthly availability is a separate filter, not a cheaper like-for-like license. Cutroom's $15 monthly option does not qualify its $39 license for the $25 filter.
- Compare uses only the local sample data. Prices are before coupons, referral rewards and taxes. The optional pack price comes from the demo reward configuration; the purchase flow presents one optional pack for the first cart item. There are no bundled discounts, inferred rankings, recommendation models, analytics calls or writes to the cart from comparison.
- This demo uses native browser dialogs and in-memory comparison. It is not a personalized pricing API or a saved comparison service.

## Exercise locally

Run the existing unit tests and smoke checks, then the keyboard and filter journey with Playwright and Chromium:

```sh
node --test tests/*.test.cjs
python tools/bundle.py /tmp/catalog.html
python tests/smoke.py /tmp/catalog.html
python tests/catalog.py /tmp/catalog.html
```

Set CHROMIUM to the executable path when not using Playwright’s bundled browser.
