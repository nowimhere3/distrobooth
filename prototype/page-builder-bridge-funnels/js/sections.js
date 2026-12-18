'use strict';
/* Universal Page Studio: one section registry, one renderer.
   Each section type is declared once (label, icon, group, the page types it may appear on, how many a page may hold,
   its editable fields and defaults, and render). The registry generates the Studio's insert menu and inspector, and the
   same render() serves the Studio canvas, previews, the public page and template thumbnails.
   Only the sales page type exists in this prototype; pageTypes is the hook later page types will use.

   ctx (x) = {p: product, doc, edit, device: 'd'|'m', thumb, dark: is this section dark, ckId}

   Page document additions (all optional, so V2 documents and revisions are unchanged until a seller edits them):
     doc.layout  = {width, spacing, frame, backdrop, dividers, border}      (page canvas)
     section.style = {bg, pad, box, border, align}                         (per-section appearance)
     rich fields hold a structured rich-text model (richtext.js), or a legacy plain string. */

const BGS = [['#fbf8f3', 'Warm paper'], ['#ffffff', 'White'], ['#eef2f6', 'Mist'], ['#15131c', 'Midnight']];
const BRANDS = ['#5c49cb', '#d54224', '#1c6959', '#2a58bc', '#b14b67', '#1d1b24'];
let sid = 100;
const nid = () => 's' + (++sid) + Math.random().toString(36).slice(2, 5);
const isDark = hex => { const h = String(hex).replace('#', ''); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 < 128; };

/* ---------- page canvas & section appearance options ---------- */
const LAYOUT = {
  width: {narrow: ['Narrow', 680], standard: ['Standard', 980], wide: ['Wide', 1180]},
  spacing: {compact: ['Compact', 30], normal: ['Comfortable', 46], roomy: ['Roomy', 60]},
  frame: {full: ['Full width', 'Sections run edge to edge'], boxed: ['Centered page', 'The page sits on a backdrop']},
  backdrop: {sand: ['Sand', '#e9e3d8'], stone: ['Stone', '#dfe3e9'], graphite: ['Graphite', '#1d1f24'], tint: ['Brand tint', 'color-mix(in srgb, var(--brand) 16%, #ffffff)']},
};
const LAYOUT_DEFAULT = {width: 'standard', spacing: 'normal', frame: 'full', backdrop: 'sand', dividers: true, border: false};
const layoutOf = doc => ({...LAYOUT_DEFAULT, ...(doc.layout || {})});
const SEC_BG = {   // key: [label, swatch, tone] (tone null = follows the page)
  white: ['White', '#ffffff', 'light'], paper: ['Paper', '#fbf8f3', 'light'], mist: ['Mist', '#eef2f6', 'light'], sand: ['Sand', '#f4ede2', 'light'],
  tint: ['Brand tint', 'color-mix(in srgb, var(--brand) 10%, var(--tint-base))', null], brand: ['Brand', 'var(--brand)', 'dark'], ink: ['Midnight', '#17151f', 'dark'],
};
const SEC_PAD = {s: 'Tight', m: 'Normal', l: 'Roomy'};
const STYLE_DEFAULT = {bg: '', pad: 'm', box: 'flat', border: false, align: ''};
const styleOf = s => ({...STYLE_DEFAULT, ...(s.style || {})});
// Store only values that differ from the defaults, so "back to default" really means "unchanged".
function setOpt(holder, key, k, v, defaults) {
  const o = {...(holder[key] || {}), [k]: v};
  for (const x of Object.keys(o)) if (o[x] === defaults[x]) delete o[x];
  if (Object.keys(o).length) holder[key] = o; else delete holder[key];
}

/* ---------- field helpers used by render() ---------- */
const edAttrs = (x, s, k, label) => x.edit ? ` contenteditable="plaintext-only" data-on="st-ed" data-ed="${esc(s.id)}" data-k="${esc(k)}" data-ph="${esc(label)}" spellcheck="true" aria-label="${esc(label)}"` : '';
const edText = (x, s, k, val, tag, cls, label) => `<${tag}${cls ? ` class="${cls}"` : ''}${edAttrs(x, s, k, label || k)}>${esc(val)}</${tag}>`;
function edRich(x, s, k, cls, label) {
  const v = s.data[k];
  if (!x.edit) return `<div class="rt ${cls || ''}">${rtHTML(v, {still: x.thumb, bridge: x.bridge, preview: x.preview})}</div>`;
  return `<div class="rt ${cls || ''} ${rtPlain(v).trim() ? '' : 'is-empty'}" contenteditable="true" data-rich data-on="st-ed" data-ed="${esc(s.id)}" data-k="${esc(k)}" role="textbox" aria-multiline="true" aria-label="${esc(label || k)}" data-ph="Type here…" spellcheck="true">${rtHTML(v, {edit: true})}</div>`;
}
// Buttons store a semantic target (the page's checkout); the renderer resolves it at click time.
function edBtn(x, s, k, cls) {
  if (x.edit || x.thumb) return `<span class="sp-btn ${cls}"${edAttrs(x, s, k, 'Button text')}>${esc(s.data[k])}</span>`;
  if (x.bridge && !String(s.data[k] || '').trim()) return '';
  const target = x.bridge ? bridgeTarget(x.bridge, x.preview) : 'href="#checkout" data-act="goto-checkout"';
  return `<a class="sp-btn ${cls}" ${target}>${esc(s.data[k])}</a>`;
}

/* ---------- the registry ---------- */
const SECTIONS = {
  hero: {
    label: 'Hero', icon: 'bolt', group: 'Story', desc: 'Headline, introduction and a product button', pageTypes: ['sales', 'bridge'],
    fields: [
      {k: 'eyebrow', kind: 'text', label: 'Eyebrow'},
      {k: 'headline', kind: 'para', label: 'Main headline', rows: 2},
      {k: 'sub', kind: 'rich', label: 'Subheadline'},
      {k: 'cta', kind: 'text', label: 'Button text', hint: 'The button always goes to the checkout on this page.'},
      {k: 'art', kind: 'select', label: 'Visual', options: [['product', 'Product art'], ['none', 'None']]},
      {k: 'align', kind: 'select', label: 'Layout', options: [['left', 'Text left, visual right'], ['center', 'Centered']]},
    ],
    defaults: p => ({eyebrow: 'By ' + p.maker, headline: '[Write your main promise]', sub: '[Write one sentence on who it is for and what changes]', cta: 'Get ' + p.name, art: 'product'}),
    render(s, x) {
      const d = s.data, center = d.align === 'center', withArt = d.art === 'product';
      return `<div class="sp-w sp-hero-g${center ? ' sp-hero-c' : ''}${withArt ? '' : ' sp-hero-1'}"><div class="sp-hero-t">${edText(x, s, 'eyebrow', d.eyebrow, 'div', 'sp-eyebrow', 'Eyebrow')}${edText(x, s, 'headline', d.headline, 'h1', '', 'Main headline')}${edRich(x, s, 'sub', 'sp-lead', 'Subheadline')}
      ${edBtn(x, s, 'cta', 'big')}${x.bridge ? '' : `<small class="sp-trust">${icon('shield', 13)} 30-day guarantee · one-time price · secure checkout</small>`}</div>
      ${withArt ? `<div class="sp-hero-art">${art(x.p, true)}</div>` : ''}</div>`;
    },
  },
  text: {
    label: 'Text', icon: 'page', group: 'Story', desc: 'A heading and formatted body text', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'heading', kind: 'para', label: 'Heading', rows: 2}, {k: 'body', kind: 'rich', label: 'Body text'}],
    defaults: () => ({heading: '[Write a heading]', body: '[Write a short paragraph]'}),
    render: (s, x) => `<div class="sp-w sp-narrow">${edText(x, s, 'heading', s.data.heading, 'h2', '', 'Heading')}${edRich(x, s, 'body', 'rt-body', 'Body text')}</div>`,
  },
  bullets: {
    label: 'Bullet points', icon: 'check', group: 'Story', desc: 'Scannable list of what buyers get', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Bullets', item: 'Bullet', add: () => '[Write a bullet point]', max: 20}, {kind: 'import'}],
    defaults: () => ({heading: 'What you get', items: ['[Write what the buyer gets]', '[Write another thing they get]']}),
    render(s, x) {
      const d = s.data, items = (d.items || []).filter(b => x.edit || String(b).trim());   // blank bullets never reach a public page
      const li = (list, off = 0) => list.map((b, i) => `<li>${icon('check', 16)}${edText(x, s, 'items.' + (i + off), b, 'span', '', 'Bullet ' + (i + off + 1))}</li>`).join('');
      const collapse = x.doc.mobile.collapseBullets && items.length > 4;
      return `<div class="sp-w sp-narrow">${edText(x, s, 'heading', d.heading, 'h2', '', 'Heading')}<ul class="sp-bul ${collapse ? 'only-d' : ''}">${li(items)}</ul>
        ${collapse ? `<div class="only-m"><ul class="sp-bul">${li(items.slice(0, 4))}</ul><details class="sp-more"><summary>Show all ${items.length}</summary><ul class="sp-bul">${li(items.slice(4), 4)}</ul></details></div>` : ''}</div>`;
    },
  },
  benefits: {
    label: 'Benefits', icon: 'star', group: 'Story', desc: 'Three short reasons, side by side', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Benefits', item: 'Benefit', sub: [{k: 't', kind: 'text', label: 'Title'}, {k: 'b', kind: 'para', label: 'Description', rows: 2}], add: () => benefitNote(), max: 6}],
    defaults: () => ({heading: 'Why it works', items: [benefitNote(), benefitNote(), benefitNote()]}),
    render: (s, x) => `<div class="sp-w">${edText(x, s, 'heading', s.data.heading, 'h2', 'c', 'Heading')}<div class="sp-ben sp-n-${Math.min(3, (s.data.items || []).length)}">${(s.data.items || []).map((b, i) => `<div><span class="sp-num">${String(i + 1).padStart(2, '0')}</span>${edText(x, s, `items.${i}.t`, b.t, 'b', '', 'Benefit title')}${edText(x, s, `items.${i}.b`, b.b, 'p', '', 'Benefit description')}</div>`).join('')}</div></div>`,
  },
  image: {
    label: 'Image', icon: 'eye', group: 'Media', desc: 'Product art or a brand panel with a caption', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'style', kind: 'select', label: 'Picture', options: [['product', 'Product art'], ['gradient', 'Brand gradient']]}, {k: 'caption', kind: 'text', label: 'Caption'}, {k: 'alt', kind: 'text', label: 'Alt text (for screen readers)'}, {kind: 'upload'}],
    defaults: p => ({caption: p.name, alt: p.name + ' product art', style: 'product'}),
    render: (s, x) => `<div class="sp-w"><figure class="sp-fig" role="group" aria-label="${esc(s.data.alt || s.data.caption)}">${s.data.style === 'product' ? art(x.p, true) : '<div class="sp-grad"></div>'}${edText(x, s, 'caption', s.data.caption, 'figcaption', '', 'Caption')}</figure></div>`,
  },
  video: {
    label: 'Video', icon: 'play', group: 'Media', desc: 'A video placeholder (nothing is embedded)', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'url', kind: 'text', label: 'Video link', placeholder: 'YouTube, Vimeo or Loom URL'}, {k: 'caption', kind: 'text', label: 'Caption'}, {k: 'length', kind: 'text', label: 'Length'}, {kind: 'note', text: 'Prototype shows a placeholder. Nothing is embedded or fetched.'}],
    defaults: p => ({url: '', caption: `See ${p.name} in action`, length: '1:30'}),
    render(s, x) {
      const tag = x.edit || x.thumb ? 'div' : 'button';
      return `<div class="sp-w"><${tag} ${tag === 'button' ? 'type="button" data-act="sp-video" aria-label="Play video (placeholder)"' : ''} class="sp-vid"><span class="sp-play">${icon('play', 26)}</span><span class="sp-vcap">${edText(x, s, 'caption', s.data.caption, 'b', '', 'Video caption')}<small>${s.data.length ? esc(s.data.length) + ' · ' : ''}demo placeholder, no media loaded</small></span></${tag}></div>`;
    },
  },
  testimonials: {
    label: 'Testimonials', icon: 'msg', group: 'Trust', desc: 'Quotes from real customers', pageTypes: ['sales'],
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Quotes', item: 'Quote', sub: [{k: 'quote', kind: 'para', label: 'Quote', rows: 3}, {k: 'name', kind: 'text', label: 'Name'}, {k: 'role', kind: 'text', label: 'Role'}], add: () => quoteNotes(1)[0], max: 6}, {kind: 'note', text: 'Use real quotes you have permission to publish.'}],
    defaults: () => ({heading: 'What customers say', items: quoteNotes(2)}),
    render: (s, x) => `<div class="sp-w">${edText(x, s, 'heading', s.data.heading, 'h2', 'c', 'Heading')}<div class="sp-quotes sp-n-${Math.min(3, (s.data.items || []).length)}">${(s.data.items || []).map((q, i) => `<figure><div class="sp-stars" aria-label="5 stars">${'★'.repeat(5)}</div><blockquote>“${edText(x, s, `items.${i}.quote`, q.quote, 'span', '', 'Quote')}”</blockquote><figcaption>${edText(x, s, `items.${i}.name`, q.name, 'b', '', 'Name')}${x.edit || (q.name && q.role) ? ' · ' : ''}${edText(x, s, `items.${i}.role`, q.role, 'span', '', 'Role')}</figcaption></figure>`).join('')}</div></div>`,
  },
  checkout: {
    label: 'Checkout', icon: 'cart', group: 'Sell', desc: 'The order form for this page’s product', pageTypes: ['sales'], max: 1,
    fields: [{kind: 'product'}, {k: 'heading', kind: 'text', label: 'Heading'}, {k: 'layout', kind: 'select', label: 'Layout', options: [['split', 'Form + order summary'], ['stack', 'Single column']]}, {kind: 'bump'}],
    defaults: p => ({heading: 'Get ' + p.name, layout: 'split', bump: true}),
    render(s, x) {
      if (x.thumb) return `<div class="sp-w"><div class="sp-ckmock"><b>${esc(s.data.heading)}</b><span>${esc(x.p.name)} · $${x.p.price}</span><i></i><i></i><span class="sp-btn">Pay $${x.p.price}</span></div></div>`;
      return `<div class="sp-w" id="${x.ckId}" data-ckw>${checkoutBlock(x.p, {theme: x.dark ? 'dark' : 'light', heading: s.data.heading, layout: s.data.layout, bumpOn: s.data.bump})}</div>`;
    },
  },
  guarantee: {
    label: 'Guarantee', icon: 'shield', group: 'Trust', desc: 'Your refund promise', pageTypes: ['sales'],
    fields: [{k: 'days', kind: 'number', label: 'Days', min: 0, max: 365}, {k: 'heading', kind: 'text', label: 'Heading'}, {k: 'body', kind: 'rich', label: 'Promise'}],
    defaults: p => ({days: 30, heading: '30-day money-back guarantee', body: `If ${p.name} isn’t right for you, email ${p.maker} within 30 days for a full refund.`}),
    render: (s, x) => `<div class="sp-w sp-narrow"><div class="sp-guar"><div class="sp-seal"><b>${esc(s.data.days)}</b><small>day</small></div><div class="grow">${edText(x, s, 'heading', s.data.heading, 'h3', '', 'Heading')}${edRich(x, s, 'body', '', 'Promise')}</div></div></div>`,
  },
  cta: {
    label: 'Call to action', icon: 'right', group: 'Sell', desc: 'Supporting copy and a product button', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'sub', kind: 'rich', label: 'Supporting text'}, {k: 'button', kind: 'text', label: 'Button text', hint: 'The button always goes to the checkout on this page.'}],
    defaults: p => ({heading: 'Ready when you are', sub: `$${p.price} once, and 30 days to change your mind.`, button: 'Get ' + p.name}),
    render: (s, x) => `<div class="sp-w sp-narrow c">${edText(x, s, 'heading', s.data.heading, 'h2', '', 'Heading')}${edRich(x, s, 'sub', 'sp-lead', 'Supporting text')}${edBtn(x, s, 'button', 'big')}</div>`,
  },
  faq: {
    label: 'FAQ', icon: 'info', group: 'Trust', desc: 'Answers to common questions', pageTypes: ['sales', 'bridge'],
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Questions', item: 'Question', sub: [{k: 'q', kind: 'text', label: 'Question'}, {k: 'a', kind: 'para', label: 'Answer', rows: 3}], add: () => faqNote(), max: 12}],
    defaults: () => ({heading: 'Questions', items: [faqNote(), faqNote()]}),
    render(s, x) {
      const items = s.data.items || [];
      // editing renders every answer open (a <summary> can't host a text cursor); the public page keeps them collapsed
      return `<div class="sp-w sp-narrow">${edText(x, s, 'heading', s.data.heading, 'h2', '', 'Heading')}${items.map((q, i) => x.edit
        ? `<div class="sp-qa is-open">${edText(x, s, `items.${i}.q`, q.q, 'div', 'sp-qa-q', 'Question')}${edText(x, s, `items.${i}.a`, q.a, 'p', '', 'Answer')}</div>`
        : `<details class="sp-qa"><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('')}</div>`;
    },
  },
  bonus: {
    label: 'Affiliate bonus', icon: 'gift', group: 'Trust', desc: 'Affiliate-provided bonus description', pageTypes: ['bridge'],
    fields: [{k: 'heading', kind: 'text', label: 'Bonus title'}, {k: 'body', kind: 'rich', label: 'Bonus description'}],
    defaults: () => ({heading: '[Write the name of your bonus]', body: '[Write what you provide and who qualifies]'}),
    render: (s, x) => `<div class="sp-w sp-narrow"><div class="af-bonus"><p class="eyebrow">Bonus from ${esc(findAffiliate(x.bridge.owner.id).name)}</p>${edText(x, s, 'heading', s.data.heading, 'h2', '', 'Bonus title')}${edRich(x, s, 'body', 'rt-body', 'Bonus description')}<p class="fine">Affiliate-provided. This demo does not deliver bonuses.</p></div></div>`,
  },
};
const SECTION_GROUPS = ['Story', 'Media', 'Trust', 'Sell'];
// Compatibility view used by publish checks and older callers: type -> [label, icon]
const SECTION_TYPES = Object.fromEntries(Object.entries(SECTIONS).map(([k, r]) => [k, [r.label, r.icon]]));
// A new section starts from this page's product, plus [Write …] notes for what only the seller can say.
const secDefault = (type, p) => SECTIONS[type].defaults(p);
const allowedSections = (doc, pageType = 'sales') => Object.entries(SECTIONS).filter(([k, r]) => r.pageTypes.includes(pageType) && (!r.max || doc.sections.filter(s => s.type === k).length < r.max)).map(([k]) => k);
const richFields = type => (SECTIONS[type]?.fields || []).filter(f => f.kind === 'rich').map(f => f.k);

/* =========================== RENDERER =========================== */
function sectionTone(st, pageDark) { const bg = SEC_BG[st.bg]; return bg && bg[2] ? bg[2] === 'dark' : pageDark; }
function renderPage(doc, {edit = false, device = 'd', thumb = false, bridge = null, preview = false} = {}) {
  const th = doc.theme, L = layoutOf(doc), f = FONTS[th.font] || FONTS.sans, p = product(bridge ? bridge.productId : doc.product);
  const dark = isDark(th.bg);
  const st = doc.mobile.checkoutAfter;
  const moved = st && st !== 'same' && doc.sections.some(s => s.id === st);
  const ck = !bridge && doc.sections.find(s => s.type === 'checkout');
  const out = [];
  doc.sections.forEach((s, i) => {
    if (!SECTIONS[s.type]?.pageTypes.includes(bridge ? 'bridge' : 'sales')) return;
    let cls = (s.show.d ? '' : ' hide-d') + (s.show.m ? '' : ' hide-m');
    if (s.type === 'checkout' && moved) cls += ' hide-m';
    out.push(wrapSec(s, cls, {p, doc, edit, device, thumb, bridge, preview, pageDark: dark, ckId: 'checkout', index: i}));
    if (moved && s.id === st && ck) out.push(wrapSec(ck, ' only-m' + (ck.show.m ? '' : ' hide-m'), {p, doc, edit, device, thumb, pageDark: dark, ckId: 'checkout-m', index: i, clone: true}));
  });
  const cls = ['sp', dark && 'sp-dark', 'sp-r-' + th.radius, doc.mobile.compactHero && 'sp-compact', 'sp-wid-' + L.width, 'sp-spc-' + L.spacing,
    L.frame === 'boxed' && 'sp-boxed', L.frame === 'boxed' && L.border && 'sp-outlined', !L.dividers && 'sp-nodiv', edit && 'sp-edit sp-dev-' + device, thumb && 'sp-thumb'].filter(Boolean).join(' ');
  const bd = LAYOUT.backdrop[L.backdrop] || LAYOUT.backdrop.sand;
  const style = `--brand:${th.brand};--bg:${th.bg};--hf:${f[1]};--bf:${f[2]};--sp-max:${(LAYOUT.width[L.width] || LAYOUT.width.standard)[1]}px;--sp-gap:${(LAYOUT.spacing[L.spacing] || LAYOUT.spacing.normal)[1]}px;--backdrop:${bd[1]}`;
  return `<div class="${cls}" style="${esc(style)}">
    <div class="sp-sheet">${bridge ? `<aside class="af-disclosure" aria-label="Affiliate disclosure"><div class="sp-w"><strong>Affiliate disclosure</strong> ${esc(findAffiliate(bridge.owner.id).name)} may earn a commission if you buy through the links on this page.</div></aside>` : ''}${out.join('')}
    ${thumb ? '' : `<footer class="sp-foot"><span>${bridge ? 'Affiliate page by ' + esc(findAffiliate(bridge.owner.id).name) : '© 2026 ' + esc(p.maker)} · Demo page${!bridge && doc.sections.some(s => s.type === 'testimonials') ? ' with fictional testimonials' : ''}</span><span>${logoMark(14)} ${bridge ? 'Hosted by DistroBooth' : 'Checkout by DistroBooth'}</span></footer>`}</div>
    ${doc.mobile.stickyBar && ck && !thumb ? `<div class="sp-buybar"><div><b>${esc(p.name)}</b><small data-bar-price="${p.id}" data-suffix=" · 30-day guarantee">${priceLine(p)} · 30-day guarantee</small></div><a class="sp-btn" href="#checkout" data-act="goto-checkout">Buy now</a></div>` : ''}
  </div>`;
}
function wrapSec(s, cls, c) {
  const reg = SECTIONS[s.type], sty = styleOf(s), tone = sectionTone(sty, c.pageDark);
  const x = {p: c.p, doc: c.doc, edit: c.edit && !c.clone, device: c.device, thumb: c.thumb, bridge: c.bridge, preview: c.preview, dark: tone, ckId: c.ckId};
  let inner = reg.render(s, x);
  if (sty.box === 'card' || sty.border) inner = `<div class="sp-box${sty.box === 'card' ? ' sp-box-card' : ''}${sty.border ? ' sp-box-line' : ''}">${inner}</div>`;
  cls += sty.bg ? ` sp-bg-${sty.bg}` : '';
  if (SEC_BG[sty.bg]?.[2] && (SEC_BG[sty.bg][2] === 'dark') !== c.pageDark) cls += ' sp-tone-' + SEC_BG[sty.bg][2];
  if (sty.box === 'card') cls += ' sp-has-card';
  if (sty.pad !== 'm') cls += ' sp-pad-' + sty.pad;
  if (sty.align) cls += ' sp-al-' + sty.align;
  if (!c.edit) return `<section class="sp-s sp-${s.type}${cls}">${inner}</section>`;
  const hidden = (c.device === 'm' && !s.show.m) || (c.device === 'd' && !s.show.d);
  const label = `${icon(reg.icon, 12)} ${reg.label}${c.clone ? ' · mobile position' : ''}${hidden ? ' · hidden on ' + (c.device === 'm' ? 'mobile' : 'desktop') : ''}`;
  const n = c.doc.sections.length, i = c.index;
  const tools = c.clone ? `<div class="sp-tools"><span class="sp-tl">${label}</span></div>` : `<div class="sp-tools" role="toolbar" aria-label="${esc(reg.label)} section">
      <span class="sp-tl">${label}</span>
      ${i ? `<button type="button" data-act="st-move" data-v="${s.id}:-1" title="Move up" aria-label="Move ${esc(reg.label)} up">${icon('up', 14)}</button>` : ''}${i < n - 1 ? `<button type="button" data-act="st-move" data-v="${s.id}:1" title="Move down" aria-label="Move ${esc(reg.label)} down">${icon('down', 14)}</button>` : ''}
      <button type="button" data-act="st-dup" data-v="${s.id}" title="Duplicate" aria-label="Duplicate ${esc(reg.label)}">${icon('copy', 14)}</button><button type="button" data-act="st-del" data-v="${s.id}" title="Delete" aria-label="Delete ${esc(reg.label)}">${icon('trash', 14)}</button></div>`;
  const ins = c.clone ? '' : `<button type="button" class="sp-ins" data-act="st-ins" data-v="${i + 1}" title="Add a section here" aria-label="Add a section after ${esc(reg.label)}">${icon('plus', 14)}<span>Add section</span></button>`;
  return `<section class="sp-s sp-${s.type}${cls} ${S.studio.sel === s.id ? 'sel' : ''} ${hidden ? 'is-hidden' : ''}" data-act="st-pick" data-v="${s.id}" data-sid="${s.id}">${tools}${inner}${ins}</section>`;
}

/* =========================== DOCUMENTS & TEMPLATES =========================== */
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

/* Starter templates. Each build() returns a brand-new document for one product: a template is never shared or mutated,
   and every page made from it is an independent draft with its own section ids.
   Copy comes only from what the product record says. Anything only the seller can know (their story, customer quotes)
   is a visible [Add …] or [Write …] note, and pageChecks() refuses to publish while one is left. New sections and new
   list items follow the same rule. */
const TEMPLATE_NOTE = /\[(?:Add|Write)\b[^\]]*\]/;
const P = (...runs) => ({t: 'p', runs}), LI = (...runs) => ({t: 'li', list: 'ul', runs});
const sec = (type, data, extra = {}) => ({id: nid(), type, show: {d: true, m: true}, data, ...extra});
const noDot = s => String(s).replace(/\.$/, '');
const comesWith = p => `${p.name} comes with ${p.perks.charAt(0).toLowerCase() + p.perks.slice(1)}`;
const quoteNotes = n => Array.from({length: n}, () => ({quote: '[Add a real customer quote you have permission to publish]', name: '[Add their name]', role: '[Add their role]'}));
const benefitNote = () => ({t: '[Write a benefit]', b: '[Write one line that explains it]'});
const faqNote = () => ({q: '[Write a question buyers ask]', a: '[Write a direct answer]'});
const factFaq = p => [
  {q: 'What happens after checkout?', a: `You get a receipt right away and access to ${p.name}.`},
  {q: 'Is there a subscription?', a: p.plan ? `Only if you want one. Pay $${p.price} once, or choose $${p.plan} a month.` : `No. You pay $${p.price} once.`},
  {q: 'What if it isn’t for me?', a: `Email ${p.maker} within 30 days for a full refund.`},
];
const baseDoc = (p, theme, layout) => ({
  product: p.id, slug: p.id, theme: {font: 'sans', brand: p.color, bg: '#fbf8f3', radius: 'round', ...theme},
  mobile: {stickyBar: true, compactHero: true, collapseBullets: true, checkoutAfter: 'same'}, listingSync: true, ...(layout ? {layout} : {}), sections: [],
});
const TEMPLATES = {
  starter: {
    name: 'Quick start', version: 1, desc: 'Hero, bullets, checkout and guarantee. Ready to publish as is.',
    build: p => { const d = pageForProduct(p); d.sections.forEach(s => { s.id = nid(); }); return d; },
  },
  classic: {
    name: 'Classic long-form', version: 1, desc: 'Story, proof and questions, then checkout. Room to make your case.',
    build(p) {
      const d = baseDoc(p);
      d.sections = [
        sec('hero', {eyebrow: `${p.category} · by ${p.maker}`, headline: p.line, sub: rt(P(comesWith(p) + ' ', {text: 'One price, 30-day guarantee.', b: 1})), cta: `Get ${p.name} · $${p.price}`, art: 'product'}),
        sec('text', {heading: `Why we built ${p.name}`, body: rt(P('[Write about the frustration your buyer feels today, in the words they would use.]'), P('[Write what changes once ', {text: p.name, b: 1}, ' is part of their week. A real number or moment beats a clever line.]'))}),
        sec('bullets', {heading: 'What you get', items: [noDot(p.line), noDot(p.perks), 'Works in a modern browser', 'One-time license · lifetime updates', '30-day money-back guarantee']}),
        sec('benefits', {heading: `A simple way to buy ${p.name}`, items: [{t: 'Pay once', b: p.plan ? `$${p.price} one time, or $${p.plan} a month if you prefer.` : `$${p.price} one time. No subscription.`}, {t: 'Keep it current', b: 'Lifetime updates are part of the license.'}, {t: 'Change your mind', b: `${p.maker} refunds you in full within 30 days.`}]}),
        sec('testimonials', {heading: 'What customers say', items: quoteNotes(3)}, {style: {bg: 'white'}}),
        sec('checkout', {heading: `Get ${p.name} today`, layout: 'split', bump: true}, {style: {bg: 'sand'}}),
        sec('guarantee', {days: 30, heading: '30-day money-back guarantee', body: rt(P(`Try ${p.name} on real work. If it isn’t right for you, email ${p.maker} within 30 days for a full refund.`))}),
        sec('faq', {heading: 'Questions', items: factFaq(p)}),
      ];
      return d;
    },
  },
  launch: {
    name: 'Focused launch', version: 1, desc: 'A narrow, editorial page on a centered sheet. Video, short story, one offer.',
    build(p) {
      const d = baseDoc(p, {font: 'editorial', bg: '#ffffff', radius: 'soft'}, {width: 'narrow', spacing: 'roomy', frame: 'boxed', dividers: false});
      d.sections = [
        sec('hero', {eyebrow: `New from ${p.maker}`, headline: p.line, sub: rt(P(comesWith(p))), cta: `Get ${p.name} · $${p.price}`, art: 'none', align: 'center'}),
        sec('video', {url: '', caption: `See ${p.name} in action`, length: '2:00'}),
        sec('text', {heading: 'The short version', body: rt(P('[Write two sentences on who this is for and why now.]'), LI(noDot(p.perks)), LI('Works in a modern browser'), LI('Backed by a 30-day guarantee'), P({text: `Get ${p.name} now`, link: '@checkout', b: 1}))}),
        sec('testimonials', {heading: 'In their words', items: quoteNotes(1)}),
        sec('cta', {heading: 'Ready when you are', sub: rt(P(`$${p.price} once, and 30 days to change your mind.`)), button: `Get ${p.name}`}, {style: {bg: 'brand', box: 'card'}}),
        sec('checkout', {heading: `Get ${p.name}`, layout: 'stack', bump: true}),
        sec('guarantee', {days: 30, heading: 'Our promise', body: rt(P(`If ${p.name} isn’t right for you, email ${p.maker} within 30 days for a full refund.`))}),
        sec('faq', {heading: 'Questions', items: factFaq(p)}),
      ];
      return d;
    },
  },
  showcase: {
    name: 'Product showcase', version: 1, desc: 'Wide and visual. Product art, feature grid and bold color bands.',
    build(p) {
      const d = baseDoc(p, {font: 'humanist', bg: '#ffffff', radius: 'soft'}, {width: 'wide', dividers: false});
      d.sections = [
        sec('hero', {eyebrow: p.category, headline: p.line, sub: rt(P(comesWith(p) + ' ', {text: `$${p.price} one time.`, b: 1})), cta: `Get ${p.name}`, art: 'product'}),
        sec('benefits', {heading: 'Everything in one place', items: [{t: 'What it does', b: p.line}, {t: 'What’s included', b: p.perks}, {t: 'Yours to keep', b: 'One-time license with lifetime updates.'}]}, {style: {bg: 'mist'}}),
        sec('image', {style: 'product', caption: `${p.name} by ${p.maker}`, alt: `${p.name} product artwork`}),
        sec('testimonials', {heading: 'Customer stories', items: quoteNotes(2)}),
        sec('cta', {heading: `Start with ${p.name} today`, sub: rt(P('One price, with a 30-day money-back guarantee.')), button: `Get ${p.name} · $${p.price}`}, {style: {bg: 'ink'}}),
        sec('bullets', {heading: 'Included', items: [noDot(p.perks), 'Works in a modern browser', 'One-time license · lifetime updates']}),
        sec('checkout', {heading: `Get ${p.name}`, layout: 'split', bump: true}, {style: {bg: 'tint'}}),
        sec('faq', {heading: 'Questions', items: factFaq(p)}),
      ];
      return d;
    },
  },
};
const TEMPLATE_ORDER = ['classic', 'launch', 'showcase', 'starter'];
const noteOnly = v => /^\[(?:Add|Write)\b[^\]]*\]$/.test(String(v).trim());   // the whole text is one note
// Labels of sections that still contain a template note (plain fields, list items and rich text alike).
function templateNotes(doc) {
  const has = v => typeof v === 'string' ? TEMPLATE_NOTE.test(v) : isRich(v) ? TEMPLATE_NOTE.test(rtPlain(v)) : !!v && typeof v === 'object' && Object.values(v).some(has);
  return doc.sections.filter(s => has(s.data)).map(s => SECTIONS[s.type]?.label || s.type);
}
