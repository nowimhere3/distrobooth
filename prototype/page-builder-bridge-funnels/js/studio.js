'use strict';
/* Universal Page Studio (sales pages) + published page route + bullet import workflow.
   Sections, the renderer and templates live in sections.js; rich text in richtext.js.
   The renderer uses CSS container queries, so the same markup adapts in the
   editor's phone preview and on a real phone. No third-party fonts/images. */

function PAGE() { return curPage().draft; }   // the working draft of the page open in the Studio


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
    return JSON.stringify([preview ? [g.draft, productTerms(g.draft.product)] : publishedRev(g), s.plan, s.bump, s.coupon]);
  };
  const page = framed
    ? `<div class="phone-stage pv-stage"><div class="phone"><div class="phone-notch"></div><iframe id="preview-frame" title="Phone preview of the draft" src="index.html?embed=1&amp;pv=1#/${esc(publicPath)}?preview=1"></iframe></div></div>`
    : `<div class="host-bar"><span>${icon('lock', 12)} ${esc(hostedAddress(pg))}</span>${cap('new', bridge ? 'Affiliate page' : 'Hosted page')}</div>
    ${renderPage(doc, {bridge, preview, rev: preview || bridge ? null : rev})}`;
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
  const bar = $('.hosted .sp-buybar'); if (!bar) return;
  const root = bar.closest('.sp'), trigger = $('[data-buy-trigger]', root), checkout = visibleCheckout(root);
  const bounds = checkout?.getBoundingClientRect();
  const atEnd = $('.sp-sheet', root).getBoundingClientRect().bottom <= innerHeight + 1;
  const waiting = trigger?.getClientRects().length && trigger.getBoundingClientRect().bottom > 0 && !atEnd;
  bar.classList.toggle('away', !bounds || !!waiting || (bounds.bottom > 0 && bounds.top < innerHeight));
}
let buybarFrame;
function scheduleBuybar() {
  cancelAnimationFrame(buybarFrame);
  buybarFrame = requestAnimationFrame(watchBuybar);
}
window.addEventListener('scroll', scheduleBuybar, {passive: true});
window.addEventListener('resize', scheduleBuybar);

/* =========================== STUDIO =========================== */
/* Layout: header (page, status, device, publish) · left: Sections / Design / Mobile / Listing · centre: formatting bar + the page
   rendered at a real viewport width (1280 desktop, 390 phone), scaled to fit · right: the selected section's inspector.
   Text is edited directly on the page; the inspector carries the same fields plus section style. */
const VIEWPORT = {d: 1280, m: 390};
const stDev = () => S.studio.device === 'mobile' ? 'm' : 'd';
const secById = id => PAGE().sections.find(s => s.id === id);
const SEL = () => secById(S.studio.sel);
// field paths such as 'heading', 'items.2' and 'items.2.t' use getPath/setPath from campaigns.js

const draftHistories = new Map(), DRAFT_UNDO_LIMIT = 50;
const selectedElement = () => {
  const pg = curPage(), st = S.studio, s = pg?.draft.sections.find(section => section.id === st.sel);
  return s && st.elPage === pg.id && st.elSection === s.id ? elementById(s, pg.type, st.el) : null;
};
const selectionState = () => ({section: S.studio.sel, element: selectedElement()?.id});
function setElementSelection(pg, id) {
  S.studio.el = id || null;
  S.studio.elPage = id ? pg.id : null;
  S.studio.elSection = id ? S.studio.sel : null;
}
function getDraftHistory(pg, resetIfChanged = false) {
  const doc = JSON.stringify(pg.draft);
  let history = draftHistories.get(pg.id);
  if (!history || (resetIfChanged && history.now.doc !== doc)) {
    history = {undo: [], redo: [], now: {doc, ...selectionState()}, field: null};
    draftHistories.set(pg.id, history);
  }
  return history;
}
function pushDraftStep(stack, step) {
  stack.push(step);
  if (stack.length > DRAFT_UNDO_LIMIT) stack.shift();
}
function draftSaveStatus(pg) {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE_KEY))?.pages?.byId?.[pg.id]?.draft;
    return sameDoc(stored, pg.draft) ? 'All changes saved' : 'Unsaved changes';
  } catch { return 'Unable to read saved draft'; }
}
function persistStudioDraft() {
  const status = $('[data-draft-status]');
  if (status) status.textContent = 'Saving…';
  const ok = save();
  if (status) status.textContent = ok ? 'All changes saved' : 'Unable to save';
  return ok;
}
function saveStudio(field = null) {
  const pg = curPage();
  if (!canEditPage(studioActor(), pg)) return;
  const history = getDraftHistory(pg), doc = JSON.stringify(pg.draft);
  if (history.now.doc !== doc) {
    if (!field || field !== history.field) pushDraftStep(history.undo, history.now);
    history.redo.length = 0;
    history.now = {doc, ...selectionState()};
  }
  history.field = field;
  persistStudioDraft();
}
function applyDraftStep(dir) {
  const pg = curPage();
  if (!canEditPage(studioActor(), pg)) return;
  const history = getDraftHistory(pg, true);
  const [from, to] = dir === 'undo' ? [history.undo, history.redo] : [history.redo, history.undo];
  const step = from.pop();
  if (!step) return;
  pushDraftStep(to, {...history.now, ...selectionState()});
  pg.draft = JSON.parse(step.doc);
  S.studio.sel = step.section;
  S.studio.focus = null;
  setElementSelection(pg, step.element);
  history.now = step;
  history.field = null;
  RTE.cur = null;
  if (RTE.group && (RTE.group.sid !== step.section || RTE.group.id !== step.element)) RTE.group = null;
  RTE.hist = null;
  persistStudioDraft();
  studioRefresh();
}
function selectionControls(pg) {
  const h = getDraftHistory(pg);
  return `<div class="st-history-buttons" role="group" aria-label="Draft edit history">
    ${btn('st-draft-undo', 'Undo', 'b-ghost b-sm', '', h.undo.length ? '' : 'disabled')}
    ${btn('st-draft-redo', 'Redo', 'b-ghost b-sm', '', h.redo.length ? '' : 'disabled')}
  </div>`;
}

route('seller/studio', studioScreen);
route('a/studio/:id', studioScreen);
function studioScreen() {
  const pg = curPage();
  if (!pg) return null;
  const doc = pg.draft, st = S.studio, prev = publishedRev(pg), bridge = bridgePage(pg);
  if (bridge && st.panel === 'listing') st.panel = 'content';
  if (!bridge && st.panel === 'disclosure') st.panel = 'content';
  if (!bridge) st.pageId = pg.id;
  if (!doc.sections.some(s => s.id === st.sel)) st.sel = doc.sections[0]?.id;
  if (!selectedElement()) setElementSelection(pg, null);
  getDraftHistory(pg, true);
  const mob = st.device === 'mobile', dev = mob ? 'm' : 'd';
  const html = `<div class="studio dark${simpleStudio() ? ' st-simple' : ''}" data-page="${esc(pg.id)}" style="--pbrand:${esc(doc.theme.brand)}">
    <header class="st-top">
      <a class="st-back" href="#/${bridge ? 'a/home' : 'seller/command'}" aria-label="Back to ${bridge ? 'affiliate' : 'seller'} workspace">${icon('back', 18)}</a>
      <div class="st-title"><select class="st-pgsel" data-on="st-page" aria-label="Page">${pagesFor(studioActor()).map(q => `<option value="${esc(q.id)}" ${q.id === pg.id ? 'selected' : ''}>${esc(bridge ? product(q.productId).name + ' · ' + q.slug : product(q.draft.product).name + ' · sales page')}</option>`).join('')}</select><small>${titleSmall(pg)}</small></div>
      ${prodChip(pg)}
      <span class="grow"></span>
      ${selectionControls(pg)}
      ${studioModeSwitch()}
      <div class="seg st-devseg" role="group" aria-label="Preview size"><button type="button" data-act="st-dev" data-v="desktop" aria-pressed="${!mob}" title="Desktop preview (1280px)">${icon('monitor', 15)}<span>Desktop</span></button><button type="button" data-act="st-dev" data-v="mobile" aria-pressed="${mob}" title="Phone preview (390px)">${icon('phone', 15)}<span>Phone</span></button></div>
      <span class="st-sep" aria-hidden="true"></span>
      ${bridge ? '' : btn('st-new-page', icon('plus', 15) + ' New page', 'b-ghost b-sm')}
      ${btn('st-history', icon('clock', 15) + ' History', 'b-ghost b-sm')}
      <div class="st-save-group">${btn('st-save-draft', 'Save draft', 'b-ghost b-sm')}<small data-draft-status role="status">${draftSaveStatus(pg)}</small></div>
      ${a(publicPagePath(pg) + '?preview=1', icon('eye', 15) + ' Preview draft', 'btn b-ghost b-sm')}
      ${prev ? liveLink(pg, icon('globe', 15) + ' View live', 'btn b-ghost b-sm') : ''}
      ${btn('st-publish', pubLabel(pg), 'b-primary b-sm')}
      ${btn('st-simple-more', 'More', 'b-ghost b-sm', '', 'aria-haspopup="menu"')}
    </header>
    <div class="st-body">
      <aside class="st-left" aria-label="Page panels">${leftPanel(pg)}</aside>
      <main class="st-canvas" aria-label="Page canvas">
        <div class="st-format">${fmtBar()}</div>
        <div class="st-simple-context" hidden></div>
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
function pubLabel(pg) {
  const pst = pageState(pg), legacy = bridgePage(pg) && !publishedRev(pg)?.doc.disclosure;
  return icon('globe', 15) + (pst === 'draft' ? ' Publish' : pst === 'changes' || legacy ? ' Republish' : ' Published');
}
function prodChip(pg) {
  if (bridgePage(pg)) return `<span class="st-prod ok" title="Purchase destination and product are locked">${icon('lock', 14)} Vendor product · ${esc(product(pg.productId).name)}</span>`;
  const doc = pg.draft;
  const p = product(doc.product), hasCk = doc.sections.some(s => s.type === 'checkout');
  return `<span class="st-prod ${hasCk ? 'ok' : ''}">${icon(hasCk ? 'check' : 'cart', 14)} ${hasCk ? 'Checkout: ' + esc(p.name) + ' $' + p.price : 'No checkout in page'}</span>`;
}
function sectionTitle(s) { const d = s.data; return rtPlain(d.headline) || rtPlain(d.heading) || rtPlain(d.caption) || (s.type === 'checkout' ? product(PAGE().product).name : ''); }

/* ---------- left panels ---------- */
function leftPanel(pg) {
  if (simpleStudio()) return simpleOutline(pg);
  const st = S.studio, panel = st.panel || 'content';
  const panels = [['content', 'Sections'], ['theme', 'Design'], ['mobile', 'Mobile']];
  panels.push(bridgePage(pg) ? ['disclosure', 'Disclosure'] : ['listing', 'Listing']);
  const tabs = `<div class="tabs sm st-tabs" role="tablist">${panels.map(([k, l]) => `<button type="button" role="tab" data-act="st-panel" data-v="${k}" aria-selected="${panel === k}">${l}</button>`).join('')}</div>`;
  return tabs + ({content: sectionsPanel, theme: designPanel, mobile: mobilePanel, listing: listingPanel, disclosure: disclosurePanel}[panel] || sectionsPanel)(pg);
}
function disclosurePanel(pg) {
  const d = pg.draft.disclosure || defaultBridgeDisclosure(pg.owner.id), live = publishedRev(pg);
  return `<div class="st-grp">
    <label class="fld"><span>Footer disclosure</span><textarea rows="5" maxlength="600" data-on="st-disclosure">${esc(d.text)}</textarea></label>
    <div class="checks">${toggle('st-disclosure-near', d.nearButtons === true, 'Also show by product buttons')}${toggle('st-vendor-guarantee', pg.draft.vendorGuarantee === true, 'Show the vendor’s guarantee')}</div>
    <p class="fine">Vendor terms: ${esc(summaryOfTerms(liveTerms(pg.productId)))}. Set by the vendor; you cannot change them.</p>
    <p class="fine">Explain your affiliate relationship in clear, truthful language. Put it where readers can easily see it. A footer alone may be easy to miss.</p>
    ${live && !live.doc.disclosure ? '<p class="fine">Your published page keeps its top disclosure until you republish.</p>' : ''}
  </div>`;
}
const sectionGrip = () => `<span class="grip st-section-grip" aria-hidden="true" title="Drag to reorder">${icon('grip', 14)}</span>`;
function sectionsPanel(pg) {
  const doc = pg.draft, st = S.studio, p = product(doc.product), hasCk = doc.sections.some(s => s.type === 'checkout');
  return `${hasCk || bridgePage(pg) ? '' : `<button type="button" class="st-insert" data-act="st-insert-ck">${icon('cart', 18)}<span><b>Insert checkout</b><small>${esc(p.name)} · $${p.price} · one click</small></span>${icon('plus', 16)}</button>`}
    <div class="st-ph"><b>Page outline</b><small>${doc.sections.length} section${doc.sections.length === 1 ? '' : 's'}</small></div>
    <ol class="st-list" aria-label="Page sections">${doc.sections.map((s, i) => { const reg = SECTIONS[s.type]; return `<li class="st-li ${s.id === st.sel ? 'on' : ''} ${s.type === 'checkout' ? 'is-ck' : ''}" data-sid="${s.id}">
      ${sectionGrip()}
      <button type="button" class="st-li-b" data-act="st-pick" data-v="${s.id}">${icon(reg.icon, 15)}<span><b>${reg.label}</b><small>${esc(sectionTitle(s))}</small></span></button>
      ${s.show.d && s.show.m ? '' : `<span class="st-hid">Hidden: ${[!s.show.d && 'desktop', !s.show.m && 'mobile'].filter(Boolean).join(', ')}</span>`}
      <span class="st-vis">${btn('st-vis', icon('monitor', 13), 'iconbtn ' + (s.show.d ? 'on' : ''), s.id + ':d', `title="${s.show.d ? 'Shown' : 'Hidden'} on desktop" aria-label="${reg.label}: ${s.show.d ? 'shown' : 'hidden'} on desktop" aria-pressed="${s.show.d}"`)}${btn('st-vis', icon('phone', 13), 'iconbtn ' + (s.show.m ? 'on' : ''), s.id + ':m', `title="${s.show.m ? 'Shown' : 'Hidden'} on mobile" aria-label="${reg.label}: ${s.show.m ? 'shown' : 'hidden'} on mobile" aria-pressed="${s.show.m}"`)}</span>
      <span class="st-mv">${i ? btn('st-move', icon('up', 13), 'iconbtn', s.id + ':-1', `aria-label="Move ${reg.label} up"`) : '<i></i>'}${i < doc.sections.length - 1 ? btn('st-move', icon('down', 13), 'iconbtn', s.id + ':1', `aria-label="Move ${reg.label} down"`) : '<i></i>'}</span>${elementOutline(s, pg)}</li>`; }).join('')}</ol>
    <button type="button" class="st-addbtn" data-act="st-add-menu" aria-haspopup="menu">${icon('plus', 15)} Add section</button>
    <button type="button" class="st-ai" data-act="st-import">${icon('wand', 16)}<span><b>Import bullets</b><small>From your own AI assistant</small></span></button>
    <p class="fine">Click any text on the page to edit it. Drag sections here, or use the arrows. Hover a section on the page for move, duplicate and delete, and the + between sections to add one.</p>`;
}
function elementOutline(s, pg) {
  const nodes = sectionElements(s, pg.type);
  if (!nodes.length) return '';
  const selected = selectedElement()?.id, a = rowLayout(s, pg.type);
  return `<ol class="st-elements" aria-label="Elements in ${esc(SECTIONS[s.type].label)}"${s.id === S.studio.sel ? '' : ' hidden'}>${nodes.map(node =>
    `<li data-outline-element="${esc(node.id)}" draggable="true">
      <button type="button" data-act="st-outline-element" data-v="${esc(s.id + ':' + node.id)}" aria-current="${s.id === S.studio.sel && node.id === selected}">${icon('grip', 12)}${esc(elementLabel(s, node))}${a ? `<small>${elementColumnLabel(s, a, node.id)}</small>` : ''}</button>
    </li>`).join('')}</ol>`;
}
function designPanel(pg) {
  const doc = pg.draft, th = doc.theme, L = layoutOf(doc);
  const seg = (act, k, opts, cur) => `<div class="seg seg-txt">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
  return `<div class="st-grp"><b>Content width</b><div class="st-widths">${Object.entries(LAYOUT.width).map(([k, [l, px]]) => `<button type="button" data-act="st-lay" data-k="width" data-v="${k}" aria-pressed="${L.width === k}"><i class="wd wd-${k}" aria-hidden="true"><span></span></i><span>${l}<small>${px}px</small></span></button>`).join('')}</div>
      <small class="muted">How wide text and images may grow. The page stays centered on any screen.</small></div>
    <div class="st-grp"><b>Page frame</b>${seg('st-lay', 'frame', Object.entries(LAYOUT.frame).map(([k, [l]]) => [k, l]), L.frame)}
      ${L.frame === 'boxed' ? `<div class="st-sub"><span class="muted sm">Backdrop</span><div class="swatches">${Object.entries(LAYOUT.backdrop).map(([k, [l, c]]) => `<button type="button" style="background:${c.replace('var(--brand)', th.brand)}" data-act="st-lay" data-k="backdrop" data-v="${k}" aria-pressed="${L.backdrop === k}" aria-label="${l} backdrop" title="${l}"></button>`).join('')}${pickerButton('backdrop', 'Custom backdrop color', validHex(L.backdrop))}</div>
        <div class="checks">${toggle('st-lay-t', L.border, 'Outline around the page', 'border')}</div></div>` : ''}</div>
    <div class="st-grp"><b>Space between sections</b>${seg('st-lay', 'spacing', Object.entries(LAYOUT.spacing).map(([k, [l]]) => [k, l]), L.spacing)}
      <div class="checks">${toggle('st-lay-t', L.dividers, 'Thin divider lines between sections', 'dividers')}</div></div>
    <div class="st-grp"><b>Buttons & corners</b>${seg('st-theme', 'radius', [['round', 'Round'], ['soft', 'Soft'], ['square', 'Square']], th.radius)}</div>
    ${pageFontControls(th)}
    <div class="st-grp"><b>Brand color</b><div class="swatches">${BRANDS.map(c => `<button type="button" style="background:${c}" data-act="st-theme" data-k="brand" data-v="${c}" aria-pressed="${th.brand === c}" aria-label="Brand ${c}"></button>`).join('')}${pickerButton('brand', 'Custom brand color', !BRANDS.includes(th.brand))}</div></div>
    <div class="st-grp"><b>Page background</b><div class="bgs">${BGS.map(([c, l]) => `<button type="button" data-act="st-theme" data-k="bg" data-v="${c}" aria-pressed="${th.bg === c}"><i style="background:${c}"></i>${l}</button>`).join('')}<button type="button" data-act="st-color-pick" data-k="bg" aria-haspopup="dialog" aria-pressed="${!BGS.some(([c]) => c === th.bg)}"><i style="background:${esc(parseHex(th.bg) || '#fbf8f3')}"></i>Custom…</button></div></div>
    <p class="fine">System fonts only: pages load fast and nothing is fetched from font services. Each section can also have its own background, padding and shape in its Style tab.</p>`;
}
function pageFontControls(theme) {
  const pair = pageFontKey(theme.font), heading = pageFontKey(theme.headingFont, pair), body = pageFontKey(theme.bodyFont, pair);
  const custom = heading !== pair || body !== pair || !PAGE_FONTS.includes(pair);
  const dropdown = (key, label, options, active) => `<label class="fld"><span>${label}</span><select data-on="st-page-font" data-k="${key}">
    ${options.map(([k, l]) => `<option value="${k}"${k === active ? ' selected' : ''}${k === '' ? ' disabled' : ''}>${l}</option>`).join('')}
  </select></label>`;
  const fonts = Object.entries(FONTS).map(([k, [label]]) => [k, label]);
  const pairs = PAGE_FONTS.map(k => [k, FONTS[k][0]]);
  if (custom) pairs.unshift(['', 'Custom']);
  return `<div class="st-grp">
    ${dropdown('font', 'Font pairing', pairs, custom ? '' : pair)}
    ${dropdown('headingFont', 'Heading font', fonts, heading)}
    ${dropdown('bodyFont', 'Body font', fonts.map(([k, label]) => [k, k === 'editorial' ? 'Editorial sans' : label]), body)}
  </div>`;
}
function mobilePanel(pg) {
  const doc = pg.draft;
  if (bridgePage(pg)) return `<div class="checks">${toggle('st-mob', doc.mobile.compactHero, 'Compact headline: image below the text', 'compactHero')}${toggle('st-mob', doc.mobile.collapseBullets, 'Collapse long bullet lists after 4', 'collapseBullets')}</div>
    <p class="fine">Each section has its own phone visibility control. The affiliate disclosure is shown on every screen size.</p>`;
  return `<p class="sm muted">Phones get their own layout, not a shrunken desktop.</p>
    <div class="checks">${toggle('st-mob', doc.mobile.compactHero, 'Compact headline: image below the text', 'compactHero')}${toggle('st-mob', doc.mobile.collapseBullets, 'Collapse long bullet lists after 4', 'collapseBullets')}</div>
    <label class="fld"><span>On phones, place checkout</span><select data-on="st-ckafter">${[['same', 'Same place as desktop'], ...doc.sections.filter(s => s.type !== 'checkout').map(s => [s.id, 'After ' + SECTIONS[s.type].label.toLowerCase() + ': ' + sectionTitle(s).slice(0, 28)])].map(([v, l]) => `<option value="${esc(v)}" ${doc.mobile.checkoutAfter === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <p class="fine">Per-section visibility is on each section’s phone icon. Testimonials become a swipeable row on phones, large text shrinks to fit, and wallet buttons come first in checkout.</p>
    ${S.studio.device !== 'mobile' ? '<p class="fine">Choose Phone at the top to see these settings on the page.</p>' : ''}`;
}
function listingPanel(pg) {
  const doc = pg.draft, p = product(doc.product), pst = pageState(pg);
  return `<p class="sm muted">Your marketplace listing can reuse the <b>published</b> page content. One source, two layouts. Drafts never appear on the listing.</p>
    <div class="checks">${toggle('st-sync', doc.listingSync, 'Use headline, bullets and testimonials on my listing')}</div>
    ${guaranteeTermsFields(pg)}
    <p class="sm"><b>Listing right now:</b> ${esc(listingContent(p).reason)}. ${pst === 'changes' ? 'Draft edits, including this switch, reach the listing only when you republish.' : ''}</p>
    ${a('shop/' + p.id, icon('store', 14) + ' Open listing', 'btn b-ghost b-sm')}
    <p class="fine">Listing = short, scannable, marketplace chrome. Hosted page = long-form, your brand, checkout in the flow. ${cap('extends')}</p>`;
}

/* ---------- inspector (generated from the section registry) ---------- */
function rightPanel() {
  if (simpleStudio()) return simpleInspector();
  const s = SEL();
  if (!s) return `<div class="ins-empty">${icon('layers', 22)}<b>Nothing selected</b><p class="muted sm">Click a section on the page, or pick one from the outline.</p></div>`;
  const node = selectedElement();
  if (node) return elementPanel(s, node);
  const reg = SECTIONS[s.type], layout = supportsRows(s, curPage().type);
  const tab = S.studio.itab === 'style' ? 'style' : layout && S.studio.itab === 'layout' ? 'layout' : 'content';
  return `<div class="ins-h">${icon(reg.icon, 16)}<span class="grow"><b>${reg.label}</b><small>${esc(reg.desc)}</small></span>${btn('st-dup', icon('copy', 14), 'iconbtn', s.id, `title="Duplicate section" aria-label="Duplicate ${reg.label}"`)}${btn('st-del', icon('trash', 14), 'iconbtn', s.id, `title="Delete section" aria-label="Delete ${reg.label}"`)}</div>
    <div class="ins-vis"><span class="muted sm">Show on</span>${toggle('st-vis', s.show.d, 'Desktop', s.id + ':d')}${toggle('st-vis', s.show.m, 'Mobile', s.id + ':m')}</div>
    <div class="tabs sm ins-tabs" role="tablist">${[['content', 'Content'], ['style', 'Style'], ...(layout ? [['layout', 'Layout']] : [])].map(([k, l]) => `<button type="button" role="tab" data-act="st-itab" data-v="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    <div class="ins-body">${tab === 'layout' ? layoutInspector(s) : tab === 'style' ? styleFields(s) : (canAddElement(s) ? elementMenuButton('st-element-add-menu', 'Add element', 'end') : '') + inspectorFields(s, reg).map(f => insField(s, f)).join('')}
      ${tab !== 'layout' && hasExplicitElements(s, curPage().type) ? restoreLayoutButton() : ''}</div>`;
}
function restoreLayoutButton() {
  return btn('st-restore-layout', 'Restore element order', 'b-ghost b-sm', '', 'title="Restore the order of remaining elements. Removed elements stay removed."');
}
const canAddElement = s => validElements(s, curPage().type) && allowedElementTypes(s, curPage().type).length > 0;
const elementMenuButton = (act, label, value = '') => btn(act, label, 'b-ghost b-sm', value, 'aria-haspopup="menu"');
function elementPanel(s, node) {
  const pg = curPage(), nodes = elementSiblings(s, pg.type, node.id), label = elementLabel(s, node);
  const index = nodes.findIndex(n => n.id === node.id);
  const fields = (node.extra ? extraInspectorFields(s, node) : inspectorFields(s, SECTIONS[s.type], node).map(f => insField(s, f)).join('')) +
    (node.t === 'headline' ? graphicFields(s, node) : node.t === 'button' ? buttonFields(s, node) : '');
  return `<nav class="st-element-crumb" aria-label="Selection">${btn('st-parent-section', esc(SECTIONS[s.type].label), 'b-ghost b-sm')}<span aria-hidden="true">›</span><b>${esc(label)}</b></nav>
    <div class="ins-body">
      <div class="st-element-tools" role="group" aria-label="Element actions">
        ${btn('st-element-move', icon('up', 14) + ' Up', 'b-ghost b-sm', '-1', index === 0 ? 'disabled' : '')}
        ${btn('st-element-move', icon('down', 14) + ' Down', 'b-ghost b-sm', '1', index === nodes.length - 1 ? 'disabled' : '')}
        ${btn('st-element-duplicate', 'Duplicate', 'b-ghost b-sm')}
        ${elementMenuButton('st-element-replace-menu', 'Replace')}
        ${elementMoveTargets(pg, s, node).length ? elementMenuButton('st-element-transfer-menu', 'Move to section') : ''}
        ${btn('st-element-remove', icon('trash', 14) + ' Remove', 'b-ghost b-sm')}
      </div>
      <div class="st-element-tools" role="group" aria-label="Insert an element">
        ${elementMenuButton('st-element-add-menu', 'Add before', 'before')}
        ${elementMenuButton('st-element-add-menu', 'Add after', 'after')}
      </div>
      ${node.t === 'bullets' ? btn('st-list-all', icon('check', 14) + ' Format all bullets', 'b-soft b-sm', s.id + ':' + node.id) : ''}
      ${fields}
      ${rowLayout(s, pg.type) ? layoutElementInspector(s, node) : ''}
      ${hasExplicitElements(s, pg.type) ? restoreLayoutButton() : ''}
    </div>`;
}
/* ---------- product guarantee terms (seller only; a product setting, not part of page Undo) ---------- */
const termsStateText = pg => termsStale(pg) ? `The published page still offers “${summaryOfTerms(liveTerms(pg.draft.product))}”. Buyers get the new terms after you republish.` : '';
function guaranteeTermsFields(pg) {
  if (bridgePage(pg)) return '';
  const pid = pg.draft.product, t = storedTerms(pid);
  return `<div class="st-grp st-terms"><b>Product guarantee</b>
    <div class="checks">${toggle('st-terms-on', t.enabled, 'Offer a guarantee')}</div>
    ${t.enabled ? `<label class="fld"><span>Days (0 for no time limit)</span><input type="number" min="0" max="365" value="${esc(t.days)}" data-on="st-terms" data-k="days"></label>
    <label class="fld"><span>Guarantee title</span><input maxlength="80" value="${esc(t.title)}" placeholder="${esc(guaranteeTitle({...cleanTerms(t), title: ''}))}" data-on="st-terms" data-k="title"></label>
    <label class="fld"><span>Guarantee wording</span><textarea rows="3" maxlength="400" placeholder="${esc(guaranteeBody({...cleanTerms(t), wording: ''}, product(pid)))}" data-on="st-terms" data-k="wording">${esc(t.wording)}</textarea></label>` : ''}
    <p class="fine">One setting for ${esc(product(pid).name)}: pages, listing, affiliate pages and new orders. Write only terms you will honour. Refunds are not automated here.</p>
    <p class="fine st-terms-state" role="status">${esc(termsStateText(pg))}</p></div>`;
}
function afterTermsChange() {
  refreshCanvas();
  $$('.st-terms-state').forEach(el => { el.textContent = termsStateText(curPage()); });
  syncChrome();
}
function changeTerms(patch) {
  const pg = curPage();
  if (studioActor().role !== 'seller' || !canEditPage(studioActor(), pg)) return false;
  setTerms(pg.draft.product, patch);
  return true;
}
ON.input['st-terms'] = el => {
  const k = el.dataset.k;
  if (['days', 'title', 'wording'].includes(k) && changeTerms({[k]: k === 'days' ? guaranteeDays(el.value) : el.value})) afterTermsChange();
};
// the other copy of these fields (inspector or Listing panel) catches up once typing is finished
ON.change['st-terms'] = () => afterPointer(() => { if ($('.studio')) refreshPanels(); });

/* ---------- headline graphics and button appearance ---------- */
const lookPathOf = (s, node) => node.extra ? extraField(node.id, 'look') : slotFor(s, node.id)?.keys[0] + 'Style';
function storeOptional(data, path, value) {
  if (value) { setPath(data, path, value); return; }
  const keys = path.split('.'), last = keys.pop(), holder = keys.reduce((o, k) => o?.[k], data);
  if (holder) delete holder[last];
}
function setLook(s, node, key, value) {
  const path = lookPathOf(s, node), look = {...cleanLook(getPath(s.data, path))};
  if (value === '' || value == null) delete look[key]; else look[key] = value;
  const clean = cleanLook(look);
  storeOptional(s.data, path, Object.keys(clean).length ? clean : null);
}
function graphicFields(s, node) {
  const path = graphicPath(s, node), g = getPath(s.data, path), mode = g ? graphicMode(g) : '';
  const select = `<label class="fld"><span>Headline graphic</span><select data-on="st-graphic">${[['', 'None (text only)'], ...GRAPHIC_MODES].map(([v, l]) => `<option value="${v}"${v === mode ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  if (!g) return select;
  return select + imageMediaFields(s, path + '.', {noAlt: mode === 'replace'}) + (mode === 'replace' ? '<p class="fine">The headline words stay: screen readers read them and your listing uses them.</p>' : '');
}
const urlNote = url => !String(url).trim() ? 'Enter a full https:// address. The button is hidden from visitors until then.' : externalUrl(url) ? 'Address accepted.' : 'Only a full https:// address is allowed.';
function buttonFields(s, node) {
  const look = cleanLook(getPath(s.data, lookPathOf(s, node))), link = isLinkButton(s, node);
  const select = (k, label, options, cur) => `<label class="fld"><span>${label}</span><select data-on="st-look-sel" data-k="${k}">${options.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const destination = !node.extra || bridgePage(curPage()) ? '' :
    `<label class="fld"><span>Button destination</span><select data-on="st-btn-dest"><option value="product">Product checkout</option><option value="link"${link ? ' selected' : ''}>External web address</option></select></label>` +
    (link ? `<label class="fld"><span>Web address</span><input type="url" placeholder="https://…" value="${esc(extraContent(s, node.id).url)}" data-on="st-btn-url"></label>
      <p class="fine st-url-note" aria-live="polite">${esc(urlNote(extraContent(s, node.id).url))}</p><p class="fine">Opens in a new tab. It is not a product or checkout button.</p>` : '');
  const variant = look.variant || 'solid';
  return `${destination}<div class="st-grp st-look"><b>Button style</b>
    <div class="seg seg-txt" role="group" aria-label="Button style">${BTN_VARIANTS.map(([v, l]) => `<button type="button" data-act="st-variant" data-v="${v}" aria-pressed="${variant === v}">${l}</button>`).join('')}</div>
    <div class="st-look-colors">${Object.entries(LOOK_COLORS).map(([k, l]) => `<button type="button" class="btn b-ghost b-sm" data-act="st-color-pick" data-k="look-${k}" aria-haspopup="dialog"><i class="st-look-dot${look[k] ? '' : ' is-auto'}" style="${look[k] ? 'background:' + (look[k] === 'brand' ? 'var(--pbrand)' : look[k]) : ''}"></i>${{bg: 'Fill', ink: 'Text', border: 'Border'}[k]}</button>`).join('')}</div>
    <div class="st-look-nums">${Object.entries(LOOK_NUMBERS).map(([k, [l, min, max]]) => `<label class="fld"><span>${l}</span><input type="number" min="${min}" max="${max}" placeholder="Auto" value="${look[k] ?? ''}" data-on="st-look" data-k="${k}"></label>`).join('')}</div>
    ${select('width', 'Width', [['', 'Fit the words'], ['full', 'Full width']], look.width || '')}
    ${select('align', 'Alignment', [['', 'Default'], ['left', 'Left'], ['center', 'Center'], ['right', 'Right']], look.align || '')}
    ${select('weight', 'Text weight', [['', 'Bold'], ['regular', 'Regular']], look.weight || '')}
    ${btn('st-look-reset', 'Reset appearance', 'b-ghost b-sm', '', Object.keys(look).length ? '' : 'disabled')}
    <p class="fine">For font, size, italic or underline, select the button words and use the toolbar above the page.</p></div>`;
}
function elementEdit(type) {
  const pg = curPage(), s = pg && SEL(), node = selectedElement();
  return s && node?.t === type && canEditPage(studioActor(), pg) ? {pg, s, node} : null;
}
function editLook(fn, {field = null, panels = true} = {}) {
  const e = elementEdit('button');
  if (!e || !materializeElements(e.s, e.pg.type)) return;
  fn(e.s, e.node);
  saveStudio(field); refreshCanvas(); syncChrome();
  if (panels) refreshPanels({left: false});
}
ON.input['st-look'] = el => {
  const k = el.dataset.k, [, min, max] = LOOK_NUMBERS[k] || [], n = Math.round(Number(el.value));
  if (min == null || (el.value !== '' && !(n >= min && n <= max))) return;
  editLook((s, node) => setLook(s, node, k, el.value === '' ? '' : n), {field: el, panels: false});
};
ON.change['st-look-sel'] = el => editLook((s, node) => setLook(s, node, el.dataset.k, el.value));
ON.change['st-btn-dest'] = el => {
  const e = elementEdit('button');
  if (!e?.node.extra || bridgePage(e.pg)) return;
  const content = extraContent(e.s, e.node.id);
  if (el.value === 'link') content.url = content.url || ''; else delete content.url;
  saveStudio(); studioRefresh();
};
ON.input['st-btn-url'] = el => {
  const e = elementEdit('button');
  if (!e || !isLinkButton(e.s, e.node)) return;
  extraContent(e.s, e.node.id).url = el.value.trim();
  saveStudio(el); refreshCanvas(); syncChrome();
  const note = $('.st-url-note'); if (note) note.textContent = urlNote(el.value);
};
ON.change['st-graphic'] = el => {
  const e = elementEdit('headline');
  if (!e || !materializeElements(e.s, e.pg.type)) return;
  const path = graphicPath(e.s, e.node), g = getPath(e.s.data, path);
  storeOptional(e.s.data, path, el.value ? {...(g || {style: 'hosted', src: ''}), mode: el.value} : null);
  saveStudio(); studioRefresh({left: false});
};

function extraInspectorFields(s, node) {
  const path = key => extraField(node.id, key), {t} = node;
  const label = elementLabel(s, node);
  if (t === 'picture') {
    const field = SECTIONS.image.fields.find(f => f.k === 'style');
    return insField(s, field, path('style')) + imageMediaFields(s, extraField(node.id) + '.');
  }
  if (t === 'bullets') return insField(s, SECTIONS.bullets.fields.find(f => f.k === 'items'), path('items'));
  const kind = ELEMENTS[t].profile === 'body' ? 'rich' : t === 'headline' ? 'para' : 'text';
  const hint = t === 'price' ? 'Checkout uses the product’s price.' : t === 'button' && !isLinkButton(s, node) ?
    (bridgePage(curPage()) ? 'Opens the vendor’s approved product page.' : 'Opens checkout on this page.') : '';
  return insField(s, {kind, label, hint}, path('text'));
}
function inspectorFields(s, reg, node = null) {
  const pg = curPage();
  if (!pageAllowsSection(pg.type, s.type)) return [];
  const slots = node ? [node] : sectionElements(s, pg.type);
  const keys = new Set(slots.flatMap(n => n.extra ? [] : slotFor(s, n.id)?.keys || []));
  const fields = node || hasExplicitElements(s, pg.type) ? reg.fields.filter(f =>
    keys.has(f.k) || (f.kind === 'image-media' && (keys.has('art') || keys.has('style'))) ||
    (f.kind === 'import' && keys.has('items')) || (!node && s.type === 'hero' && f.k === 'align')) : reg.fields;
  return bridgePage(pg) ? fields.filter(f => f.k !== 'price' && f.k !== 'trust').map(f => f.hint ? {...f, hint: 'This button always opens the vendor’s approved product page.'} : f) : fields;
}
function promotionalAmounts(doc, p) {
  const plans = offerOf(p).plans;
  const texts = doc.sections.flatMap(s => {
    const visible = ['d', 'm'].filter(device => s.show[device]);
    const extras = sectionElements(s, 'sales').filter(node => node.extra && node.t === 'price' &&
      visible.some(device => layoutElementVisible(s, 'sales', node, device)));
    const price = s.type === 'hero' && visible.some(device => renderedField(s, 'sales', 'price', device))
      ? parsedHeroPrice(s, 'sales')?.price : '';
    return [price, ...extras.map(node => extraContent(s, node.id).text)];
  });
  const prices = texts.flatMap(text => [...rtPlain(text).matchAll(/\$([\d,]+(?:\.\d{1,2})?)(?:\s*(\/\s*mo(?:nth)?\b|per month\b|a month\b|monthly\b))?/gi)]);
  return [...new Set(prices.filter(([, amount, monthly]) =>
    Math.round(Number(amount.replaceAll(',', '')) * 100) !== plans[monthly ? 'month' : 'once']?.cents).map(m => m[0]))];
}
function checkoutOptions(s) {
  const doc = PAGE(), p = studioProduct(curPage()), mobile = doc.mobile;
  const choices = [['', 'Immediately'], ...doc.sections.filter(section => buybarSection(section, productTerms(p.id)))
    .map(section => [section.id, 'After ' + SECTIONS[section.type].label.toLowerCase() + ' · ' + sectionTitle(section).slice(0, 30)])];
  const selected = choices.some(([id]) => id === mobile.buyAfter) ? mobile.buyAfter : '';
  const amounts = promotionalAmounts(doc, p);
  return `<div class="st-grp"><b>Customer information</b>${insField(s, {kind: 'select', k: 'nameMode', label: 'Full name', options: [['off','Off'], ['optional','Optional'], ['required','Required']]})}
    <small class="fine">Email for license delivery is required.</small></div>
    <div class="st-grp"><b>Price presentation</b>
    ${insField(s, {kind: 'select', k: 'promoPrice', label: 'Promotional price elements', options: [['show','Show'], ['hide','Hide']]})}
    <p class="fine" data-price-note>${amounts.length && s.data.promoPrice !== 'hide' ? `<strong>Check the typed price.</strong> ${esc(amounts.join(', '))} differs from the matching offer price. ` : ''}
      Typed prices in page copy are separate from the checkout total. Check ordinary text and button labels too.</p>
    <div class="checks">${toggle('st-mob', mobile.stickyBar, 'Phone buy bar', 'stickyBar')}
      ${toggle('st-buy-price', mobile.buyPrice !== false, 'Show price in phone buy bar')}</div>
    <label class="fld"><span>Phone buy bar appears</span><select data-on="st-buy-after">${choices.map(([id, label]) =>
      `<option value="${esc(id)}"${id === selected ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
    <p class="fine">The bar appears after the selected section passes, or at the end of the page. A removed or phone-hidden section falls back to Immediately. Test timing in Preview draft.</p></div>`;
}
function insField(s, f, path = f.k) {
  const price = path === 'cta' || path === 'price' ? parsedHeroPrice(s, curPage().type) : null;
  let val = path ? price?.[path === 'cta' ? 'label' : 'price'] ?? getPath(s.data, path) : undefined;
  if (val === undefined && (path === 'trust' || s.type === 'guarantee')) {
    const p = studioProduct(curPage()), terms = productTerms(p.id);
    if (path === 'trust') val = trustLineFor(terms);
    else if (path === 'heading') val = guaranteeTitle(terms);
    else if (path === 'body') val = guaranteeBody(terms, p);
  }
  if (path === 'price' && !price && !Object.hasOwn(s.data, 'price')) return '';
  const hint = f.hint ? `<small class="muted">${esc(f.hint)}</small>` : '';
  const dk = `data-k="${esc(path)}"`;
  switch (f.kind) {
    case 'checkout-options': return checkoutOptions(s);
    case 'text': return `<label class="fld"><span>${esc(f.label)}</span><input value="${esc(rtPlain(val))}" data-on="st-f" ${dk} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}>${hint}</label>`;
    case 'para': return `<label class="fld"><span>${esc(f.label)}</span><textarea rows="${f.rows || 3}" data-on="st-f" ${dk}>${esc(rtPlain(val))}</textarea>${hint}</label>`;
    case 'number': return `<label class="fld"><span>${esc(f.label)}</span><input type="number" min="${f.min ?? ''}" max="${f.max ?? ''}" value="${esc(rtPlain(val))}" data-on="st-f" ${dk}></label>`;
    case 'select': return `<label class="fld"><span>${esc(f.label)}</span><select data-on="st-fsel" ${dk}>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${(val ?? f.options[0][0]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    case 'rich': return `<div class="fld"><span>${esc(f.label)} ${isRich(val) ? '<em class="ins-tag">Formatted</em>' : ''}</span><button type="button" class="ins-rich" data-act="st-focus" data-v="${esc(s.id + ':' + path)}"><span class="ins-rich-prev">${esc(rtPlain(val).slice(0, 240)) || '<i>Empty</i>'}</span><small>${icon('edit', 12)} Edit and format on the page</small></button></div>`;
    case 'list': {
      const items = val || [];
      return `<div class="fld ins-list"><span>${esc(f.label)} <small class="muted">${items.length}</small></span><ol class="ins-items">${items.map((it, i) => `<li><div class="ins-item-h"><b>${esc(f.item)} ${i + 1}</b><span class="grow"></span>${i ? btn('st-item', icon('up', 12), 'iconbtn', `${path}:${i}:up`, `aria-label="Move ${esc(f.item)} ${i + 1} up"`) : ''}${i < items.length - 1 ? btn('st-item', icon('down', 12), 'iconbtn', `${path}:${i}:down`, `aria-label="Move ${esc(f.item)} ${i + 1} down"`) : ''}${f.item === 'Bullet' && items.length < (f.max || 99) ? btn('st-item', icon('copy', 12), 'iconbtn', `${path}:${i}:copy`, `aria-label="Duplicate Bullet ${i + 1}"`) : ''}${btn('st-item', icon('trash', 12), 'iconbtn', `${path}:${i}:del`, `aria-label="Remove ${esc(f.item)} ${i + 1}"`)}</div>
        ${f.sub ? f.sub.map(sf => insField(s, sf, `${path}.${i}.${sf.k}`)).join('') : `<input value="${esc(rtPlain(it))}" data-on="st-f" data-k="${esc(path + '.' + i)}" aria-label="${esc(f.item)} ${i + 1}">`}</li>`).join('')}</ol>
        ${items.length < (f.max || 99) ? `<button type="button" class="btn b-ghost b-sm" data-act="st-item-add" data-v="${esc(path)}">${icon('plus', 14)} Add ${esc(f.item.toLowerCase())}</button>` : ''}</div>`;
    }
    case 'import': return `<button type="button" class="st-ai" data-act="st-import">${icon('wand', 16)}<span><b>Write bullets with your own AI assistant</b><small>Get the skill, generate, paste back here</small></span></button>`;
    case 'image-media': return imageMediaFields(s);
    case 'guarantee-terms': return guaranteeTermsFields(curPage());
    case 'guarantee-wording': return ['heading', 'body', 'days'].some(k => Object.hasOwn(s.data, k))
      ? `${btn('st-guar-follow', 'Use product wording', 'b-ghost b-sm')}<p class="fine">This section has its own words. Keep them consistent with the product guarantee.</p>`
      : '<p class="fine">This section follows the product guarantee wording.</p>';
    case 'video-media': return videoMediaFields(s);
    case 'note': return `<p class="fine">${esc(f.text)}</p>`;
    case 'product': { const p = product(PAGE().product); return `<label class="fld"><span>Product</span><select disabled><option>${esc(p.name)} · $${p.price} one-time${p.plan ? ' · $' + p.plan + '/mo' : ''} (connected)</option></select></label>`; }
    case 'bump': return `<div class="checks">${toggle('st-bump', s.data.bump, 'Show the Studio Pack order bump (unticked)')}</div><p class="fine">${icon('lock', 12)} The bump is always unticked with its price shown. ${a('seller/recovery', 'Bump & recovery settings')}</p><p class="fine">The checkout is shown for layout only in the Studio. Try it in Preview draft.</p>`;
  }
  return '';
}
function studioMediaMessage(s) {
  if (s.type === 'video') {
    if (!String(s.data.url ?? '').trim()) return 'Paste a YouTube, Vimeo or Loom link. The page uses a local cover until playback.';
    const video = parseVideo(s.data.url);
    return video.error || video.provider + ' video ready to test.';
  }
  return hostedImageUrl(s.data.src) ? 'The image host may block use on other sites.' : 'Enter a secure HTTPS image URL.';
}
function mediaUrlField(s, key, label, path = key) {
  return `<label class="fld"><span>${label}</span><input type="url" data-on="st-media-url" data-k="${esc(path)}" aria-describedby="st-media-message" value="${esc(s.data[key] ?? '')}" placeholder="https://…"></label>
    <p class="fine" id="st-media-message" aria-live="polite">${esc(studioMediaMessage(s))}</p>`;
}
function videoMediaFields(s, {simple = false} = {}) {
  return `${mediaUrlField(s, 'url', 'Video URL')}
    ${simple ? '' : `<div class="checks">${toggle('st-media-toggle', s.data.autoplay === true, 'Autoplay when visible (muted)', 'autoplay')}</div>
    <p class="fine">With autoplay on, visitors may contact the video provider without pressing Play.</p>`}
    ${insField(s, {k: 'playLabel', kind: 'text', label: 'Play button text', placeholder: 'Play video'})}
    <div class="row-a media-actions">${btn('st-test-video', 'Test video', 'b-soft b-sm', s.id, parseVideo(s.data.url).error ? 'disabled' : '')}${btn('st-replace-media', 'Replace video', 'b-ghost b-sm', 'url')}${btn('st-remove-media', 'Remove video', 'b-ghost b-sm')}</div>`;
}
function imageMediaFields(s, prefix = '', {noAlt = false} = {}) {
  const media = prefix ? {type: 'image', data: getPath(s.data, prefix.slice(0, -1))} : s;
  const alt = {k: 'alt', kind: 'text', label: 'Alternative text'};
  if (!usesHostedImage(media)) return media.type === 'image' && media.data.style !== 'none' ? insField(s, alt, prefix + 'alt') : '';
  const size = {k: 'imageSize', kind: 'select', label: 'Image width', options: [['full', 'Full'], ['large', 'Large'], ['medium', 'Medium'], ['small', 'Small']]};
  const align = {k: 'imageAlign', kind: 'select', label: 'Image alignment', options: [['center', 'Center'], ['left', 'Left'], ['right', 'Right']]};
  return `${mediaUrlField(media, 'src', 'Image URL', prefix + 'src')}
    ${noAlt ? '' : `<div class="checks">${toggle('st-media-toggle', media.data.decorative === true, 'Decorative image', 'decorative')}</div>`}
    ${noAlt || media.data.decorative === true ? '' : insField(s, alt, prefix + 'alt')}${insField(s, size, prefix + 'imageSize')}${insField(s, align, prefix + 'imageAlign')}
    <div class="row-a media-actions">${btn('st-replace-media', 'Replace image', 'b-soft b-sm', prefix + 'src')}${btn('st-remove-media', 'Remove image', 'b-ghost b-sm')}</div>`;
}
function selectedMedia() {
  const s = SEL(), node = selectedElement(), graphic = s && headlineGraphic(s, node);
  if (graphic) return {media: {type: 'image', data: graphic}, prefix: graphicPath(s, node) + '.'};
  if (s && node?.extra && node.t === 'picture') return {media: {type: 'image', data: extraContent(s, node.id)}, prefix: extraField(node.id) + '.'};
  return {media: s, prefix: ''};
}
function styleFields(s) {
  const sty = styleOf(s), noDark = s.type === 'checkout';
  const seg = (k, opts) => `<div class="seg seg-txt">${opts.map(([v, l]) => `<button type="button" data-act="st-sty" data-k="${k}" data-v="${v}" aria-pressed="${sty[k] === v}">${l}</button>`).join('')}</div>`;
  const bgs = [['', 'Page', 'var(--pg-swatch)'], ...Object.entries(SEC_BG).filter(([, v]) => !(noDark && v[2] === 'dark')).map(([k, [l, c]]) => [k, l, c.replace('var(--brand)', 'var(--pbrand)').replace('var(--tint-base)', '#ffffff')])];
  return `<div class="st-grp"><b>Background</b><div class="sec-bgs">${bgs.map(([k, l, c]) => `<button type="button" data-act="st-sty" data-k="bg" data-v="${k}" aria-pressed="${!sty.bgc && sty.bg === k}" title="${l}"><i style="background:${c}"></i><span>${l}</span></button>`).join('')}<button type="button" data-act="st-color-pick" data-k="sectionBg" aria-haspopup="dialog" aria-pressed="${validHex(sty.bgc)}" title="Custom color"><i ${validHex(sty.bgc) ? `style="background:${sty.bgc}"` : 'class="swc-btn"'}></i><span>Custom</span></button></div></div>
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
  syncElementOutline(); rteToolbar(); restoreFocus();
}
function refreshPanels({left = true, right = true} = {}) {
  const swap = (q, html) => { const el = $(q); if (!el) return; const y = el.scrollTop; el.innerHTML = html; el.scrollTop = y; };
  if (left) swap('.st-left', leftPanel(curPage()));
  if (right) swap('.st-right', rightPanel());
  syncSimpleStudio();
  syncChrome();
}
const studioRefresh = (o = {}) => { refreshCanvas(); refreshPanels(o); };
function syncChrome() {
  const pg = curPage(), tl = $('.st-title small'), pb = $('[data-act=st-publish]'), chip = $('.st-prod'), root = $('.studio');
  if (tl) tl.innerHTML = titleSmall(pg);
  if (pb) pb.innerHTML = pubLabel(pg);
  if (chip) chip.outerHTML = prodChip(pg);
  const h = getDraftHistory(pg);
  const undo = $('[data-act=st-draft-undo]'), redo = $('[data-act=st-draft-redo]');
  if (undo) undo.disabled = !h.undo.length;
  if (redo) redo.disabled = !h.redo.length;
  root?.style.setProperty('--pbrand', pg.draft.theme.brand);
  for (const s of pg.draft.sections) { const sm = $(`.st-li[data-sid="${s.id}"] .st-li-b small`); if (sm && sm.textContent !== sectionTitle(s)) sm.textContent = sectionTitle(s); }
}
// soft selection: canvas and outline classes + inspector, without re-rendering the canvas (keeps the text cursor)
function syncElementOutline() {
  const node = selectedElement();
  $$('.st-vp .list-selected').forEach(el => el.classList.remove('list-selected'));
  if (RTE.group?.valid()) listElements(RTE.group.sid, RTE.group.id).forEach(el => el.classList.add('list-selected'));
  $$('.st-vp .element-selected').forEach(el => el.classList.remove('element-selected'));
  $$('.st-list .st-elements').forEach(outline => {
    outline.hidden = outline.closest('.st-li').dataset.sid !== S.studio.sel;
    outline.querySelectorAll('[data-outline-element] button').forEach(b => {
      b.setAttribute('aria-current', String(!outline.hidden && b.parentElement.dataset.outlineElement === node?.id));
    });
  });
  if (!node) return;
  const section = canvasSection(S.studio.sel);
  if (section) $$('[data-element]', section).forEach(el => el.classList.toggle('element-selected', el.dataset.element === node.id));
}
function selectSection(id, {scroll = false, element = null} = {}) {
  const pg = curPage();
  if (!pg?.draft.sections.some(s => s.id === id)) return;
  S.studio.sel = id;
  if (RTE.group) { RTE.group = null; rteToolbar(); }
  setElementSelection(pg, element);
  const h = getDraftHistory(pg);
  Object.assign(h.now, selectionState());
  h.field = null;
  save();
  $$('.st-vp .sp-s.sel').forEach(x => x.classList.remove('sel'));
  $$(`.st-vp .sp-s[data-sid="${id}"]`).forEach(x => x.classList.add('sel'));
  $$('.st-li').forEach(li => li.classList.toggle('on', li.dataset.sid === id));
  syncElementOutline();
  refreshPanels({left: false});
  if (scroll) scrollToSel();
}
// a checkout moved on phones is on the canvas twice: work with the copy this preview shows
function canvasSection(id) { const all = $$(`.st-vp .sp-s[data-sid="${id}"]`); return all.find(x => x.getClientRects().length) || all[0]; }
function scrollToSel() {
  requestAnimationFrame(() => {
    const sc = $('.st-scroll'), section = canvasSection(S.studio.sel); if (!sc || !section) return;
    const id = selectedElement()?.id;
    const el = (id && $$('[data-element]', section).find(n => n.dataset.element === id && n.getClientRects().length)) || section;
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 24;
    sc.scrollTo({top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  });
}
function focusField(sid, k, at = 'end') { S.studio.focus = {sid, k, at}; restoreFocus(); }
function restoreFocus() {
  const f = S.studio.focus; if (!f) return;
  const el = canvasSection(f.sid)?.querySelector(`[data-ed="${f.sid}"][data-k="${f.k}"]`); if (!el) return;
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
  const z = !simpleStudio() && stDev() === 'd' && S.studio.zoom === '100' ? 1 : fit;
  vp.dataset.z = z; vp.style.setProperty('--zi', (1 / z).toFixed(4)); vp.style.transform = z === 1 ? '' : `scale(${z})`;
  box.style.width = w * z + 'px'; box.style.height = z === 1 ? '' : Math.ceil(vp.offsetHeight * z) + 'px';
  const zl = $('.st-zl'); if (zl) { zl.textContent = Math.round(fit * 100) + '%'; zl.closest('.st-zoom').hidden = fit === 1; }   // nothing to choose when the page already fits
}
function studioAfter() {
  stRO?.disconnect();
  if ('ResizeObserver' in window && $('.st-stage')) { stRO = new ResizeObserver(fitZoom); stRO.observe($('.st-stage')); stRO.observe($('.st-vp')); }
  syncSimpleStudio(); fitZoom(); syncElementOutline(); rteToolbar(); restoreStudioView(); restoreFocus();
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
function setStudioText(s, key, value) {
  const price = parsedHeroPrice(s, curPage().type);
  if (price && !Object.hasOwn(s.data, 'price')) {
    if (key === 'cta' && !isRich(value)) {
      s.data.cta = value + price.separator + price.price;
      return;
    }
    if (key === 'cta' || key === 'price') {
      s.data.cta = price.label;
      s.data.price = price.price;
      if (price.separator !== ' · ') s.data.priceSeparator = price.separator;
    }
  }
  setPath(s.data, key, value);
}
function updateLineEditor(el, value) {
  el.innerHTML = rtLineHTML(value, {edit: true, inherit: RTE.inherit(el)});
  syncListItem(el, value);
  const align = rtLineAlign(value);
  if (align) el.dataset.rtAlign = align;
  else delete el.dataset.rtAlign;
}
ON.input['st-f'] = el => {
  const s = SEL(); if (!s) return;
  const k = el.dataset.k;
  const v = el.type === 'number' ? Number(el.value) : rtReplaceLine(getPath(s.data, k), el.value);
  setStudioText(s, k, v); saveStudio(el);
  const live = $$(`.st-vp [data-ed="${s.id}"][data-k="${k}"]`);
  if (live.length && el.type !== 'number') live.forEach(x => updateLineEditor(x, v));
  else refreshCanvas();
  syncChrome();
};
ON.change['st-fsel'] = el => {
  const s = SEL(); if (!s) return;
  const k = el.dataset.k;
  setPath(s.data, k, el.value); saveStudio(); refreshCanvas();
  if (k === imageModeKey(s) || k === 'promoPrice' || (k.startsWith(EXTRA_CONTENT + '.') && k.endsWith('.style'))) refreshPanels({left: false});
  else syncChrome();
};
ON.input['st-media-url'] = el => {
  const {media: s, prefix} = selectedMedia(), k = el.dataset.k.slice(prefix.length);
  if (!el.dataset.k.startsWith(prefix)) return;
  if (!s || !(s.type === 'video' ? k === 'url' : usesHostedImage(s) && k === 'src')) return;
  s.data[k] = el.value.trim(); saveStudio(el); syncChrome();
  const message = $('#st-media-message');
  if (message) message.textContent = studioMediaMessage(s);
  const test = $('.st-right [data-act=st-test-video]');
  if (test) test.disabled = !!parseVideo(s.data.url).error;
};
ON.change['st-media-url'] = () => refreshCanvas();
ON.input['st-ed'] = el => rteInput(el);
RTE.commit = (el, doc, typing) => {
  const s = secById(el.dataset.ed); if (!s) return;
  const key = el.dataset.k, line = el.hasAttribute('data-rt-line'), value = line ? rtLineCompact(doc) : rtCompact(doc);
  setStudioText(s, key, value); saveStudio(typing ? el : null);
  if (line) syncListItem(el, value);
  $$(`.st-vp [data-ed="${s.id}"][data-k="${key}"]`).forEach(copy => {
    if (copy === el) return;
    if (line) updateLineEditor(copy, value);
    else copy.innerHTML = rtHTML(value, {edit: true});
  });
  if (S.studio.sel === s.id) {
    const f = $(`.st-right [data-on=st-f][data-k="${key}"]`);
    if (f && f !== document.activeElement) f.value = rtPlain(value);
    const pv = $(`.st-right [data-act=st-focus][data-v="${s.id}:${key}"] .ins-rich-prev`);
    if (pv) pv.textContent = rtPlain(value).slice(0, 240);
  }
  syncChrome();
};
/* ---------- document colours through the universal picker ---------- */
const pickerButton = (kind, label, pressed) => `<button type="button" class="swc swc-btn" data-act="st-color-pick" data-k="${kind}" aria-haspopup="dialog" aria-pressed="${pressed}" aria-label="${label}" title="${label}"></button>`;
// A light brand colour stores dark button text with it; white (the original look) stores nothing.
function setBrand(doc, value) {
  doc.theme.brand = value;
  const ink = validHex(value) ? readableInk(value) : INK_LIGHT;
  if (ink === INK_LIGHT) delete doc.theme.brandInk; else doc.theme.brandInk = ink;
}
// Everything the picker needs for one colour property. Setters read pg.draft at call time.
function colorTarget(kind, pg, sid) {
  const doc = () => pg.draft, brand = parseHex(doc().theme.brand) || '#5c49cb', pageBg = parseHex(doc().theme.bg) || '#fbf8f3';
  const withText = hex => ({ratio: contrastRatio(hex, isDark(hex) ? '#f4f3f8' : INK_DARK), note: 'with page text'});
  if (kind === 'brand') return {
    set: v => setBrand(doc(), v),
    ui: {title: 'Brand color', value: doc().theme.brand, presets: BRANDS.map(c => ({value: c, label: 'Brand ' + c, css: c})),
      contrast: hex => ({ratio: contrastRatio(hex, pageBg), min: 3, note: `against the page · ${readableInk(hex) === INK_LIGHT ? 'white' : 'dark'} button text`})},
  };
  if (kind === 'bg') return {
    set: v => { doc().theme.bg = v; },
    ui: {title: 'Page background', value: doc().theme.bg, presets: BGS.map(([c, l]) => ({value: c, label: l, css: c})), contrast: withText},
  };
  if (kind === 'backdrop') {
    const value = layoutOf(doc()).backdrop;
    return {
      set: v => setOpt(doc(), 'layout', 'backdrop', v || LAYOUT_DEFAULT.backdrop, LAYOUT_DEFAULT),
      ui: {title: 'Backdrop', value, presets: Object.entries(LAYOUT.backdrop).map(([k, [label, css]]) => ({value: k, label, css: css.replace('var(--brand)', brand)})),
        resolve: v => v === 'tint' ? mixHex(brand, '#ffffff', 0.16) : LAYOUT.backdrop[v]?.[1]},
    };
  }
  const section = () => doc().sections.find(s => s.id === sid), s = section();
  if (kind.startsWith('arrangement:')) return layoutColorTarget(kind, pg, section, withText);
  if (kind.startsWith('look-')) {
    const key = kind.slice(5), id = selectedElement()?.id, node = () => elementById(section(), pg.type, id);
    if (!s || !Object.hasOwn(LOOK_COLORS, key) || node()?.t !== 'button' || !materializeElements(s, pg.type)) return null;
    const look = () => cleanLook(getPath(section().data, lookPathOf(section(), node())));
    return {
      set: v => setLook(section(), node(), key, v),
      ui: {title: LOOK_COLORS[key], value: look()[key] || '', inherit: {label: 'Style default'},
        presets: [{value: 'brand', label: 'Brand', css: brand}, {value: INK_LIGHT, label: 'White', css: INK_LIGHT}, {value: INK_DARK, label: 'Ink', css: INK_DARK}, ...BRANDS.map(c => ({value: c, label: c, css: c}))],
        resolve: v => v === 'brand' ? brand : v || brand,
        contrast: hex => {
          const l = look(), solid = l.variant !== 'outline' && l.variant !== 'link', real = v => v === 'brand' ? brand : v;
          const other = key === 'ink' ? (solid ? real(l.bg) || brand : pageBg) : key === 'bg' ? real(l.ink) || INK_LIGHT : pageBg;
          return {ratio: contrastRatio(hex, other), min: key === 'border' ? 3 : 4.5, note: key === 'ink' ? 'with the button' : key === 'bg' ? 'with the button text' : 'against the page'};
        }},
    };
  }
  if (kind !== 'sectionBg' || !s) return null;
  const sty = styleOf(s), lightOnly = s.type === 'checkout';
  const css = v => v === 'brand' ? brand : v === 'tint' ? mixHex(brand, '#ffffff', 0.1) : SEC_BG[v]?.[1];
  return {
    set: v => {
      setOpt(section(), 'style', 'bg', validHex(v) ? '' : v, STYLE_DEFAULT);
      setOpt(section(), 'style', 'bgc', validHex(v) ? v : '', STYLE_DEFAULT);
    },
    ui: {title: 'Section background', value: validHex(sty.bgc) ? sty.bgc : sty.bg, inherit: {label: 'Page background'},
      presets: Object.entries(SEC_BG).filter(([, v]) => !(lightOnly && v[2] === 'dark')).map(([k, [label]]) => ({value: k, label, css: css(k)})),
      resolve: v => css(v) || pageBg, contrast: withText,
      validate: hex => lightOnly && isDark(hex) ? 'The checkout needs a light background.' : null},
  };
}

// Preset and added lists both inherit one style from their data record.
function bulletTarget(sid, id = 'items') {
  const pg = curPage(), s = pg?.draft.sections.find(x => x.id === sid);
  const node = s && elementById(s, pg.type, id);
  if (node?.t !== 'bullets') return null;
  return {data: node.extra ? extraContent(s, id) : s.data, path: node.extra ? extraField(id, 'items') : 'items'};
}
function listElements(sid, id) {
  const section = canvasSection(sid);
  return section ? $$('.sp-bul', section).filter(list => list.closest('[data-element]')?.dataset.element === id) : [];
}
function bulletField(sid, key) {
  const match = /^(?:elements\.([a-zA-Z0-9_-]+)\.)?items\.(\d+)$/.exec(key);
  const target = match && bulletTarget(sid, match[1] || 'items');
  return target ? {...target, index: Number(match[2])} : null;
}
function listGroup(sid, id) {
  const pid = curPage().id;
  const data = () => curPage()?.id === pid ? bulletTarget(sid, id)?.data : null;
  const paint = outside => { if (outside) afterPointer(refreshCanvas); else refreshCanvas(); syncChrome(); };
  const editable = () => canEditPage(studioActor(), curPage()) && data();
  return {
    sid, id,
    valid: () => !!$('.studio') && !!data(),
    element: () => listElements(sid, id).flatMap(list => $$('li > span', list)).find(x => x.getClientRects().length) || $('.st-vp .sp'),
    get: () => cleanListStyle(data()?.listStyle),
    snapshot: () => JSON.stringify(data()?.listStyle || null),
    restore: json => {
      const current = editable(); if (!current || json === null) return;
      const value = JSON.parse(json);
      if (value) current.listStyle = value; else delete current.listStyle;
      paint();
    },
    update: (fn, {preview = false, outside = false} = {}) => {
      const current = editable(); if (!current) return;
      const style = cleanListStyle(current.listStyle);
      fn(style);
      const clean = cleanListStyle(style);
      if (Object.keys(clean).length) current.listStyle = clean; else delete current.listStyle;
      if (!preview) saveStudio();
      paint(outside);
    },
    // Clear formatting on the whole list removes the list style and every bullet's own formatting. Words stay.
    clear: () => {
      const current = editable(); if (!current) return;
      delete current.listStyle;
      current.items = (current.items || []).map(v => isRich(v) ? rtPlain(v) : v);
      saveStudio();
      paint();
    },
  };
}
function selectBulletList(sid, id = 'items') {
  if (!bulletTarget(sid, id)) return;
  selectSection(sid, {element: id});
  rteTypingFlush(RTE.cur);
  document.activeElement?.blur?.();
  getSelection().removeAllRanges();
  RTE.cur = null;
  RTE.group = listGroup(sid, id);
  syncElementOutline();
  rteToolbar();
}
RTE.inherit = ed => {
  const target = bulletField(ed.dataset.ed, ed.dataset.k);
  return target ? cleanListStyle(target.data.listStyle) : null;
};
// a list-aligned item follows its own alignment first, so its marker moves with its text
function syncListItem(el, value) {
  const li = el.closest('.sp-bul li[data-align]');
  if (li) li.dataset.align = rtLineAlign(value) || RTE.inherit(el)?.align || 'left';
}
// pressing beside the text of a bullet selects the list; keep the browser from dropping a caret into a neighbour
document.addEventListener('mousedown', e => {
  if (e.target.closest?.('.st-vp .sp-bul') && !e.target.closest('[data-ed]')) e.preventDefault();
});
ON.change['st-page'] = el => {
  const pg = pageById(el.value);
  if (!canEditPage(studioActor(), pg)) return;
  S.studio.sel = null;
  if (bridgePage(pg)) { go(affiliateEditorPath(pg)); return; }
  S.studio.pageId = pg.id; save(); render();
};
ON.change['st-ckafter'] = el => { if (!bridgePage(curPage())) { PAGE().mobile.checkoutAfter = el.value; saveStudio(); studioRefresh(); } };
ON.change['st-buy-after'] = el => {
  if (SEL()?.type !== 'checkout' || bridgePage(curPage())) return;
  if (el.value && !PAGE().sections.some(s => s.id === el.value && buybarSection(s, productTerms(PAGE().product)))) return;
  if (el.value) PAGE().mobile.buyAfter = el.value; else delete PAGE().mobile.buyAfter;
  saveStudio(); studioRefresh();
};
ON.change['st-page-font'] = el => {
  const k = el.dataset.k, value = el.value, theme = PAGE().theme;
  if (!Object.hasOwn(FONTS, value)) return;
  if (k === 'font' && PAGE_FONTS.includes(value)) {
    theme.font = value;
    delete theme.headingFont;
    delete theme.bodyFont;
  } else if (k === 'headingFont' || k === 'bodyFont') {
    if (value === pageFontKey(theme.font)) delete theme[k];
    else theme[k] = value;
  } else return;
  saveStudio(); studioRefresh({right: false});
};
ON.input['st-disclosure'] = el => {
  const pg = curPage();
  if (!bridgePage(pg)) return;
  const d = pg.draft.disclosure ||= defaultBridgeDisclosure(pg.owner.id);
  d.text = el.value;
  saveStudio(el);
  $$('.st-vp [data-disclosure-text]').forEach(node => { node.textContent = bridgeDisclosureText(pg.draft, pg); });
  syncChrome();
};

// Enter in a bullet adds the next bullet; Backspace in an empty bullet removes it
ACT['st-ed-enter'] = el => {
  const target = bulletField(el.dataset.ed, el.dataset.k);
  if (target) {
    target.data.items.splice(target.index + 1, 0, '');
    saveStudio(); S.studio.focus = {sid: el.dataset.ed, k: target.path + '.' + (target.index + 1)};
    studioRefresh({left: false}); return;
  }
  el.blur();
};
document.addEventListener('keydown', e => {
  if (e.key !== 'Backspace') return;
  const el = e.target.closest?.('.st-vp [data-ed][data-rt-line][contenteditable]'); if (!el || el.textContent !== '') return;
  const target = bulletField(el.dataset.ed, el.dataset.k);
  if (!target) return;
  e.preventDefault();
  target.data.items.splice(target.index, 1); saveStudio();
  S.studio.focus = target.data.items.length ? {sid: el.dataset.ed, k: target.path + '.' + Math.max(0, target.index - 1)} : null;
  studioRefresh({left: false});
});

function addMenu(doc) {
  const ok = allowedSections(doc, curPage().type);
  return `<div class="pop-add">${SECTION_GROUPS.map(g => { const ks = ok.filter(k => SECTIONS[k].group === g); return ks.length ? `<div class="pop-grp" role="group" aria-label="${g}"><b class="pop-gh">${g}</b>${ks.map(k => popItem('st-add', k, `${icon(SECTIONS[k].icon, 16)}<span><b>${SECTIONS[k].label}</b><small>${esc(SECTIONS[k].desc)}</small></span>`, '', 'pop-sec')).join('')}</div>` : ''; }).join('')}</div>`;
}
function insertSection(type, at, {fields, elements} = {}) {
  const pg = curPage(), doc = pg.draft;
  if (!allowedSections(doc, pg.type).includes(type)) return null;
  const data = studioSectionDefaults(type, product(bridgePage(pg) ? pg.productId : doc.product), bridgePage(pg));
  const s = {id: nid(), type, show: {d: true, m: true}, data};
  Object.assign(data, fields);
  if (elements) { s.els = elements; s.elsVersion = ELEMENT_VERSION; }
  doc.sections.splice(at == null || at < 0 ? doc.sections.length : Math.min(at, doc.sections.length), 0, s);
  S.studio.sel = s.id; S.studio.itab = 'content'; saveStudio(); studioRefresh(); scrollToSel();
  return s;
}
function editStudioElement(action, dir) {
  if (simpleStudio()) closePop();
  const pg = curPage(), node = selectedElement();
  if (!node || !canEditPage(studioActor(), pg)) return;
  const s = SEL();
  const changed = action === 'remove' ? removeSectionElement(s, pg.type, node.id) : moveSectionElement(s, pg.type, node.id, dir);
  if (!changed) return;
  finishElementEdit(pg, s, action === 'remove' ? null : node);
  if (action === 'remove') toastUndo(elementLabel(s, node) + ' removed');
}
function finishElementEdit(pg, section, node) {
  S.studio.sel = section.id;
  S.studio.focus = null;
  setElementSelection(pg, node?.id);
  RTE.cur = RTE.saved = RTE.hist = RTE.group = null;
  saveStudio();
  studioRefresh();
}
const elementMoveTargets = (pg, source, node) => pg.draft.sections.filter(target => elementMoveAllowed(source, target, pg.type, node));
const studioProduct = pg => product(bridgePage(pg) ? pg.productId : pg.draft.product);
const elementTypeItem = (act, type, value) => popItem(act, value,
  `${icon(ELEMENTS[type].icon, 15)}<span>${esc(ELEMENTS[type].label)}</span>`, '', 'pop-sec');
let replacePending = null;
function applyElementReplacement(pg, s, id, type, confirmed) {
  const result = replaceSectionElement(s, pg.type, id, type, studioProduct(pg), confirmed);
  if (result.node) { finishElementEdit(pg, s, result.node); return; }
  if (!result.warning) return;
  replacePending = {page: pg.id, section: s.id, id, type, draft: JSON.stringify(pg.draft)};
  openModal('Replace element?', `<p>${esc(result.warning)}</p>`, {
    foot: btn('close-modal', 'Cancel', 'b-ghost') + btn('st-element-replace-confirm', 'Replace element', 'b-primary'),
  });
}
document.addEventListener('focusin', e => {
  const el = e.target.closest?.('.st-vp [data-element]'), section = el?.closest('[data-sid]');
  if (section && (S.studio.sel !== section.dataset.sid || selectedElement()?.id !== el.dataset.element)) {
    selectSection(section.dataset.sid, {element: el.dataset.element});
  }
});
document.addEventListener('focusout', e => {
  if (!e.target.closest?.('.studio')) return;
  const h = draftHistories.get(curPage()?.id);
  if (h?.field === e.target) h.field = null;
});
document.addEventListener('keydown', e => {
  if (!$('.studio') || $('#modal')?.open || $('#st-pop')) return;
  const text = e.target.closest?.('input,textarea,select,[contenteditable]');
  if (e.key === 'Escape' && selectedElement() && !text) {
    e.preventDefault(); selectSection(S.studio.sel);
  }
  if (text || e.altKey || !(e.ctrlKey || e.metaKey)) return;
  const key = e.key.toLowerCase();
  if (key !== 'z' && key !== 'y') return;
  e.preventDefault();
  applyDraftStep(key === 'y' || e.shiftKey ? 'redo' : 'undo');
}, true);
Object.assign(ACT, {
  'st-pick': (el, event) => {
    const inCanvas = !!el.closest('.st-vp');
    if (inCanvas && event?.target.closest('.sp-bul') && !event.target.closest('[data-ed]')) {
      selectBulletList(el.dataset.v, event.target.closest('[data-element]')?.dataset.element || 'items'); return;
    }
    const id = inCanvas ? event?.target.closest('[data-element]')?.dataset.element : undefined;
    if (S.studio.sel === el.dataset.v && selectedElement()?.id === id) { if (!inCanvas) { scrollToSel(); closeSimpleOutline(); } return; }
    selectSection(el.dataset.v, {scroll: !inCanvas, element: id});
    if (!inCanvas) closeSimpleOutline();
  },
  'st-parent-section': () => selectSection(S.studio.sel),
  'st-outline-element': el => {
    const [sid, id] = el.dataset.v.split(':');
    selectSection(sid, {element: id, scroll: true});
  },
  'st-list-all': el => selectBulletList(...el.dataset.v.split(':')),
  'st-color-pick': el => {
    const pg = curPage();
    if (!canEditPage(studioActor(), pg)) return;
    const target = colorTarget(el.dataset.k, pg, S.studio.sel);
    if (!target) return;
    const before = JSON.stringify(pg.draft), live = () => curPage()?.id === pg.id && !!$('.studio');
    let frame = 0;
    openColorPicker(el, {...target.ui,
      // the draft changes in memory only, so a whole drag becomes one saved step
      preview: v => { target.set(v); cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (live()) refreshCanvas(); }); },
      commit: v => {
        cancelAnimationFrame(frame);
        if (!live() || !canEditPage(studioActor(), pg)) return;
        target.set(v); saveStudio(); syncChrome();
        afterPointer(() => { if (live()) studioRefresh(); });
      },
      cancel: () => { cancelAnimationFrame(frame); pg.draft = JSON.parse(before); if (live()) studioRefresh(); },
    });
  },
  'st-save-draft': () => {
    if (!canEditPage(studioActor(), curPage())) return;
    rteTypingFlush(RTE.cur);
    if (persistStudioDraft()) toast('Draft saved');
  },
  'st-draft-undo': () => applyDraftStep('undo'),
  'st-draft-redo': () => applyDraftStep('redo'),
  'st-element-move': el => editStudioElement('move', +el.dataset.v),
  'st-element-remove': () => editStudioElement('remove'),
  'st-element-add-menu': el => {
    const pg = curPage(), s = pg && SEL(), anchor = el.dataset.v === 'end' ? '' : selectedElement()?.id;
    if (!s || !canEditPage(studioActor(), pg) || !canAddElement(s) || anchor == null) return;
    rtePop(el, allowedElementTypes(s, pg.type).map(type => elementTypeItem('st-element-add', type,
      [pg.id, s.id, anchor, el.dataset.v, type].join(':'))).join(''), 'pop-element');
  },
  'st-element-add': el => {
    closePop();
    const [page, sid, id, place, type] = el.dataset.v.split(':'), pg = curPage();
    if (pg?.id !== page || !canEditPage(studioActor(), pg)) return;
    const s = secById(sid);
    if (!s || !allowedElementTypes(s, pg.type).includes(type)) return;
    const node = insertExtraElement(s, pg.type, type, defaultElementContent(type, studioProduct(pg)), id || null, place === 'before');
    if (node) { finishElementEdit(pg, s, node); scrollToSel(); }
  },
  'st-element-duplicate': () => {
    const pg = curPage(), s = pg && SEL(), node = selectedElement();
    if (!s || !node || !canEditPage(studioActor(), pg)) return;
    const copy = duplicateSectionElement(s, pg.type, node.id);
    if (copy) { finishElementEdit(pg, s, copy); scrollToSel(); }
  },
  'st-element-replace-menu': el => {
    const pg = curPage(), s = pg && SEL(), node = selectedElement();
    if (!s || !node || !canEditPage(studioActor(), pg)) return;
    const types = allowedElementTypes(s, pg.type).filter(t => t !== elementKind(s, node));
    rtePop(el, types.map(type => elementTypeItem('st-element-replace', type, [pg.id, s.id, node.id, type].join(':'))).join(''), 'pop-element');
  },
  'st-element-replace': el => {
    closePop();
    const [page, sid, id, type] = el.dataset.v.split(':'), pg = curPage();
    if (pg?.id !== page || !canEditPage(studioActor(), pg)) return;
    const s = secById(sid);
    if (s) applyElementReplacement(pg, s, id, type, false);
  },
  'st-element-replace-confirm': () => {
    const pending = replacePending, pg = curPage();
    replacePending = null;
    $('#modal').close();
    if (!pending || pending.page !== pg?.id || !canEditPage(studioActor(), pg)) return;
    if (pending.draft !== JSON.stringify(pg.draft)) { toast('The draft changed. Choose the replacement again.'); return; }
    const s = secById(pending.section);
    if (s) applyElementReplacement(pg, s, pending.id, pending.type, true);
  },
  'st-element-transfer-menu': el => {
    const pg = curPage(), s = pg && SEL(), node = selectedElement();
    if (!s || !node || !canEditPage(studioActor(), pg)) return;
    const targets = elementMoveTargets(pg, s, node);
    if (targets.length) rtePop(el, targets.map(target => popItem('st-element-transfer',
      [pg.id, s.id, node.id, target.id].join(':'), esc((pg.draft.sections.indexOf(target) + 1) + '. ' + SECTIONS[target.type].label), '', 'pop-sec')).join(''), 'pop-element');
  },
  'st-element-transfer': el => {
    closePop();
    const [page, from, id, to] = el.dataset.v.split(':'), pg = curPage();
    if (pg?.id !== page || !canEditPage(studioActor(), pg)) return;
    const source = secById(from), target = secById(to);
    const node = source && target && transferSectionElement(source, target, pg.type, id);
    if (node) { finishElementEdit(pg, target, node); scrollToSel(); }
  },
  'st-restore-layout': () => {
    const pg = curPage(), s = pg && SEL();
    if (!s || !hasExplicitElements(s, pg.type)) return;
    if (!restoreSectionArrangement(s, pg.type)) { toast('Remaining elements already follow the original order'); return; }
    saveStudio(); studioRefresh();
    toast('Original order restored for remaining elements');
  },
  'st-panel': el => {
    const bridge = bridgePage(curPage()), panel = el.dataset.v;
    if ((bridge && panel === 'listing') || (!bridge && panel === 'disclosure')) return;
    S.studio.panel = panel; save(); refreshPanels({right: false});
  },
  'st-disclosure-near': () => {
    const pg = curPage();
    if (!bridgePage(pg)) return;
    const d = pg.draft.disclosure ||= defaultBridgeDisclosure(pg.owner.id);
    d.nearButtons = d.nearButtons !== true;
    saveStudio(); studioRefresh({right: false});
  },
  'st-itab': el => { S.studio.itab = el.dataset.v; save(); refreshPanels({left: false}); },
  'st-dev': el => { S.studio.device = el.dataset.v; save(); render(); },
  'st-zoom': el => { S.studio.zoom = el.dataset.v; save(); $$('[data-act=st-zoom]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === el.dataset.v))); fitZoom(); },
  'st-theme': el => { if (el.dataset.k === 'brand') setBrand(PAGE(), el.dataset.v); else PAGE().theme[el.dataset.k] = el.dataset.v; saveStudio(); studioRefresh({right: false}); },
  'st-lay': el => { setOpt(PAGE(), 'layout', el.dataset.k, el.dataset.v, LAYOUT_DEFAULT); saveStudio(); studioRefresh({right: false}); },
  'st-lay-t': el => { const doc = PAGE(), k = el.dataset.v; setOpt(doc, 'layout', k, !layoutOf(doc)[k], LAYOUT_DEFAULT); saveStudio(); studioRefresh({right: false}); },
  'st-sty': el => { const s = SEL(); if (!s) return; if (el.dataset.k === 'bg') setOpt(s, 'style', 'bgc', '', STYLE_DEFAULT); setOpt(s, 'style', el.dataset.k, el.dataset.v, STYLE_DEFAULT); saveStudio(); studioRefresh({left: false}); },
  'st-sty-t': el => { const s = SEL(); if (!s) return; const k = el.dataset.v; setOpt(s, 'style', k, !styleOf(s)[k], STYLE_DEFAULT); saveStudio(); studioRefresh({left: false}); },
  'st-mob': el => { const m = PAGE().mobile; m[el.dataset.v] = !m[el.dataset.v]; saveStudio(); studioRefresh(); },
  'st-buy-price': () => {
    if (SEL()?.type !== 'checkout' || bridgePage(curPage())) return;
    const m = PAGE().mobile;
    if (m.buyPrice === false) delete m.buyPrice; else m.buyPrice = false;
    saveStudio(); studioRefresh();
  },
  'st-terms-on': () => {
    const pg = curPage();
    if (pg && changeTerms({enabled: !storedTerms(pg.draft.product).enabled})) studioRefresh();
  },
  'st-vendor-guarantee': () => {
    const pg = curPage();
    if (!bridgePage(pg) || !canEditPage(studioActor(), pg)) return;
    if (pg.draft.vendorGuarantee) delete pg.draft.vendorGuarantee; else pg.draft.vendorGuarantee = true;
    saveStudio(); studioRefresh({right: false});
  },
  'st-guar-follow': () => {
    const s = SEL(); if (s?.type !== 'guarantee' || !canEditPage(studioActor(), curPage())) return;
    for (const k of ['heading', 'body', 'days']) delete s.data[k];
    RTE.cur = null; saveStudio(); studioRefresh();
  },
  'st-variant': el => editLook((s, node) => {
    for (const k of [...Object.keys(LOOK_COLORS), 'bw']) setLook(s, node, k, '');   // a starter style begins from its own colours
    setLook(s, node, 'variant', el.dataset.v === 'solid' ? '' : el.dataset.v);
  }),
  'st-look-reset': () => editLook((s, node) => storeOptional(s.data, lookPathOf(s, node), null)),
  'st-sync': () => { if (!bridgePage(curPage())) { PAGE().listingSync = !PAGE().listingSync; saveStudio(); refreshPanels({right: false}); } },
  'st-bump': () => { const s = SEL(); if (!s || s.type !== 'checkout' || bridgePage(curPage())) return; s.data.bump = !s.data.bump; saveStudio(); studioRefresh({left: false}); },
  'st-vis': el => { const [id, k] = el.dataset.v.split(':'); const s = secById(id); s.show[k] = !s.show[k]; saveStudio(); studioRefresh(); },
  'st-move': el => { if (simpleStudio()) closePop(); const [id, dir] = el.dataset.v.split(':'); moveSection(id, +dir); },
  'st-add-menu': el => { const doc = PAGE(), i = doc.sections.findIndex(x => x.id === S.studio.sel); S.studio.addAt = i < 0 ? doc.sections.length : i + 1; rtePop(el, addMenu(doc), 'pop-addmenu'); },
  'st-ins': el => { S.studio.addAt = +el.dataset.v; rtePop(el, addMenu(PAGE()), 'pop-addmenu'); },
  'st-add': el => { closePop(); const type = el.dataset.v; if (!insertSection(type, S.studio.addAt)) { toast('This section is unavailable for this page'); return; } S.studio.addAt = null; toast(SECTIONS[type].label + ' added'); },
  'st-insert-ck': () => {
    // one click: place checkout before the guarantee/FAQ if present, else at the end
    const doc = PAGE(), at = doc.sections.findIndex(x => x.type === 'guarantee' || x.type === 'faq');
    if (insertSection('checkout', at)) toast('Checkout for ' + product(doc.product).name + ' inserted');
  },
  'st-dup': el => {
    const pg = curPage();
    if (!canEditPage(studioActor(), pg)) return;
    const doc = pg.draft, i = doc.sections.findIndex(x => x.id === el.dataset.v), src = doc.sections[i];
    if (!src || !validElements(src, pg.type) || !validRows(src, pg.type)) return;
    if (SECTIONS[src.type].max && doc.sections.filter(x => x.type === src.type).length >= SECTIONS[src.type].max) { toast('A page has one checkout. Use the mobile setting to place it differently on phones.'); return; }
    const c = clone(src); c.id = nid(); refreshCopiedElementIds(c); doc.sections.splice(i + 1, 0, c); S.studio.sel = c.id; saveStudio(); studioRefresh(); scrollToSel(); toast(SECTIONS[src.type].label + ' duplicated');
  },
  'st-del': el => {
    if (simpleStudio()) closePop();
    const doc = PAGE(), i = doc.sections.findIndex(x => x.id === el.dataset.v); if (i < 0) return;
    const [gone] = doc.sections.splice(i, 1); if (doc.mobile.checkoutAfter === gone.id) doc.mobile.checkoutAfter = 'same';
    S.studio.sel = doc.sections[Math.max(0, i - 1)]?.id; saveStudio(); studioRefresh(); toastUndo(SECTIONS[gone.type].label + ' deleted');
  },
  'st-undo-del': () => {
    const pg = curPage();
    if (!pg || toastDraftStep?.page !== pg.id || toastDraftStep.step !== getDraftHistory(pg).now) return;
    applyDraftStep('undo');
    $('#toast').classList.remove('show');
  },
  'st-item': el => {
    const s = SEL(), [k, i, op] = el.dataset.v.split(':'), arr = getPath(s.data, k), n = +i;
    if (!Array.isArray(arr) || !Number.isInteger(n) || n < 0 || n >= arr.length) return;
    if (op === 'del') arr.splice(n, 1);
    else if (op === 'copy') {
      if (bulletField(s.id, k + '.' + n)?.data.items !== arr || arr.length >= 20) return;
      arr.splice(n + 1, 0, clone(arr[n]));
    }
    else { const j = n + (op === 'up' ? -1 : 1); if (j < 0 || j >= arr.length) return; [arr[n], arr[j]] = [arr[j], arr[n]]; }
    saveStudio(); studioRefresh({left: false});
  },
  'st-item-add': el => {
    const s = SEL(), k = el.dataset.v, extra = k.startsWith(EXTRA_CONTENT + '.') && k.endsWith('.items');
    const f = (extra ? SECTIONS.bullets : SECTIONS[s.type]).fields.find(x => x.k === (extra ? 'items' : k)), arr = getPath(s.data, k);
    if (!f || !Array.isArray(arr) || arr.length >= (f.max || 99)) return;
    arr.push(clone(f.add())); saveStudio(); studioRefresh({left: false});
    requestAnimationFrame(() => { const last = $$('.st-right .ins-items > li').pop(); last?.querySelector('input,textarea')?.focus(); last?.querySelector('input,textarea')?.select?.(); });
  },
  'st-focus': el => {
    const [sid, k] = el.dataset.v.split(':');
    const ed = $(`.st-vp [data-ed="${sid}"][data-k="${k}"]`);
    if (!ed) { toast('This text is hidden in the current preview'); return; }
    focusField(sid, k);
  },
  'st-test-video': el => {
    const s = secById(el.dataset.v);
    if (s?.type === 'video' && el.closest('.studio')) testStudioVideo(s);
  },
  'st-replace-media': el => {
    const input = `.st-right [data-on=st-media-url][data-k="${el.dataset.v}"]`;
    $(input)?.focus(); $(input)?.select();
  },
  'st-media-toggle': el => {
    const {media: s} = selectedMedia(), k = el.dataset.v;
    if (!s || !(s.type === 'video' ? k === 'autoplay' : usesHostedImage(s) && k === 'decorative')) return;
    s.data[k] = s.data[k] !== true; saveStudio(); studioRefresh({left: false});
  },
  'st-remove-media': () => {
    const {media: s} = selectedMedia(); if (!s) return;
    if (s.type === 'video') { s.data.url = ''; delete s.data.autoplay; }
    else if (headlineGraphic(SEL(), selectedElement())) storeOptional(SEL().data, graphicPath(SEL(), selectedElement()), null);
    else if (usesHostedImage(s)) {
      s.data[imageModeKey(s)] = 'none';
      for (const k of ['src', 'alt', 'decorative', 'imageSize', 'imageAlign']) delete s.data[k];
    } else return;
    saveStudio(); studioRefresh({left: false});
  },
  'st-publish': () => {
    const pg = curPage(); if (!pg) return;
    rteTypingFlush(RTE.cur);
    const bridge = bridgePage(pg), p = product(bridge ? pg.productId : pg.draft.product), r = publishPage(pg, studioActor());
    if (!r.ok) {
      openModal('Can’t publish yet', `<p class="sm">Fix ${r.issues.length === 1 ? 'this' : 'these'} first. The live page is unchanged.</p><ul class="issues">${r.issues.map(i => `<li>${icon('info', 15)}<span><b>${esc(i.text)}</b><small>${esc(i.fix)}</small></span></li>`).join('')}</ul>`, {foot: (simpleStudio() ? btn('st-fix-advanced', 'Open in Advanced', 'b-ghost', r.issues[0]?.id) : '') + btn('close-modal', 'Back to editing', 'b-primary')});
      return;
    }
    if (r.unchanged) { toast('No changes to publish · live page is revision ' + r.number); return; }
    saveStudio(); rerender();
    const checks = bridge ? ['Affiliate disclosure shown on desktop and phone', 'Product buttons open the approved destination for ' + p.name]
      : ['Checkout connected to ' + p.name, 'Order bump shown unticked with its price', 'Buttons and checkout links reach the checkout visible on each screen size', pg.draft.listingSync ? 'Marketplace listing now uses this revision' : 'Marketplace listing keeps its default content'];
    checks.push('Earlier revisions are kept in History');
    openModal('Page published', `<div class="pub-ok"><div class="acc-ic ok">${icon('globe', 26)}</div><p>Revision <b>${r.number}</b> is live at <b>${esc(hostedAddress(pg))}</b> <span class="muted">(simulated)</span>.</p>
      <ul class="ticks">${checks.map(t => `<li>${icon('check', 14)}${esc(t)}</li>`).join('')}</ul>${bridge ? copyPromotion(bridgePath(pg), 'Public promotional link') : ''}</div>`,
    {foot: btn('close-modal', 'Keep editing', 'b-ghost') + liveLink(pg, 'Open published page ' + icon('ext', 14), 'btn b-primary')});
  },
  'st-history': () => {
    if (simpleStudio()) closePop();
    const pg = curPage(), live = pg.published, when = t => new Date(t).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
    openModal('Revision history', pg.revisions.length ? `<ol class="revs">${[...pg.revisions].reverse().map(r => `<li class="${r.number === live ? 'live' : ''}"><span><b>Revision ${r.number}</b>${r.number === live ? ' ' + status('live', 'Live') : ''}<small>${esc(when(r.at))} · ${esc(r.note)}</small></span>${btn('st-restore', 'Restore as draft', 'b-ghost b-sm', r.number)}</li>`).join('')}</ol><p class="fine">Restoring copies a revision into your draft. The live page changes only when you republish.</p>` : '<p class="muted">Nothing published yet. Publishing creates revision 1.</p>',
      {foot: btn('close-modal', 'Close', 'b-primary')});
  },
  'st-restore': el => {
    const n = +el.dataset.v, pg = curPage();
    openModal('Restore revision ' + n + ' as draft?', `<p>This replaces your current draft with revision ${n}. The live page ${pg.published ? 'stays at revision ' + pg.published : 'is unchanged'} until you republish.</p>`,
      {foot: btn('close-modal', 'Cancel', 'b-ghost') + btn('st-restore-ok', 'Restore as draft', 'b-primary', n)});
  },
  'st-restore-ok': el => { const pg = curPage(), n = +el.dataset.v; if (restoreRevision(pg, n, studioActor())) { S.studio.sel = null; saveStudio(); closeModal(); render(); toast('Revision ' + n + ' restored as a draft · not live yet'); } },
  'st-new-page': () => {
    if (simpleStudio()) closePop();
    if (studioActor().role !== 'seller') return;
    const free = DEMO.CATALOG.filter(p => !pageForProductId(p.id));
    S.studio.npTpl = 'default';   // every new page starts simple unless a template is picked
    openModal('New sales page', free.length ? `<label class="fld"><span>Product</span><select id="np-prod" data-on="np-prod">${free.map(p => `<option value="${p.id}">${esc(p.name)} · $${p.price}</option>`).join('')}</select></label>
      ${simpleStudio() ? '' : `<div class="np-h"><b>Start from</b><small class="muted">Every template is a starting point. Your page is its own copy: change anything.</small></div>
      <div class="np-tpls" role="radiogroup" aria-label="Starting layout"><button type="button" class="np-tpl np-default" role="radio" aria-checked="true" data-act="np-tpl" data-v="default"><b>Simple page</b><small>Headline, video, bullet points and checkout. Add only what you need.</small></button>${tplCards(free[0])}</div>
      <p class="fine">Starts as a draft. Nothing is public until you publish. Notes in [brackets] mark what only you can write, like your story and real customer quotes.</p>`}` : '<p class="muted">Every product already has a sales page.</p>',
    {foot: btn('close-modal', 'Cancel', 'b-ghost') + (free.length ? btn('st-new-ok', 'Create draft', 'b-primary') : ''), cls: 'wide np-modal'});
  },
  'np-tpl': el => { S.studio.npTpl = el.dataset.v; save(); $$('.np-tpl').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === el.dataset.v))); },
  'st-new-ok': () => {
    if (studioActor().role !== 'seller') return;
    const v = $('#np-prod')?.value; if (!v) return;
    const minimal = simpleStudio() || S.studio.npTpl === 'default';
    const pg = createPage(v, minimal ? 'starter' : S.studio.npTpl, {minimal});
    S.studio.pageId = pg.id; S.studio.sel = null; S.studio.panel = 'content'; save(); closeModal(); render(); toast(minimal ? 'Draft page created' : 'Draft page created from “' + TEMPLATES[pg.template.id].name + '”');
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
  const pg = curPage(), sections = pg?.draft.sections;
  const from = sections?.findIndex(s => s.id === id);
  if (from >= 0 && [-1, 1].includes(dir)) reorderStudioSection(pg, id, sections[from + dir]?.id);
}
function reorderStudioSection(pg, id, target) {
  if (curPage() !== pg || !canEditPage(studioActor(), pg)) return;
  const sections = pg.draft.sections;
  const from = sections.findIndex(s => s.id === id), to = sections.findIndex(s => s.id === target);
  if (from < 0 || to < 0 || from === to) return;
  const [section] = sections.splice(from, 1);
  sections.splice(to, 0, section);
  S.studio.sel = id; saveStudio(); studioRefresh(); scrollToSel();
}
let toastDraftStep = null;
function toastUndo(msg) {
  const pg = curPage();
  toastDraftStep = {page: pg.id, step: getDraftHistory(pg).now};
  const t = $('#toast'); t.innerHTML = `${esc(msg)} <button type="button" class="tlink" data-act="st-undo-del">Undo</button>`; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}
// drag and drop reorder (outline)
let sectionDrag = null;
let elementDrag = null;
function clearOutlineDrag() {
  sectionDrag = elementDrag = null;
  $$('.st-list .dragging, .st-list .over').forEach(row => row.classList.remove('dragging', 'over'));
}
function markOutlineDrop(row) {
  $$('.st-list .over').forEach(x => x !== row && x.classList.remove('over'));
  row?.classList.add('over');
}
// Capture the pointer on the small section handle. Element rows keep native drag and drop.
document.addEventListener('pointerdown', e => {
  const handle = e.target.closest?.('.st-section-grip');
  if (!handle || e.button !== 0 || !e.isPrimary) return;
  const pg = curPage();
  if (!canEditPage(studioActor(), pg)) return;
  const row = handle.closest('.st-li');
  if (simpleStudio() && secById(row.dataset.sid)?.type === 'checkout') return;
  e.preventDefault();
  clearOutlineDrag();
  handle.setPointerCapture(e.pointerId);
  sectionDrag = {pg, row, handle, pointer: e.pointerId, x: e.clientX, y: e.clientY};
});
function sectionDropRow(drag, e) {
  const row = document.elementFromPoint(e.clientX, e.clientY)?.closest('.st-li');
  return row && row !== drag.row && row.parentElement === drag.row.parentElement ? row : null;
}
document.addEventListener('pointermove', e => {
  const drag = sectionDrag;
  if (e.pointerId !== drag?.pointer) return;
  if (!drag.active && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  drag.active = true;
  drag.row.classList.add('dragging');
  markOutlineDrop(sectionDropRow(drag, e));
});
document.addEventListener('pointerup', e => {
  const drag = sectionDrag;
  if (e.pointerId !== drag?.pointer) return;
  const row = drag.active && sectionDropRow(drag, e);
  clearOutlineDrag();
  if (row) reorderStudioSection(drag.pg, drag.row.dataset.sid, row.dataset.sid);
});
function cancelSectionDrag(e) {
  if (e.pointerId === sectionDrag?.pointer) clearOutlineDrag();
}
document.addEventListener('pointercancel', cancelSectionDrag);
document.addEventListener('lostpointercapture', cancelSectionDrag);

document.addEventListener('dragstart', e => {
  const section = e.target.closest?.('.st-li'), row = e.target.closest?.('[data-outline-element]');
  if (!section || !row) return;
  clearOutlineDrag();
  const pg = curPage();
  if (!canEditPage(studioActor(), pg)) { e.preventDefault(); return; }
  const id = row.dataset.outlineElement;
  elementDrag = {page: pg.id, section: section.dataset.sid, id};
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id);
  row.classList.add('dragging');
});
document.addEventListener('dragend', clearOutlineDrag);
function elementDropRow(e) {
  const row = e.target.closest?.('[data-outline-element]');
  return row && row.closest('.st-li').dataset.sid === elementDrag?.section ? row : null;
}
document.addEventListener('dragover', e => {
  if (!elementDrag) return;
  const row = elementDropRow(e);
  if (!row) return;
  e.preventDefault();
  markOutlineDrop(row);
});
document.addEventListener('drop', e => {
  if (elementDrag) {
    const row = elementDropRow(e), pg = curPage(), source = elementDrag;
    clearOutlineDrag();
    if (!row || pg?.id !== source.page || !canEditPage(studioActor(), pg)) return;
    e.preventDefault();
    const s = secById(source.section);
    if (!s) return;
    const nodes = sectionElements(s, pg.type), from = nodes.findIndex(n => n.id === source.id), to = nodes.findIndex(n => n.id === row.dataset.outlineElement);
    const node = nodes[from];
    if (reorderSectionElement(s, pg.type, from, to)) {
      if (s.arrangement) s.arrangement.places[node.id] = columnIdFor(s.arrangement, row.dataset.outlineElement);
      finishElementEdit(pg, s, node);
    }
    return;
  }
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
      `Current bullets:\n${(g('bullets')?.items || []).map(b => '- ' + rtPlain(b)).join('\n')}`].join('\n');
  }
  return [`Product: Cutroom by Kite Studio`, `Price: $39 one-time, or $15/month`, `Who it is for: ${rtPlain(g('hero')?.eyebrow)}`, `Main promise: ${rtPlain(g('hero')?.headline)}`, `What it does: ${rtPlain(g('hero')?.sub)}`,
    `Current bullets:\n${(g('bullets')?.items || []).map(b => '- ' + rtPlain(b)).join('\n')}`, `Guarantee: ${productTerms(doc.product).enabled ? guaranteeTitle(productTerms(doc.product)) : 'none'}`].join('\n');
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
    const doc = PAGE(); let sec = doc.sections.find(s => s.type === 'bullets' && renderedField(s, curPage().type, 'items'));
    if (!sec) { sec = {id: nid(), type: 'bullets', show: {d: true, m: true}, data: {heading: 'What you get', items: []}}; doc.sections.splice(2, 0, sec); }
    sec.data.items = S.imp.mode === 'append' ? [...sec.data.items, ...items] : items;
    S.studio.sel = sec.id; S.studio.panel = 'content'; S.imp = {step: 1, text: '', mode: 'replace'}; saveStudio(); closeModal();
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
