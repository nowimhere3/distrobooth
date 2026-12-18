'use strict';
/* Affiliate workspaces, bridge templates and attribution for this browser-only prototype. */
const DEMO_AFFILIATES = [
  {id: 'alex', name: 'Alex Rivera', email: 'alex@affiliate.example'},
  {id: 'sam', name: 'Sam Chen', email: 'sam@affiliate.example'},
];
const AFFILIATE_SESSION_KEY = STORE_KEY + '.affiliate';
const findAffiliate = id => DEMO_AFFILIATES.find(af => af.id === id);
function readAffiliateSession() {
  try { return JSON.parse(sessionStorage.getItem(AFFILIATE_SESSION_KEY)) || {}; } catch { return {}; }
}
let affiliateSession = readAffiliateSession();
function saveAffiliateSession() {
  try { sessionStorage.setItem(AFFILIATE_SESSION_KEY, JSON.stringify(affiliateSession)); } catch { /* memory only */ }
}
function clearAffiliateSession() {
  affiliateSession = {};
  saveAffiliateSession();
}
const activeAffiliate = () => findAffiliate(affiliateSession.actorId) || DEMO_AFFILIATES[0];
const affiliateActor = () => ({role: 'affiliate', id: activeAffiliate().id});
const bridgePath = pg => `go/${pg.owner.id}/${pg.slug}`;
const affiliateEditorPath = pg => `a/studio/${pg.id}`;
const publicPagePath = pg => bridgePage(pg) ? bridgePath(pg) : 'page/' + pg.draft.slug;
const editorPagePath = pg => bridgePage(pg) ? affiliateEditorPath(pg) : 'seller/studio';
const directReferralPath = (af, p) => `r/${af.id}/${p.id}`;
const bridgeReferralPath = pg => `${directReferralPath(findAffiliate(pg.owner.id), product(pg.productId))}/${pg.slug}`;
const bridgeTarget = (pg, preview) => preview
  ? `href="#/${esc(purchaseDestination(pg.productId))}" data-act="bridge-preview-link"`
  : `href="#/${esc(bridgeReferralPath(pg))}"`;

function bridgeBySlug(handle, slug) {
  if (!findAffiliate(handle)) return null;
  return pageList().find(pg => bridgePage(pg) && pg.owner?.role === 'affiliate' && pg.owner.id === handle && pg.slug === slug) || null;
}
function purchaseDestination(pid) {
  const pg = pageForProductId(pid), rev = pg && publishedRev(pg);
  return rev ? 'page/' + rev.doc.slug : 'shop/' + pid;
}
function affiliateLink(path) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '/' + path;
  return url.href;
}

const BRIDGE_TEMPLATES = {
  review: {name: 'Product review', desc: 'Lead with your own assessment, then send readers to the vendor.', sections: () => [
    sec('text', {heading: 'My review', body: '[Write your own experience with the product, including who it may suit.]'}),
  ]},
  video: {name: 'Video-led recommendation', desc: 'Make room for a demo and explain what viewers should look for.', sections: () => [
    sec('video', {url: '', caption: '[Write a caption for your video]', length: ''}),
    sec('text', {heading: 'What to look for', body: '[Write the context for your video and why it may be useful.]'}),
  ]},
  bonus: {name: 'Bonus-led recommendation', desc: 'Describe an affiliate-provided bonus and its terms.', sections: () => [
    sec('bonus', SECTIONS.bonus.defaults()),
  ]},
};
function studioSectionDefaults(type, p, bridge) {
  const data = clone(secDefault(type, p));
  if (!bridge) return data;
  if (type === 'hero') return {...data, eyebrow: 'Product recommendation', headline: p.name, sub: '[Write your introduction]', cta: 'Visit the product page'};
  if (type === 'cta') return {...data, heading: 'Explore ' + p.name, sub: 'See current details from ' + p.maker + '.', button: 'Visit the product page'};
  if (type === 'video') return {...data, caption: '[Write a caption for your video]', length: ''};
  return data;
}
function createBridgePage(pid, template, actor) {
  const p = product(pid), t = PAGE_TYPES.bridge.templates.includes(template) && BRIDGE_TEMPLATES[template];
  if (actor?.role !== 'affiliate' || actor.id !== activeAffiliate().id || !p || !t) return null;
  const baseSlug = p.id + '-' + template;
  let slug = baseSlug, n = 2;
  while (bridgeBySlug(actor.id, slug)) slug = baseSlug + '-' + n++;
  const id = `pg_bridge_${actor.id}_${slug}`;
  const doc = baseDoc(p, {font: 'editorial', bg: '#ffffff', radius: 'soft'});
  doc.slug = slug;
  doc.listingSync = false;
  doc.mobile.stickyBar = false;
  doc.disclosure = defaultBridgeDisclosure(actor.id);
  doc.sections = [
    sec('hero', {eyebrow: t.name, headline: p.name, sub: '[Write a short introduction in your own words]', cta: 'Visit the product page', art: 'product'}),
    ...t.sections(p),
    sec('cta', {heading: `Explore ${p.name}`, sub: `See current details from ${p.maker}.`, button: 'Visit the product page'}, {style: {bg: 'tint'}}),
  ];
  const pg = {id, type: 'bridge', owner: {...actor}, productId: p.id, slug, template: {id: template, version: 1}, draft: doc, revisions: [], published: null};
  const g = PGS();
  g.byId[id] = pg;
  g.order.push(id);
  return pg;
}
function defaultBridgeDisclosure(affiliateId) {
  return {text: `${findAffiliate(affiliateId).name} may earn a commission if you buy through the links on this page.`, nearButtons: false};
}
function bridgeDisclosureText(doc, pg) {
  const text = typeof doc.disclosure?.text === 'string' ? doc.disclosure.text.trim() : '';
  return text || defaultBridgeDisclosure(pg.owner.id).text;
}
function bridgeChecks(doc, pg) {
  const issues = [];
  if (!product(pg.productId) || doc.product !== pg.productId || doc.slug !== pg.slug) {
    issues.push({id: 'bridge-product', text: 'The associated product and page address are locked.', fix: 'Restore a valid revision or create a new bridge page.'});
  }
  if (doc.sections.some(s => !pageAllowsSection('bridge', s.type))) {
    issues.push({id: 'bridge-section', text: 'This page contains a section that affiliates cannot publish.', fix: 'Remove the unsupported section.'});
  }
  if (!['d', 'm'].every(v => doc.sections.some(s => s.show[v] && pageAllowsSection('bridge', s.type) && authoredDestination(s, 'bridge', v)))) {
    issues.push({id: 'bridge-cta', text: 'Each screen size needs a visible link to the vendor product.', fix: 'Show a product button or use Vendor product page when adding a text link on Desktop and Phone.'});
  }
  if (doc.disclosure && (typeof doc.disclosure.text !== 'string' || !doc.disclosure.text.trim())) {
    issues.push({id: 'bridge-disclosure', text: 'Add wording for your affiliate disclosure.', fix: 'Explain the relationship in the Disclosure panel.'});
  }
  const notes = templateNotes(doc, 'bridge');
  if (notes.length) issues.push({id: 'template-notes', text: `Unwritten [bracketed] notes are still on this page: ${[...new Set(notes)].join(', ')}.`, fix: 'Replace the notes with your own words or remove those sections.'});
  return issues;
}

// The last validated referral in this browser tab is tracked per product. No commission or reward is calculated.
const AFFILIATE_WINDOW = 30 * 24 * 60 * 60 * 1000;
const normalizedBuyer = email => String(email || '').trim().toLowerCase();
function orderAffiliateTouch(pid, email, orders) {
  const touch = affiliateSession.touches?.[pid], af = findAffiliate(touch?.affiliateId), buyer = normalizedBuyer(email);
  if (!af || !buyer || touch.productId !== pid || Date.now() - touch.at > AFFILIATE_WINDOW || normalizedBuyer(af.email) === buyer) return null;
  if (orders.some(o => o.kind !== 'reward-addon' && normalizedBuyer(o.email) === buyer)) return null;
  return {...touch};
}
function referralRedirect(handle, pid, slug) {
  const af = findAffiliate(handle), p = product(pid);
  const pg = slug ? bridgeBySlug(handle, slug) : null;
  if (!af || !p || (slug && (!pg || pg.productId !== pid || !publishedRev(pg)))) return null;
  return {title: 'Opening the product page', html: '', after: () => {
    (affiliateSession.touches ||= {})[pid] = {affiliateId: af.id, productId: pid, mode: pg ? 'bridge' : 'direct', ...(pg ? {bridgePageId: pg.id} : {}), at: Date.now()};
    saveAffiliateSession();
    history.replaceState(null, '', '#/' + purchaseDestination(pid));
    render();
  }};
}
route('r/:handle/:product/:slug', referralRedirect);
route('r/:handle/:product', (handle, pid) => referralRedirect(handle, pid));
ACT['bridge-preview-link'] = () => toast('Draft preview · published buttons open the vendor’s product page');

function affiliateWorkspace(title, body) {
  const af = activeAffiliate();
  return {title, html: `<main class="af-work">
    <div class="af-top">${a('a/home', 'Affiliate workspace', 'af-home')}<label>Prototype persona <select data-on="af-persona" aria-label="Prototype affiliate persona">${DEMO_AFFILIATES.map(x => `<option value="${x.id}"${x.id === af.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
    ${body}</main>`, watch: () => JSON.stringify(pagesFor(affiliateActor()))};
}
function copyPromotion(path, label) {
  const url = affiliateLink(path);
  return `<div class="af-copy"><input type="text" readonly value="${esc(url)}" aria-label="${esc(label)}">${btn('copy', icon('copy', 14) + ' Copy link', 'b-soft b-sm', url)}</div>`;
}
route('a/home', () => {
  const pages = pagesFor(affiliateActor());
  return affiliateWorkspace('Affiliate workspace', `<header class="af-head"><div class="eyebrow">Affiliate promotions</div><h1>Bridge pages</h1><p>Send visitors straight to a product, or give them your own review, demo or bonus first.</p>
    <form class="af-product" data-on="af-promote"><label class="fld"><span>Choose a product to promote</span><select name="product">${DEMO.CATALOG.map(p => `<option value="${p.id}">${esc(p.name)} · ${esc(p.maker)}</option>`).join('')}</select></label><button class="btn b-primary">Promote product ${icon('right', 15)}</button></form>
    </header><section class="af-pages"><h2>My bridge pages</h2>${pages.length ? pages.map(pg => {
      const p = product(pg.productId), state = pageState(pg), rev = publishedRev(pg);
      return `<article class="af-card af-page"><div class="af-page-top"><div><small>${esc(p.name)} · ${esc(BRIDGE_TEMPLATES[pg.template.id].name)}</small><h3>${esc(rtPlain(pg.draft.sections.find(s => s.type === 'hero')?.data.headline) || p.name)}</h3></div><span class="af-state af-${state}">${PAGE_STATE_LABEL[state]}</span></div>
        <div class="row-a">${a(affiliateEditorPath(pg), 'Edit in Studio', 'btn b-brand b-sm')}${a(bridgePath(pg) + '?preview=1', 'Preview draft', 'btn b-ghost b-sm')}${rev ? a(bridgePath(pg), 'View published page', 'btn b-ghost b-sm') : ''}</div>
        ${rev ? copyPromotion(bridgePath(pg), 'Public promotional link') : '<p class="fine">Publish from Studio to get a public promotional link.</p>'}</article>`;
    }).join('') : '<p class="af-empty">Your pages will appear here when you create a draft.</p>'}</section>`);
});
route('a/promote/:id', id => {
  const p = product(id);
  if (!p) return null;
  const af = activeAffiliate();
  return affiliateWorkspace('Promote ' + p.name, `<header class="af-head"><div class="eyebrow">${esc(p.maker)}</div><h1>Promote ${esc(p.name)}</h1><p>Both links can be used for the same product.</p></header>
    <section class="af-card af-direct"><h2>Direct affiliate link</h2><p>Send visitors to the vendor’s ${purchaseDestination(p.id).startsWith('page/') ? 'published sales page' : 'marketplace listing'}.</p>${copyPromotion(directReferralPath(af, p), 'Direct affiliate link')}</section>
    <section class="af-pages"><h2>Create a bridge page</h2><div class="af-templates">${Object.entries(BRIDGE_TEMPLATES).map(([key, t]) => `<article class="af-card"><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p>${btn('af-create', 'Create draft ' + icon('right', 14), 'b-brand b-sm', key)}</article>`).join('')}</div></section>`);
});
ON.submit['af-promote'] = form => {
  const p = product(new FormData(form).get('product'));
  if (p) go('a/promote/' + p.id);
};
ON.change['af-persona'] = el => {
  if (!findAffiliate(el.value)) return;
  affiliateSession.actorId = el.value;
  saveAffiliateSession();
  render();
};
ACT['af-create'] = el => {
  const pid = CURRENT.path.match(/^a\/promote\/([\w-]+)$/)?.[1];
  const pg = createBridgePage(pid, el.dataset.v, affiliateActor());
  if (!pg) return;
  S.studio.sel = null;
  S.studio.panel = 'content';
  save();
  go(affiliateEditorPath(pg));
};
