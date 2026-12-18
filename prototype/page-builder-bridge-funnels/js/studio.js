'use strict';
/* Universal Page Studio (sales pages) + published page route + bullet import workflow.
   Sections, the renderer and templates live in sections.js; rich text in richtext.js.
   The renderer uses CSS container queries, so the same markup adapts in the
   editor's phone preview and on a real phone. No third-party fonts/images. */

function PAGE() { return curPage().draft; }   // the working draft of the page open in the Studio

ACT['sp-video'] = el => { if (!el.closest('.st-canvas')) toast('Demo video placeholder · no media is loaded'); };

/* =========================== PUBLISHED PAGE =========================== */
route('page/:slug', slug => {
  const pg = pageBySlug(slug);
  return pg ? hostedPage(pg) : null;
});
route('go/:handle/:slug', (handle, slug) => {
  const pg = bridgeBySlug(handle, slug);
  const preview = CURRENT.q.get('preview') === '1';
  if (!pg || !product(pg.productId) || (preview ? !canEditPage(affiliateActor(), pg) : !publishedRev(pg))) return null;
  return hostedPage(pg);
});
function hostedPage(pg) {
  const bridge = bridgePage(pg) ? pg : null;
  const preview = CURRENT.q.get('preview') === '1', rev = publishedRev(pg), p = product(bridge ? pg.productId : pg.draft.product);
  if (!preview && !rev) return {title: 'Page not published', html: `<div class="thanks light"><main class="th-in"><section class="th-receipt"><div class="acc-ic">${icon('info', 28)}</div>
    <h1>This page isn’t published yet</h1><p>${esc(p.name)} has only a draft. Public pages show published revisions only.</p>
    <div class="row-a">${a('shop/' + p.id, 'See the listing', 'btn b-soft')}${a('seller/studio', 'Open in studio', 'btn b-brand')}</div></section></main></div>`};
  const doc = preview ? pg.draft : rev.doc;
  const editor = editorPagePath(pg), publicPath = publicPagePath(pg);
  // draft preview: opens at the Studio's Desktop/Phone choice; the bar's switch changes only the preview
  const dev = CURRENT.q.get('d') || (S.studio.device === 'mobile' ? 'm' : 'd');
  const framed = preview && dev === 'm' && !EMBED && innerWidth > 500;   // a real phone needs no frame
  if (preview && !PVFRAME) {
    if (lastPath !== CURRENT.path) pvFromStudio = lastPath === editor;
    if (!bridge && S.studio.pageId !== pg.id) { S.studio.pageId = pg.id; S.studio.sel = null; save(); }
  }
  const coupon = CURRENT.q.get('coupon');
  if (!bridge && coupon) { const ss = session(p); if (ss.coupon !== coupon) { ss.coupon = coupon; ss.couponDraft = null; save(); } }   // suggestion scoped to this product's checkout session only
  const size = (v, ic, label) => `<button type="button" data-act="pv-dev" data-v="${v}" aria-pressed="${dev === v}">${icon(ic, 14)} ${label}</button>`;
  const bar = preview && !PVFRAME ? `<div class="unpub pv-bar">
      ${btn('pv-back', icon('back', 14) + ' Back to editor', 'b-primary b-sm', editor)}
      <span class="pv-t">${icon('eye', 14)} Draft preview, not public${rev ? ' · the public page shows revision ' + rev.number : ' · nothing is published yet'}</span>
      ${innerWidth > 500 && !EMBED ? `<div class="seg" role="group" aria-label="Preview size">${size('d', 'monitor', 'Desktop')}${size('m', 'phone', 'Phone')}</div>` : ''}</div>` : '';
  const watch = () => {
    const g = pageById(pg.id); if (!g) return '';
    if (bridge) return JSON.stringify(preview ? [g.draft, g.published] : publishedRev(g));
    const s = framed ? {} : session(p);   // the framed checkout saves its own input; that must not reload the frame
    return JSON.stringify([preview ? g.draft : publishedRev(g)?.doc, s.plan, s.bump, s.coupon]);
  };
  const page = framed
    ? `<div class="phone-stage pv-stage"><div class="phone"><div class="phone-notch"></div><iframe id="preview-frame" title="Phone preview of the draft" src="index.html?embed=1&amp;pv=1#/${esc(publicPath)}?preview=1"></iframe></div></div>`
    : `<div class="host-bar"><span>${icon('lock', 12)} ${esc(hostedAddress(pg))}</span>${cap('new', bridge ? 'Affiliate page' : 'Hosted page')}</div>
    ${renderPage(doc, {bridge, preview})}`;
  return {title: p.name, html: `<div class="hosted">${bar}${page}</div>`, watch, after: () => { placePreviewBar(); if (!framed) watchBuybar(); }};
}
const hostedAddress = pg => bridgePage(pg) ? `go.distrobooth.example/${pg.owner.id}/${pg.slug}` : 'kite.distrobooth.example/' + pg.draft.slug;
/* ---------- draft preview navigation ---------- */
let pvFromStudio = false;
function placePreviewBar() { const bar = $('.pv-bar'); if (bar) bar.style.top = ($('.pbar')?.offsetHeight || 0) + 'px'; }   // stays under the app header
window.addEventListener('resize', placePreviewBar);
Object.assign(ACT, {
  // the browser's own Back when we came from the Studio (keeps history tidy); frame navigation would confuse it, so not then
  'pv-back': el => { if (pvFromStudio && !$('#preview-frame')) history.back(); else go(el.dataset.v); },
  'pv-dev': el => { history.replaceState(null, '', '#/' + CURRENT.path + '?preview=1&d=' + el.dataset.v); render(); },
});

/* ---------- where the seller was in the Studio (kept per tab) ---------- */
const VIEW_KEY = STORE_KEY + '.view';
let stViews = {};
try { stViews = JSON.parse(sessionStorage.getItem(VIEW_KEY)) || {}; } catch { /* memory only */ }
// Canvas position is "this section, this far into it", so it survives edits, zoom and a Desktop/Phone switch.
function captureStudioView() {
  const root = $('.studio'), sc = $('.st-scroll'), vp = $('.st-vp'); if (!root || !sc || !vp) return;
  const z = +vp.dataset.z || 1, top = sc.getBoundingClientRect().top;
  const at = $$('.st-vp .sp-s[data-sid]').find(x => x.getClientRects().length && x.getBoundingClientRect().bottom > top + 1);
  stViews[root.dataset.page] = {sid: at?.dataset.sid, off: at ? (top - at.getBoundingClientRect().top) / z : 0, y: sc.scrollTop, win: scrollY, left: $('.st-left')?.scrollTop || 0, right: $('.st-right')?.scrollTop || 0};
  try { sessionStorage.setItem(VIEW_KEY, JSON.stringify(stViews)); } catch { /* memory only */ }
}
function forgetStudioViews() { stViews = {}; try { sessionStorage.removeItem(VIEW_KEY); } catch { /* memory only */ } }
function restoreStudioView() {
  const v = stViews[$('.studio')?.dataset.page]; if (!v) return;
  const sc = $('.st-scroll'), z = +$('.st-vp').dataset.z || 1;
  $('.st-left').scrollTop = v.left; $('.st-right').scrollTop = v.right;
  if (v.win) window.scrollTo(0, v.win);
  if (!v.y) return;
  const el = v.sid && canvasSection(v.sid);
  sc.scrollTop = el?.getClientRects().length ? sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top + v.off * z : v.y;
}

/* Semantic CTA: resolve the checkout that is actually visible for the current viewport at click time. */
function visibleCheckout(root) {
  return $$('[data-ckw]', root).find(w => w.getClientRects().length > 0 && !w.closest('.is-hidden'));
}
ACT['goto-checkout'] = el => {
  const t = visibleCheckout(el.closest('.sp') || document);
  if (!t) { toast('Checkout isn’t shown on this screen size'); return; }
  t.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
  t.querySelector('input,button')?.focus({preventScroll: true});
};
function watchBuybar() {
  const bar = $('.sp-buybar'); if (!bar || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => { bar.classList.toggle('away', es.some(e => e.isIntersecting)); }, {threshold: .15});
  $$('#checkout,#checkout-m').forEach(el => io.observe(el));
}

/* =========================== STUDIO =========================== */
/* Layout: header (page, status, device, publish) · left: Sections / Design / Mobile / Listing · centre: formatting bar + the page
   rendered at a real viewport width (1280 desktop, 390 phone), scaled to fit · right: the selected section's inspector.
   Text is edited directly on the page; the inspector carries the same fields plus section style. */
const VIEWPORT = {d: 1280, m: 390};
const stDev = () => S.studio.device === 'mobile' ? 'm' : 'd';
const secById = id => PAGE().sections.find(s => s.id === id);
const SEL = () => secById(S.studio.sel);
// field paths such as 'heading', 'items.2' and 'items.2.t' use getPath/setPath from campaigns.js

route('seller/studio', studioScreen);
route('a/studio/:id', studioScreen);
function studioScreen() {
  const pg = curPage();
  if (!pg) return null;
  const doc = pg.draft, st = S.studio, pst = pageState(pg), prev = publishedRev(pg), bridge = bridgePage(pg);
  if (bridge && st.panel === 'listing') st.panel = 'content';
  if (!bridge) st.pageId = pg.id;
  if (!doc.sections.some(s => s.id === st.sel)) st.sel = doc.sections[0]?.id;
  const mob = st.device === 'mobile', dev = mob ? 'm' : 'd';
  const html = `<div class="studio dark" data-page="${esc(pg.id)}" style="--pbrand:${esc(doc.theme.brand)}">
    <header class="st-top">
      <a class="st-back" href="#/${bridge ? 'a/home' : 'seller/command'}" aria-label="Back to ${bridge ? 'affiliate' : 'seller'} workspace">${icon('back', 18)}</a>
      <div class="st-title"><select class="st-pgsel" data-on="st-page" aria-label="Page">${pagesFor(studioActor()).map(q => `<option value="${esc(q.id)}" ${q.id === pg.id ? 'selected' : ''}>${esc(bridge ? product(q.productId).name + ' · ' + q.slug : product(q.draft.product).name + ' · sales page')}</option>`).join('')}</select><small>${titleSmall(pg)}</small></div>
      ${prodChip(pg)}
      <span class="grow"></span>
      <div class="seg st-devseg" role="group" aria-label="Preview size"><button type="button" data-act="st-dev" data-v="desktop" aria-pressed="${!mob}" title="Desktop preview (1280px)">${icon('monitor', 15)}<span>Desktop</span></button><button type="button" data-act="st-dev" data-v="mobile" aria-pressed="${mob}" title="Phone preview (390px)">${icon('phone', 15)}<span>Phone</span></button></div>
      <span class="st-sep" aria-hidden="true"></span>
      ${bridge ? '' : btn('st-new-page', icon('plus', 15) + ' New page', 'b-ghost b-sm')}
      ${btn('st-history', icon('clock', 15) + ' History', 'b-ghost b-sm')}
      ${a(publicPagePath(pg) + '?preview=1', icon('eye', 15) + ' Preview draft', 'btn b-ghost b-sm')}
      ${prev ? liveLink(pg, icon('globe', 15) + ' View live', 'btn b-ghost b-sm') : ''}
      ${btn('st-publish', pubLabel(pst), 'b-primary b-sm')}
    </header>
    <div class="st-body">
      <aside class="st-left" aria-label="Page panels">${leftPanel(pg)}</aside>
      <main class="st-canvas" aria-label="Page canvas">
        ${fmtBar()}
        <div class="st-stage ${mob ? 'mob' : ''}">
          <div class="st-frame">${mob ? '<div class="st-notch"></div>' : `<div class="st-chrome"><i></i><i></i><i></i><span>${icon('lock', 11)} ${esc(hostedAddress(pg))}</span></div>`}
            <div class="st-scroll"><div class="st-fit"><div class="st-vp" style="width:${VIEWPORT[dev]}px">${renderPage(doc, {edit: true, device: dev, bridge: bridge ? pg : null})}</div></div></div>
          </div>
          <div class="st-cap"><span class="fb-hint" aria-live="polite">${icon('edit', 13)}<span>Click any text on the page to edit it</span></span>${mob ? `${icon('phone', 13)} <span>Phone preview · 390px wide</span>` : `${icon('monitor', 13)} <span>Desktop preview · 1280px wide</span><span class="seg sm st-zoom" role="group" aria-label="Zoom"><button type="button" data-act="st-zoom" data-v="fit" aria-pressed="${st.zoom !== '100'}">Fit <b class="st-zl"></b></button><button type="button" data-act="st-zoom" data-v="100" aria-pressed="${st.zoom === '100'}">100%</button></span>`}</div>
        </div>
      </main>
      <aside class="st-right" aria-label="Section inspector">${rightPanel()}</aside>
    </div></div>`;
  return {title: bridge ? 'Affiliate bridge page studio' : 'Sales page studio', html, after: studioAfter, watch: () => JSON.stringify([curPage(), bridge ? null : S.recovery])};
}
// the public page opens beside the editor, which stays exactly where it was
const liveLink = (pg, label, cls) => `<a class="${cls}" href="#/${esc(publicPagePath(pg))}" target="_blank" rel="noopener" title="Opens in a new tab">${label}</a>`;
function titleSmall(pg) {
  const pst = pageState(pg), prev = publishedRev(pg);
  return `${status(pst === 'published' ? 'live' : pst === 'changes' ? 'scheduled' : 'draft', PAGE_STATE_LABEL[pst])} ${prev ? 'Live: revision ' + prev.number : 'Not public'}`;
}
const pubLabel = pst => icon('globe', 15) + (pst === 'draft' ? ' Publish' : pst === 'changes' ? ' Republish' : ' Published');
function prodChip(pg) {
  if (bridgePage(pg)) return `<span class="st-prod ok" title="Purchase destination and product are locked">${icon('lock', 14)} Vendor product · ${esc(product(pg.productId).name)}</span>`;
  const doc = pg.draft;
  const p = product(doc.product), hasCk = doc.sections.some(s => s.type === 'checkout');
  return `<span class="st-prod ${hasCk ? 'ok' : ''}">${icon(hasCk ? 'check' : 'cart', 14)} ${hasCk ? 'Checkout: ' + esc(p.name) + ' $' + p.price : 'No checkout in page'}</span>`;
}
function sectionTitle(s) { const d = s.data; return d.headline || d.heading || d.caption || (s.type === 'checkout' ? product(PAGE().product).name : ''); }

/* ---------- left panels ---------- */
function leftPanel(pg) {
  const st = S.studio, panel = st.panel || 'content';
  const panels = [['content', 'Sections'], ['theme', 'Design'], ['mobile', 'Mobile']];
  if (!bridgePage(pg)) panels.push(['listing', 'Listing']);
  const tabs = `<div class="tabs sm st-tabs" role="tablist">${panels.map(([k, l]) => `<button type="button" role="tab" data-act="st-panel" data-v="${k}" aria-selected="${panel === k}">${l}</button>`).join('')}</div>`;
  return tabs + ({content: sectionsPanel, theme: designPanel, mobile: mobilePanel, listing: listingPanel}[panel] || sectionsPanel)(pg);
}
function sectionsPanel(pg) {
  const doc = pg.draft, st = S.studio, p = product(doc.product), hasCk = doc.sections.some(s => s.type === 'checkout');
  return `${hasCk || bridgePage(pg) ? '' : `<button type="button" class="st-insert" data-act="st-insert-ck">${icon('cart', 18)}<span><b>Insert checkout</b><small>${esc(p.name)} · $${p.price} · one click</small></span>${icon('plus', 16)}</button>`}
    <div class="st-ph"><b>Page outline</b><small>${doc.sections.length} section${doc.sections.length === 1 ? '' : 's'}</small></div>
    <ol class="st-list" aria-label="Page sections">${doc.sections.map((s, i) => { const reg = SECTIONS[s.type]; return `<li class="st-li ${s.id === st.sel ? 'on' : ''} ${s.type === 'checkout' ? 'is-ck' : ''}" draggable="true" data-sid="${s.id}">
      <span class="grip" aria-hidden="true" title="Drag to reorder">${icon('grip', 14)}</span>
      <button type="button" class="st-li-b" data-act="st-pick" data-v="${s.id}">${icon(reg.icon, 15)}<span><b>${reg.label}</b><small>${esc(sectionTitle(s))}</small></span></button>
      ${s.show.d && s.show.m ? '' : `<span class="st-hid">Hidden: ${[!s.show.d && 'desktop', !s.show.m && 'mobile'].filter(Boolean).join(', ')}</span>`}
      <span class="st-vis">${btn('st-vis', icon('monitor', 13), 'iconbtn ' + (s.show.d ? 'on' : ''), s.id + ':d', `title="${s.show.d ? 'Shown' : 'Hidden'} on desktop" aria-label="${reg.label}: ${s.show.d ? 'shown' : 'hidden'} on desktop" aria-pressed="${s.show.d}"`)}${btn('st-vis', icon('phone', 13), 'iconbtn ' + (s.show.m ? 'on' : ''), s.id + ':m', `title="${s.show.m ? 'Shown' : 'Hidden'} on mobile" aria-label="${reg.label}: ${s.show.m ? 'shown' : 'hidden'} on mobile" aria-pressed="${s.show.m}"`)}</span>
      <span class="st-mv">${i ? btn('st-move', icon('up', 13), 'iconbtn', s.id + ':-1', `aria-label="Move ${reg.label} up"`) : '<i></i>'}${i < doc.sections.length - 1 ? btn('st-move', icon('down', 13), 'iconbtn', s.id + ':1', `aria-label="Move ${reg.label} down"`) : '<i></i>'}</span></li>`; }).join('')}</ol>
    <button type="button" class="st-addbtn" data-act="st-add-menu" aria-haspopup="menu">${icon('plus', 15)} Add section</button>
    <button type="button" class="st-ai" data-act="st-import">${icon('wand', 16)}<span><b>Import bullets</b><small>From your own AI assistant</small></span></button>
    <p class="fine">Click any text on the page to edit it. Drag sections here, or use the arrows. Hover a section on the page for move, duplicate and delete, and the + between sections to add one.</p>`;
}
function designPanel(pg) {
  const doc = pg.draft, th = doc.theme, L = layoutOf(doc);
  const seg = (act, k, opts, cur) => `<div class="seg seg-txt">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
  return `<div class="st-grp"><b>Content width</b><div class="st-widths">${Object.entries(LAYOUT.width).map(([k, [l, px]]) => `<button type="button" data-act="st-lay" data-k="width" data-v="${k}" aria-pressed="${L.width === k}"><i class="wd wd-${k}" aria-hidden="true"><span></span></i><span>${l}<small>${px}px</small></span></button>`).join('')}</div>
      <small class="muted">How wide text and images may grow. The page stays centered on any screen.</small></div>
    <div class="st-grp"><b>Page frame</b>${seg('st-lay', 'frame', Object.entries(LAYOUT.frame).map(([k, [l]]) => [k, l]), L.frame)}
      ${L.frame === 'boxed' ? `<div class="st-sub"><span class="muted sm">Backdrop</span><div class="swatches">${Object.entries(LAYOUT.backdrop).map(([k, [l, c]]) => `<button type="button" style="background:${c.replace('var(--brand)', th.brand)}" data-act="st-lay" data-k="backdrop" data-v="${k}" aria-pressed="${L.backdrop === k}" aria-label="${l} backdrop" title="${l}"></button>`).join('')}</div>
        <div class="checks">${toggle('st-lay-t', L.border, 'Outline around the page', 'border')}</div></div>` : ''}</div>
    <div class="st-grp"><b>Space between sections</b>${seg('st-lay', 'spacing', Object.entries(LAYOUT.spacing).map(([k, [l]]) => [k, l]), L.spacing)}
      <div class="checks">${toggle('st-lay-t', L.dividers, 'Thin divider lines between sections', 'dividers')}</div></div>
    <div class="st-grp"><b>Buttons & corners</b>${seg('st-theme', 'radius', [['round', 'Round'], ['soft', 'Soft'], ['square', 'Square']], th.radius)}</div>
    <div class="st-grp"><b>Font pairing</b>${PAGE_FONTS.map(k => { const [l, hf, bf] = FONTS[k]; return `<button type="button" class="st-font ${th.font === k ? 'on' : ''}" data-act="st-theme" data-k="font" data-v="${k}" aria-pressed="${th.font === k}"><span style="font-family:${esc(hf)}">${l}</span><small style="font-family:${esc(bf)}">Aa · Headings and body text</small></button>`; }).join('')}</div>
    <div class="st-grp"><b>Brand color</b><div class="swatches">${BRANDS.map(c => `<button type="button" style="background:${c}" data-act="st-theme" data-k="brand" data-v="${c}" aria-pressed="${th.brand === c}" aria-label="Brand ${c}"></button>`).join('')}<label class="swc" title="Custom color"><input type="color" value="${esc(th.brand)}" data-on="st-color" data-k="brand" aria-label="Custom brand color"></label></div></div>
    <div class="st-grp"><b>Page background</b><div class="bgs">${BGS.map(([c, l]) => `<button type="button" data-act="st-theme" data-k="bg" data-v="${c}" aria-pressed="${th.bg === c}"><i style="background:${c}"></i>${l}</button>`).join('')}</div></div>
    <p class="fine">System fonts only: pages load fast and nothing is fetched from font services. Each section can also have its own background, padding and shape in its Style tab.</p>`;
}
function mobilePanel(pg) {
  const doc = pg.draft;
  if (bridgePage(pg)) return `<div class="checks">${toggle('st-mob', doc.mobile.compactHero, 'Compact hero: image below the headline', 'compactHero')}${toggle('st-mob', doc.mobile.collapseBullets, 'Collapse long bullet lists after 4', 'collapseBullets')}</div>
    <p class="fine">Each section has its own phone visibility control. The affiliate disclosure is shown on every screen size.</p>`;
  return `<p class="sm muted">Phones get their own layout, not a shrunken desktop.</p>
    <div class="checks">${toggle('st-mob', doc.mobile.stickyBar, 'Sticky “Buy now” bar', 'stickyBar')}${toggle('st-mob', doc.mobile.compactHero, 'Compact hero: image below the headline', 'compactHero')}${toggle('st-mob', doc.mobile.collapseBullets, 'Collapse long bullet lists after 4', 'collapseBullets')}</div>
    <label class="fld"><span>On phones, place checkout</span><select data-on="st-ckafter">${[['same', 'Same place as desktop'], ...doc.sections.filter(s => s.type !== 'checkout').map(s => [s.id, 'After ' + SECTIONS[s.type].label.toLowerCase() + ': ' + sectionTitle(s).slice(0, 28)])].map(([v, l]) => `<option value="${esc(v)}" ${doc.mobile.checkoutAfter === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <p class="fine">Per-section visibility is on each section’s phone icon. Testimonials become a swipeable row on phones, large text shrinks to fit, and wallet buttons come first in checkout.</p>
    ${S.studio.device !== 'mobile' ? '<p class="fine">Choose Phone at the top to see these settings on the page.</p>' : ''}`;
}
function listingPanel(pg) {
  const doc = pg.draft, p = product(doc.product), pst = pageState(pg);
  return `<p class="sm muted">Your marketplace listing can reuse the <b>published</b> page content. One source, two layouts. Drafts never appear on the listing.</p>
    <div class="checks">${toggle('st-sync', doc.listingSync, 'Use headline, bullets and testimonials on my listing')}</div>
    <p class="sm"><b>Listing right now:</b> ${esc(listingContent(p).reason)}. ${pst === 'changes' ? 'Draft edits, including this switch, reach the listing only when you republish.' : ''}</p>
    ${a('shop/' + p.id, icon('store', 14) + ' Open listing', 'btn b-ghost b-sm')}
    <p class="fine">Listing = short, scannable, marketplace chrome. Hosted page = long-form, your brand, checkout in the flow. ${cap('extends')}</p>`;
}

/* ---------- inspector (generated from the section registry) ---------- */
function rightPanel() {
  const s = SEL();
  if (!s) return `<div class="ins-empty">${icon('layers', 22)}<b>Nothing selected</b><p class="muted sm">Click a section on the page, or pick one from the outline.</p></div>`;
  const reg = SECTIONS[s.type], tab = S.studio.itab === 'style' ? 'style' : 'content';
  return `<div class="ins-h">${icon(reg.icon, 16)}<span class="grow"><b>${reg.label}</b><small>${esc(reg.desc)}</small></span>${btn('st-dup', icon('copy', 14), 'iconbtn', s.id, `title="Duplicate section" aria-label="Duplicate ${reg.label}"`)}${btn('st-del', icon('trash', 14), 'iconbtn', s.id, `title="Delete section" aria-label="Delete ${reg.label}"`)}</div>
    <div class="ins-vis"><span class="muted sm">Show on</span>${toggle('st-vis', s.show.d, 'Desktop', s.id + ':d')}${toggle('st-vis', s.show.m, 'Mobile', s.id + ':m')}</div>
    <div class="tabs sm ins-tabs" role="tablist">${[['content', 'Content'], ['style', 'Style']].map(([k, l]) => `<button type="button" role="tab" data-act="st-itab" data-v="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    <div class="ins-body">${tab === 'style' ? styleFields(s) : inspectorFields(s, reg).map(f => insField(s, f)).join('')}</div>`;
}
function inspectorFields(s, reg) {
  if (!bridgePage(curPage())) return reg.fields;
  if (!reg.pageTypes.includes('bridge')) return [];
  return reg.fields.filter(f => (s.type !== 'video' || f.k !== 'url') && f.kind !== 'upload')
    .map(f => f.hint ? {...f, hint: 'This button always opens the vendor’s approved product page.'} : f);
}
function insField(s, f, path = f.k) {
  const val = path ? getPath(s.data, path) : undefined;
  const hint = f.hint ? `<small class="muted">${esc(f.hint)}</small>` : '';
  const dk = `data-k="${esc(path)}"`;
  switch (f.kind) {
    case 'text': return `<label class="fld"><span>${esc(f.label)}</span><input value="${esc(val ?? '')}" data-on="st-f" ${dk} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}>${hint}</label>`;
    case 'para': return `<label class="fld"><span>${esc(f.label)}</span><textarea rows="${f.rows || 3}" data-on="st-f" ${dk}>${esc(val ?? '')}</textarea>${hint}</label>`;
    case 'number': return `<label class="fld"><span>${esc(f.label)}</span><input type="number" min="${f.min ?? ''}" max="${f.max ?? ''}" value="${esc(val ?? '')}" data-on="st-f" ${dk}></label>`;
    case 'select': return `<label class="fld"><span>${esc(f.label)}</span><select data-on="st-fsel" ${dk}>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${(val ?? f.options[0][0]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    case 'rich': return `<div class="fld"><span>${esc(f.label)} ${isRich(val) ? '<em class="ins-tag">Formatted</em>' : ''}</span><button type="button" class="ins-rich" data-act="st-focus" data-v="${esc(s.id + ':' + path)}"><span class="ins-rich-prev">${esc(rtPlain(val).slice(0, 240)) || '<i>Empty</i>'}</span><small>${icon('edit', 12)} Edit and format on the page</small></button></div>`;
    case 'list': {
      const items = val || [];
      return `<div class="fld ins-list"><span>${esc(f.label)} <small class="muted">${items.length}</small></span><ol class="ins-items">${items.map((it, i) => `<li><div class="ins-item-h"><b>${esc(f.item)} ${i + 1}</b><span class="grow"></span>${i ? btn('st-item', icon('up', 12), 'iconbtn', `${path}:${i}:up`, `aria-label="Move ${esc(f.item)} ${i + 1} up"`) : ''}${i < items.length - 1 ? btn('st-item', icon('down', 12), 'iconbtn', `${path}:${i}:down`, `aria-label="Move ${esc(f.item)} ${i + 1} down"`) : ''}${btn('st-item', icon('trash', 12), 'iconbtn', `${path}:${i}:del`, `aria-label="Remove ${esc(f.item)} ${i + 1}"`)}</div>
        ${f.sub ? f.sub.map(sf => insField(s, sf, `${path}.${i}.${sf.k}`)).join('') : `<input value="${esc(it)}" data-on="st-f" data-k="${esc(path + '.' + i)}" aria-label="${esc(f.item)} ${i + 1}">`}</li>`).join('')}</ol>
        ${items.length < (f.max || 99) ? `<button type="button" class="btn b-ghost b-sm" data-act="st-item-add" data-v="${esc(path)}">${icon('plus', 14)} Add ${esc(f.item.toLowerCase())}</button>` : ''}</div>`;
    }
    case 'import': return `<button type="button" class="st-ai" data-act="st-import">${icon('wand', 16)}<span><b>Write bullets with your own AI assistant</b><small>Get the skill, generate, paste back here</small></span></button>`;
    case 'upload': return `<button type="button" class="btn b-ghost b-sm" data-act="st-upload">${icon('upload', 14)} Replace image</button>`;
    case 'note': return `<p class="fine">${esc(f.text)}</p>`;
    case 'product': { const p = product(PAGE().product); return `<label class="fld"><span>Product</span><select disabled><option>${esc(p.name)} · $${p.price} one-time${p.plan ? ' · $' + p.plan + '/mo' : ''} (connected)</option></select></label>`; }
    case 'bump': return `<div class="checks">${toggle('st-bump', s.data.bump, 'Show the Studio Pack order bump (unticked)')}</div><p class="fine">${icon('lock', 12)} The bump is always unticked with its price shown. ${a('seller/recovery', 'Bump & recovery settings')}</p><p class="fine">The checkout is shown for layout only in the Studio. Try it in Preview draft.</p>`;
  }
  return '';
}
function styleFields(s) {
  const sty = styleOf(s), noDark = s.type === 'checkout';
  const seg = (k, opts) => `<div class="seg seg-txt">${opts.map(([v, l]) => `<button type="button" data-act="st-sty" data-k="${k}" data-v="${v}" aria-pressed="${sty[k] === v}">${l}</button>`).join('')}</div>`;
  const bgs = [['', 'Page', 'var(--pg-swatch)'], ...Object.entries(SEC_BG).filter(([, v]) => !(noDark && v[2] === 'dark')).map(([k, [l, c]]) => [k, l, c.replace('var(--brand)', 'var(--pbrand)').replace('var(--tint-base)', '#ffffff')])];
  return `<div class="st-grp"><b>Background</b><div class="sec-bgs">${bgs.map(([k, l, c]) => `<button type="button" data-act="st-sty" data-k="bg" data-v="${k}" aria-pressed="${sty.bg === k}" title="${l}"><i style="background:${c}"></i><span>${l}</span></button>`).join('')}</div></div>
    <div class="st-grp"><b>Shape</b>${seg('box', [['flat', 'Full-width band'], ['card', 'Card']])}<small class="muted">A card sits inside the content width with rounded corners.</small></div>
    <div class="checks">${toggle('st-sty-t', sty.border, 'Outline', 'border')}</div>
    <div class="st-grp"><b>Padding</b>${seg('pad', Object.entries(SEC_PAD))}</div>
    ${['checkout', 'video', 'image'].includes(s.type) ? '' : `<div class="st-grp"><b>Text alignment</b>${seg('align', [['', 'Default'], ['left', 'Left'], ['center', 'Center']])}</div>`}
    <p class="fine">Applies to this section only. Width, spacing and fonts for the whole page are in Design.</p>`;
}

/* ---------- partial refresh (keeps scroll, focus and selection) ---------- */
function refreshCanvas() {
  const vp = $('.st-vp'), sc = $('.st-scroll'); if (!vp) return;
  const pg = curPage(), y = sc.scrollTop; vp.innerHTML = renderPage(pg.draft, {edit: true, device: stDev(), bridge: bridgePage(pg) ? pg : null}); fitZoom(); sc.scrollTop = y;
  rteToolbar(); restoreFocus();
}
function refreshPanels({left = true, right = true} = {}) {
  const swap = (q, html) => { const el = $(q); if (!el) return; const y = el.scrollTop; el.innerHTML = html; el.scrollTop = y; };
  if (left) swap('.st-left', leftPanel(curPage()));
  if (right) swap('.st-right', rightPanel());
  syncChrome();
}
const studioRefresh = (o = {}) => { refreshCanvas(); refreshPanels(o); };
function syncChrome() {
  const pg = curPage(), tl = $('.st-title small'), pb = $('[data-act=st-publish]'), chip = $('.st-prod'), root = $('.studio');
  if (tl) tl.innerHTML = titleSmall(pg);
  if (pb) pb.innerHTML = pubLabel(pageState(pg));
  if (chip) chip.outerHTML = prodChip(pg);
  root?.style.setProperty('--pbrand', pg.draft.theme.brand);
  for (const s of pg.draft.sections) { const sm = $(`.st-li[data-sid="${s.id}"] .st-li-b small`); if (sm && sm.textContent !== sectionTitle(s)) sm.textContent = sectionTitle(s); }
}
// soft selection: canvas and outline classes + inspector, without re-rendering the canvas (keeps the text cursor)
function selectSection(id, {scroll = false} = {}) {
  S.studio.sel = id; save();
  $$('.st-vp .sp-s.sel').forEach(x => x.classList.remove('sel'));
  $$(`.st-vp .sp-s[data-sid="${id}"]`).forEach(x => x.classList.add('sel'));
  $$('.st-li').forEach(li => li.classList.toggle('on', li.dataset.sid === id));
  refreshPanels({left: false});
  if (scroll) scrollToSel();
}
// a checkout moved on phones is on the canvas twice: work with the copy this preview shows
function canvasSection(id) { const all = $$(`.st-vp .sp-s[data-sid="${id}"]`); return all.find(x => x.getClientRects().length) || all[0]; }
function scrollToSel() {
  requestAnimationFrame(() => {
    const sc = $('.st-scroll'), el = canvasSection(S.studio.sel); if (!sc || !el) return;
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 24;
    sc.scrollTo({top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  });
}
function focusField(sid, k, at = 'end') { S.studio.focus = {sid, k, at}; restoreFocus(); }
function restoreFocus() {
  const f = S.studio.focus; if (!f) return;
  const el = $(`.st-vp [data-ed="${f.sid}"][data-k="${f.k}"]`); if (!el) return;
  S.studio.focus = null;
  el.focus({preventScroll: true});
  const r = document.createRange(); r.selectNodeContents(el); if (!noteOnly(el.textContent)) r.collapse(f.at !== 'end');
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  const sc = $('.st-scroll'), br = el.getBoundingClientRect(), sr = sc?.getBoundingClientRect();
  if (sc && (br.top < sr.top + 20 || br.bottom > sr.bottom - 20)) sc.scrollTop += br.top - sr.top - sr.height / 3;
}
// Fit the 1280px desktop viewport into the canvas (or show it at 100% with horizontal scroll). The page is laid out at its
// real width and only the picture is scaled, so line breaks and heights are exactly those of the published page.
let stRO = null;
function fitZoom() {
  const stage = $('.st-stage'), vp = $('.st-vp'), box = $('.st-fit'); if (!stage || !vp) return;
  const root = $('.studio'); root.style.setProperty('--sttop', Math.round(root.getBoundingClientRect().top + scrollY) + 'px');   // the app header wraps on narrow windows
  const w = VIEWPORT[stDev()], avail = stage.clientWidth - 28 - (stDev() === 'm' ? 12 : 2) - 12;
  const fit = Math.max(0.2, Math.min(1, Math.floor(avail / w * 100) / 100));
  const z = stDev() === 'd' && S.studio.zoom === '100' ? 1 : fit;
  vp.dataset.z = z; vp.style.setProperty('--zi', (1 / z).toFixed(4)); vp.style.transform = z === 1 ? '' : `scale(${z})`;
  box.style.width = w * z + 'px'; box.style.height = z === 1 ? '' : Math.ceil(vp.offsetHeight * z) + 'px';
  const zl = $('.st-zl'); if (zl) { zl.textContent = Math.round(fit * 100) + '%'; zl.closest('.st-zoom').hidden = fit === 1; }   // nothing to choose when the page already fits
}
function studioAfter() {
  stRO?.disconnect();
  if ('ResizeObserver' in window && $('.st-stage')) { stRO = new ResizeObserver(fitZoom); stRO.observe($('.st-stage')); stRO.observe($('.st-vp')); }
  fitZoom(); rteToolbar(); restoreStudioView(); restoreFocus();
}
// full render that keeps the panels' and canvas' scroll positions
function rerender() {
  const keep = ['.st-scroll', '.st-left', '.st-right'].map(q => [q, $(q)?.scrollTop || 0]);
  render();
  keep.forEach(([q, y]) => { const el = $(q); if (el) el.scrollTop = y; });
}

/* ---------- edits ---------- */
// clicking an unwritten [Write …] note selects all of it, so typing replaces it
document.addEventListener('click', e => {
  const t = e.target.closest?.('.st-vp [data-ed], .st-right input, .st-right textarea'); if (!t) return;
  if (t.matches('input,textarea')) { if (noteOnly(t.value) && t.selectionStart === t.selectionEnd) t.select(); return; }
  const box = t.dataset.rich != null ? e.target.closest('p,li,h2,h3,h4') || t : t, sel = getSelection();
  if (document.activeElement === t && sel.isCollapsed && noteOnly(box.textContent)) sel.selectAllChildren(box);
});
// inspector fields
ON.input['st-f'] = el => {
  const s = SEL(); if (!s) return;
  const k = el.dataset.k, v = el.type === 'number' ? Number(el.value) : el.value;
  setPath(s.data, k, v); save();
  const live = $$(`.st-vp [data-ed="${s.id}"][data-k="${k}"]`);
  if (live.length && typeof v === 'string') live.forEach(x => { x.textContent = v; });
  else refreshCanvas();
  syncChrome();
};
ON.change['st-fsel'] = el => { const s = SEL(); if (!s) return; setPath(s.data, el.dataset.k, el.value); save(); refreshCanvas(); syncChrome(); };
// direct editing on the page: plain fields store text, rich fields store the structured model (via RTE.commit)
ON.input['st-ed'] = el => {
  if (el.dataset.rich != null) { rteInput(el); return; }
  const s = secById(el.dataset.ed); if (!s) return;
  const v = el.textContent.replace(/\s*\n\s*/g, ' ');
  setPath(s.data, el.dataset.k, v); save();
  $$(`.st-vp [data-ed="${s.id}"][data-k="${el.dataset.k}"]`).forEach(x => { if (x !== el) x.textContent = v; });   // mobile copies of a field
  if (S.studio.sel === s.id) { const f = $(`.st-right [data-on=st-f][data-k="${el.dataset.k}"]`); if (f && f !== document.activeElement) f.value = v; }
  syncChrome();
};
RTE.commit = (el, doc) => {
  const s = secById(el.dataset.ed); if (!s) return;
  setPath(s.data, el.dataset.k, rtCompact(doc)); save();
  if (S.studio.sel === s.id) { const pv = $(`.st-right [data-act=st-focus][data-v="${s.id}:${el.dataset.k}"] .ins-rich-prev`); if (pv) pv.textContent = rtPlain(doc).slice(0, 240); }
  syncChrome();
};
ON.input['st-color'] = el => { PAGE().theme[el.dataset.k] = el.value; save(); refreshCanvas(); syncChrome(); };
ON.change['st-page'] = el => {
  const pg = pageById(el.value);
  if (!canEditPage(studioActor(), pg)) return;
  S.studio.sel = null;
  if (bridgePage(pg)) { go(affiliateEditorPath(pg)); return; }
  S.studio.pageId = pg.id; save(); render();
};
ON.change['st-ckafter'] = el => { if (!bridgePage(curPage())) { PAGE().mobile.checkoutAfter = el.value; save(); studioRefresh(); } };

// Enter in a bullet adds the next bullet; Backspace in an empty bullet removes it
ACT['st-ed-enter'] = el => {
  const s = secById(el.dataset.ed), m = el.dataset.k.match(/^items\.(\d+)$/);
  if (s?.type === 'bullets' && m) { const i = +m[1]; s.data.items.splice(i + 1, 0, ''); save(); S.studio.focus = {sid: s.id, k: 'items.' + (i + 1)}; studioRefresh({left: false}); return; }
  el.blur();
};
document.addEventListener('keydown', e => {
  if (e.key !== 'Backspace') return;
  const el = e.target.closest?.('.st-vp [data-ed][contenteditable]:not([data-rich])'); if (!el || el.textContent !== '') return;
  const s = secById(el.dataset.ed), m = el.dataset.k.match(/^items\.(\d+)$/);
  if (s?.type !== 'bullets' || !m) return;
  e.preventDefault();
  const i = +m[1]; s.data.items.splice(i, 1); save();
  S.studio.focus = s.data.items.length ? {sid: s.id, k: 'items.' + Math.max(0, i - 1)} : null;
  studioRefresh({left: false});
});

function addMenu(doc) {
  const ok = allowedSections(doc, curPage().type);
  return `<div class="pop-add">${SECTION_GROUPS.map(g => { const ks = ok.filter(k => SECTIONS[k].group === g); return ks.length ? `<div class="pop-grp" role="group" aria-label="${g}"><b class="pop-gh">${g}</b>${ks.map(k => popItem('st-add', k, `${icon(SECTIONS[k].icon, 16)}<span><b>${SECTIONS[k].label}</b><small>${esc(SECTIONS[k].desc)}</small></span>`, '', 'pop-sec')).join('')}</div>` : ''; }).join('')}</div>`;
}
function insertSection(type, at) {
  const pg = curPage(), doc = pg.draft;
  if (!allowedSections(doc, pg.type).includes(type)) return null;
  const data = studioSectionDefaults(type, product(bridgePage(pg) ? pg.productId : doc.product), bridgePage(pg));
  const s = {id: nid(), type, show: {d: true, m: true}, data};
  doc.sections.splice(at == null || at < 0 ? doc.sections.length : Math.min(at, doc.sections.length), 0, s);
  S.studio.sel = s.id; S.studio.itab = 'content'; save(); studioRefresh(); scrollToSel();
  return s;
}
Object.assign(ACT, {
  'st-pick': el => {
    const inCanvas = !!el.closest('.st-vp');
    if (S.studio.sel === el.dataset.v) { if (!inCanvas) scrollToSel(); return; }
    selectSection(el.dataset.v, {scroll: !inCanvas});
  },
  'st-panel': el => { if (bridgePage(curPage()) && el.dataset.v === 'listing') return; S.studio.panel = el.dataset.v; save(); refreshPanels({right: false}); },
  'st-itab': el => { S.studio.itab = el.dataset.v; save(); refreshPanels({left: false}); },
  'st-dev': el => { S.studio.device = el.dataset.v; save(); render(); },
  'st-zoom': el => { S.studio.zoom = el.dataset.v; save(); $$('[data-act=st-zoom]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === el.dataset.v))); fitZoom(); },
  'st-theme': el => { PAGE().theme[el.dataset.k] = el.dataset.v; save(); studioRefresh({right: false}); },
  'st-lay': el => { setOpt(PAGE(), 'layout', el.dataset.k, el.dataset.v, LAYOUT_DEFAULT); save(); studioRefresh({right: false}); },
  'st-lay-t': el => { const doc = PAGE(), k = el.dataset.v; setOpt(doc, 'layout', k, !layoutOf(doc)[k], LAYOUT_DEFAULT); save(); studioRefresh({right: false}); },
  'st-sty': el => { const s = SEL(); if (!s) return; setOpt(s, 'style', el.dataset.k, el.dataset.v, STYLE_DEFAULT); save(); studioRefresh({left: false}); },
  'st-sty-t': el => { const s = SEL(); if (!s) return; const k = el.dataset.v; setOpt(s, 'style', k, !styleOf(s)[k], STYLE_DEFAULT); save(); studioRefresh({left: false}); },
  'st-mob': el => { const m = PAGE().mobile; m[el.dataset.v] = !m[el.dataset.v]; save(); studioRefresh(); },
  'st-sync': () => { if (!bridgePage(curPage())) { PAGE().listingSync = !PAGE().listingSync; save(); refreshPanels({right: false}); } },
  'st-bump': () => { const s = SEL(); if (!s || s.type !== 'checkout' || bridgePage(curPage())) return; s.data.bump = !s.data.bump; save(); studioRefresh({left: false}); },
  'st-vis': el => { const [id, k] = el.dataset.v.split(':'); const s = secById(id); s.show[k] = !s.show[k]; save(); studioRefresh(); },
  'st-move': el => { const [id, dir] = el.dataset.v.split(':'); moveSection(id, +dir); },
  'st-add-menu': el => { const doc = PAGE(), i = doc.sections.findIndex(x => x.id === S.studio.sel); S.studio.addAt = i < 0 ? doc.sections.length : i + 1; rtePop(el, addMenu(doc), 'pop-addmenu'); },
  'st-ins': el => { S.studio.addAt = +el.dataset.v; rtePop(el, addMenu(PAGE()), 'pop-addmenu'); },
  'st-add': el => { closePop(); const type = el.dataset.v; if (!insertSection(type, S.studio.addAt)) { toast('This section is unavailable for this page'); return; } S.studio.addAt = null; toast(SECTIONS[type].label + ' added'); },
  'st-insert-ck': () => {
    // one click: place checkout before the guarantee/FAQ if present, else at the end
    const doc = PAGE(), at = doc.sections.findIndex(x => x.type === 'guarantee' || x.type === 'faq');
    if (insertSection('checkout', at)) toast('Checkout for ' + product(doc.product).name + ' inserted');
  },
  'st-dup': el => {
    const doc = PAGE(), i = doc.sections.findIndex(x => x.id === el.dataset.v), src = doc.sections[i];
    if (SECTIONS[src.type].max && doc.sections.filter(x => x.type === src.type).length >= SECTIONS[src.type].max) { toast('A page has one checkout. Use the mobile setting to place it differently on phones.'); return; }
    const c = clone(src); c.id = nid(); doc.sections.splice(i + 1, 0, c); S.studio.sel = c.id; save(); studioRefresh(); scrollToSel(); toast(SECTIONS[src.type].label + ' duplicated');
  },
  'st-del': el => {
    const doc = PAGE(), i = doc.sections.findIndex(x => x.id === el.dataset.v); if (i < 0) return;
    const [gone] = doc.sections.splice(i, 1); if (doc.mobile.checkoutAfter === gone.id) doc.mobile.checkoutAfter = 'same';
    S.studio.sel = doc.sections[Math.max(0, i - 1)]?.id; S.lastDeleted = {s: gone, i, page: curPage().id}; save(); studioRefresh(); toastUndo(SECTIONS[gone.type].label + ' deleted');
  },
  'st-undo-del': () => { const L = S.lastDeleted; if (!L || L.page !== curPage().id) return; PAGE().sections.splice(L.i, 0, L.s); S.studio.sel = L.s.id; S.lastDeleted = null; save(); studioRefresh(); scrollToSel(); },
  'st-item': el => {
    const s = SEL(), [k, i, op] = el.dataset.v.split(':'), arr = getPath(s.data, k), n = +i;
    if (op === 'del') arr.splice(n, 1);
    else { const j = n + (op === 'up' ? -1 : 1); if (j < 0 || j >= arr.length) return; [arr[n], arr[j]] = [arr[j], arr[n]]; }
    save(); studioRefresh({left: false});
  },
  'st-item-add': el => {
    const s = SEL(), k = el.dataset.v, f = SECTIONS[s.type].fields.find(x => x.k === k), arr = getPath(s.data, k);
    arr.push(clone(f.add())); save(); studioRefresh({left: false});
    requestAnimationFrame(() => { const last = $$('.st-right .ins-items > li').pop(); last?.querySelector('input,textarea')?.focus(); last?.querySelector('input,textarea')?.select?.(); });
  },
  'st-focus': el => {
    const [sid, k] = el.dataset.v.split(':');
    const ed = $(`.st-vp [data-ed="${sid}"][data-k="${k}"]`);
    if (!ed) { toast('This text is hidden in the current preview'); return; }
    focusField(sid, k);
  },
  'st-upload': () => toast('Image upload would open here · prototype uses built-in art only'),
  'st-publish': () => {
    const pg = curPage(); if (!pg) return;
    const bridge = bridgePage(pg), p = product(bridge ? pg.productId : pg.draft.product), r = publishPage(pg, studioActor());
    if (!r.ok) {
      openModal('Can’t publish yet', `<p class="sm">Fix ${r.issues.length === 1 ? 'this' : 'these'} first. The live page is unchanged.</p><ul class="issues">${r.issues.map(i => `<li>${icon('info', 15)}<span><b>${esc(i.text)}</b><small>${esc(i.fix)}</small></span></li>`).join('')}</ul>`, {foot: btn('close-modal', 'Back to editing', 'b-primary')});
      return;
    }
    if (r.unchanged) { toast('No changes to publish · live page is revision ' + r.number); return; }
    save(); rerender();
    const checks = bridge ? ['Affiliate disclosure shown on desktop and phone', 'Product buttons open the approved destination for ' + p.name]
      : ['Checkout connected to ' + p.name, 'Order bump shown unticked with its price', 'Buttons and checkout links reach the checkout visible on each screen size', pg.draft.listingSync ? 'Marketplace listing now uses this revision' : 'Marketplace listing keeps its default content'];
    checks.push('Earlier revisions are kept in History');
    openModal('Page published', `<div class="pub-ok"><div class="acc-ic ok">${icon('globe', 26)}</div><p>Revision <b>${r.number}</b> is live at <b>${esc(hostedAddress(pg))}</b> <span class="muted">(simulated)</span>.</p>
      <ul class="ticks">${checks.map(t => `<li>${icon('check', 14)}${esc(t)}</li>`).join('')}</ul>${bridge ? copyPromotion(bridgePath(pg), 'Public promotional link') : ''}</div>`,
    {foot: btn('close-modal', 'Keep editing', 'b-ghost') + liveLink(pg, 'Open published page ' + icon('ext', 14), 'btn b-primary')});
  },
  'st-history': () => {
    const pg = curPage(), live = pg.published, when = t => new Date(t).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
    openModal('Revision history', pg.revisions.length ? `<ol class="revs">${[...pg.revisions].reverse().map(r => `<li class="${r.number === live ? 'live' : ''}"><span><b>Revision ${r.number}</b>${r.number === live ? ' ' + status('live', 'Live') : ''}<small>${esc(when(r.at))} · ${esc(r.note)}</small></span>${btn('st-restore', 'Restore as draft', 'b-ghost b-sm', r.number)}</li>`).join('')}</ol><p class="fine">Restoring copies a revision into your draft. The live page changes only when you republish.</p>` : '<p class="muted">Nothing published yet. Publishing creates revision 1.</p>',
      {foot: btn('close-modal', 'Close', 'b-primary')});
  },
  'st-restore': el => {
    const n = +el.dataset.v, pg = curPage();
    openModal('Restore revision ' + n + ' as draft?', `<p>This replaces your current draft with revision ${n}. The live page ${pg.published ? 'stays at revision ' + pg.published : 'is unchanged'} until you republish.</p>`,
      {foot: btn('close-modal', 'Cancel', 'b-ghost') + btn('st-restore-ok', 'Restore as draft', 'b-primary', n)});
  },
  'st-restore-ok': el => { const pg = curPage(), n = +el.dataset.v; if (restoreRevision(pg, n, studioActor())) { S.studio.sel = null; save(); closeModal(); render(); toast('Revision ' + n + ' restored as a draft · not live yet'); } },
  'st-new-page': () => {
    if (studioActor().role !== 'seller') return;
    const free = DEMO.CATALOG.filter(p => !pageForProductId(p.id));
    if (!TEMPLATES[S.studio.npTpl]) S.studio.npTpl = 'classic';
    openModal('New sales page', free.length ? `<label class="fld"><span>Product</span><select id="np-prod" data-on="np-prod">${free.map(p => `<option value="${p.id}">${esc(p.name)} · $${p.price}</option>`).join('')}</select></label>
      <div class="np-h"><b>Start from</b><small class="muted">Every template is a starting point. Your page is its own copy: change anything.</small></div>
      <div class="np-tpls" role="radiogroup" aria-label="Starting layout">${tplCards(free[0])}</div>
      <p class="fine">Starts as a draft. Nothing is public until you publish. Notes in [brackets] mark what only you can write, like your story and real customer quotes.</p>` : '<p class="muted">Every product already has a sales page.</p>',
    {foot: btn('close-modal', 'Cancel', 'b-ghost') + (free.length ? btn('st-new-ok', 'Create draft', 'b-primary') : ''), cls: 'wide np-modal'});
  },
  'np-tpl': el => { S.studio.npTpl = el.dataset.v; save(); $$('.np-tpl').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === el.dataset.v))); },
  'st-new-ok': () => {
    if (studioActor().role !== 'seller') return;
    const v = $('#np-prod')?.value; if (!v) return;
    const pg = createPage(v, S.studio.npTpl || 'classic');
    S.studio.pageId = pg.id; S.studio.sel = null; S.studio.panel = 'content'; save(); closeModal(); render(); toast('Draft page created from “' + TEMPLATES[pg.template.id].name + '”');
  },
  'st-import': () => importModal(),
});
function tplCards(p) {
  return TEMPLATE_ORDER.map(k => { const t = TEMPLATES[k]; return `<button type="button" class="np-tpl" role="radio" aria-checked="${S.studio.npTpl === k}" data-act="np-tpl" data-v="${k}">
    <span class="np-thumb" aria-hidden="true"><span class="np-thumb-in" inert>${renderPage(t.build(p), {thumb: true})}</span></span>
    <b>${esc(t.name)}</b><small>${esc(t.desc)}</small></button>`; }).join('');
}
ON.change['np-prod'] = el => { const box = $('.np-tpls'); if (box) box.innerHTML = tplCards(product(el.value)); };
function moveSection(id, dir) {
  const doc = PAGE(), i = doc.sections.findIndex(s => s.id === id), j = i + dir;
  if (j < 0 || j >= doc.sections.length) return;
  [doc.sections[i], doc.sections[j]] = [doc.sections[j], doc.sections[i]];
  S.studio.sel = id; save(); studioRefresh(); scrollToSel();
}
function toastUndo(msg) {
  const t = $('#toast'); t.innerHTML = `${esc(msg)} <button type="button" class="tlink" data-act="st-undo-del">Undo</button>`; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}
// drag and drop reorder (outline)
let dragId = null;
document.addEventListener('dragstart', e => { const li = e.target.closest?.('.st-li'); if (!li) return; dragId = li.dataset.sid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); li.classList.add('dragging'); });
document.addEventListener('dragend', e => { e.target.closest?.('.st-li')?.classList.remove('dragging'); $$('.st-li.over').forEach(x => x.classList.remove('over')); });
document.addEventListener('dragover', e => { const li = e.target.closest?.('.st-li'); if (!li || !dragId) return; e.preventDefault(); $$('.st-li.over').forEach(x => x !== li && x.classList.remove('over')); li.classList.add('over'); });
document.addEventListener('drop', e => {
  const li = e.target.closest?.('.st-li'); if (!li || !dragId) return; e.preventDefault();
  const doc = PAGE(), from = doc.sections.findIndex(s => s.id === dragId), to = doc.sections.findIndex(s => s.id === li.dataset.sid);
  if (from < 0 || to < 0 || from === to) return;
  const [s] = doc.sections.splice(from, 1); doc.sections.splice(to, 0, s); S.studio.sel = s.id; dragId = null; save(); studioRefresh(); scrollToSel();
});

/* =========================== BULLET SKILL IMPORT =========================== */
const IMPORT_FORMAT = '{"distrobooth": "bullets/v1", "bullets": ["First bullet", "Second bullet"]}';
function productBrief() {
  const doc = PAGE(), g = t => doc.sections.find(s => s.type === t)?.data;
  const pg = curPage();
  if (bridgePage(pg)) {
    const p = product(pg.productId);
    return [`Product: ${p.name} by ${p.maker}`, `Affiliate introduction: ${rtPlain(g('hero')?.sub || '')}`,
      'Use only verified facts and your own experience. Leave price and purchase terms to the vendor.',
      `Current bullets:\n${(g('bullets')?.items || []).map(b => '- ' + b).join('\n')}`].join('\n');
  }
  return [`Product: Cutroom by Kite Studio`, `Price: $39 one-time, or $15/month`, `Who it is for: ${g('hero')?.eyebrow || ''}`, `Main promise: ${g('hero')?.headline || ''}`, `What it does: ${rtPlain(g('hero')?.sub || '')}`,
    `Current bullets:\n${(g('bullets')?.items || []).map(b => '- ' + b).join('\n')}`, `Guarantee: ${g('guarantee')?.heading || 'none'}`].join('\n');
}
function parseBullets(text) {
  const t = String(text || '').trim(); if (!t) return {format: 'empty', items: []};
  // 1) optional structured format (JSON, anywhere in the reply)
  const j = t.indexOf('{'), k = t.lastIndexOf('}');
  if (j >= 0 && k > j) {
    try {
      const obj = JSON.parse(t.slice(j, k + 1));
      const arr = Array.isArray(obj.bullets) ? obj.bullets : Array.isArray(obj) ? obj : null;
      if (arr) return {format: 'Structured (bullets/v1)', items: arr.map(x => typeof x === 'string' ? x : x?.text).filter(Boolean).map(s => s.trim())};
    } catch { /* fall through */ }
  }
  // 2) a list in plain text or Markdown
  const lines = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean).filter(l => !/^```/.test(l));
  const marker = /^(?:[-*•▪◦✓✔☑➤→]|\d{1,2}[.)])\s+/;
  const marked = lines.filter(l => marker.test(l));
  const src = marked.length >= 2 ? marked : lines.filter(l => !/:$/.test(l) && !/^#/.test(l) && l.length <= 220);
  return {format: marked.length >= 2 ? 'List (plain text or Markdown)' : 'Lines', items: src.map(l => l.replace(marker, '').replace(/^\*\*(.+?)\*\*/, '$1').replace(/^["“](.+)["”]$/, '$1').trim()).filter(Boolean)};
}
function importModal(step) {
  const st = S.imp || (S.imp = {step: 1, text: '', mode: 'replace'});
  if (step) st.step = step;
  const bulletsSecs = PAGE().sections.filter(s => s.type === 'bullets');
  const steps = ['Get the skill', 'Use your AI assistant', 'Paste & insert'];
  let body = `<ol class="imp-steps">${steps.map((s, i) => `<li class="${st.step === i + 1 ? 'on' : st.step > i + 1 ? 'done' : ''}"><button type="button" data-act="imp-step" data-v="${i + 1}">${st.step > i + 1 ? icon('check', 13) : i + 1}</button><span>${s}</span></li>`).join('')}</ol>`;
  if (st.step === 1) body += `
    <div class="skill"><span class="skill-ic">${icon('wand', 22)}</span><div class="grow"><b>Marketing bullet-point skill</b><small>The original skill file, unmodified, for use with your own assistant.</small></div></div>
    <div class="unknown">${icon('alert', 16)}<div><b>Unknown: the skill file was not found in this repository.</b><p>The prototype does not invent its contents. In production, this button would download the original skill exactly as written.</p></div></div>
    <button type="button" class="btn b-primary full" disabled>${icon('download', 15)} Download skill (unavailable in prototype)</button>
    <p class="fine">DistroBooth does not run AI for you and does not need an AI subscription. Use whichever assistant you already have.</p>`;
  if (st.step === 2) body += `
    <ol class="how"><li>Open your AI assistant (any one that accepts a skill file or custom instructions) and add the skill.</li><li>Paste your product brief below so it knows what you sell.</li><li>Ask for marketing bullets and choose the ones you like.</li></ol>
    <label class="fld"><span>Your product brief, generated from this page</span><textarea rows="7" readonly>${esc(productBrief())}</textarea></label>
    ${btn('copy', icon('copy', 14) + ' Copy brief', 'b-ghost b-sm', productBrief())}
    <details class="opt-fmt"><summary>${icon('code', 14)} Optional: ask for an import-ready format</summary>
      <p class="sm">You don’t have to change the skill. Add this request after it runs, and importing becomes exact:</p>
      <pre class="code"><code>${esc('When you are done, also give me the final bullets as JSON in exactly this shape:\n' + IMPORT_FORMAT)}</code></pre>
      ${btn('copy', icon('copy', 14) + ' Copy request', 'b-ghost b-sm', 'When you are done, also give me the final bullets as JSON in exactly this shape:\n' + IMPORT_FORMAT)}
      <p class="fine">Plain lists work too. The importer reads “-”, “•”, numbered lines and Markdown.</p></details>`;
  if (st.step === 3) {
    const parsed = parseBullets(st.text);
    st.pick = st.pick && st.pick.length === parsed.items.length ? st.pick : parsed.items.map(() => true);
    body += `
      <label class="fld"><span>Paste what your assistant wrote</span><textarea rows="6" data-on="imp-text" placeholder="Paste bullets here: a list, Markdown or the optional JSON format">${esc(st.text)}</textarea></label>
      <div class="row-a">${btn('imp-sample', 'Paste a sample reply', 'b-ghost b-sm', 'list')}${btn('imp-sample', 'Sample in JSON format', 'b-ghost b-sm', 'json')}<span class="muted sm">Samples are written for this prototype, not by the skill.</span></div>
      <div id="imp-prev">${importPreview(parsed, st)}</div>
      ${bulletsSecs.length ? '' : '<p class="note">' + icon('info', 14) + ' No bullet section yet. Importing adds one.</p>'}`;
  }
  const foot = st.step < 3 ? btn('imp-step', 'Next ' + icon('right', 14), 'b-primary', st.step + 1) : btn('imp-insert', icon('check', 14) + ' Insert into page', 'b-primary');
  openModal(icon('wand', 18) + ' Bullets from your AI assistant', body, {foot: (st.step > 1 ? btn('imp-step', icon('back', 14) + ' Back', 'b-ghost', st.step - 1) : '') + foot, cls: 'wide'});
}
function importPreview(parsed, st) {
  if (!parsed.items.length) return '<p class="muted sm">Detected bullets will appear here.</p>';
  return `<div class="imp-prev"><div class="imp-h"><b>${parsed.items.length} bullets detected</b><small>${esc(parsed.format)}</small>
    <div class="seg seg-txt sm"><button type="button" data-act="imp-mode" data-v="replace" aria-pressed="${st.mode === 'replace'}">Replace</button><button type="button" data-act="imp-mode" data-v="append" aria-pressed="${st.mode === 'append'}">Add to existing</button></div></div>
    ${parsed.items.map((b, i) => `<label class="imp-i"><input type="checkbox" data-on="imp-pick" data-v="${i}" ${st.pick[i] ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div>`;
}
const SAMPLE_LIST = `Here are some options:\n\n- Post a clip a day from the episode you already recorded\n- Captions that never get cut off by the like button\n- Find the laugh, the hot take and the quotable line without scrubbing\n- Export vertical, square and wide from one timeline\n- Your files stay on your computer\n1. Pay once. No monthly fee unless you want one`;
const SAMPLE_JSON = `Done. Import format below:\n{"distrobooth": "bullets/v1", "bullets": ["Post a clip a day from the episode you already recorded", "Captions that never get cut off by the like button", "Find the quotable line without scrubbing", "Your files stay on your computer"]}`;
ON.input['imp-text'] = el => { S.imp.text = el.value; S.imp.pick = null; const parsed = parseBullets(el.value); S.imp.pick = parsed.items.map(() => true); $('#imp-prev').innerHTML = importPreview(parsed, S.imp); };
ON.change['imp-pick'] = el => { S.imp.pick[+el.dataset.v] = el.checked; };
Object.assign(ACT, {
  'imp-step': el => importModal(Number(el.dataset.v)),
  'imp-sample': el => { S.imp.text = el.dataset.v === 'json' ? SAMPLE_JSON : SAMPLE_LIST; S.imp.pick = null; importModal(3); },
  'imp-mode': el => { S.imp.mode = el.dataset.v; importModal(3); },
  'imp-insert': () => {
    const items = parseBullets(S.imp.text).items.filter((_, i) => S.imp.pick?.[i] !== false);
    if (!items.length) { toast('Paste some bullets first'); return; }
    const doc = PAGE(); let sec = doc.sections.find(s => s.type === 'bullets');
    if (!sec) { sec = {id: nid(), type: 'bullets', show: {d: true, m: true}, data: {heading: 'What you get', items: []}}; doc.sections.splice(2, 0, sec); }
    sec.data.items = S.imp.mode === 'append' ? [...sec.data.items, ...items] : items;
    S.studio.sel = sec.id; S.studio.panel = 'content'; S.imp = {step: 1, text: '', mode: 'replace'}; save(); closeModal();
    render();
    scrollToSel(); toast(items.length + ' bullets inserted');
  },
});

/* =========================== ADD-ON CHECKOUT (reward coupon) =========================== */
// ?reward=<stable reward id> (preferred) or ?coupon=<code> (resolved among the ACTIVE participant's own rewards only).
route('checkout/addon', () => {
  const ident = activeIdentity(), q = CURRENT.q;
  let rid = q.get('reward');
  if (!rid && q.get('coupon')) {
    const code = q.get('coupon').toUpperCase();
    rid = DEMO.REWARDS.find(w => w.p === ident.person && rewardCode(w).toUpperCase() === code)?.id || null;
  }
  const chk = rid ? redeemCheck(rid, ident) : {ok: false, why: 'unknown', msg: 'No valid reward code for this account.'};
  const head = `<header class="th-h"><span class="pt-logo" style="background:#5c49cb">K</span><b>Kite Studio</b><span class="grow"></span><small>Secure checkout by DistroBooth · demo</small></header>`;
  let body;
  if (chk.ok) {
    const qt = rewardQuote(chk);
    body = `<section class="th-card"><div class="eyebrow">Add-on for your Cutroom license · ${esc(ident.name)}</div><h2>${esc(qt.bumpName)}</h2><p class="muted">${esc(R().bumpText)}</p>
        ${qt.lines.map(l => `<div class="ck-line"><span>${esc(l.label)}</span><b>${usdC(l.cents)}</b></div>`).join('')}
        <div class="ck-line ok"><span>${esc(qt.note)}</span><b>${usdC(-qt.off)}</b></div>
        <div class="ck-line tot"><span>Total</span><b>${usdC(qt.total)}</b></div>
        ${btn('addon-pay', icon('lock', 15) + ` Pay ${usdC(qt.total)} (simulated)`, 'b-brand full', chk.w.id)}
        <p class="fine">Separate, explicit purchase. Nothing is charged in this prototype.</p></section>`;
  } else {
    body = `<section class="th-card"><div class="eyebrow">Reward checkout</div><h2>${chk.why === 'redeemed' ? 'Already redeemed' : 'This reward can’t be used here'}</h2>
        <p class="ck-note bad">${icon('info', 14)} ${esc(chk.msg)}</p>
        <div class="row-a">${chk.orderId ? a('thanks/' + chk.orderId, 'View the receipt', 'btn b-brand') : ''}${a('p/rewards', 'Back to my rewards', 'btn b-soft')}</div></section>`;
  }
  return {title: 'Studio Pack', html: `<div class="thanks light">${head}<main class="th-in">${body}</main></div>`};
});
ACT['addon-pay'] = el => {
  const r = redeemReward(el.dataset.v, activeIdentity());   // re-checks owner, eligibility and duplicates at payment time
  if (!r.ok) { toast(r.chk.msg); render(); return; }
  save(); go('thanks/' + r.order.id);
};
