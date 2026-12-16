# Public search surface and answer guides

## What is public

The public URL list is deliberately short. The demo is an explanation of how a campaign works, not a store with real offers.

| Relative URL | Reader's task | Structured data |
| --- | --- | --- |
| `./` | Try a verified referral and an affiliate sale | WebPage |
| `viral-upsell/` | Compare a buyer reward, order bump and affiliate commission, then rehearse a verified signup | WebPage |
| `blog/` | Choose a checkout question | Blog |
| `blog/verified-referral-rewards/` | Reward confirmed email referrals without paying for clicks | BlogPosting |
| `blog/affiliate-commission-holds/` | Schedule commissions around refunds | BlogPosting |
| `blog/viral-upsell-economics/` | Set a signup target for a discount or a free upgrade | BlogPosting |

Each URL serves HTML with a distinct title, description, canonical, Open Graph fields and a matching JSON-LD object. Guides have one main question, a direct answer, a worked example, links to evidence, publication date, organizational byline, a related article and a demo path. No JavaScript, cookies or sign-in required to read. Use the public directory URLs, not the offline download, in campaigns. The download includes local copies of all guides and needs JS.

A fragment such as `#/orders` is a **view inside the same document**. No unique page or indexing guarantee exists for these states. The sitemap never enumerates simulator states, fictional listings, links containing tokens, test receipts, votes or filters. The live DOM labels fictional and transactional sections with `data-nosnippet` as a snippet control, not access control. No Product, Review, AggregateRating, FAQ or merchant markup. No live seller records belong in static HTML, metadata, URLs or public assets. Future private pages must require server authorization; for separately served non-public documents use appropriate indexing controls as well. Never use robots rules as privacy protection.

### Viral Upsell walkthrough

The marketplace links to `viral-upsell/` both in the no-script introduction and in the interactive hero. The blog and its guides link there too. The feature page is readable without a script. Its `#compare` and `#walkthrough` anchors stay on the page. **Open marketplace demo** returns to Discover; **Try the Viral Upsell** starts the actual local simulation. Order bumps are a comparison only. The friend uses a fictional identity, not an email address. Verification, claiming and commissions are simulations. The feature page does not enroll anyone or send marketing.

Edit [tools/viral-upsell.cjs](../tools/viral-upsell.cjs) for this page. Keep its illustrative thresholds aligned with the default demo in `site/engine.js`. Rebuild after changing the copy or brand. Browser tests cover six public URLs, same-page anchors without scripts and a keyboard-only referral walkthrough including the free receipt on both the local server and portable file. The file uses `#/viral-upsell` for offline navigation only.

## Editorial source and release

1. Edit brand in `site/config.js`, editorial entries in `tools/guides.cjs`, layout or page metadata in `tools/search.cjs`, styles in `site/style.css`. The generator reads trusted repository configuration; guide body HTML is reviewed source, **not** a user-input template. Do not feed it seller content. The only generated parts of the demo shell are between public comment markers. Do not put app assets or scripts there.
2. Check sources, examples, byline, actual publication date and the seller-facing action before release. Keep the slug stable. For a removed or renamed page, explicitly retire the old generated file and arrange a real redirect where supported. Review changes before publication.
3. Run with a current Node runtime. The checked-in target is the existing GitHub project path. For a custom domain, prefix **both** generator commands with `SITE_URL=https://your-public-host.example/shop/` using the actual approved URL, trailing slash included. Never publish a localhost or staging canonical. Serve the same directory tree at that base; do not redirect every missing path to the SPA.

```sh
node tools/search.cjs
node tools/search.cjs --check
node --test tests/*.test.cjs
python3 tools/bundle.py preview.html
# The next two checks need Playwright Python. Set CHROMIUM to a local executable if needed.
python3 tests/search.py
python3 tests/smoke.py preview.html
```

4. Deploy only `site/` for a static preview **after approval**. A feature branch alone is not a Pages deploy. Never use the portable download as the hosted index. No indexing requests, accounts or external scripts are included here.

### Crawler controls

The project lives under `/distrobooth/`, **not at the origin root**. A project-level `/distrobooth/robots.txt` cannot set host policy. No root file is installed by this generator. With host-owner approval, inspect the actual origin's `/robots.txt`, CDN access and bot rules; preserve all unrelated paths and privacy rules. For this deployment the sitemap line to consider at the host root is:

```text
Sitemap: https://nowimhere3.github.io/distrobooth/sitemap.xml
```

Ensure public pages and CSS aren't inadvertently blocked for Googlebot or OAI-SearchBot if search discovery is desired. Do not add a broad new crawler group that bypasses existing restrictions. An intentionally separate GPTBot training preference should remain unchanged. Neither an AI-specific text file nor special schema is required for Google's generative surfaces. No guarantee of crawling, indexing, ranking, citation or rich appearance.

### Check after a release

- Fetch each sitemap location cold: final HTTPS 200, real HTML, exact canonical and working navigation with JS off. A missing guide should 404. Repeat with JS on, mobile and desktop, including redirects and a return to checkout. Check structured data matches what people can see; try Google's [Rich Results Test](https://search.google.com/test/rich-results) for articles. Simple WebPage/Blog markup need not earn a rich result.
- When the site owner is ready, inspect representative public URLs and sitemap status in [Search Console](https://search.google.com/search-console/about). Watch actual selected canonical, blocked resources, duplicate paths and rendering. Do not submit private routes or request indexing without approval.
- Review impressions, clicks and query fit by canonical guide; separately measure guide → demo starts and completions only if privacy-safe analytics is approved. No tracker is installed. An answer-engine mention is a sample observation, not a measured ranking. Test exact questions and paraphrases, recording date, surface and source URL. Never invent demand or attribution.
- Next high-value content: a seller's launch checklist with an annotated real demo and a first-person maker note; see [Product Hunt's launch page guide](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page). Add real approved listing URLs only when sellers can provide distinct, verifiable material. Don't mass-generate keyword variants or incentivize votes.

## Evidence and next product experiments

- **Reward delivery:** [One publisher reported missed reward email](https://www.reddit.com/r/beehiiv/comments/1d416mj/delivery_issues_with_referral_reward_emails/); [beehiiv documents pending status](https://www.beehiiv.com/support/article/13090848486551-referral-program-faq). Test recovery from the order independently of email, with credit issued once. Email confirmation alone isn't proof of an independent identity.
- **Affiliate risk:** [A seller asks about fake signups and refunds](https://www.reddit.com/r/SaaS/comments/10l9mgj/is_there_any_known_risk_when_offering_an/); [an affiliate discussion raises late refunds](https://www.reddit.com/r/AffiliateMarket/comments/1xzmmqe/how_long_do_you_hold_commissions_before_paying/). [Gumroad](https://gumroad.com/help/article/249-affiliate-faq) and [ThriveCart](https://support.thrivecart.com/help/how-are-commissions-paid-to-your-affiliates/) document different handling. A future ledger should separate pending, payable, paid, disputed and recovered balances on both tiers. No real funds move here.
- These are **anecdotes and documented product mechanics**, not prevalence, search-volume or conversion data. Verify each experiment against real seller feedback before expanding it.

## Primary references

- Google: [generative search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), [article markup](https://developers.google.com/search/docs/appearance/structured-data/article), [JavaScript and fragments](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [canonicals](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [sitemap scope](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [robots file location](https://developers.google.com/search/docs/crawling-indexing/robots/create-robots-txt).
- OpenAI: [OAI-SearchBot, GPTBot and ChatGPT-User](https://developers.openai.com/api/docs/bots).
