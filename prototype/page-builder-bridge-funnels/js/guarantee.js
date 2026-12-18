'use strict';
/* Product guarantee terms: one authoritative record per product. Pages hold presentation only.

   - The seller's setting (S.guarantees[productId], else the catalog default) is what drafts and the Studio show.
   - Publishing a sales page freezes the terms with the revision (revision.terms). Buyers see those terms on the
     published page, the marketplace listing, affiliate pages and new orders until the seller republishes.
   - Revisions published before this setting existed use the catalog default, so they look exactly as before.
   - A product with no setting and no catalog default makes no guarantee claim at all.
   - Orders keep the terms that were live when they were placed. Refunds and claims are not automated. */

const NO_GUARANTEE = Object.freeze({enabled: false, days: 0, title: '', wording: ''});
const guaranteeDays = v => Math.max(0, Math.min(365, Math.round(Number(v) || 0)));   // 0 = no time limit
function cleanTerms(v) {
  if (!v || typeof v !== 'object' || v.enabled === false) return {...NO_GUARANTEE};
  return {enabled: true, days: guaranteeDays(v.days), title: String(v.title ?? '').trim().slice(0, 80), wording: String(v.wording ?? '').trim().slice(0, 400)};
}
const catalogTerms = pid => cleanTerms(product(pid)?.guarantee);
// What the seller typed, kept while the guarantee is switched off so it can be switched on again.
function storedTerms(pid) {
  const own = S.guarantees?.[pid], base = product(pid)?.guarantee;
  return {enabled: !!base, days: base?.days ?? 30, title: '', wording: '', ...(own || {})};
}
const productTerms = pid => cleanTerms(storedTerms(pid));
function setTerms(pid, patch) {
  (S.guarantees ||= {})[pid] = {...storedTerms(pid), ...patch};
  return save();
}
const revisionTerms = (rev, pid) => rev.terms ? cleanTerms(rev.terms) : catalogTerms(pid);
// The terms a buyer is offered right now.
function liveTerms(pid) {
  const pg = pageForProductId(pid), rev = pg && publishedRev(pg);
  return rev ? revisionTerms(rev, pid) : productTerms(pid);
}
const sameTerms = (a, b) => JSON.stringify(cleanTerms(a)) === JSON.stringify(cleanTerms(b));
function termsStale(pg) {
  if (pg?.type !== 'sales') return false;
  const rev = publishedRev(pg);
  return !!rev && !sameTerms(revisionTerms(rev, pg.draft.product), productTerms(pg.draft.product));
}

/* ---------- wording derived from the terms ---------- */
const guaranteeTitle = t => t.title || (t.days ? `${t.days}-day money-back guarantee` : 'Money-back guarantee');
const guaranteeShort = t => !t.enabled ? '' : t.title || (t.days ? `${t.days}-day guarantee` : 'Money-back guarantee');
const guaranteeBody = (t, p) => t.wording || `If ${p.name} isn’t right for you, email ${p.maker}${t.days ? ` within ${t.days} days` : ''} for a full refund.`;
const trustLineFor = t => [guaranteeShort(t), 'one-time price', 'secure checkout'].filter(Boolean).join(' · ');
const summaryOfTerms = t => t.enabled ? guaranteeTitle(t) : 'No guarantee';

/* ---------- authored claims that contradict the terms ---------- */
const CLAIM_WORDS = /money[- ]back|guarantee|full refund|refunds? you|change your mind/i;
const CLAIM_DENIED = /\b(?:no|non)[- ](?:refunds?|guarantees?|money[- ]back)\b|\bnot (?:guaranteed|refundable)\b/i;
function claimConflicts(text, t) {
  if (!CLAIM_WORDS.test(text) || CLAIM_DENIED.test(text)) return false;
  return !t.enabled || [...text.matchAll(/(\d+)[\s-]*days?\b/gi)].some(m => Number(m[1]) !== t.days);
}
const authoredStrings = v => isRich(v) ? [rtPlain(v)] : typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(authoredStrings) : [];
// Customer quotes are their own words and the checkout is generated, so neither is checked.
function claimSections(doc, pageType, t) {
  return doc.sections.filter(s => {
    if (!pageAllowsSection(pageType, s.type) || !(s.show.d || s.show.m) || s.type === 'testimonials' || s.type === 'checkout') return false;
    if (s.type === 'guarantee') {
      if (!t.enabled) return false;   // buyers do not see this section
      if (s.data.days != null && Number(s.data.days) !== t.days) return true;
    }
    const own = Object.keys(s.data).filter(k => k !== EXTRA_CONTENT && ['d', 'm'].some(v => renderedField(s, pageType, k, v))).map(k => s.data[k]);
    const extra = sectionElements(s, pageType).filter(n => n.extra && ['d', 'm'].some(v => elementVisible(n, v))).map(n => extraContent(s, n.id));
    return [...own, ...extra].flatMap(authoredStrings).some(text => claimConflicts(text, t));
  });
}
function claimIssues(doc, pageType, t) {
  const found = [...new Set(claimSections(doc, pageType, t).map(s => SECTIONS[s.type]?.label || s.type))];
  if (!found.length) return [];
  const now = t.enabled ? `“${guaranteeTitle(t)}”` : 'no guarantee';
  return [{id: 'guarantee-claim', text: `Guarantee wording in ${found.join(', ')} does not match the product setting (${now}).`,
    fix: pageType === 'bridge' ? 'Remove the claim or match the vendor’s terms.' : 'Edit the words, use the product wording, or change the product guarantee.'}];
}
