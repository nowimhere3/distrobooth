'use strict';
/* Hosted Sales Page Studio + page renderer + bullet import workflow.
   The renderer uses CSS container queries, so the same markup adapts in the
   editor's phone preview and on a real phone. No third-party fonts/images. */

const SECTION_TYPES = {
  hero: ['Hero', 'bolt'], text: ['Text', 'page'], bullets: ['Bullet points', 'check'], benefits: ['Benefits & features', 'star'],
  image: ['Image', 'eye'], video: ['Video', 'play'], testimonials: ['Testimonials', 'msg'], checkout: ['Checkout', 'cart'],
  guarantee: ['Guarantee', 'shield'], cta: ['Call to action', 'right'], faq: ['FAQ', 'info'],
};
const FONTS = {
  sans: ['Modern sans', 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif', 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif'],
  editorial: ['Editorial serif', 'Georgia,"Iowan Old Style","Palatino Linotype",serif', 'system-ui,-apple-system,"Segoe UI",Arial,sans-serif'],
  rounded: ['Friendly rounded', 'ui-rounded,"SF Pro Rounded","Segoe UI Variable Display","Segoe UI",system-ui,sans-serif', 'ui-rounded,"Segoe UI",system-ui,sans-serif'],
  classic: ['Classic', '"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif', '"Palatino Linotype",Palatino,Georgia,serif'],
};
const BGS = [['#fbf8f3', 'Warm paper'], ['#ffffff', 'White'], ['#eef2f6', 'Mist'], ['#15131c', 'Midnight']];
const BRANDS = ['#5c49cb', '#d54224', '#1c6959', '#2a58bc', '#b14b67', '#1d1b24'];
let sid = 100;
const nid = () => 's' + (++sid) + Math.random().toString(36).slice(2, 5);
const pageDefault = () => ({
  product: 'cutroom', slug: 'cutroom',
  theme: {font: 'sans', brand: '#5c49cb', bg: '#fbf8f3', radius: 'round'},
  mobile: {stickyBar: true, compactHero: true, collapseBullets: true, checkoutAfter: 'same'},
  listingSync: true,
  sections: [
    {id: 'hero', type: 'hero', show: {d: true, m: true}, data: {eyebrow: 'For podcasters, streamers and course creators', headline: 'Turn one recording into a week of clips.', sub: 'Cutroom finds the moments worth posting, frames them for vertical video and adds captions that stay inside the safe zone. In your browser, on your own files.', cta: 'Get Cutroom · $39', art: 'product'}},
    {id: 'video', type: 'video', show: {d: true, m: true}, data: {url: '', caption: 'Watch a 58-minute episode become 12 clips', length: '2:14'}},
    {id: 'problem', type: 'text', show: {d: true, m: true}, data: {heading: 'Your recordings are full of great moments. Finding them takes forever.', body: 'You recorded an hour of good conversation. Somewhere in there are six clips that would travel. But scrubbing, cropping and captioning each one eats an afternoon, so most never get posted.\n\nCutroom does the scrubbing for you. Drop in the file, pick a format and arrange the best moments on a simple timeline.'}},
    {id: 'bullets', type: 'bullets', show: {d: true, m: true}, data: {heading: 'What you get', items: ['Highlights found from speech, laughter and topic changes', 'Vertical, square and wide exports from one timeline', 'Captions that stay inside each platform’s safe zone', 'Title cards and simple animations', 'Works on local files: nothing is uploaded', 'One-time license with a year of updates']}},
    {id: 'benefits', type: 'benefits', show: {d: true, m: true}, data: {heading: 'Built for how you actually publish', items: [{t: 'Minutes, not afternoons', b: 'Most episodes are clipped before your coffee cools.'}, {t: 'Private by default', b: 'Your video never leaves your computer.'}, {t: 'No subscription required', b: 'Buy once, or go monthly if you prefer.'}]}},
    {id: 'quotes', type: 'testimonials', show: {d: true, m: true}, data: {heading: 'Creators who switched', items: [{quote: 'I used to post one clip a week. Now it’s one a day, and editing takes less time than before.', name: 'Priya R.', role: 'Podcast host'}, {quote: 'The caption safe zones alone saved me from re-exporting half my shorts.', name: 'Jonah B.', role: 'Streamer'}, {quote: 'Finally a clipping tool that doesn’t want my files on its server.', name: 'Lucía F.', role: 'Course creator'}]}},
    {id: 'checkout', type: 'checkout', show: {d: true, m: true}, data: {heading: 'Get Cutroom today', layout: 'split', bump: true}},
    {id: 'guarantee', type: 'guarantee', show: {d: true, m: true}, data: {days: 30, heading: '30-day money-back guarantee', body: 'Use Cutroom on your next three episodes. If it doesn’t save you time, email us within 30 days for a full refund. No forms, no questions.'}},
    {id: 'faq', type: 'faq', show: {d: true, m: true}, data: {heading: 'Questions', items: [{q: 'Does it work on Windows and Mac?', a: 'Yes. It runs in any modern desktop browser.'}, {q: 'Do I need a paid AI service?', a: 'No. Cutroom runs on your own computer without extra subscriptions.'}, {q: 'What is the Studio Pack?', a: 'An optional add-on with caption styles, title animations and export presets. Add it at checkout, or earn it by sharing.'}]}},
  ],
});
function PAGE() { return curPage().draft; }   // the working draft of the page open in the Studio
const secDefault = type => ({
  hero: {eyebrow: 'Eyebrow', headline: 'A clear promise', sub: 'One sentence on who it is for and what changes.', cta: 'Get it now', art: 'product'},
  text: {heading: 'A heading', body: 'Write a short paragraph.'},
  bullets: {heading: 'What you get', items: ['First benefit', 'Second benefit', 'Third benefit']},
  benefits: {heading: 'Why it works', items: [{t: 'Benefit', b: 'Explain it in one line.'}, {t: 'Benefit', b: 'Explain it in one line.'}]},
  image: {caption: 'Product screenshot', alt: 'Cutroom timeline with clips', style: 'product'},
  video: {url: '', caption: 'Product walkthrough', length: '1:30'},
  testimonials: {heading: 'What customers say', items: [{quote: 'A short, specific quote.', name: 'Name', role: 'Role'}]},
  checkout: {heading: 'Get it today', layout: 'split', bump: true},
  guarantee: {days: 30, heading: '30-day money-back guarantee', body: 'If it is not right for you, email us for a full refund.'},
  cta: {heading: 'Ready to start?', sub: 'Join creators who publish more with less editing.', button: 'Get Cutroom'},
  faq: {heading: 'Questions', items: [{q: 'A common question?', a: 'A direct answer.'}]},
}[type]);

/* =========================== RENDERER =========================== */
const isDark = hex => { const h = hex.replace('#', ''); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 < 128; };
function renderPage(doc, {edit = false, device = 'd'} = {}) {
  const th = doc.theme, f = FONTS[th.font] || FONTS.sans, p = product(doc.product);
  const dark = isDark(th.bg);
  const st = doc.mobile.checkoutAfter;
  const moved = st && st !== 'same' && doc.sections.some(s => s.id === st);
  const ck = doc.sections.find(s => s.type === 'checkout');
  const out = [];
  for (const s of doc.sections) {
    let cls = (s.show.d ? '' : ' hide-d') + (s.show.m ? '' : ' hide-m');
    if (s.type === 'checkout' && moved) cls += ' hide-m';
    out.push(wrapSec(s, sectionHTML(s, p, doc, 'checkout'), cls, edit, device));
    if (moved && s.id === st && ck) out.push(wrapSec(ck, sectionHTML(ck, p, doc, 'checkout-m'), ' only-m' + (ck.show.m ? '' : ' hide-m'), edit, device, true));
  }
  return `<div class="sp ${dark ? 'sp-dark' : ''} sp-r-${th.radius} ${doc.mobile.compactHero ? 'sp-compact' : ''} ${edit ? 'sp-edit sp-dev-' + device : ''}" style="--brand:${th.brand};--bg:${th.bg};--hf:${f[1]};--bf:${f[2]}">
    ${out.join('')}
    <footer class="sp-foot"><span>© 2026 Kite Studio · Demo page with fictional testimonials</span><span>${logoMark(14)} Checkout by DistroBooth</span></footer>
    ${doc.mobile.stickyBar && ck ? `<div class="sp-buybar"><div><b>${esc(p.name)}</b><small data-bar-price="${p.id}" data-suffix=" · 30-day guarantee">${priceLine(p)} · 30-day guarantee</small></div><a class="sp-btn" href="#checkout" data-act="goto-checkout">Buy now</a></div>` : ''}
  </div>`;
}
function wrapSec(s, inner, cls, edit, device, clone = false) {
  const hidden = (device === 'm' && !s.show.m) || (device === 'd' && !s.show.d);
  if (!edit) return `<section class="sp-s sp-${s.type}${cls}">${inner}</section>`;
  const [label, ic] = SECTION_TYPES[s.type];
  return `<section class="sp-s sp-${s.type}${cls} ${S.studio.sel === s.id ? 'sel' : ''} ${hidden ? 'is-hidden' : ''}" data-act="st-pick" data-v="${s.id}"><span class="sp-tag">${icon(ic, 12)} ${label}${clone ? ' · mobile position' : ''}${hidden ? ' · hidden on ' + (device === 'm' ? 'mobile' : 'desktop') : ''}</span>${inner}</section>`;
}
function sectionHTML(s, p, doc, ckId) {
  const d = s.data;
  switch (s.type) {
    case 'hero': return `<div class="sp-w sp-hero-g"><div class="sp-hero-t"><div class="sp-eyebrow">${esc(d.eyebrow)}</div><h1>${esc(d.headline)}</h1><p class="sp-lead">${esc(d.sub)}</p>
      <a class="sp-btn big" href="#checkout" data-act="goto-checkout">${esc(d.cta)}</a><small class="sp-trust">${icon('shield', 13)} 30-day guarantee · one-time price · secure checkout</small></div>
      ${d.art === 'product' ? `<div class="sp-hero-art">${art(p, true)}</div>` : ''}</div>`;
    case 'text': return `<div class="sp-w sp-narrow"><h2>${esc(d.heading)}</h2>${String(d.body).split(/\n\s*\n/).map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
    case 'bullets': {
      const li = items => items.map(b => `<li>${icon('check', 16)}<span>${esc(b)}</span></li>`).join('');
      const items = d.items || [];
      const collapse = doc.mobile.collapseBullets && items.length > 4;
      return `<div class="sp-w sp-narrow"><h2>${esc(d.heading)}</h2><ul class="sp-bul ${collapse ? 'only-d' : ''}">${li(items)}</ul>
        ${collapse ? `<div class="only-m"><ul class="sp-bul">${li(items.slice(0, 4))}</ul><details class="sp-more"><summary>Show all ${items.length}</summary><ul class="sp-bul">${li(items.slice(4))}</ul></details></div>` : ''}</div>`;
    }
    case 'benefits': return `<div class="sp-w"><h2 class="c">${esc(d.heading)}</h2><div class="sp-ben">${(d.items || []).map((b, i) => `<div><span class="sp-num">${String(i + 1).padStart(2, '0')}</span><b>${esc(b.t)}</b><p>${esc(b.b)}</p></div>`).join('')}</div></div>`;
    case 'image': return `<div class="sp-w"><figure class="sp-fig">${d.style === 'product' ? art(p, true) : `<div class="sp-grad"></div>`}<figcaption>${esc(d.caption)}</figcaption></figure></div>`;
    case 'video': return `<div class="sp-w"><button type="button" class="sp-video" data-act="sp-video" aria-label="Play video (placeholder)"><span class="sp-play">${icon('play', 26)}</span><span class="sp-vcap"><b>${esc(d.caption)}</b><small>${esc(d.length)} · demo placeholder, no media loaded</small></span></button></div>`;
    case 'testimonials': return `<div class="sp-w"><h2 class="c">${esc(d.heading)}</h2><div class="sp-quotes">${(d.items || []).map(q => `<figure><div class="sp-stars" aria-label="5 stars">${'★'.repeat(5)}</div><blockquote>“${esc(q.quote)}”</blockquote><figcaption><b>${esc(q.name)}</b> · ${esc(q.role)}</figcaption></figure>`).join('')}</div></div>`;
    case 'checkout': return `<div class="sp-w" id="${ckId}" data-ckw>${checkoutBlock(p, {theme: isDark(doc.theme.bg) ? 'dark' : 'light', heading: d.heading, layout: d.layout, bumpOn: d.bump})}</div>`;
    case 'guarantee': return `<div class="sp-w sp-narrow"><div class="sp-guar"><div class="sp-seal"><b>${esc(d.days)}</b><small>day</small></div><div><h3>${esc(d.heading)}</h3><p>${esc(d.body)}</p></div></div></div>`;
    case 'cta': return `<div class="sp-w sp-narrow c"><h2>${esc(d.heading)}</h2><p class="sp-lead">${esc(d.sub)}</p><a class="sp-btn big" href="#checkout" data-act="goto-checkout">${esc(d.button)}</a></div>`;
    case 'faq': return `<div class="sp-w sp-narrow"><h2>${esc(d.heading)}</h2>${(d.items || []).map(x => `<details class="sp-faq"><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}</div>`;
  }
  return '';
}
ACT['sp-video'] = el => { if (!el.closest('.st-canvas')) toast('Demo video placeholder · no media is loaded'); };

/* =========================== PUBLISHED PAGE =========================== */
route('page/:slug', slug => {
  const pg = pageBySlug(slug);
  if (!pg) return null;
  const preview = CURRENT.q.get('preview') === '1', rev = publishedRev(pg), p = product(pg.draft.product);
  if (!preview && !rev) return {title: 'Page not published', html: `<div class="thanks light"><main class="th-in"><section class="th-receipt"><div class="acc-ic">${icon('info', 28)}</div>
    <h1>This page isn’t published yet</h1><p>${esc(p.name)} has only a draft. Public pages show published revisions only.</p>
    <div class="row-a">${a('shop/' + p.id, 'See the listing', 'btn b-soft')}${a('seller/studio', 'Open in studio', 'btn b-brand')}</div></section></main></div>`};
  const doc = preview ? pg.draft : rev.doc;
  const coupon = CURRENT.q.get('coupon');
  if (coupon) { const ss = session(p); if (ss.coupon !== coupon) { ss.coupon = coupon; ss.couponDraft = null; save(); } }   // suggestion scoped to this product's checkout session only
  const banner = preview ? `<div class="unpub">${icon('eye', 14)} Seller preview of the ${pageState(pg) === 'draft' ? 'draft' : 'working draft'}, not public${rev ? ' · the public page shows revision ' + rev.number : ' · nothing is published yet'} · ${a('seller/studio', 'Edit in studio')}</div>` : '';
  return {title: p.name, html: `<div class="hosted">
    ${banner}
    <div class="host-bar"><span>${icon('lock', 12)} kite.distrobooth.example/${esc(doc.slug)}</span>${cap('new', 'Hosted page')}</div>
    ${renderPage(doc)}</div>`, after: watchBuybar};
});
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
route('seller/studio', () => {
  const pg = curPage(), doc = pg.draft, st = S.studio, p = product(doc.product), pst = pageState(pg), prev = publishedRev(pg);
  st.pageId = pg.id;
  if (!doc.sections.some(s => s.id === st.sel)) st.sel = doc.sections[0]?.id;
  const sel = doc.sections.find(s => s.id === st.sel);
  const hasCk = doc.sections.some(s => s.type === 'checkout');
  const panel = st.panel || 'content';
  const html = `<div class="studio dark">
    <header class="st-top">
      <a class="st-back" href="#/seller/command" aria-label="Back to seller workspace">${icon('back', 18)}</a>
      <div class="st-title"><select class="st-pgsel" data-on="st-page" aria-label="Page">${PGS().order.map(id => { const q = PGS().byId[id]; return `<option value="${q.id}" ${q.id === pg.id ? 'selected' : ''}>${esc(product(q.draft.product).name)} · sales page</option>`; }).join('')}</select><small>${titleSmall(pg)}</small></div>
      <span class="st-prod ${hasCk ? 'ok' : ''}">${icon(hasCk ? 'check' : 'cart', 14)} ${hasCk ? 'Checkout: ' + esc(p.name) + ' $' + p.price : 'No checkout in page'}</span>
      <span class="grow"></span>
      <div class="seg" role="group" aria-label="Preview device"><button type="button" data-act="st-dev" data-v="desktop" aria-pressed="${st.device !== 'mobile'}" title="Desktop preview">${icon('monitor', 16)}</button><button type="button" data-act="st-dev" data-v="mobile" aria-pressed="${st.device === 'mobile'}" title="Mobile preview">${icon('phone', 16)}</button></div>
      ${btn('st-new-page', icon('plus', 15) + ' New page', 'b-ghost b-sm')}
      ${btn('st-import', icon('wand', 15) + ' Import bullets', 'b-ghost b-sm')}
      ${btn('st-history', icon('clock', 15) + ' History', 'b-ghost b-sm')}
      ${a('page/' + doc.slug + '?preview=1', icon('eye', 15) + ' Preview draft', 'btn b-ghost b-sm')}
      ${prev ? a('page/' + doc.slug, icon('globe', 15) + ' View live', 'btn b-ghost b-sm') : ''}
      ${btn('st-publish', pubLabel(pst), 'b-primary b-sm')}
    </header>
    <div class="st-body">
      <aside class="st-left">
        <div class="tabs sm">${[['content', 'Sections'], ['theme', 'Style'], ['mobile', 'Mobile'], ['listing', 'Listing']].map(([k, l]) => `<button type="button" data-act="st-panel" data-v="${k}" aria-selected="${panel === k}">${l}</button>`).join('')}</div>
        ${panel === 'content' ? `
          ${hasCk ? '' : `<button type="button" class="st-insert" data-act="st-insert-ck">${icon('cart', 18)}<span><b>Insert checkout</b><small>${esc(p.name)} · $${p.price} · one click</small></span>${icon('plus', 16)}</button>`}
          <ol class="st-list" aria-label="Page sections">${doc.sections.map((s, i) => { const [label, ic] = SECTION_TYPES[s.type]; return `<li class="st-li ${s.id === st.sel ? 'on' : ''} ${s.type === 'checkout' ? 'is-ck' : ''}" draggable="true" data-sid="${s.id}">
            <span class="grip" aria-hidden="true">${icon('grip', 14)}</span>
            <button type="button" class="st-li-b" data-act="st-pick" data-v="${s.id}">${icon(ic, 15)}<span>${label}<small>${esc(sectionTitle(s))}</small></span></button>
            <span class="st-vis">${btn('st-vis', icon('monitor', 13), 'iconbtn ' + (s.show.d ? 'on' : ''), s.id + ':d', `title="${s.show.d ? 'Shown' : 'Hidden'} on desktop" aria-pressed="${s.show.d}"`)}${btn('st-vis', icon('phone', 13), 'iconbtn ' + (s.show.m ? 'on' : ''), s.id + ':m', `title="${s.show.m ? 'Shown' : 'Hidden'} on mobile" aria-pressed="${s.show.m}"`)}</span>
            <span class="st-mv">${i ? btn('st-move', icon('up', 13), 'iconbtn', s.id + ':-1', 'aria-label="Move up"') : ''}${i < doc.sections.length - 1 ? btn('st-move', icon('down', 13), 'iconbtn', s.id + ':1', 'aria-label="Move down"') : ''}</span></li>`; }).join('')}</ol>
          <div class="st-add"><b>${icon('plus', 14)} Add a section</b><div>${Object.entries(SECTION_TYPES).filter(([k]) => k !== 'checkout' || !hasCk).map(([k, [l, ic]]) => `<button type="button" data-act="st-add" data-v="${k}">${icon(ic, 14)}${l}</button>`).join('')}</div></div>
          <p class="fine">Drag sections, or use the arrows. Checkout can sit anywhere: here it is near the bottom, with the guarantee and FAQ beneath it.</p>` : ''}
        ${panel === 'theme' ? `
          <div class="st-grp"><b>Font</b>${Object.entries(FONTS).map(([k, [l, hf]]) => `<button type="button" class="st-font ${doc.theme.font === k ? 'on' : ''}" data-act="st-theme" data-k="font" data-v="${k}" style="font-family:${esc(hf)}" aria-pressed="${doc.theme.font === k}">${l}<small>Aa · Turn one recording into a week of clips</small></button>`).join('')}</div>
          <div class="st-grp"><b>Brand color</b><div class="swatches">${BRANDS.map(c => `<button type="button" style="background:${c}" data-act="st-theme" data-k="brand" data-v="${c}" aria-pressed="${doc.theme.brand === c}" aria-label="Brand ${c}"></button>`).join('')}<label class="swc" title="Custom color"><input type="color" value="${esc(doc.theme.brand)}" data-on="st-color" data-k="brand" aria-label="Custom brand color"></label></div></div>
          <div class="st-grp"><b>Background</b><div class="bgs">${BGS.map(([c, l]) => `<button type="button" data-act="st-theme" data-k="bg" data-v="${c}" aria-pressed="${doc.theme.bg === c}"><i style="background:${c}"></i>${l}</button>`).join('')}</div></div>
          <div class="st-grp"><b>Buttons & corners</b><div class="seg seg-txt">${[['round', 'Round'], ['soft', 'Soft'], ['square', 'Square']].map(([k, l]) => `<button type="button" data-act="st-theme" data-k="radius" data-v="${k}" aria-pressed="${doc.theme.radius === k}">${l}</button>`).join('')}</div></div>
          <p class="fine">System fonts only: pages load fast and nothing is fetched from font services.</p>` : ''}
        ${panel === 'mobile' ? `
          <p class="sm muted">Phones get their own layout, not a shrunken desktop.</p>
          <div class="checks">${toggle('st-mob', doc.mobile.stickyBar, 'Sticky “Buy now” bar', 'stickyBar')}${toggle('st-mob', doc.mobile.compactHero, 'Compact hero: image below the headline', 'compactHero')}${toggle('st-mob', doc.mobile.collapseBullets, 'Collapse long bullet lists after 4', 'collapseBullets')}</div>
          <label class="fld"><span>On phones, place checkout</span><select data-on="st-ckafter">${[['same', 'Same place as desktop'], ...doc.sections.filter(s => s.type !== 'checkout').map(s => [s.id, 'After ' + SECTION_TYPES[s.type][0].toLowerCase() + ': ' + sectionTitle(s).slice(0, 28)])].map(([v, l]) => `<option value="${esc(v)}" ${doc.mobile.checkoutAfter === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <p class="fine">Per-section visibility is on each section’s phone icon. Testimonials become a swipeable row on phones, and wallet buttons come first in checkout.</p>
          ${st.device !== 'mobile' ? btn('st-dev', icon('phone', 14) + ' Switch preview to mobile', 'b-ghost b-sm', 'mobile') : ''}` : ''}
        ${panel === 'listing' ? `
          <p class="sm muted">Your marketplace listing can reuse the <b>published</b> page content. One source, two layouts. Drafts never appear on the listing.</p>
          <div class="checks">${toggle('st-sync', doc.listingSync, 'Use headline, bullets and testimonials on my listing')}</div>
          <p class="sm"><b>Listing right now:</b> ${esc(listingContent(p).reason)}. ${pst === 'changes' ? 'Draft edits, including this switch, reach the listing only when you republish.' : ''}</p>
          ${a('shop/' + p.id, icon('store', 14) + ' Open listing', 'btn b-ghost b-sm')}
          <p class="fine">Listing = short, scannable, marketplace chrome. Hosted page = long-form, your brand, checkout in the flow. ${cap('extends')}</p>` : ''}
      </aside>
      <main class="st-canvas ${st.device === 'mobile' ? 'mob' : ''}" aria-label="Page preview">
        <div class="st-frame">${st.device === 'mobile' ? '<div class="st-notch"></div>' : `<div class="st-chrome"><i></i><i></i><i></i><span>${icon('lock', 11)} kite.distrobooth.example/${esc(doc.slug)}</span></div>`}
          <div class="st-scroll">${renderPage(doc, {edit: true, device: st.device === 'mobile' ? 'm' : 'd'})}</div></div>
      </main>
      <aside class="st-right">${sel ? inspector(sel) : '<p class="muted">Select a section.</p>'}</aside>
    </div></div>`;
  return {title: 'Sales page studio', html};
});
function titleSmall(pg) {
  const pst = pageState(pg), prev = publishedRev(pg);
  return `${status(pst === 'published' ? 'live' : pst === 'changes' ? 'scheduled' : 'draft', PAGE_STATE_LABEL[pst])} ${prev ? 'Live: revision ' + prev.number : 'Not public'} · kite.distrobooth.example/${esc(pg.draft.slug)}`;
}
const pubLabel = pst => icon('globe', 15) + (pst === 'draft' ? ' Publish' : pst === 'changes' ? ' Republish' : ' Published');
function sectionTitle(s) { const d = s.data; return d.headline || d.heading || d.caption || (s.type === 'checkout' ? product(PAGE().product).name : ''); }
function inspector(s) {
  const d = s.data, [label, ic] = SECTION_TYPES[s.type];
  const f = (k, l, type = 'input', extra = '') => type === 'textarea'
    ? `<label class="fld"><span>${l}</span><textarea rows="${extra || 3}" data-on="st-f" data-k="${k}">${esc(d[k])}</textarea></label>`
    : `<label class="fld"><span>${l}</span><input value="${esc(d[k])}" data-on="st-f" data-k="${k}" ${extra}></label>`;
  const lines = (k, l, fmt, hint) => `<label class="fld"><span>${l}</span><textarea rows="7" data-on="st-lines" data-k="${k}" data-fmt="${fmt}">${esc(linesOf(d[k], fmt))}</textarea><small class="muted">${hint}</small></label>`;
  let body = '';
  if (s.type === 'hero') body = f('eyebrow', 'Eyebrow') + f('headline', 'Main headline', 'textarea', 2) + f('sub', 'Subheadline', 'textarea', 4) + f('cta', 'Button text') + `<label class="fld"><span>Visual</span><select data-on="st-fsel" data-k="art"><option value="product" ${d.art === 'product' ? 'selected' : ''}>Product art</option><option value="none" ${d.art === 'none' ? 'selected' : ''}>None</option></select></label>`;
  if (s.type === 'text') body = f('heading', 'Heading', 'textarea', 2) + f('body', 'Body text', 'textarea', 8);
  if (s.type === 'bullets') body = f('heading', 'Heading') + lines('items', 'Bullets', 'plain', 'One bullet per line') + `<button type="button" class="st-ai" data-act="st-import">${icon('wand', 16)}<span><b>Write bullets with your own AI assistant</b><small>Get the skill, generate, paste back here</small></span></button>`;
  if (s.type === 'benefits') body = f('heading', 'Heading') + lines('items', 'Benefits', 'tb', 'One per line: Title | description');
  if (s.type === 'testimonials') body = f('heading', 'Heading') + lines('items', 'Testimonials', 'qnr', 'One per line: quote | name | role. Use real, permitted quotes only.');
  if (s.type === 'faq') body = f('heading', 'Heading') + lines('items', 'Questions', 'qa', 'One per line: question | answer');
  if (s.type === 'video') body = f('url', 'Video link', 'input', 'placeholder="YouTube, Vimeo or Loom URL"') + f('caption', 'Caption') + f('length', 'Length') + '<p class="fine">Prototype shows a placeholder. Nothing is embedded or fetched.</p>';
  if (s.type === 'image') body = f('caption', 'Caption') + f('alt', 'Alt text (for screen readers)') + `<button type="button" class="btn b-ghost b-sm" data-act="st-upload">${icon('upload', 14)} Replace image</button>`;
  if (s.type === 'guarantee') body = f('days', 'Days', 'input', 'type="number" min="0" max="365"') + f('heading', 'Heading') + f('body', 'Promise', 'textarea', 4);
  if (s.type === 'cta') body = f('heading', 'Heading') + f('sub', 'Supporting line', 'textarea', 2) + f('button', 'Button text');
  if (s.type === 'checkout') body = `<label class="fld"><span>Product</span><select disabled><option>${esc(product(PAGE().product).name)} · $${product(PAGE().product).price} one-time${product(PAGE().product).plan ? ' · $' + product(PAGE().product).plan + '/mo' : ''} (connected)</option></select></label>` + f('heading', 'Heading') +
    `<label class="fld"><span>Layout</span><select data-on="st-fsel" data-k="layout"><option value="split" ${d.layout === 'split' ? 'selected' : ''}>Form + order summary</option><option value="stack" ${d.layout === 'stack' ? 'selected' : ''}>Single column</option></select></label>
    <div class="checks">${toggle('st-bump', d.bump, 'Show the Studio Pack order bump (unticked)')}</div>
    <p class="fine">${icon('lock', 12)} The bump is always unticked with its price shown. ${a('seller/recovery', 'Bump & recovery settings')}</p>`;
  return `<div class="ins-h">${icon(ic, 16)}<b>${label}</b><span class="grow"></span>${btn('st-dup', icon('copy', 14), 'iconbtn', s.id, 'title="Duplicate section"')}${btn('st-del', icon('trash', 14), 'iconbtn', s.id, 'title="Delete section"')}</div>
    <div class="ins-vis">${toggle('st-vis', s.show.d, 'Desktop', s.id + ':d')}${toggle('st-vis', s.show.m, 'Mobile', s.id + ':m')}</div>${body}`;
}
function linesOf(items, fmt) {
  if (fmt === 'plain') return (items || []).join('\n');
  if (fmt === 'tb') return (items || []).map(x => x.t + ' | ' + x.b).join('\n');
  if (fmt === 'qnr') return (items || []).map(x => [x.quote, x.name, x.role].join(' | ')).join('\n');
  if (fmt === 'qa') return (items || []).map(x => x.q + ' | ' + x.a).join('\n');
}
function parseLines(text, fmt) {
  const rows = text.split('\n').map(x => x.trim()).filter(Boolean);
  if (fmt === 'plain') return rows;
  const parts = r => r.split('|').map(x => x.trim());
  if (fmt === 'tb') return rows.map(r => { const [t, b = ''] = parts(r); return {t, b}; });
  if (fmt === 'qnr') return rows.map(r => { const [quote, name = '', role = ''] = parts(r); return {quote, name, role}; });
  if (fmt === 'qa') return rows.map(r => { const [q, a = ''] = parts(r); return {q, a}; });
}
function refreshCanvas() {
  const sc = $('.st-scroll'); if (!sc) return;
  const y = sc.scrollTop; sc.innerHTML = renderPage(PAGE(), {edit: true, device: S.studio.device === 'mobile' ? 'm' : 'd'}); sc.scrollTop = y;
  const tl = $('.st-title small'), pb = $('[data-act=st-publish]'); if (tl) tl.innerHTML = titleSmall(curPage()); if (pb) pb.innerHTML = pubLabel(pageState(curPage()));
  const li = $(`.st-li[data-sid="${S.studio.sel}"] small`); const s = PAGE().sections.find(x => x.id === S.studio.sel); if (li && s) li.textContent = sectionTitle(s);
}
const SEL = () => PAGE().sections.find(s => s.id === S.studio.sel);
ON.input['st-f'] = el => { const s = SEL(); if (!s) return; s.data[el.dataset.k] = el.type === 'number' ? Number(el.value) : el.value; save(); refreshCanvas(); };
ON.input['st-lines'] = el => { const s = SEL(); if (!s) return; s.data[el.dataset.k] = parseLines(el.value, el.dataset.fmt); save(); refreshCanvas(); };
ON.change['st-fsel'] = el => { const s = SEL(); s.data[el.dataset.k] = el.value; save(); render(); };
ON.input['st-color'] = el => { PAGE().theme[el.dataset.k] = el.value; save(); refreshCanvas(); };
ON.change['st-page'] = el => { S.studio.pageId = el.value; S.studio.sel = null; save(); render(); };
ON.change['st-ckafter'] = el => { PAGE().mobile.checkoutAfter = el.value; save(); render(); };
function scrollToSel() { requestAnimationFrame(() => { const el = $(`.st-scroll .sp-s.sel`); el?.scrollIntoView({block: 'center', behavior: 'smooth'}); }); }
Object.assign(ACT, {
  'st-pick': el => { if (S.studio.sel === el.dataset.v && el.closest('.st-scroll')) return; S.studio.sel = el.dataset.v; S.studio.panel = 'content'; save(); render(); if (!el.closest('.st-scroll')) scrollToSel(); },
  'st-panel': el => { S.studio.panel = el.dataset.v; save(); render(); },
  'st-dev': el => { S.studio.device = el.dataset.v; save(); render(); },
  'st-theme': el => { PAGE().theme[el.dataset.k] = el.dataset.v; save(); render(); },
  'st-mob': el => { const m = PAGE().mobile; m[el.dataset.v] = !m[el.dataset.v]; save(); render(); },
  'st-sync': () => { PAGE().listingSync = !PAGE().listingSync; save(); render(); },
  'st-bump': () => { const s = SEL(); s.data.bump = !s.data.bump; save(); render(); },
  'st-vis': el => { const [id, k] = el.dataset.v.split(':'); const s = PAGE().sections.find(x => x.id === id); s.show[k] = !s.show[k]; save(); render(); },
  'st-move': el => { const [id, dir] = el.dataset.v.split(':'); moveSection(id, +dir); },
  'st-add': el => {
    const doc = PAGE(), type = el.dataset.v, s = {id: nid(), type, show: {d: true, m: true}, data: JSON.parse(JSON.stringify(secDefault(type)))};
    const at = doc.sections.findIndex(x => x.id === S.studio.sel);
    doc.sections.splice(at < 0 ? doc.sections.length : at + 1, 0, s);
    S.studio.sel = s.id; save(); render(); scrollToSel(); toast(SECTION_TYPES[type][0] + ' added');
  },
  'st-insert-ck': () => {
    // one click: place checkout before the guarantee/FAQ if present, else at the end
    const doc = PAGE(), s = {id: 'checkout', type: 'checkout', show: {d: true, m: true}, data: secDefault('checkout')};
    const at = doc.sections.findIndex(x => x.type === 'guarantee' || x.type === 'faq');
    doc.sections.splice(at < 0 ? doc.sections.length : at, 0, s);
    S.studio.sel = s.id; save(); render(); scrollToSel(); toast('Checkout for ' + product(doc.product).name + ' inserted');
  },
  'st-dup': el => { const doc = PAGE(), i = doc.sections.findIndex(x => x.id === el.dataset.v), src = doc.sections[i]; if (src.type === 'checkout') { toast('A page has one checkout. Use the mobile setting to place it differently on phones.'); return; } const c = JSON.parse(JSON.stringify(src)); c.id = nid(); doc.sections.splice(i + 1, 0, c); S.studio.sel = c.id; save(); render(); },
  'st-del': el => { const doc = PAGE(), i = doc.sections.findIndex(x => x.id === el.dataset.v); const [gone] = doc.sections.splice(i, 1); if (doc.mobile.checkoutAfter === gone.id) doc.mobile.checkoutAfter = 'same'; S.studio.sel = doc.sections[Math.max(0, i - 1)]?.id; S.lastDeleted = {s: gone, i}; save(); render(); toastUndo(SECTION_TYPES[gone.type][0] + ' deleted'); },
  'st-undo-del': () => { if (!S.lastDeleted) return; PAGE().sections.splice(S.lastDeleted.i, 0, S.lastDeleted.s); S.studio.sel = S.lastDeleted.s.id; S.lastDeleted = null; save(); render(); },
  'st-upload': () => toast('Image upload would open here · prototype uses built-in art only'),
  'st-publish': () => {
    const pg = curPage(), p = product(pg.draft.product), r = publishPage(pg);
    if (!r.ok) {
      openModal('Can’t publish yet', `<p class="sm">Fix ${r.issues.length === 1 ? 'this' : 'these'} first. The live page is unchanged.</p><ul class="issues">${r.issues.map(i => `<li>${icon('info', 15)}<span><b>${esc(i.text)}</b><small>${esc(i.fix)}</small></span></li>`).join('')}</ul>`, {foot: btn('close-modal', 'Back to editing', 'b-primary')});
      return;
    }
    if (r.unchanged) { toast('No changes to publish · live page is revision ' + r.number); return; }
    save(); render();
    openModal('Page published', `<div class="pub-ok"><div class="acc-ic ok">${icon('globe', 26)}</div><p>Revision <b>${r.number}</b> is live at <b>kite.distrobooth.example/${esc(pg.draft.slug)}</b> <span class="muted">(simulated)</span>.</p>
      <ul class="ticks">${['Checkout connected to ' + p.name, 'Order bump shown unticked with its price', 'Buttons reach the checkout visible on each screen size', pg.draft.listingSync ? 'Marketplace listing now uses this revision' : 'Marketplace listing keeps its default content', 'Earlier revisions are kept in History'].map(t => `<li>${icon('check', 14)}${t}</li>`).join('')}</ul></div>`,
    {foot: btn('close-modal', 'Keep editing', 'b-ghost') + a('page/' + pg.draft.slug, 'Open published page ' + icon('right', 14), 'btn b-primary')});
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
  'st-restore-ok': el => { const pg = curPage(), n = +el.dataset.v; if (restoreRevision(pg, n)) { S.studio.sel = null; save(); closeModal(); render(); toast('Revision ' + n + ' restored as a draft · not live yet'); } },
  'st-new-page': () => {
    const free = DEMO.CATALOG.filter(p => !pageForProductId(p.id));
    openModal('New sales page', free.length ? `<label class="fld"><span>Product</span><select id="np-prod">${free.map(p => `<option value="${p.id}">${esc(p.name)} · $${p.price}</option>`).join('')}</select></label><p class="fine">Starts as a draft with a hero, bullets, checkout and guarantee. Nothing is public until you publish.</p>` : '<p class="muted">Every product already has a sales page.</p>',
      {foot: btn('close-modal', 'Cancel', 'b-ghost') + (free.length ? btn('st-new-ok', 'Create draft', 'b-primary') : '')});
  },
  'st-new-ok': () => { const v = $('#np-prod')?.value; if (!v) return; const pg = createPage(v); S.studio.pageId = pg.id; S.studio.sel = null; save(); closeModal(); render(); toast('Draft page created'); },
  'st-import': () => importModal(),
});
function moveSection(id, dir) {
  const doc = PAGE(), i = doc.sections.findIndex(s => s.id === id), j = i + dir;
  if (j < 0 || j >= doc.sections.length) return;
  [doc.sections[i], doc.sections[j]] = [doc.sections[j], doc.sections[i]];
  S.studio.sel = id; save(); render(); scrollToSel();
}
function toastUndo(msg) {
  const t = $('#toast'); t.innerHTML = `${esc(msg)} <button type="button" class="tlink" data-act="st-undo-del">Undo</button>`; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}
// drag and drop reorder
let dragId = null;
document.addEventListener('dragstart', e => { const li = e.target.closest?.('.st-li'); if (!li) return; dragId = li.dataset.sid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); li.classList.add('dragging'); });
document.addEventListener('dragend', e => { e.target.closest?.('.st-li')?.classList.remove('dragging'); $$('.st-li.over').forEach(x => x.classList.remove('over')); });
document.addEventListener('dragover', e => { const li = e.target.closest?.('.st-li'); if (!li || !dragId) return; e.preventDefault(); $$('.st-li.over').forEach(x => x !== li && x.classList.remove('over')); li.classList.add('over'); });
document.addEventListener('drop', e => {
  const li = e.target.closest?.('.st-li'); if (!li || !dragId) return; e.preventDefault();
  const doc = PAGE(), from = doc.sections.findIndex(s => s.id === dragId), to = doc.sections.findIndex(s => s.id === li.dataset.sid);
  if (from < 0 || to < 0 || from === to) return;
  const [s] = doc.sections.splice(from, 1); doc.sections.splice(to, 0, s); S.studio.sel = s.id; dragId = null; save(); render();
});

/* =========================== BULLET SKILL IMPORT =========================== */
const IMPORT_FORMAT = '{"distrobooth": "bullets/v1", "bullets": ["First bullet", "Second bullet"]}';
function productBrief() {
  const doc = PAGE(), g = t => doc.sections.find(s => s.type === t)?.data;
  return [`Product: Cutroom by Kite Studio`, `Price: $39 one-time, or $15/month`, `Who it is for: ${g('hero')?.eyebrow || ''}`, `Main promise: ${g('hero')?.headline || ''}`, `What it does: ${g('hero')?.sub || ''}`,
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
    if (CURRENT.path !== 'seller/studio') go('seller/studio'); else render();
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
