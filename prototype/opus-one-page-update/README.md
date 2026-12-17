# DistroBooth · Opus One-Page Update (Interactive Prototype)

A connected, zero-dependency static prototype exploring DistroBooth's next product layer alongside the existing `site/` demo:

1. **Viral Engine 2.0 (Seller & Participant)** — verified-first distribution command center, filterable leaderboards (with public participant preview), multi-mechanic campaign builder (`traffic`, `email`, `sales`, `points`), rewards & `$0`-order/coupon fulfillment, fraud/policy review queue, and a seller-branded mobile-first participant experience with passwordless return (one-time magic link + passkey).
2. **Checkout & Declined Order-Bump Recovery** — unticked-by-default order bumps, receipt-first confirmation, and an optional free referral path to earn a declined add-on without pressure or undisclosed charges.
3. **Hosted Sales Page Studio & Bullet Import** — section-based long-form page editor with inline checkout anywhere in the flow, CSS container-query desktop/phone layouts, optional marketplace listing sync, and a bring-your-own-assistant marketing bullet importer (`bullets/v1` JSON or plain/Markdown lists).
4. **Hosted vs. External Tracking & Modular Onboarding** — honest signal comparison across hosted pages, tagged external pages, and link-only setups (including Safari ITP, content-blocker, link-preview bot, and unattributed-traffic boundaries), plus component-detection onboarding.

## Non-interference & safety boundaries

- **Existing demo untouched:** `site/`, `tests/`, `tools/`, and `docs/` are unmodified. Links from the prototype to the existing demo (`../../site/index.html`) open in a new tab when served from the `distrobooth-main` root.
- **Isolated browser state:** Prototype state persists only under `localStorage["distrobooth.proto.opus.v1"]` (with in-memory fallback) and never reads or mutates `marketplace.lab.v2`. Use **Reset** (two-click confirm) in the top bar to restore the initial state.
- **100% fictional & offline:** Every person, order, email, click, and reward is generated deterministically in `js/data.js` from a fixed seed (`0x5eed1216`, anchored to `2026-12-16` UTC). Zero network calls, third-party fonts, external images, payments, emails, or live tracking occur.
- **Unfound skill file surfaced plainly:** Step 1 of the Studio's **Import bullets** modal explicitly notes that the original marketing bullet-point skill file was not present in this repository rather than inventing its contents.

## Run locally

Serve from `distrobooth-main/` so both the new prototype and links to `../../site/index.html` work on the same loopback server:

```sh
cd distrobooth-main
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open:

- Prototype map: `http://127.0.0.1:8080/prototype/opus-one-page-update/`
- Existing demo: `http://127.0.0.1:8080/site/`

You can also open `prototype/opus-one-page-update/index.html` directly in a modern desktop or mobile browser (`?embed=1` mobile frame preview works best over `http://127.0.0.1`).

## Key routes

| Persona | Route | Purpose |
| --- | --- | --- |
| Map | `#/hub` | Overview, guided 11-step walkthrough, reality-label legend |
| Seller | `#/seller/command` | Verified vs. raw distribution gate, Sankey flow / mobile waterfall, daily trends, source conversion, next best actions |
| Seller | `#/seller/leaderboard` | Ranked by verified visitors/emails/sales, filterable by range/campaign/source, plus `?view=public` preview |
| Seller | `#/seller/campaigns` · `#/seller/campaign/:id` | Campaign cards, tier unlock histogram, participant table, nudge simulation |
| Seller | `#/seller/builder` | 6-step campaign configurator with live mini-phone participant preview and cost heuristic |
| Seller | `#/seller/rewards` · `#/seller/review` | Reward liability/fulfillment states and held-activity review queue |
| Seller | `#/seller/studio` | Section editor, drag-and-drop reorder, theme & mobile layout controls, bullet importer, publish flow |
| Seller | `#/seller/recovery` | Order-bump and declined-bump referral recovery configurator with live thank-you preview |
| Seller | `#/seller/tracking` · `#/seller/setup` | Hosted vs. external signal matrix, attribution conflict rules, privacy limits, modular onboarding |
| Buyer | `#/shop` · `#/shop/:id` | Discovery with share-to-earn tags, shopping/promoting mode switch, inline listing checkout |
| Buyer | `#/page/cutroom` · `#/thanks` · `#/checkout/addon` | Published hosted sales page, receipt-first bump recovery, and reward-coupon add-on checkout |
| Participant | `#/p/home` · `#/p/campaign/:id` · `#/p/rewards` · `#/p/share` · `#/p/activity` · `#/p/leaderboard` · `#/p/access` · `#/p/settings` | Maya Okafor's mobile-first dashboard, interactive activity simulator, coupon/free-product claiming, source-tagged share kit, and magic-link/passkey return |

## Data visualization palettes & accessibility

- **Categorical sources (`DEMO.SOURCES`):** `#338ced` (Direct message), `#e76624` (Email), `#00a888` (Community), `#d28e05` (Social post), `#e24d8b` (QR / in person) — five distinct dark-surface categorical slots.
- **Ordinal progression (`RAMP`):** `#8a4433` → `#b04f33` → `#d2603a` → `#e88466` → `#f4b19c` (single-hue terracotta ramp aligned with `--accent: #d54224`), paired with `#6f747b` (`GRAY`) for raw/unverified baselines.
- **Accessible alternatives:** Every primary chart includes an expandable **Table view** (`<details class="tv">`), keyboard-focusable tooltips (`data-tip`), `prefers-reduced-motion` support, and responsive layouts down to `320px`.
