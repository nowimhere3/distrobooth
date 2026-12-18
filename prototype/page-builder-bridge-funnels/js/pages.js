'use strict';
/* Page document collection with draft / published revisions (Phase 0, part B).
   - A page is {id, type, draft, revisions[], published}. Bridge records also have an affiliate owner and locked product.
   - The draft is the only editable copy. Studio edits touch the draft and nothing public.
   - Publishing validates, then appends an immutable revision (deep copy of the draft).
   - Public routes and the marketplace listing read ONLY the published revision.
   - Restoring a revision copies it into the draft; it never publishes.
   Everything lives under S.pages in this prototype's own localStorage key. */

const clone = o => JSON.parse(JSON.stringify(o));
const SEED_AT = Date.UTC(2026, 11, 16, 9, 0);

/* minimal starter for any product (used for the second seeded page and "New page") */
function pageForProduct(p) {
  const g = productTerms(p.id), custom = g.title || g.wording || !g.days;
  const sec = (id, type, data) => ({id, type, show: {d: true, m: true}, data});
  return {
    product: p.id, slug: p.id,
    theme: {font: 'sans', brand: p.color, bg: '#fbf8f3', radius: 'round'},
    mobile: {stickyBar: true, compactHero: true, collapseBullets: true, checkoutAfter: 'same'},
    listingSync: true,
    sections: [
      sec('hero', 'hero', {eyebrow: 'By ' + p.maker, headline: p.line, sub: p.perks, cta: 'Get ' + p.name + ' · $' + p.price, art: 'product'}),
      sec('bullets', 'bullets', {heading: 'What you get', items: [p.perks, 'Works in a modern browser', 'One-time license · lifetime updates']}),
      sec('checkout', 'checkout', {heading: 'Get ' + p.name + ' today', layout: 'split', bump: true}),
      ...(g.enabled ? [sec('guarantee', 'guarantee', custom ? {} : {days: g.days, heading: guaranteeTitle(g), body: 'If ' + p.name + ' is not right for you, email us within ' + g.days + ' days for a full refund.'})] : []),
    ],
  };
}
function deepFreezeRev(o) { Object.values(o).forEach(v => v && typeof v === 'object' && deepFreezeRev(v)); return Object.freeze(o); }

function PGS() {
  if (!S.pages) {
    const cut = pageDefault(), wave = pageForProduct(product('wave'));
    S.pages = {
      order: ['pg_cutroom', 'pg_wave'],
      byId: {
        // Cutroom starts published (as the V2 demo flow expects); Waveform starts as a never-published draft.
        pg_cutroom: {id: 'pg_cutroom', type: 'sales', draft: cut, revisions: [{number: 1, at: SEED_AT, note: 'Initial version', doc: clone(cut)}], published: 1},
        pg_wave: {id: 'pg_wave', type: 'sales', draft: wave, revisions: [], published: null},
      },
    };
  }
  for (const id of S.pages.order) S.pages.byId[id].revisions.forEach(r => Object.isFrozen(r) || deepFreezeRev(r));   // revisions are re-frozen after a reload
  return S.pages;
}
const pageById = id => PGS().byId[id] || null;
const pageList = () => PGS().order.map(pageById);
const pageBySlug = slug => pageList().find(pg => pg.type === 'sales' && pg.draft.slug === slug) || null;
const pageForProductId = pid => PGS().order.map(id => PGS().byId[id]).find(pg => pg.type === 'sales' && pg.draft.product === pid) || null;
const SELLER_ACTOR = {role: 'seller'};
const bridgePage = pg => pg?.type === 'bridge';
function canEditPage(actor, pg) {
  if (!pg || !actor) return false;
  if (actor.role === 'seller') return pg.type === 'sales' && (!pg.owner || pg.owner.role === 'seller');
  return actor.role === 'affiliate' && bridgePage(pg) && pg.owner?.role === actor.role && pg.owner.id === actor.id;
}
const pagesFor = actor => pageList().filter(pg => canEditPage(actor, pg));
const affiliateStudioId = () => CURRENT.path.match(/^a\/studio\/([\w-]+)$/)?.[1];
const studioActor = () => CURRENT.path.startsWith('a/studio/') ? affiliateActor() : SELLER_ACTOR;
function curPage() {
  const actor = studioActor();
  if (actor.role === 'affiliate') {
    const pg = pageById(affiliateStudioId());
    return canEditPage(actor, pg) ? pg : null;
  }
  const pg = pageById(S.studio.pageId);
  return canEditPage(actor, pg) ? pg : pagesFor(actor)[0];
}
const publishedRev = pg => pg.published ? pg.revisions.find(r => r.number === pg.published) || null : null;
const sameDoc = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function pageState(pg) {
  const rev = publishedRev(pg);
  if (!rev) return 'draft';
  return sameDoc(pg.draft, rev.doc) && !termsStale(pg) ? 'published' : 'changes';
}
const PAGE_STATE_LABEL = {draft: 'Draft', published: 'Published', changes: 'Unpublished changes'};

// A new page is built fresh from a starter template (sections.js): its own document, its own section ids, no link back.
// The record keeps only which template version it started from, for support and future migrations.
function createPage(pid, tpl = 'starter', {minimal = false} = {}) {
  const g = PGS(), p = product(pid), tid = PAGE_TYPES.sales.templates.includes(tpl) ? tpl : 'starter', t = TEMPLATES[tid];
  let slug = pid, n = 2;
  while (pageBySlug(slug)) slug = pid + '-' + n++;
  const id = 'pg_' + slug.replace(/[^a-z0-9]+/gi, '_'), doc = minimal ? minimalSalesDoc(p) : t.build(p);
  doc.slug = slug;
  g.byId[id] = {id, type: 'sales', template: {id: tid, version: minimal ? 2 : t.version}, draft: doc, revisions: [], published: null};
  g.order.push(id);
  return g.byId[id];
}

/* ---------- semantic CTA model: where is checkout actually visible? ---------- */
// Phone placement can differ from desktop. Visibility per device is a pure function of the document.
function checkoutVisibility(doc) {
  const ck = doc.sections.find(s => s.type === 'checkout');
  return ck ? {exists: true, d: !!ck.show.d, m: !!ck.show.m} : {exists: false, d: false, m: false};
}
// Which devices show something that leads to checkout (hero button, CTA button, sticky bar, a "checkout" link in rich text)?
function ctaNeeds(doc) {
  const need = {d: false, m: false}, why = {d: [], m: []};
  for (const s of doc.sections) {
    const label = SECTION_TYPES[s.type]?.[0] || s.type;
    if (!pageAllowsSection('sales', s.type)) continue;
    for (const k of ['d', 'm']) {
      const destination = s.show[k] && authoredDestination(s, 'sales', k);
      if (!destination) continue;
      need[k] = true;
      why[k].push(destination === 'button' ? label + ' button' : 'checkout link in ' + label);
    }
  }
  if (doc.mobile.stickyBar && checkoutVisibility(doc).exists) { need.m = true; why.m.push('Sticky buy bar'); }
  return {need, why};
}
// Blocking issues. Publishing is refused while any exist.
function pageChecks(doc, pg) {
  const type = bridgePage(pg) ? 'bridge' : 'sales';
  const terms = type === 'bridge' ? liveTerms(pg.productId) : productTerms(doc.product);
  return [...elementIssues(doc, type), ...externalButtonIssues(doc, type), ...claimIssues(doc, type, terms), ...PAGE_TYPES[type].checks(doc, pg)];
}
function salesPageChecks(doc) {
  const issues = mediaIssues(doc), v = checkoutVisibility(doc), {need, why} = ctaNeeds(doc);
  if (!v.exists) {
    if (need.d || need.m) issues.push({id: 'no-checkout', text: 'Buttons or links on this page lead to checkout, but the page has no checkout section.', fix: 'Insert checkout in the Sections panel, or remove those buttons and links.'});
  } else {
    if (need.d && !v.d) issues.push({id: 'ck-hidden-d', text: `Checkout is hidden on desktop, but these lead to it there: ${why.d.join(', ').toLowerCase()}.`, fix: 'Show the checkout section on desktop, or hide those buttons and links on desktop.'});
    if (need.m && !v.m) issues.push({id: 'ck-hidden-m', text: `Checkout is hidden on mobile, but these lead to it there: ${why.m.join(', ').toLowerCase()}.`, fix: 'Show the checkout section on mobile, or hide those buttons and links on mobile.'});
  }
  const notes = templateNotes(doc);
  if (notes.length) issues.push({id: 'template-notes', text: `Unwritten [bracketed] notes are still on this page: ${[...new Set(notes)].join(', ')}.`, fix: 'Click each note and type your own words, or delete those sections.'});
  return issues;
}

/* ---------- publish / restore ---------- */
function publishPage(pg, actor = SELLER_ACTOR) {
  if (!canEditPage(actor, pg)) return {ok: false, issues: [{id: 'owner', text: 'This page belongs to another workspace.', fix: 'Open a page you own.'}]};
  const doc = bridgePage(pg) && !pg.draft.disclosure
    ? {...pg.draft, disclosure: defaultBridgeDisclosure(pg.owner.id)} : pg.draft;
  const issues = pageChecks(doc, pg);
  if (issues.length) return {ok: false, issues};
  const rev = publishedRev(pg);
  if (rev && sameDoc(doc, rev.doc) && !termsStale(pg)) return {ok: true, unchanged: true, number: rev.number};
  const number = pg.revisions.reduce((m, r) => Math.max(m, r.number), 0) + 1;
  pg.revisions.push(deepFreezeRev({number, at: Date.now(), note: number === 1 ? 'First publish' : 'Republished', doc: clone(doc), ...(pg.type === 'sales' ? {terms: productTerms(doc.product)} : {})}));
  pg.draft = doc;
  pg.published = number;
  return {ok: true, number};
}
function restoreRevision(pg, number, actor = SELLER_ACTOR) {
  if (!canEditPage(actor, pg)) return false;
  const rev = pg.revisions.find(r => r.number === number);
  if (!rev) return false;
  pg.draft = clone(rev.doc);   // becomes the working draft; the live page is untouched until republished
  return true;
}

/* ---------- marketplace listing projection (published revision only) ---------- */
function listingContent(p) {
  const base = {bullets: [p.perks, 'Works in a modern browser', 'One-time license · lifetime updates'], quotes: [], lead: p.line, fullPage: null, source: 'default', reason: 'No published sales page'};
  const pg = pageForProductId(p.id), rev = pg && publishedRev(pg);
  if (!rev) return base;
  base.fullPage = pg.draft.slug;   // full-page link is public only when a published revision exists
  if (!rev.doc.listingSync) return {...base, reason: 'Listing sync is off in the published page'};
  const pick = t => rev.doc.sections.find(s => s.type === t);
  const bl = (pick('bullets')?.data.items || []).map(rtPlain).filter(b => b.trim());
  const qs = (pick('testimonials')?.data.items || []).slice(0, 2).map(q => ({quote: rtPlain(q.quote), name: rtPlain(q.name), role: rtPlain(q.role)}));
  const h = mainHeadline(rev.doc);
  return {bullets: bl.length ? bl : base.bullets, quotes: qs, lead: h || p.line, fullPage: base.fullPage, source: 'page', reason: 'Using published revision ' + rev.number};
}
