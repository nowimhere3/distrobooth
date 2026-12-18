# DistroBooth · Page Builder, Bridge Pages & Funnels (Interactive Prototype)

> **Branch:** `feature/page-builder-bridge-funnels` (from approved V2 checkpoint `d29504f`). This folder is a copy of `prototype/opus-one-page-update/`. The V2 prototype and `site/` marketplace remain separate. The latest addition is **Decorative Typography** (`DistroBooth 1.4 - Decorative Typography`).

## Preview Versioning - Mandatory Agent Rule

Active preview title: **`DistroBooth 1.4 - Decorative Typography`**

Every agent working on the active DistroBooth prototype must follow these rules:

- **Advance on milestones:** Every approved major feature milestone must advance the active preview version. Smaller approved upgrades may increment the patch version.
- **Format:** Use `DistroBooth X.Y.Z - Milestone Name`. Omit the patch number when it is zero (for example, `DistroBooth 1.3 - Sales Resources`).
- **Keep labels in sync:** Update the HTML document `<title>` in `index.html` and any existing internal version label together. (In this prototype, the top bar brand label in `js/core.js` reads `document.title` automatically.)
- **Record in reports:** Record the new version in the Build report and include preview version verification in future milestone completion reports.
- **Preserve structure and state:** Do not rename the prototype directory, do not duplicate the application, preserve historical previews (such as `site/index.html` and `prototype/opus-one-page-update/index.html`), and do not change routes or storage keys.
- **Authority:** The Head Coach determines major milestone names and version numbers.
- **Refresh Sideline Coach Preview:** After updating the `<title>`, refresh or re-open Sideline Coach's Preview selector so it re-discovers the updated HTML title.

## Decorative Typography (1.4)

Select text, open **Accents** in the formatting toolbar and choose a hand-drawn underline, circle, box or strikethrough, then optionally its colour. Accents are stored as `acc` and `accColor` on rich-text runs and drawn by `js/accents.js` into an overlay, never into saved or editable text. A wrapped circle or box is drawn once per line. Uses [Rough Notation](https://github.com/rough-stuff/rough-notation) 0.5.1, vendored in `vendor/rough-notation/` with its MIT notices (including the Rough.js code it contains); no network requests. Test: `node tests/accents.cjs`.

A new sales page (Simple Studio, or "Simple page" in Advanced) starts with four sections: Headline, Video, Bullet points and Checkout. Everything else is added by the seller. Test: `node tests/starter.cjs`.

## Foundation Integrity A: checkout, quote, order and receipt

Implements only the checkout and order slice of Phase 0 from the Opus Universal Studio design report (`Plumbing SLC/Reports/Claude/`). New file: `js/store.js` (loaded after `participant.js`, before `buyer.js`).

- **Entity store (`S.ent`):** `offerOf(product)` (priced in integer cents), one **checkout session per product/offer** (`session(p)`: plan, bump, coupon, coupon draft, buyer email), and immutable **orders**.
- **One quote selector:** `quote(p)` returns integer cents and line items. Every price shown (summary, pay button, listing buy bar, sales-page sticky bar) reads it; none re-derive a price.
- **No cross-product leakage:** bumps, plans and coupons live on the product's session. A purchase resets that session.
- **Buyer input survives changes:** plan, bump and coupon changes swap only the affected checkout block(s) in place (no full re-render). Email and coupon text are stored on the session, and focus is restored.
- **Orders are frozen snapshots** (product, offer version, plan, line items, discount, total, email) created at simulated payment. Receipts render only from an order: `#/thanks/:orderId`. Unknown ids, and `#/thanks` with no orders, show an **order-not-found** state; nothing is fabricated. Post-purchase recovery state (joined, declined, bought) is stored beside the order, not inside it.
- **URL coupons** (`#/page/cutroom?coupon=CODE`) are a suggestion stored on that product's session only.
- **Not in this Play:** page draft/published revisions, campaign versions, participant identity (the dashboard is still Maya), listing synchronization, hidden CTA anchors, new page types.
- **Known limits:** orders are frozen in memory and re-frozen after load; localStorage can still be edited by hand. Reward-coupon checkout is now identity-based (see Reward-coupon redemption).

## Foundation Integrity B: page documents, revisions, listing sync, CTA targets

New file: `js/pages.js` (loaded after `store.js`). Studio and listing code were adjusted to use it. Visual design is unchanged apart from a page picker, History, New page and Preview draft controls in the Studio header.

- **Page collection (`S.pages`):** individually identified page documents (`pg_cutroom`, `pg_wave`, plus "New page"). Each has an editable **draft** and a list of **revisions**. Type is always `sales`; no new page types. Cutroom is seeded as published revision 1 so the demo flow works; Waveform is seeded as a never-published draft.
- **Draft vs published:** Studio edits change the draft only. **Publish** validates, then appends an immutable (deep-frozen) revision. The public route `#/page/:slug` renders only the published revision; an unpublished page shows "isn't published yet". `#/page/:slug?preview=1` is a labelled seller preview of the draft.
- **States:** Draft (never published), Published (draft equals live revision), Unpublished changes (draft differs). Republishing without changes creates no revision.
- **History:** lists revisions and marks the live one. "Restore as draft" copies a revision into the draft after confirmation; it never publishes.
- **Listing synchronization:** the marketplace listing is a projection of the **published revision** (`listingContent()`): sync on uses its hero headline, bullets and first two testimonials; sync off, or no published page, uses the product defaults. Draft content, including the sync switch itself, reaches the listing only on publish. The "full sales page" link appears only when a published revision exists.
- **Semantic CTA targets:** hero buttons, CTA sections and the sticky buy bar no longer name a DOM id. On click, `goto-checkout` scrolls to and focuses whichever checkout is visible at the current viewport. The mobile clone of checkout now respects its mobile visibility setting.
- **Publish checks (blocking):** buttons that need a checkout cannot be published when the page has no checkout, or when checkout is hidden on a device that shows those buttons (desktop and mobile are checked separately). The Studio lists each problem with a fix.
- **Regression tests:** `node prototype/page-builder-bridge-funnels/tests/regression.cjs` (from `distrobooth-main`). Zero dependencies: serves the repo over local HTTP and drives headless Chrome or Edge (set `CHROME=` if not auto-found). Covers Foundation A and B and a route smoke test at 1280 and 390 px.
- **Still out of scope (later plays):** campaign versions, participant identity, reward-coupon checkout, reward eligibility (Integrity C); rich text, fonts, page widths, Simple/Advanced modes, JV pages, timed VSL reveals, affiliate bridge pages.
- **Known limits:** preview URLs and the whole prototype are unauthenticated static pages, so "seller preview" is a label, not access control. Only the page's document and listing flag are versioned; the checkout recovery settings (`S.recovery`) are not. Seller-side links that name `page/cutroom` still assume the seeded slug.

## Foundation Integrity C (this Play): campaign versions, participant identity, enrollment

New file: `js/versions.js` (after `pages.js`). `data.js` gained one hook so progress and rewards can use per-person terms.

**Entity boundaries (all under the prototype's own storage key):**

| Entity | State | Rule |
| --- | --- | --- |
| Campaign | `S.camps[id]`: editable `draft` terms + immutable `versions[]` + `published` number | Terms = qualifying activity, thresholds/reward tiers, recovery-offer terms. `DEMO.CAMPAIGNS` is only a projection of the published version (rebuilt by `projectCampaigns()`); never edit it directly. |
| Identity | Maya (`maya`, explicit demo persona) or a buyer identity in `S.idents`, created from a receipt's email | Each identity maps to a person index in `DEMO.PEOPLE` (buyers are appended after the 64 seeded people). |
| Enrollment | `S.enroll[]`: identity, campaign, `versionNo`, `sourceOrderId`, **frozen copy of the terms** | New enrollments copy the published version at that moment. Seeded people (including Maya) are enrolled under v1. |
| Persona state | `S.participant` = active persona; others in `S.pstates` | Switching swaps the objects; state never merges. Activity (`S.extra`) is tagged by person index. |

- **One authority for terms:** the recovery thresholds, reward and qualifying activity were removed from presentation state (`S.recovery`); the seller page edits the campaign **draft**, "Publish terms" creates the next version. The buyer receipt, the seller preview (draft), campaign detail ("Terms vN"), the participant dashboard, campaign page and share kit all read a campaign version. Progress and rewards (`DEMO.progress`, `buildRewards`) use the enrollment's frozen terms through `DEMO.setTermsFor`.
- **Joining from a receipt:** creates the buyer's own identity and enrollment tied to the source order, switches the participant view to them (progress starts at zero), and "Open my dashboard" opens it. A "Viewing as" selector on every participant page switches personas, including Maya.
- **Commercial rules:** no commission logic added. Affiliate compensation and participant rewards stay separate, and inherited commissions are not implemented. All verification is simulated.
- **Not in this Play:** the campaign builder, editing campaigns other than the recovery campaign (`unlock`) in the UI, new page types. (The builder was connected to the version store in Foundation Integrity E.)
- **Known limits:** seller-wide aggregates (`DEMO.agg`) and the drilldown's progress buckets measure against the *current* campaign terms, while each person's own progress and rewards use their enrolled terms. Changing a live campaign's qualifying activity affects how aggregates count sales maturity. Identities are keyed by checkout email only. Reward ids are now stable (`rw_p<person>_<campaign>_t<tier>`); legacy positional marks in older saved state are dropped on load.
- **Continuation checkpoint:** none needed; the scope is complete. (Both follow-ups it named, the reward-coupon checkout on identities and the campaign builder on the version store, are now done.)

## Reward-coupon redemption (this Play)

- **Route:** `#/checkout/addon?reward=<stable id>` (e.g. `rw_p0_unlock_t0`). The legacy `?coupon=<code>` form still works, but resolves only among the active participant's own rewards.
- **Identity:** the active identity (`activeIdentity()`) is used, not a hard-coded Maya. `redeemCheck()` in `store.js` rejects an unknown reward, another participant's reward, an already-redeemed reward, a reward outside the enrolled Studio Pack Unlock terms or not a coupon tier, and one that is not ready.
- **Economics unchanged:** the coupon is the enrolled terms' `halfPct` (50% under v1) off the Studio Pack bump, in integer cents ($20.00 − $10.00 = $10.00). Later campaign versions don't change an enrolled participant's discount.
- **Order and receipt:** paying creates a frozen simulated order (`kind: 'reward-addon'`, the reward id/code/version, the buyer's own email) and the usual receipt. No recovery offer is shown on a reward order. No live payment.
- **Persistence:** `S.ent.redemptions[rewardId] = {orderId, identityId, at, discountCents}` plus `S.fulfilled[rewardId] = 'redeemed'`. A second attempt shows "Already redeemed" with a link to the original receipt and creates no order.
- **Limits:** no Cutroom license-ownership check (V2 had none); the tier-1 free-product claim flow still bypasses the order store; the "your progress has ended" wording is not enforced; (the campaign builder is connected as of Foundation Integrity E).

## Foundation Integrity E: campaign builder on versioned terms, consistent aggregates

- **One authority:** the campaign builder no longer keeps terms of its own. Editing an existing campaign (`#/seller/builder/<campaignId>`, or the older `?from=<id>`) reads and writes that campaign's **draft** in `S.camps` (the same draft the recovery page edits). Publishing makes the next immutable version. `formOf()` and `termsFromForm()` in `versions.js` convert between builder fields and terms; nothing is stored twice. Terms now also carry the campaign name, verification `rules` and sharing `settings` (join, destination, leaderboard, display, disclosure, end date) when they differ from the defaults, so unchanged seeded campaigns keep their exact original terms and text.
- **Creating campaigns:** a new campaign is held in `S.builder` only until it is first saved or launched. *Save draft* creates an unpublished record (`created: true`, no versions): it is not a campaign, has no reporting or enrollments, and shows as a draft card. *Launch* publishes terms v1 and adds it to `DEMO.CAMPAIGNS`/`DEMO.ci` (a projection, in publication order so stored campaign indexes never move). Older `S.drafts` saved before this are migrated into unpublished campaign drafts on load.
- **Publishing:** the same checks as the recovery page (`termIssues`: positive, strictly increasing thresholds, a name; Studio Pack Unlock keeps both tiers). Publishing an unchanged draft is refused. *Discard draft changes* / *Reset to published* restores the published terms.
- **Enrollments:** new enrollments take the terms published at that moment (`enrollBuyer`). Existing enrollments keep their frozen terms, and their progress and rewards are never re-evaluated against a newer version. Seeded people (and Maya) are enrolled under v1.
- **Aggregates:** `data.js` now evaluates every activity record under its participant's enrolled terms (`withTerms`) in `agg`, `progress` and `rankIn`, and exposes `m`, the reward metric of the participant's own mechanic (the existing visitors/emails/sales/points metric, nothing new). For one campaign `agg().byC[i].m` equals the sum of its participants' progress. The campaign list counts "unlocked" per participant against their own thresholds. The drilldown draws progress buckets per terms version ("Terms v2 (current)", "Terms v1") when versions are mixed, labels each participant's version, and says "mixed activity" if the activity type itself changed between versions. With a single version the views are unchanged.
- **Unchanged:** reward economics, eligibility and redemption (`redeemCheck`/`redeemReward`), the visual design, and every earlier regression check. The builder's reward-type list is unchanged; a threshold or label edit never changes the coupon percentage (`recovery.halfPct`).
- **Tests:** 51 new checks (43 `E:` checks plus 8 smoke checks of the campaign and builder routes at two widths; 206 in total) cover creation, saving and publishing, draft isolation, new vs existing enrollments, progress/aggregate consistency, reward eligibility and redemption, and persistence after reload.
- **Limitations:** a campaign made in the builder is published and reported but has no participant join page or buyer-journey entry point, so enrollment into it exists only through the store (`enrollBuyer(order, campaignId)`); the verification rules and share settings are stored and versioned but not enforced by the simulated activity; reward types other than the existing coupon at `unlock` are not redeemable (no new reward types, and the free-product claim flow is unchanged); editing the join mechanic or activity type of a live campaign creates a version whose members count different units (the views say so); simulated activity (`S.extra`) stores a campaign index, which is stable because campaigns are never deleted; there is no way to retire or delete a campaign in the prototype.

## Universal Page Studio (this Play)

The sales page Studio (`#/seller/studio`) is now a visual page builder. It still makes sales pages only, but its parts are written so later page types can reuse them. New files: `js/richtext.js` and `js/sections.js`, loaded before `js/studio.js`.

**Using it**

- **Click any text on the page** to edit it in place. Subheadlines, text sections, the guarantee promise and call-to-action text take formatting from the bar above the page: style (normal, heading, subheading), font, size, bold, italic, underline, colour, link, bulleted and numbered lists, alignment, clear formatting. Ctrl+B/I/U, undo and redo work.
- **Sections** (left): drag or use the arrows to reorder; a section's toolbar moves, duplicates or deletes it (delete has Undo); the **+** under a selected section adds one exactly there.
- **Design** (left): content width (narrow 680, standard 980, wide 1180 px), full-width or centered page with a backdrop and outline, spacing, divider lines, corners, fonts, colours.
- **Style** (right): the selected section's background, band or rounded card, outline, padding and text alignment.
- **Desktop / Mobile** previews are laid out at a true 1280 and 390 px and only the picture is scaled, so line breaks and heights match the published page.
- **New page** offers four starting templates: Classic long-form, Focused launch, Product showcase, Quick start.

**How it fits together**

| Part | Where | Notes |
| --- | --- | --- |
| Section registry | `SECTIONS` in `sections.js` | One entry per section type (11): label, icon, group, `pageTypes`, inspector fields, defaults, `render()`. The add menu, inspector and renderer are generated from it. To add a type, add an entry; to offer it on another page type, extend `pageTypes`. |
| Renderer | `renderPage(doc, {edit, device, thumb})` | The only renderer: Studio canvas, draft preview, published page and template thumbnails all use it. |
| Rich text | `richtext.js` | Stored as `{rt: 1, blocks: [{t, list, align, runs: [...]}]}`, never HTML. |
| Page look | `doc.layout`, `section.style` | Optional, and stored only when they differ from the defaults, so older pages are unchanged. |
| Templates | `TEMPLATES` in `sections.js` | Each builds a fresh document with its own section ids. The page record notes only `template: {id, version}`; changing a template never changes a page. |

**Safety rules**

- Text is escaped and every attribute is re-validated **each time it renders**, so even hand-edited saved data cannot inject markup. The editor reads its own DOM through an allowlist; scripts, embeds, forms and images are dropped. Paste is plain text.
- Links must be `https://`, `mailto:` or "this page's checkout" (`@checkout`, resolved on click like every other buy button). Fonts are system stacks; nothing is uploaded or downloaded.
- Plain text that was never formatted stays a plain string, so Cutroom and older drafts are byte-for-byte what they were.
- Templates and newly added sections use only facts from the page's own product record. Anything the seller must supply appears as a visible `[Add ...]` or `[Write ...]` note (one click selects it, typing replaces it), and **publishing is blocked until those notes are replaced or removed**. Checkout links inside text count as buy buttons in the existing checkout checks.

Draft/published revisions, history, listing sync and semantic checkout targets are the Foundation Integrity B code, unchanged in behaviour.

**Fixed along the way:** the published video player and FAQ items shared class names with their own section wrappers, so whole sections were painted as cards; the items are now `.sp-vid` and `.sp-qa`. Headings size to the page, not the browser window. The page footer and new sections use the page's own product and maker (they always said Kite Studio and Cutroom). The Studio fills the window again after a narrow window is widened.

**Tests** (from `distrobooth-main`; each starts its own server and browser, so they can run side by side):

```sh
node prototype/page-builder-bridge-funnels/tests/studio.cjs text     # 42: formatting, persistence, safety
node prototype/page-builder-bridge-funnels/tests/studio.cjs pages    # 55: templates, independence, sections, drafts, revisions, listing sync
node prototype/page-builder-bridge-funnels/tests/studio.cjs layout   # 39: widths, previews, responsive pages, checkout targets
node prototype/page-builder-bridge-funnels/tests/regression.cjs      # 206 earlier checks, file unchanged
```

`studio.cjs` with no argument runs all 163. Set `CHROME=` if Chrome or Edge is not found.

**Limits:** headlines, buttons and list items (bullets, benefits, quotes, FAQ) are plain text styled by the page design. One sales page per product, as before. Checkout is inert inside the Studio. Undo covers text while you are editing it and the last deleted section, not every change. The Studio is usable on a phone but designed for a desktop window. Everything is stored in this browser only.

**Not in this Play:** affiliate bridge pages, JV pages, funnels, timed video reveals, subscription trials, affiliate pixels, Simple/Advanced modes.

## Studio Build 1: preview and device controls

- **One Desktop/Phone switch** in the Studio. The prototype's phone frame, Labels and Reset are in the top bar's **Prototype** menu; the phone frame never wraps the Studio or draft preview.
- **Draft preview** has a bar that stays on screen with **Back to editor** and its own Desktop/Phone switch. It opens at the Studio's choice; Phone is a real 390 px viewport. On a real phone the page shows directly.
- **Returning** (the button or browser Back) restores page, selection, panel, device and scroll position. Scroll is kept per tab.
- **View live** and "Open published page" open a new tab.
- **Saves from another tab** redraw the Studio or a page only if what it shows changed; this tab keeps its own selection, panel and device.
- Tests: `node prototype/page-builder-bridge-funnels/tests/studio.cjs nav` (27 checks).

## Affiliate Bridge Pages Foundation

Open **Affiliate** in the prototype bar or choose **Promoting → Get link** in the marketplace. Select a product to copy a direct link or create a **Product review**, **Video-led recommendation**, or **Bonus-led recommendation**. The two named demo affiliates are selectable personas for testing page ownership in the same browser.

- The workspace lists each persona’s pages and their draft or published status. Pages have a locked product and use the existing Studio, rich text, preview, and revision history. Publish directly from Studio after replacing the bracketed prompts. Published links use `#/go/:affiliate/:slug` and render the selected live revision. Editing or restoring a draft leaves that revision intact.
- Product buttons and **Vendor product page** rich-text links take visitors to the product’s published sales page or marketplace listing. Bridge pages have no checkout, listing sync, or editable purchase destination.
- Direct and bridge redirects record the last valid product-specific affiliate touch in the browser tab for up to 30 days. A qualifying first simulated order snapshots the affiliate, product and mode, plus the bridge page ID when applicable. Self-referrals and repeat buyers do not receive a snapshot. Participant rewards and the existing checkout quote are separate.
- Bonus blocks describe affiliate-provided content. Verified bonus delivery, refunds and commissions require later work.
- These are client-side prototype controls with simulated personas. Bridge links open pages in the browser profile where the revision was saved. Shared publishing, authenticated access, and server-verified attribution require a backend.

Run `node prototype/page-builder-bridge-funnels/tests/affiliate.cjs` from `distrobooth-main` for the repeatable affiliate browser checks. Review the [desktop and mobile screenshots](screenshots/affiliate-bridge-pages/).

## Universal Studio Working Media

Serve `distrobooth-main` over loopback HTTP with `python -m http.server 8080 --bind 127.0.0.1`. Open [seller Studio](http://127.0.0.1:8080/prototype/page-builder-bridge-funnels/index.html#/seller/studio) or [Affiliate workspace](http://127.0.0.1:8080/prototype/page-builder-bridge-funnels/index.html#/a/home). Start or open a bridge draft to use the same Studio.

- Select a **Video** section, paste a YouTube, Vimeo or Loom HTTPS video link, then select **Play video** on the canvas (or **Test video** in the settings). **Play button text** changes the wording on the cover; the cover no longer names the provider, and a video section without a link is left off the live page. Existing video captions stay editable. The canvas shows a local cover and Test opens a separate player. With autoplay off, draft previews and published pages contact the provider only after Play. Optional autoplay starts muted after more than half of a cover becomes visible, once per rendered page. Reduced-motion visitors keep the cover. Provider permissions and browser policy can still affect playback.
- Select an **Image** section or **Headline**, choose **Hosted image**, and paste a direct HTTPS image URL. Enter alternative text or choose **Decorative image**, then set width and alignment. Images preserve their aspect ratio, load lazily, and omit the referrer. If the host rejects the request, the public page shows the alternative text. Built-in art and gradients remain available.
- Publish to apply media changes to the live revision. Draft replacements and removals leave earlier revisions intact. The provider must allow embedding. Use HTTP on localhost for testing, since YouTube requires an identifying referrer and file URLs do not provide one. Native uploads remain outside this prototype.
- Run `node tests/media.cjs` from this prototype folder for intercepted browser coverage. Run `node tests/capture-baseline.cjs - screenshots/working-media/baseline-defcb45` to compare the seeded and starter views to the checkpoint. To capture a new baseline, pass an output directory instead of `-` and omit the comparison directory.

## Universal Studio Simpler Defaults

- New sales pages, all four sales starters, and newly inserted checkout sections start in **Single column**. The checkout inspector still offers the two-column layout. Seeded pages and saved checkout choices keep their layout.
- Bridge pages start with a small footer disclosure. In Studio, open **Disclosure** to write your own wording and optionally repeat it near product buttons. The footer lives outside the page outline. An older published bridge keeps its top disclosure until you republish. Use wording and placement that clearly explain the relationship where readers can see it.
- A bridge can publish with a visible product button or a rich-text **Vendor product page** link on each device. The vendor destination still comes from the associated product. The Headline field formerly shown as “Eyebrow” is now **Small heading**.
- Under **Design**, select a **Font pairing** or choose **Heading font** and **Body font** separately. Presets replace both selections. The page uses local system fonts and a previously saved pairing keeps its original appearance.

Run `node tests/defaults.cjs` from this prototype folder for the focused checks. Run `node tests/capture-baseline.cjs - screenshots/working-media/baseline-defcb45 --existing` to compare seeded pages and legacy bridge fixtures to the checkpoint. The all-starters comparison also shows the intentional new checkout and disclosure defaults.

## Universal Studio Individual Elements

Open a seller or affiliate page in Studio and click a **Headline**, **Call to action**, **Text**, **Image**, or **Bullet points** element. The inspector breadcrumb shows its section and element. Click the parent in the breadcrumb or press Escape to step out of text editing and then return to section selection.

- Use **Up**, **Down**, or **Remove** in the element inspector. In a Headline section, you can select a dollar amount after the middle dot in a button label. Removing this promotional text leaves the checkout quote unchanged. Checkout remains one protected component.
- Structural edits store the versioned arrangement only for the edited section. Existing pages, published revisions, and sections with no arrangement keep their prior rendering. **Restore original layout** restores the order of remaining elements. Undo a removal to recover the removed content.
- **Undo** and **Redo** keep up to 50 draft edits per page in the current editor session. Text entry in one field groups into one step. Text fields retain their own undo shortcuts, and the page-level shortcuts work outside text fields. A full browser reload starts a fresh history.
- Videos, benefits, testimonials, FAQs, guarantees, affiliate bonuses, and checkout still use section-level tools. Links inside rich text and individual bullet items retain their existing editing controls.

Run `node tests/elements.cjs` from this prototype folder. The suite compares the legacy and materialized arrangements at 1280 px and 390 px. Use `node tests/capture-baseline.cjs - screenshots/individual-elements/baseline-build-2` to compare untouched pages with the post-Build-2 baseline.

## Universal Studio Text Formatting

- Open seller Studio at `#/seller/studio` or open an owned page from `#/a/home`. Click authored text on the canvas. Select words for bold, italic, underline, highlight or color. Set size for the field by placing the caret without selecting text. The largest sizes, 60 and 72, scale down in the phone layout. Clear formatting removes styling and keeps semantic product links.
- Headings, small headings, button labels, promotional prices, trust lines, bullets, captions, testimonials and the checkout heading use single-line editing. Body copy, subheadlines, benefit descriptions, FAQ answers, guarantees and bonuses also support paragraph styles, lists and links. The checkout quote, payment controls and buyer fields remain protected.
- **Save draft** confirms the browser stored the draft. Edits also save automatically. **Preview draft** displays the draft and **Publish** creates a public revision. Saving keeps the editor selection, scroll and undo history in the current tab.

From the prototype folder, run `node tests/formatting.cjs` for the focused checks. Add `--screenshots screenshots/universal-text` to capture examples. Run `node tests/capture-baseline.cjs - screenshots/universal-text/baseline-build-3` to compare untouched pages and starter templates at 1280 px and 390 px.

## Universal Studio Color and List Formatting

**One colour picker** (`js/color.js`) serves the brand colour, page background, backdrop, section background, text colour and highlight: saturation/brightness grid, hue strip, preview, HEX field, named presets, saved brand colours, the last eight recent colours, and a reset to the inherited colour where one exists. Presets keep their stored names; custom colours are stored as validated `#rrggbb`. The canvas previews while you drag, one completed choice is one undo step, **Escape** or Cancel restores the previous value, and a press elsewhere completes the choice. Contrast is reported and never blocks, except that the checkout keeps its existing light-background rule.

Saved and recent colours are private to the seller or to each affiliate. They live in `S.library[owner]`, never in a page or a published revision.

A light custom brand colour also stores dark button text (`theme.brandInk`). Pages nobody edits render as before.

**Whole bullet list:** press a bullet's check mark or the space beside its text, or use **All bullets** on the section (or **Format all bullets** in the inspector). The toolbar then sets font, size, bold, italic, underline, highlight, colours and alignment for every bullet. Style, list and link controls stay off. The heading and each bullet stay independently editable.

- The list style is stored once (`data.listStyle`); bullet words are not rewritten, and new bullets pick it up.
- A bullet's or word's own formatting wins over the list style, including switching off the list's bold, italic, underline or highlight.
- A later list change does not erase those overrides.
- **Clear formatting** on the whole list removes the list style and every bullet's own formatting, keeping the words. On a single bullet or selection it returns that text to the list style.

Colours follow the brand colour (buttons and section backgrounds); there is no separate card, border or per-button colour. A section's background picker also colours its card.

From the prototype folder, run `node tests/color.cjs`. Add `--screenshots screenshots/color-and-lists` to capture examples.

## Universal Studio Element Freedom

Open a section and choose **Add element**. Select an element on the canvas or in the expanded page outline to use **Add before**, **Add after**, **Duplicate**, **Replace**, **Move to section**, or **Remove**. Drag within the outline to reorder elements in the same section, or use **Up** and **Down**. A replacement that discards content asks for confirmation. Use **Undo**, **Redo**, **Save draft**, and **Preview draft** in the Studio toolbar.

Headline and Text sections accept all elements available to the page owner. Call to action, Image, and Bullet points have narrower menus. Product buttons keep their page’s protected checkout or vendor destination. Affiliates can use the same editor controls and publish when a tracked destination is visible on each device. Checkout remains a protected section.

Each added element stores its own copy, formatting, or media. In a bullet list, choose **Format all bullets** to set its inherited style. New bullets inherit it, and duplicated lists carry both the style and individual overrides. A move can target a compatible section that shows the element on its current devices and has room for its existing ID. Older sections materialize their preset on a structural edit.

From the prototype folder, run `node tests/element-freedom.cjs`. Add `--screenshots screenshots/element-freedom` to capture the walkthrough. Compare legacy pages and starter templates with `node tests/capture-baseline.cjs - screenshots/element-freedom/baseline-build-5`.

## Universal Studio Headlines, Buttons and Guarantees

New files: `js/guarantee.js` (product terms) and `js/blocks.js` (headline graphics, button appearance, link buttons).

**Headlines.** Select a headline and choose **Headline graphic**: instead of the words, or above, below, left or right of them. The graphic is a hosted HTTPS image with the usual width and alignment controls. The words always stay: they are the heading screen readers announce and the listing reads. A page has one `h1`, the first visible headline element, and the listing follows that element (the product line is used when there is none). Affiliate pages never change a vendor's listing.

**Buttons.** Select a button for **Solid**, **Outline** or **Text link**, then fill, text and border colors, border thickness, corner radius, padding, width, alignment and weight. Font, size, italic and underline come from the text toolbar. Untouched buttons look as before. On sales pages, an added button can point to an **External web address** (`https://` only). It opens in a new tab, never counts as a checkout destination, and cannot use checkout wording. Affiliate pages keep the vendor route only.

**Guarantees.** Each product has one guarantee setting, edited by the seller in the Guarantee section inspector or the **Listing** panel: on or off, days (0 for no limit), title and wording. It is not part of page Undo. Pages choose only presentation: days seal, hosted badge image or text only, and the badge position.

Revision behavior:

- Publishing a sales page stores the terms with the revision.
- The published page, listing, affiliate vendor block and new orders use those terms until the seller republishes. With no published sales page, the product setting applies at once.
- After a change the Studio shows **Unpublished changes**, and publishing is refused while page wording states different terms.
- Revisions published before this change use the catalog's 30-day default and look as before. Restoring a revision restores page content, not product terms.
- Each new order records the terms offered. Existing orders are not rewritten. Refunds and claims are not automated.

The wording check looks for guarantee or refund phrases and day counts. It does not understand weeks, months or unusual phrasing, so the seller and affiliate remain responsible for their words.

From the prototype folder, run `node tests/offers.cjs`. Add `--screenshots screenshots/headlines-buttons-guarantees` to capture examples.

### Universal Studio Build 8 — Layout Freedom

- In seller or affiliate Studio, select a Headline, Text, Bullet points, Image, or Call to action section and open **Layout**. Pick a one-, two-, or three-column preset. Add full-width rows above or below split rows with the row arrows. Use the row details to adjust proportions, alignment, spacing, and dividers. Select an element and open **Element layout** to move it to a column, align it independently, or control its Desktop and Phone visibility.
- Empty columns collapse unless **Keep when empty** is enabled. Phone layout can change stacking order, visibility, spacing and alignment while sharing the same content. A centered bullet list keeps left-aligned bullet text unless its existing bullet formatting specifies otherwise. Section, row, column and element cards share the Studio color picker.
- Opening an existing section leaves its arrangement untouched. Removing a row rehomes its content to the first column. Removing the last row returns to the standard section layout and removes its row and card settings. Undo restores the prior draft. **Save Draft** persists the layout, and **Publish** creates a separate revision after checking seller checkout and affiliate destinations.
- Checkout, Guarantee, Video, Benefits, Testimonials, FAQ and Affiliate bonus retain their existing section tools. Dividers appear between side-by-side columns. Browsers without CSS `reading-flow` may keep document tab order when phone columns are visually reordered.

From this folder, run `node tests/layout-freedom.cjs --screenshots screenshots/layout-freedom` for the focused browser checks and walkthrough. Compare the untouched seeded and starter pages with `node tests/capture-baseline.cjs - screenshots/layout-freedom/baseline`.

### Universal Studio Build 9 — Checkout Customization

Select **Checkout** in seller Studio to configure **Full name**, promotional price elements and the phone buy bar. New checkouts start in a single column with an optional name. Published checkouts without a saved name setting keep the field off. A required name must contain text. Email remains required and drives license delivery and attribution. Names stay in the product and offer session during checkout edits. A supplied name is saved on the simulated order when the field is enabled.

The phone buy bar can show the live quote or omit the price. Choose **Immediately** or a section whose bottom must pass the top of the phone viewport. If the section is too close to the end to pass the top, the bar can appear at the end of the page. Removed or phone-hidden sections fall back to Immediately. The bar steps aside when checkout is in view. Use **Preview draft** on Phone to test timing. Hiding promotional price elements leaves ordinary authored copy and checkout totals intact. The inspector flags USD amounts in visible managed price elements that differ from the matching base offer. Review ordinary prose and custom button labels separately.

Checkout shows the applicable product guarantee, and the receipt shows the terms recorded with that order. Disabled guarantees and older orders without a guarantee snapshot have no guarantee block. The field and guarantee block are the intended visual differences in the seller baseline.

Run `node tests/checkout-customization.cjs --screenshots screenshots/checkout-customization` from this folder for the browser checks and walkthrough.

### Operation Simplify — Simple Studio

Studio starts in **Simple**. Click the page to write and format text, or use **Outline** to jump between sections. **More → New sales page** creates the minimal starter for an eligible seller product. **Section settings** opens the inspector on demand. Use **Columns** for a plain split and **Add left / Add right** to place text, images, buttons or bullets where the section supports them. Videos open in a separate section.

Switch to **Advanced** to edit a custom layout or reach detailed settings. Both modes edit the same draft. The choice lasts for the current browser tab’s session. Existing published pages and template choices are available as before. Preview the draft on **Phone** to check stacking before publishing.

Run `node tests/simple-studio.cjs --screenshots screenshots/simple-studio` from this folder for the editor walkthrough and compatibility checks.

## Commercial decisions and remaining scope

Stated by the Head Coach. The prototype phase notes above identify the features currently implemented.

- Affiliates earn commission on the **entire attributed funnel**: order bumps, upsells and downsells. This is standard behavior, not a seller opt-in.
- Affiliates and viral participants are **separate promotion roles** for the same offer.
- Viral campaigns may reward **qualified traffic, verified email referrals or verified sales**. Traffic qualification requirements are **seller configurable**.
- Affiliates **control their own bridge page publishing** without seller preapproval.
- **Affiliate bonus delivery is approved.**
- **Affiliate commissions and viral participant rewards are separate compensation systems** (latest clarification). An affiliate does **not** receive inherited commissions from later purchases generated through a customer's viral reward link; the participant receives their configured viral reward. Inherited commission sharing may be explored later but is **not approved** for implementation. Existing direct affiliate and sponsor commission arrangements are separate from this decision. No commission functionality was added.
- **Affiliate purchase conversion pixels are deferred.**
- The initial funnel supports **one bump, one upsell and one downsell**.

A connected, zero-dependency static prototype exploring DistroBooth's next product layer alongside the existing `site/` demo:

1. **Viral Engine 2.0 (Seller & Participant)** — verified-first distribution command center, filterable leaderboards (with public participant preview), multi-mechanic campaign builder (`traffic`, `email`, `sales`, `points`), rewards & `$0`-order/coupon fulfillment, fraud/policy review queue, and a seller-branded mobile-first participant experience with passwordless return (one-time magic link + passkey).
2. **Checkout & Declined Order-Bump Recovery** — unticked-by-default order bumps, receipt-first confirmation, and an optional free referral path to earn a declined add-on without pressure or undisclosed charges.
3. **Hosted Sales Page Studio & Bullet Import** — section-based long-form page editor with inline checkout anywhere in the flow, CSS container-query desktop/phone layouts, optional marketplace listing sync, and a bring-your-own-assistant marketing bullet importer (`bullets/v1` JSON or plain/Markdown lists).
4. **Hosted vs. External Tracking & Modular Onboarding** — honest signal comparison across hosted pages, tagged external pages, and link-only setups (including Safari ITP, content-blocker, link-preview bot, and unattributed-traffic boundaries), plus component-detection onboarding.

## Non-interference & safety boundaries

- **Existing demo untouched:** `site/`, `tests/`, `tools/`, `docs/` and the original V2 prototype are unmodified. Links from the prototype to the existing demo (`../../site/index.html`) open in a new tab when served from the `distrobooth-main` root.
- **Isolated browser state:** The prototype uses `localStorage["distrobooth.proto.pbbf.v1"]` for shared demo data and session storage for per-tab Studio and affiliate context, with in-memory fallbacks. It never reads or mutates `marketplace.lab.v2`. Use **Prototype → Reset** (two-click confirm) in the top bar to restore the initial state.
- **Fictional commerce:** The seed data is generated in `js/data.js` (seed `0x5eed1216`, anchored to `2026-12-16` UTC). Default pages and templates make no external requests. An authored hosted image requests its source, and video playback or enabled autoplay contacts its provider. Payments, emails, and commerce tracking are simulated.
- **Unfound skill file surfaced plainly:** Step 1 of the Studio's **Import bullets** modal explicitly notes that the original marketing bullet-point skill file was not present in this repository rather than inventing its contents.

## Run locally

Serve from `distrobooth-main/` so both the new prototype and links to `../../site/index.html` work on the same loopback server:

```sh
cd distrobooth-main
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open:

- Prototype map: `http://127.0.0.1:8080/prototype/page-builder-bridge-funnels/`
- Existing demo: `http://127.0.0.1:8080/site/`

You can also open `prototype/page-builder-bridge-funnels/index.html` directly in a modern desktop or mobile browser (`?embed=1` mobile frame preview works best over `http://127.0.0.1`).

## Key routes

| Persona | Route | Purpose |
| --- | --- | --- |
| Map | `#/hub` | Overview, guided 11-step walkthrough, reality-label legend |
| Seller | `#/seller/command` | Verified vs. raw distribution gate, Sankey flow / mobile waterfall, daily trends, source conversion, next best actions |
| Seller | `#/seller/leaderboard` | Ranked by verified visitors/emails/sales, filterable by range/campaign/source, plus `?view=public` preview |
| Seller | `#/seller/campaigns` · `#/seller/campaign/:id` | Campaign cards, tier unlock histogram, participant table, nudge simulation |
| Seller | `#/seller/builder` | 6-step campaign configurator with live mini-phone participant preview and cost heuristic |
| Seller | `#/seller/rewards` · `#/seller/review` | Reward liability/fulfillment states and held-activity review queue |
| Seller | `#/seller/studio` | Visual page builder: edit on the page, rich text, sections, page and section design, templates, bullet importer, publish flow |
| Seller | `#/seller/recovery` | Order-bump and declined-bump referral recovery configurator with live thank-you preview |
| Seller | `#/seller/tracking` · `#/seller/setup` | Hosted vs. external signal matrix, attribution conflict rules, privacy limits, modular onboarding |
| Buyer | `#/shop` · `#/shop/:id` | Discovery with share-to-earn tags, shopping/promoting mode switch, inline listing checkout |
| Buyer | `#/page/cutroom` · `#/thanks/:orderId` · `#/checkout/addon` | Published hosted sales page, receipt-first bump recovery, and reward-coupon add-on checkout |
| Participant | `#/p/home` · `#/p/campaign/:id` · `#/p/rewards` · `#/p/share` · `#/p/activity` · `#/p/leaderboard` · `#/p/access` · `#/p/settings` | Maya Okafor's mobile-first dashboard, interactive activity simulator, coupon/free-product claiming, source-tagged share kit, and magic-link/passkey return |

## Data visualization palettes & accessibility

- **Categorical sources (`DEMO.SOURCES`):** `#338ced` (Direct message), `#e76624` (Email), `#00a888` (Community), `#d28e05` (Social post), `#e24d8b` (QR / in person) — five distinct dark-surface categorical slots.
- **Ordinal progression (`RAMP`):** `#8a4433` → `#b04f33` → `#d2603a` → `#e88466` → `#f4b19c` (single-hue terracotta ramp aligned with `--accent: #d54224`), paired with `#6f747b` (`GRAY`) for raw/unverified baselines.
- **Accessible alternatives:** Every primary chart includes an expandable **Table view** (`<details class="tv">`), keyboard-focusable tooltips (`data-tip`), `prefers-reduced-motion` support, and responsive layouts down to `320px`.

## Sales resources

`#/seller/resources` offers four original prompt kits (sales page, product bullets, mini and full video script) to copy or download for the seller's own AI assistant. Kit text lives in `js/sales-resources.js`; publish only original, reviewed wording there. Third-party training material stays out of this repository. Test: `node tests/sales-resources.cjs`.
