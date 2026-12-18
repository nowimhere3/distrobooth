'use strict';
/* Universal Page Studio: one section registry, one renderer.
   Each section type is declared once (label, icon, group, the page types it may appear on, how many a page may hold,
   its editable fields and defaults, and render). The registry generates the Studio's insert menu and inspector, and the
   same render() serves the Studio canvas, previews, the public page and template thumbnails.
   PAGE_TYPES supplies section availability for sales pages and affiliate bridges.

   ctx (x) = {p: product, doc, edit, device: 'd'|'m', thumb, dark: is this section dark, ckId}

   Page document additions (all optional, so V2 documents and revisions are unchanged until a seller edits them):
     doc.layout  = {width, spacing, frame, backdrop, dividers, border}      (page canvas)
     section.style = {bg, bgc, pad, box, border, align}                    (per-section appearance; bgc = custom #rrggbb)
     bullets data.listStyle = {b,i,u,hl,color,font,size,align}             (inherited by every bullet)
     theme.brandInk                                                        (dark button text for a light brand colour)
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
const STYLE_DEFAULT = {bg: '', bgc: '', pad: 'm', box: 'flat', border: false, align: ''};
const styleOf = s => ({...STYLE_DEFAULT, ...(s.style || {})});
// Store only values that differ from the defaults, so "back to default" really means "unchanged".
function setOpt(holder, key, k, v, defaults) {
  const o = {...(holder[key] || {}), [k]: v};
  for (const x of Object.keys(o)) if (o[x] === defaults[x]) delete o[x];
  if (Object.keys(o).length) holder[key] = o; else delete holder[key];
}

/* ---------- field helpers used by render() ---------- */
const edAttrs = (x, s, k, label) => x.edit ? ` contenteditable="true" data-rich data-rt-line data-on="st-ed" data-ed="${esc(s.id)}" data-k="${esc(k)}" data-ph="${esc(label)}" spellcheck="true" aria-label="${esc(label)}"` : '';
const edText = (x, s, k, val, tag, cls, label, attrs = '', inherit = null) => `<${tag}${cls ? ` class="${cls}"` : ''}${attrs}${rtLineAttr(val)}${edAttrs(x, s, k, label || k)}>${rtLineHTML(val, {edit: x.edit, inherit})}</${tag}>`;
function edRich(x, s, k, cls, label, attrs = '', v = s.data[k]) {
  if (!x.edit) return `<div class="rt ${cls || ''}"${attrs}>${rtHTML(v, {still: x.thumb, bridge: x.bridge, preview: x.preview})}</div>`;
  return `<div class="rt ${cls || ''} ${rtPlain(v).trim() ? '' : 'is-empty'}"${attrs} contenteditable="true" data-rich data-on="st-ed" data-ed="${esc(s.id)}" data-k="${esc(k)}" role="textbox" aria-multiline="true" aria-label="${esc(label || k)}" data-ph="Type here…" spellcheck="true">${rtHTML(v, {edit: true})}</div>`;
}
// Keep the original paragraph markup for legacy benefits and FAQ answers.
function edBodyCopy(x, s, k, value, label) {
  return x.edit || isRich(value) ? edRich(x, s, k, 'rt-copy', label, '', value) : `<p>${esc(value)}</p>`;
}
// Buttons store a semantic target (the page's checkout); the renderer resolves it at click time.
function edBtn(x, s, k, cls, attrs = '', inlinePrice = null, value = s.data[k]) {
  const set = buttonSettings(s, k), {cls: lookCls, attr: lookAttr} = lookClassStyle(set.look);
  cls += lookCls;
  attrs += lookAttr;
  // a link button is never a vendor destination, so no affiliate note sits beside it
  const disclosure = !set.external && x.bridge && x.doc.disclosure?.nearButtons === true && rtPlain(value).trim()
    ? `<small class="af-disclosure-near"><span data-disclosure-text>${esc(bridgeDisclosureText(x.doc, x.bridge))}</span></small>` : '';
  if (x.edit && inlinePrice) {
    return `<span class="sp-btn ${cls}"${attrs}><span>${edText(x, s, k, inlinePrice.label, 'span', '', 'Button text')}${esc(inlinePrice.separator)}${edText(x, s, 'price', inlinePrice.price, 'span', 'sp-inline-price', 'Promotional price', elementAttrs(s, x, 'price'))}</span></span></span>${disclosure}`;
  }
  const label = inlinePrice?.label ?? value;
  const priceText = inlinePrice ? rtLineHTML(inlinePrice.price) : '';
  const priceAlign = inlinePrice ? rtLineAttr(inlinePrice.price) : '';
  const text = rtLineHTML(label) + (inlinePrice ? esc(inlinePrice.separator) + (priceAlign ? `<span${priceAlign}>${priceText}</span>` : priceText) : '');
  if (set.external) {
    const url = externalUrl(set.url);
    if (x.edit || x.thumb) return `<span class="sp-btn sp-ext ${cls}"${attrs}${rtLineAttr(label)}${edAttrs(x, s, k, 'Button text')}>${text}</span>`;
    if (!url || !rtPlain(value).trim() || x.bridge) return '';
    return `<a class="sp-btn sp-ext ${cls}"${attrs}${rtLineAttr(label)} href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${text}${icon('ext', 14)}</a>`;
  }
  if (x.edit || x.thumb) return `<span class="sp-btn ${cls}"${attrs}${rtLineAttr(label)}${edAttrs(x, s, k, 'Button text')}>${text}</span>${disclosure}`;
  if ((x.bridge || hasExplicitElements(s, x.pageType) || Object.hasOwn(s.data, 'price')) && !rtPlain(value).trim()) return '';
  const target = PAGE_TYPES[x.pageType].destination === 'vendor' ? bridgeTarget(x.bridge, x.preview) : 'href="#checkout" data-act="goto-checkout"';
  return `<a class="sp-btn ${cls}"${attrs}${rtLineAttr(label)} ${target}>${text}</a>${disclosure}`;
}
const DEFAULT_TRUST_LINE = trustLineFor({enabled: true, days: 30, title: ''});   // the line a standard 30-day product shows
function renderPicture(picture, x) {
  if (usesHostedImage(picture)) return hostedPicture(picture, x);
  if (imageMode(picture) === 'product') return art(x.p, true);
  return picture.type === 'image' && imageMode(picture) !== 'none' ? '<div class="sp-grad"></div>' : '';
}
function renderBullets(s, x, data, key, attrs, id = '') {
  const items = (data.items || []).filter(b => x.edit || rtPlain(b).trim());
  const ls = cleanListStyle(data.listStyle), css = listStyleCss(ls);
  const li = (list, off = 0) => list.map((b, i) => `<li${ls.align ? ` data-align="${rtLineAlign(b) || ls.align}"` : ''}${css ? ` style="${esc(css)}"` : ''}>${icon('check', 16)}${edText(x, s, key + '.' + (i + off), b, 'span', '', 'Bullet ' + (i + off + 1), '', ls)}</li>`).join('');
  const ul = (ls.align ? ' sp-bul-al' : '') + (ls.size ? ' sp-bul-sized' : '');
  const group = id && x.edit ? ` data-bullet-element="${esc(id)}"` : '';
  const collapse = x.doc.mobile.collapseBullets && items.length > 4;
  return `<ul class="sp-bul${ul} ${collapse ? 'only-d' : ''}"${attrs}${group}>${li(items)}</ul>${collapse ? `<div class="only-m"${attrs}${group}><ul class="sp-bul${ul}">${li(items.slice(0, 4))}</ul><details class="sp-more"><summary>Show all ${items.length}</summary><ul class="sp-bul${ul}">${li(items.slice(4), 4)}</ul></details></div>` : ''}`;
}
function renderExtraElement(s, x, node) {
  const {id, t} = node, d = extraContent(s, id), a = elementAttrs(s, x, id);
  if (t === 'price' && x.hidePromoPrice) return '';
  const key = extraField(id, 'text'), label = ELEMENTS[t].label;
  if (t === 'picture') {
    const picture = renderPicture({type: 'image', data: d}, x);
    return picture || x.edit ? `<div class="sp-extra-picture"${a}>${picture || '<p class="media-image-note">Choose a picture in the inspector.</p>'}</div>` : '';
  }
  if (t === 'bullets') return renderBullets(s, x, d, extraField(id, 'items'), a, id);
  if (t === 'button') return edBtn(x, s, key, 'big', a, null, d.text);
  if (t === 'supporting' || t === 'text') return edRich(x, s, key, t === 'supporting' ? 'sp-lead' : 'rt-body', label, a, d.text);
  if (t === 'trust') return `<small class="sp-trust"${a}>${icon('shield', 13)} ${edText(x, s, key, d.text, 'span', '', label)}</small>`;
  const [tag, cls] = ({
    smallHeading: ['div', 'sp-eyebrow'],
    headline: [x.mainElement === id ? 'h1' : 'h2', s.type === 'hero' && x.mainElement !== id ? 'sp-hero-headline' : ''],
    price: ['span', 'sp-promo-price'],
    caption: [s.type === 'image' && !rowLayout(s, x.pageType) ? 'figcaption' : 'p', 'sp-extra-caption'],
  })[t];
  return t === 'headline' ? edHead(x, s, key, d.text, tag, cls, label, a, true) : edText(x, s, key, d.text, tag, cls, label, a);
}
function renderHero(s, x) {
  const d = s.data, center = d.align === 'center', hosted = usesHostedImage(s), withArt = d.art === 'product' || hosted;
  const explicit = hasExplicitElements(s, x.pageType);
  const ids = explicit ? s.els.map(node => node.id) : ['eyebrow', 'headline', 'sub', 'cta', 'price', 'trust', 'art'];
  const button = elementById(s, x.pageType, 'cta'), price = elementById(s, x.pageType, 'price');
  const arrangement = rowLayout(s, x.pageType);
  const inlinePrice = explicit
    ? price && !price.extra && button && !button.extra && rtPlain(d.price).trim() && rtPlain(d.cta).trim() && ids.indexOf('price') === ids.indexOf('cta') + 1 &&
      (!arrangement || columnIdFor(arrangement, 'cta') === columnIdFor(arrangement, 'price')) &&
      ['d', 'm'].every(v => elementVisible(button, v) === elementVisible(price, v)) &&
      {label: d.cta, separator: d.priceSeparator || ' · ', price: d.price}
    : parsedHeroPrice(s, x.pageType);
  const combined = !x.hidePromoPrice && inlinePrice && (x.edit || rtPlain(inlinePrice.label).trim()) ? inlinePrice : null;
  const ctaLabel = x.hidePromoPrice && !explicit ? parsedHeroPrice(s, x.pageType)?.label ?? d.cta : d.cta;
  const markup = elementMarkup(s, x, {
    eyebrow: a => edText(x, s, 'eyebrow', d.eyebrow, 'div', 'sp-eyebrow', 'Small heading', a),
    headline: a => edHead(x, s, 'headline', d.headline, x.mainElement === 'headline' ? 'h1' : 'h2', x.mainElement === 'headline' ? '' : 'sp-hero-headline', 'Main headline', a, true),
    sub: a => explicit && !x.edit && !rtPlain(d.sub).trim() ? '' : edRich(x, s, 'sub', 'sp-lead', 'Subheadline', a),
    cta: a => edBtn(x, s, 'cta', 'big', a, combined, ctaLabel),
    price: a => price && !combined && !x.hidePromoPrice ? edText(x, s, 'price', d.price, 'span', 'sp-promo-price', 'Promotional price', a) : '',
    trust: a => x.bridge ? '' : `<small class="sp-trust"${a}>${icon('shield', 13)} ${x.edit || Object.hasOwn(d, 'trust') ? edText(x, s, 'trust', d.trust ?? trustLineFor(x.terms), 'span', '', 'Trust line') : esc(trustLineFor(x.terms))}</small>`,
    art: a => withArt ? `<div class="sp-hero-art"${a}>${renderPicture(s, x)}</div>` : '',
  });
  if (arrangement) return renderLayout(s, x, markup);
  const isPicture = id => {
    const node = elementById(s, x.pageType, id);
    return node?.t === 'picture' && layoutPicturePresent(s, node);
  };
  const first = ids[0], last = ids.at(-1);
  const before = ids.length > 1 && isPicture(first) && markup(first), after = !before && ids.length > 1 && isPicture(last) && markup(last);
  const text = ids.filter(id => !(before && id === first) && !(after && id === last)).map(markup).join('');
  return `<div class="sp-w sp-hero-g${center ? ' sp-hero-c' : ''}${before || after ? '' : ' sp-hero-1'}">${before || ''}<div class="sp-hero-t">${text}</div>${after || ''}</div>`;
}
function renderOrderedParts(s, x, parts) {
  const markup = elementMarkup(s, x, parts);
  return hasExplicitElements(s, x.pageType) ? renderedElements(s, x, markup) : Object.keys(parts).map(markup).join('');
}
function renderParts(s, x, parts, wrap) {
  return rowLayout(s, x.pageType) ? renderLayout(s, x, elementMarkup(s, x, parts)) : wrap(renderOrderedParts(s, x, parts));
}

/* ---------- guarantee presentation (terms come from the product, never from the page) ---------- */
function guaranteeBlock(s, x) {
  const t = x.terms, d = s.data;
  if (!t.enabled) return x.edit ? '<div class="sp-w sp-narrow"><p class="media-image-note">The guarantee is off for this product. Buyers do not see this section.</p></div>' : '';
  const pos = ['right', 'above', 'below', 'full'].includes(d.badgePos) ? d.badgePos : 'left';
  const days = x.legacyTerms && d.days != null ? d.days : t.days;   // revisions published before product terms keep their seal
  let badge = d.badge === 'none' ? '' : `<div class="sp-seal">${days ? `<b>${esc(days)}</b><small>day</small>` : icon('shield', 26)}</div>`;
  if (d.badge === 'hosted') {
    const size = ['small', 'medium', 'large'].includes(d.imageSize) ? d.imageSize : 'full';
    badge = `<div class="sp-badge sp-badge-${pos === 'full' ? 'full' : size}">${renderPicture({type: 'guarantee', data: pos === 'full' ? {...d, imageSize: 'full'} : d}, x)}</div>`;
  }
  const words = `<div class="grow">${edText(x, s, 'heading', d.heading ?? guaranteeTitle(t), 'h3', '', 'Heading')}${edRich(x, s, 'body', '', 'Promise', '', d.body ?? guaranteeBody(t, x.p))}</div>`;
  return `<div class="sp-w sp-narrow"><div class="sp-guar${pos === 'left' ? '' : ' sp-guar-' + pos}">${pos === 'right' || pos === 'below' ? words + badge : badge + words}</div></div>`;
}
// Affiliate pages may show the vendor's published terms. They cannot edit them.
function vendorGuarantee(x) {
  const t = x.terms;
  if (!t.enabled) return '';
  return `<section class="sp-s sp-vendor-guar" aria-label="Vendor guarantee"><div class="sp-w sp-narrow"><div class="sp-guar"><div class="sp-seal">${t.days ? `<b>${t.days}</b><small>day</small>` : icon('shield', 26)}</div><div class="grow"><h3>${esc(guaranteeTitle(t))}</h3><p>${esc(guaranteeBody(t, x.p))}</p><p class="fine">Offered by ${esc(x.p.maker)}, the vendor.</p></div></div></div></section>`;
}
const changeOfMind = (p, t) => t.enabled && t.days ? `$${p.price} once, and ${t.days} days to change your mind.` : `$${p.price} once.`;

/* ---------- the registry ---------- */
const SECTIONS = {
  hero: {
    label: 'Headline', icon: 'bolt', group: 'Story', desc: 'Headline, introduction and a product button',
    fields: [
      {k: 'eyebrow', kind: 'text', label: 'Small heading'},
      {k: 'headline', kind: 'para', label: 'Main headline', rows: 2},
      {k: 'sub', kind: 'rich', label: 'Subheadline'},
      {k: 'cta', kind: 'text', label: 'Button text', hint: 'The button always goes to the checkout on this page.'},
      {k: 'price', kind: 'text', label: 'Promotional price', hint: 'Checkout uses the product’s price.'},
      {k: 'trust', kind: 'text', label: 'Trust line'},
      {k: 'art', kind: 'select', label: 'Visual', options: [['product', 'Product art'], ['hosted', 'Hosted image'], ['none', 'None']]},
      {kind: 'image-media'},
      {k: 'align', kind: 'select', label: 'Layout', options: [['left', 'Text left, visual right'], ['center', 'Centered']]},
    ],
    defaults: p => ({eyebrow: 'By ' + p.maker, headline: '[Write your main promise]', sub: '[Write one sentence on who it is for and what changes]', cta: 'Get ' + p.name, art: 'product'}),
    render: renderHero,
  },
  text: {
    label: 'Text', icon: 'page', group: 'Story', desc: 'A heading and formatted body text',
    fields: [{k: 'heading', kind: 'para', label: 'Heading', rows: 2}, {k: 'body', kind: 'rich', label: 'Body text'}],
    defaults: () => ({heading: '[Write a heading]', body: '[Write a short paragraph]'}),
    render: (s, x) => renderParts(s, x, {
      heading: a => edHead(x, s, 'heading', s.data.heading, 'h2', '', 'Heading', a),
      body: a => edRich(x, s, 'body', 'rt-body', 'Body text', a),
    }, html => `<div class="sp-w sp-narrow">${html}</div>`),
  },
  bullets: {
    label: 'Bullet points', icon: 'check', group: 'Story', desc: 'Scannable list of what buyers get',
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Bullets', item: 'Bullet', add: () => '[Write a bullet point]', max: 20}, {kind: 'import'}],
    defaults: () => ({heading: 'What you get', items: ['[Write what the buyer gets]', '[Write another thing they get]']}),
    render(s, x) {
      return renderParts(s, x, {
        heading: a => edHead(x, s, 'heading', s.data.heading, 'h2', '', 'Heading', a),
        items: a => renderBullets(s, x, s.data, 'items', a),
      }, html => `<div class="sp-w sp-narrow">${html}</div>`);
    },
  },
  benefits: {
    label: 'Benefits', icon: 'star', group: 'Story', desc: 'Three short reasons, side by side',
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Benefits', item: 'Benefit', sub: [{k: 't', kind: 'text', label: 'Title'}, {k: 'b', kind: 'rich', label: 'Description'}], add: () => benefitNote(), max: 6}],
    defaults: () => ({heading: 'Why it works', items: [benefitNote(), benefitNote(), benefitNote()]}),
    render: (s, x) => `<div class="sp-w">${edText(x, s, 'heading', s.data.heading, 'h2', 'c', 'Heading')}<div class="sp-ben sp-n-${Math.min(3, (s.data.items || []).length)}">${(s.data.items || []).map((b, i) => `<div><span class="sp-num">${String(i + 1).padStart(2, '0')}</span>${edText(x, s, `items.${i}.t`, b.t, 'b', '', 'Benefit title')}${edBodyCopy(x, s, `items.${i}.b`, b.b, 'Benefit description')}</div>`).join('')}</div></div>`,
  },
  image: {
    label: 'Image', icon: 'eye', group: 'Media', desc: 'Product art, a brand panel or an HTTPS image',
    fields: [{k: 'style', kind: 'select', label: 'Picture', options: [['product', 'Product art'], ['gradient', 'Brand gradient'], ['hosted', 'Hosted image'], ['none', 'None']]}, {k: 'caption', kind: 'text', label: 'Caption'}, {kind: 'image-media'}],
    defaults: p => ({caption: p.name, alt: p.name + ' product art', style: 'product'}),
    render(s, x) {
      const hosted = usesHostedImage(s);
      const visual = renderPicture(s, x);
      return renderParts(s, x, {
        picture: a => visual && a ? `<div${a}>${visual}</div>` : visual,
        caption: a => edText(x, s, 'caption', s.data.caption, rowLayout(s, x.pageType) ? 'p' : 'figcaption', '', 'Caption', a),
      }, html => `<div class="sp-w"><figure class="sp-fig"${hosted ? '' : ` role="group" aria-label="${esc(s.data.alt || rtPlain(s.data.caption))}"`}>${html}</figure></div>`);
    },
  },
  video: {
    label: 'Video', icon: 'play', group: 'Media', desc: 'YouTube, Vimeo or Loom with a local cover',
    fields: [{kind: 'video-media'}, {k: 'caption', kind: 'text', label: 'Caption'}, {k: 'length', kind: 'text', label: 'Length'}],
    defaults: p => ({url: '', caption: `See ${p.name} in action`, length: '1:30'}),
    render(s, x) {
      if (String(s.data.url ?? '').trim()) return workingVideo(s, x);
      if (!x.edit && !x.thumb) return '';   // an unconfigured video is an editor placeholder only
      return `<div class="sp-w"><div class="sp-vid"><span class="sp-play">${icon('play', 26)}</span><span class="sp-vcap">${edText(x, s, 'caption', s.data.caption, 'b', '', 'Video caption')}<small>${s.data.length ? esc(s.data.length) + ' · ' : ''}demo placeholder, no media loaded</small></span></div></div>`;
    },
  },
  testimonials: {
    label: 'Testimonials', icon: 'msg', group: 'Trust', desc: 'Quotes from real customers',
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Quotes', item: 'Quote', sub: [{k: 'quote', kind: 'para', label: 'Quote', rows: 3}, {k: 'name', kind: 'text', label: 'Name'}, {k: 'role', kind: 'text', label: 'Role'}], add: () => quoteNotes(1)[0], max: 6}, {kind: 'note', text: 'Use real quotes you have permission to publish.'}],
    defaults: () => ({heading: 'What customers say', items: quoteNotes(2)}),
    render: (s, x) => `<div class="sp-w">${edText(x, s, 'heading', s.data.heading, 'h2', 'c', 'Heading')}<div class="sp-quotes sp-n-${Math.min(3, (s.data.items || []).length)}">${(s.data.items || []).map((q, i) => `<figure><div class="sp-stars" aria-label="5 stars">${'★'.repeat(5)}</div><blockquote>“${edText(x, s, `items.${i}.quote`, q.quote, 'span', '', 'Quote')}”</blockquote><figcaption>${edText(x, s, `items.${i}.name`, q.name, 'b', '', 'Name')}${x.edit || (q.name && q.role) ? ' · ' : ''}${edText(x, s, `items.${i}.role`, q.role, 'span', '', 'Role')}</figcaption></figure>`).join('')}</div></div>`,
  },
  checkout: {
    label: 'Checkout', icon: 'cart', group: 'Sell', desc: 'The order form for this page’s product', max: 1,
    fields: [{kind: 'product'}, {k: 'heading', kind: 'text', label: 'Heading'}, {k: 'layout', kind: 'select', label: 'Layout', options: [['split', 'Form + order summary'], ['stack', 'Single column']]}, {kind: 'checkout-options'}, {kind: 'bump'}],
    defaults: p => ({heading: 'Get ' + p.name, layout: 'stack', bump: true, nameMode: 'optional'}),
    render(s, x) {
      if (x.thumb) return `<div class="sp-w"><div class="sp-ckmock"><b${rtLineAttr(s.data.heading)}>${rtLineHTML(s.data.heading)}</b><span>${esc(x.p.name)} · $${x.p.price}</span><i></i><i></i><span class="sp-btn">Pay $${x.p.price}</span></div></div>`;
      return `<div class="sp-w" id="${x.ckId}" data-ckw>${checkoutBlock(x.p, {theme: x.dark ? 'dark' : 'light', heading: s.data.heading, layout: s.data.layout, bumpOn: s.data.bump, editorId: x.edit ? s.id : undefined, nameMode: s.data.nameMode, guarantee: x.terms})}</div>`;
    },
  },
  guarantee: {
    label: 'Guarantee', icon: 'shield', group: 'Trust', desc: 'Your refund promise',
    fields: [{kind: 'guarantee-terms'}, {k: 'heading', kind: 'text', label: 'Heading'}, {k: 'body', kind: 'rich', label: 'Promise'}, {kind: 'guarantee-wording'},
      {k: 'badge', kind: 'select', label: 'Badge', options: [['seal', 'Days seal'], ['hosted', 'Hosted image'], ['none', 'Text only']]}, {kind: 'image-media'},
      {k: 'badgePos', kind: 'select', label: 'Badge position', options: [['left', 'Left of text'], ['right', 'Right of text'], ['above', 'Above text'], ['below', 'Below text'], ['full', 'Full width, above text']]}],
    defaults: () => ({}),   // no stored wording: the section follows the product's terms
    render: (s, x) => guaranteeBlock(s, x),
  },
  cta: {
    label: 'Call to action', icon: 'right', group: 'Sell', desc: 'Supporting copy and a product button',
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'sub', kind: 'rich', label: 'Supporting text'}, {k: 'button', kind: 'text', label: 'Button text', hint: 'The button always goes to the checkout on this page.'}],
    defaults: p => ({heading: 'Ready when you are', sub: changeOfMind(p, productTerms(p.id)), button: 'Get ' + p.name}),
    render: (s, x) => renderParts(s, x, {
      heading: a => edHead(x, s, 'heading', s.data.heading, 'h2', '', 'Heading', a),
      sub: a => edRich(x, s, 'sub', 'sp-lead', 'Supporting text', a),
      button: a => edBtn(x, s, 'button', 'big', a),
    }, html => `<div class="sp-w sp-narrow c">${html}</div>`),
  },
  faq: {
    label: 'FAQ', icon: 'info', group: 'Trust', desc: 'Answers to common questions',
    fields: [{k: 'heading', kind: 'text', label: 'Heading'}, {k: 'items', kind: 'list', label: 'Questions', item: 'Question', sub: [{k: 'q', kind: 'text', label: 'Question'}, {k: 'a', kind: 'rich', label: 'Answer'}], add: () => faqNote(), max: 12}],
    defaults: () => ({heading: 'Questions', items: [faqNote(), faqNote()]}),
    render(s, x) {
      const items = s.data.items || [];
      // editing renders every answer open (a <summary> can't host a text cursor); the public page keeps them collapsed
      return `<div class="sp-w sp-narrow">${edText(x, s, 'heading', s.data.heading, 'h2', '', 'Heading')}${items.map((q, i) => x.edit
        ? `<div class="sp-qa is-open">${edText(x, s, `items.${i}.q`, q.q, 'div', 'sp-qa-q', 'Question')}${edBodyCopy(x, s, `items.${i}.a`, q.a, 'Answer')}</div>`
        : `<details class="sp-qa"><summary${rtLineAttr(q.q)}>${rtLineHTML(q.q)}</summary>${edBodyCopy(x, s, `items.${i}.a`, q.a, 'Answer')}</details>`).join('')}</div>`;
    },
  },
  bonus: {
    label: 'Affiliate bonus', icon: 'gift', group: 'Trust', desc: 'Affiliate-provided bonus description',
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
const allowedSections = (doc, pageType = 'sales') => Object.entries(SECTIONS).filter(([k, r]) => pageAllowsSection(pageType, k) && (!r.max || doc.sections.filter(s => s.type === k).length < r.max)).map(([k]) => k);
function richFields(section) {
  return (SECTIONS[section.type]?.fields || []).flatMap(field => {
    const value = section.data[field.k];
    if (field.kind === 'rich') return [{key: field.k, value}];
    if (field.kind !== 'list' || !Array.isArray(value)) return [];
    return value.flatMap(item => (field.sub || []).filter(sub => sub.kind === 'rich')
      .map(sub => ({key: field.k, value: item?.[sub.k]})));
  });
}

/* =========================== RENDERER =========================== */
// The tone a section's background asks for: true dark, false light, null = follows the page.
function sectionBgTone(st, lightBrand) {
  if (validHex(st.bgc)) return isDark(st.bgc);
  if (st.bg === 'brand' && lightBrand) return false;
  const bg = SEC_BG[st.bg];
  return bg && bg[2] ? bg[2] === 'dark' : null;
}
function sectionTone(st, pageDark, lightBrand) { return sectionBgTone(st, lightBrand) ?? pageDark; }
const pageFontKey = (key, fallback = 'sans') => Object.hasOwn(FONTS, key) ? key : fallback;
function renderPage(doc, {edit = false, device = 'd', thumb = false, bridge = null, preview = false, rev = null} = {}) {
  const th = doc.theme, L = layoutOf(doc), p = product(bridge ? bridge.productId : doc.product);
  // drafts show the product setting; a published revision shows the terms frozen with it; affiliates show the vendor's live terms
  const terms = rev ? revisionTerms(rev, p.id) : bridge ? liveTerms(p.id) : productTerms(p.id), legacyTerms = !!rev && !rev.terms;
  const pair = pageFontKey(th.font), headingFont = FONTS[pageFontKey(th.headingFont, pair)][1], bodyFont = FONTS[pageFontKey(th.bodyFont, pair)][2];
  // stored colours are re-checked on every render; anything malformed falls back to the default
  const brand = parseHex(th.brand) ? th.brand : '#5c49cb', pageBg = parseHex(th.bg) ? th.bg : '#fbf8f3';
  const brandInk = validHex(th.brandInk) && isDark(th.brandInk) ? th.brandInk : null;
  const dark = isDark(parseHex(pageBg));
  const st = doc.mobile.checkoutAfter;
  const moved = st && st !== 'same' && doc.sections.some(s => s.id === st && (s.type !== 'guarantee' || terms.enabled || edit));   // never follow a section that is not shown
  const ck = !bridge && doc.sections.find(s => s.type === 'checkout');
  const trigger = ck && doc.sections.find(s => s.id === doc.mobile.buyAfter && buybarSection(s, terms) &&
    (edit || s.type !== 'video' || String(s.data.url ?? '').trim()));   // never wait on a section that is left out
  const hidePromoPrice = ck && ck.data.promoPrice === 'hide';
  const pageType = bridge ? 'bridge' : 'sales';
  const out = [];
  let mainHeading = false;
  doc.sections.forEach((s, i) => {
    if (!pageAllowsSection(pageType, s.type) || (s.type === 'guarantee' && !terms.enabled && !edit)) return;
    let cls = (s.show.d ? '' : ' hide-d') + (s.show.m ? '' : ' hide-m');
    if (s.type === 'checkout' && moved) cls += ' hide-m';
    const mainElement = !mainHeading && sectionElements(s, pageType).find(node => node.t === 'headline' &&
      (node.extra || s.type === 'hero') && ['d', 'm'].some(v => s.show[v] && layoutElementVisible(s, pageType, node, v)))?.id;
    if (mainElement) mainHeading = true;
    const context = {p, doc, edit, device, thumb, bridge, preview, pageDark: dark, lightBrand: !!brandInk, ckId: 'checkout', index: i, pageType, mainElement, terms, legacyTerms, hidePromoPrice, buyTrigger: s === trigger};
    out.push(wrapSec(s, cls, context));
    if (moved && s.id === st && ck) out.push(wrapSec(ck, ' only-m' + (ck.show.m ? '' : ' hide-m'), {...context, ckId: 'checkout-m', clone: true}));
  });
  const cls = ['sp', dark && 'sp-dark', 'sp-r-' + th.radius, doc.mobile.compactHero && 'sp-compact', 'sp-wid-' + L.width, 'sp-spc-' + L.spacing,
    L.frame === 'boxed' && 'sp-boxed', L.frame === 'boxed' && L.border && 'sp-outlined', !L.dividers && 'sp-nodiv', brandInk && 'sp-brand-light', edit && 'sp-edit sp-dev-' + device, thumb && 'sp-thumb'].filter(Boolean).join(' ');
  const bd = validHex(L.backdrop) ? ['Custom', L.backdrop] : LAYOUT.backdrop[L.backdrop] || LAYOUT.backdrop.sand;
  const style = `--brand:${brand};${brandInk ? `--sp-btn-ink:${brandInk};` : ''}--bg:${pageBg};--hf:${headingFont};--bf:${bodyFont};--sp-max:${(LAYOUT.width[L.width] || LAYOUT.width.standard)[1]}px;--sp-gap:${(LAYOUT.spacing[L.spacing] || LAYOUT.spacing.normal)[1]}px;--backdrop:${bd[1]}`;
  const legacyDisclosure = PAGE_TYPES[pageType].disclosure && !doc.disclosure && !edit && !preview;
  const disclosure = bridge ? `<aside class="af-disclosure${legacyDisclosure ? '' : ' af-disclosure-footer'}" aria-label="Affiliate disclosure"><div class="sp-w"><strong>Affiliate disclosure</strong> ${legacyDisclosure ? esc(bridgeDisclosureText(doc, bridge)) : `<span data-disclosure-text>${esc(bridgeDisclosureText(doc, bridge))}</span>`}</div></aside>` : '';
  return `<div class="${cls}" style="${esc(style)}">
    <div class="sp-sheet">${legacyDisclosure ? disclosure : ''}${out.join('')}${bridge && doc.vendorGuarantee === true ? vendorGuarantee({p, terms}) : ''}${legacyDisclosure ? '' : disclosure}
    ${thumb ? '' : `<footer class="sp-foot"><span>${bridge ? 'Affiliate page by ' + esc(findAffiliate(bridge.owner.id).name) : '© 2026 ' + esc(p.maker)} · Demo page${!bridge && doc.sections.some(s => s.type === 'testimonials') ? ' with fictional testimonials' : ''}</span><span>${logoMark(14)} ${bridge ? 'Hosted by DistroBooth' : 'Checkout by DistroBooth'}</span></footer>`}</div>
    ${doc.mobile.stickyBar && ck && ck.show.m && !thumb ? renderBuybar(p, terms, doc.mobile.buyPrice !== false, !!trigger && !edit) : ''}
  </div>`;
}
const buybarSection = (s, terms) => s.type !== 'checkout' && s.show.m && pageAllowsSection('sales', s.type) &&
  (s.type !== 'guarantee' || terms.enabled);
function renderBuybar(p, terms, showPrice, delayed) {
  const guarantee = guaranteeShort(terms);
  const detail = showPrice ? `<small data-bar-price="${p.id}" data-suffix="${guarantee ? esc(' · ' + guarantee) : ''}">${priceLine(p)}${guarantee ? esc(' · ' + guarantee) : ''}</small>`
    : guarantee ? `<small>${esc(guarantee)}</small>` : '';
  return `<div class="sp-buybar${delayed ? ' away' : ''}"><div><b>${esc(p.name)}</b>${detail}</div><a class="sp-btn" href="#checkout" data-act="goto-checkout">Buy now</a></div>`;
}
function wrapSec(s, cls, c) {
  const reg = SECTIONS[s.type], sty = styleOf(s), tone = sectionTone(sty, c.pageDark, c.lightBrand);
  const custom = validHex(sty.bgc) ? sty.bgc : null, paint = custom ? ` style="--sec-bg:${custom}"` : '';
  const x = {p: c.p, doc: c.doc, edit: c.edit && !c.clone, device: c.device, thumb: c.thumb, bridge: c.bridge, preview: c.preview, dark: tone, ckId: c.ckId, pageType: c.pageType, mainElement: c.mainElement, terms: c.terms, legacyTerms: c.legacyTerms, hidePromoPrice: c.hidePromoPrice};
  let inner = reg.render(s, x);
  if (!c.edit && !inner) return '';   // nothing to show: leave no empty band behind
  if (sty.box === 'card' || sty.border) inner = `<div class="sp-box${sty.box === 'card' ? ' sp-box-card' : ''}${sty.border ? ' sp-box-line' : ''}">${inner}</div>`;
  cls += custom ? ' sp-bg-custom' : Object.hasOwn(SEC_BG, sty.bg) ? ` sp-bg-${sty.bg}` : '';
  if (sectionBgTone(sty, c.lightBrand) !== null && tone !== c.pageDark) cls += ' sp-tone-' + (tone ? 'dark' : 'light');
  if (sty.box === 'card') cls += ' sp-has-card';
  if (sty.pad !== 'm') cls += ' sp-pad-' + sty.pad;
  if (sty.align) cls += ' sp-al-' + sty.align;
  if (!c.edit) return `<section class="sp-s sp-${s.type}${cls}"${paint}${c.buyTrigger ? ' data-buy-trigger' : ''}>${inner}</section>`;
  const hidden = (c.device === 'm' && !s.show.m) || (c.device === 'd' && !s.show.d);
  const label = `${icon(reg.icon, 12)} ${reg.label}${c.clone ? ' · mobile position' : ''}${hidden ? ' · hidden on ' + (c.device === 'm' ? 'mobile' : 'desktop') : ''}`;
  const n = c.doc.sections.length, i = c.index;
  const tools = c.clone ? `<div class="sp-tools"><span class="sp-tl">${label}</span></div>` : `<div class="sp-tools" role="toolbar" aria-label="${esc(reg.label)} section">
      <span class="sp-tl">${label}</span>
      ${i ? `<button type="button" data-act="st-move" data-v="${s.id}:-1" title="Move up" aria-label="Move ${esc(reg.label)} up">${icon('up', 14)}</button>` : ''}${i < n - 1 ? `<button type="button" data-act="st-move" data-v="${s.id}:1" title="Move down" aria-label="Move ${esc(reg.label)} down">${icon('down', 14)}</button>` : ''}
      ${s.type === 'bullets' && sectionElements(s, c.pageType).some(n => n.t === 'bullets') ? `<button type="button" class="sp-all" data-act="st-list-all" data-v="${s.id}" title="Format all bullets" aria-label="Format all bullets">${icon('check', 14)} All bullets</button>` : ''}
      <button type="button" data-act="st-dup" data-v="${s.id}" title="Duplicate" aria-label="Duplicate ${esc(reg.label)}">${icon('copy', 14)}</button><button type="button" data-act="st-del" data-v="${s.id}" title="Delete" aria-label="Delete ${esc(reg.label)}">${icon('trash', 14)}</button></div>`;
  const ins = c.clone ? '' : `<button type="button" class="sp-ins" data-act="st-ins" data-v="${i + 1}" title="Add a section here" aria-label="Add a section after ${esc(reg.label)}">${icon('plus', 14)}<span>Add section</span></button>`;
  return `<section class="sp-s sp-${s.type}${cls} ${S.studio.sel === s.id ? 'sel' : ''} ${hidden ? 'is-hidden' : ''}" data-act="st-pick" data-v="${s.id}" data-sid="${s.id}"${paint}>${tools}${inner}${ins}</section>`;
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
const standardDays = t => t.enabled && !t.title && !t.wording && t.days;   // the familiar money-back wording applies
const refundAnswer = (p, t) => standardDays(t) ? `Email ${p.maker} within ${t.days} days for a full refund.` : guaranteeBody(t, p);
const templateGuarantee = (p, t, heading, body) => t.enabled ? [sec('guarantee', standardDays(t) ? {days: t.days, heading: heading || guaranteeTitle(t), body} : {})] : [];
const factFaq = (p, t = productTerms(p.id)) => [
  {q: 'What happens after checkout?', a: `You get a receipt right away and access to ${p.name}.`},
  {q: 'Is there a subscription?', a: p.plan ? `Only if you want one. Pay $${p.price} once, or choose $${p.plan} a month.` : `No. You pay $${p.price} once.`},
  ...(t.enabled ? [{q: 'What if it isn’t for me?', a: refundAnswer(p, t)}] : []),
];
const baseDoc = (p, theme, layout) => ({
  product: p.id, slug: p.id, theme: {font: 'sans', brand: p.color, bg: '#fbf8f3', radius: 'round', ...theme},
  mobile: {stickyBar: true, compactHero: true, collapseBullets: true, checkoutAfter: 'same'}, listingSync: true, ...(layout ? {layout} : {}), sections: [],
});
function minimalSalesDoc(p) {
  const doc = baseDoc(p, {}, {width: 'narrow', dividers: false});
  doc.mobile.stickyBar = false;
  const hero = sec('hero', {headline: p.line, sub: '', art: 'none', align: 'center'}, {style: {align: 'center'}});
  hero.els = [{id: 'headline', t: 'headline'}, {id: 'sub', t: 'text'}];
  hero.elsVersion = ELEMENT_VERSION;
  doc.sections = [
    hero,
    sec('video', {url: '', caption: '', length: ''}),
    sec('bullets', {heading: 'What you get', items: Array.from({length: 3}, () => '[Write a benefit your buyer gets]')}, {style: {align: 'center'}}),
    sec('checkout', secDefault('checkout', p)),
  ];
  return doc;
}
const TEMPLATES = {
  starter: {
    name: 'Quick start', version: 1, desc: 'Headline, bullets, checkout and guarantee. Ready to publish as is.',
    build: p => { const d = pageForProduct(p); d.sections.forEach(s => { s.id = nid(); }); Object.assign(d.sections.find(s => s.type === 'checkout').data, {layout: 'stack', nameMode: 'optional'}); return d; },
  },
  classic: {
    name: 'Classic long-form', version: 1, desc: 'Story, proof and questions, then checkout. Room to make your case.',
    build(p) {
      const d = baseDoc(p), g = productTerms(p.id);
      d.sections = [
        sec('hero', {eyebrow: `${p.category} · by ${p.maker}`, headline: p.line, sub: rt(P(comesWith(p) + ' ', {text: g.enabled ? `One price, ${guaranteeShort(g)}.` : 'One price.', b: 1})), cta: `Get ${p.name} · $${p.price}`, art: 'product'}),
        sec('text', {heading: `Why we built ${p.name}`, body: rt(P('[Write about the frustration your buyer feels today, in the words they would use.]'), P('[Write what changes once ', {text: p.name, b: 1}, ' is part of their week. A real number or moment beats a clever line.]'))}),
        sec('bullets', {heading: 'What you get', items: [noDot(p.line), noDot(p.perks), 'Works in a modern browser', 'One-time license · lifetime updates', ...(g.enabled ? [guaranteeTitle(g)] : [])]}),
        sec('benefits', {heading: `A simple way to buy ${p.name}`, items: [{t: 'Pay once', b: p.plan ? `$${p.price} one time, or $${p.plan} a month if you prefer.` : `$${p.price} one time. No subscription.`}, {t: 'Keep it current', b: 'Lifetime updates are part of the license.'}, ...(g.enabled ? [standardDays(g) ? {t: 'Change your mind', b: `${p.maker} refunds you in full within ${g.days} days.`} : {t: guaranteeTitle(g), b: guaranteeBody(g, p)}] : [])]}),
        sec('testimonials', {heading: 'What customers say', items: quoteNotes(3)}, {style: {bg: 'white'}}),
        sec('checkout', {...secDefault('checkout', p), heading: `Get ${p.name} today`}, {style: {bg: 'sand'}}),
        ...templateGuarantee(p, g, '', rt(P(`Try ${p.name} on real work. If it isn’t right for you, email ${p.maker} within ${g.days} days for a full refund.`))),
        sec('faq', {heading: 'Questions', items: factFaq(p)}),
      ];
      return d;
    },
  },
  launch: {
    name: 'Focused launch', version: 1, desc: 'A narrow, editorial page on a centered sheet. Video, short story, one offer.',
    build(p) {
      const g = productTerms(p.id);
      const d = baseDoc(p, {font: 'editorial', bg: '#ffffff', radius: 'soft'}, {width: 'narrow', spacing: 'roomy', frame: 'boxed', dividers: false});
      d.sections = [
        sec('hero', {eyebrow: `New from ${p.maker}`, headline: p.line, sub: rt(P(comesWith(p))), cta: `Get ${p.name} · $${p.price}`, art: 'none', align: 'center'}),
        sec('video', {url: '', caption: `See ${p.name} in action`, length: '2:00'}),
        sec('text', {heading: 'The short version', body: rt(P('[Write two sentences on who this is for and why now.]'), LI(noDot(p.perks)), LI('Works in a modern browser'), ...(g.enabled ? [LI(`Backed by a ${guaranteeShort(g)}`)] : []), P({text: `Get ${p.name} now`, link: '@checkout', b: 1}))}),
        sec('testimonials', {heading: 'In their words', items: quoteNotes(1)}),
        sec('cta', {heading: 'Ready when you are', sub: rt(P(changeOfMind(p, g))), button: `Get ${p.name}`}, {style: {bg: 'brand', box: 'card'}}),
        sec('checkout', secDefault('checkout', p)),
        ...templateGuarantee(p, g, 'Our promise', rt(P(`If ${p.name} isn’t right for you, email ${p.maker} within ${g.days} days for a full refund.`))),
        sec('faq', {heading: 'Questions', items: factFaq(p)}),
      ];
      return d;
    },
  },
  showcase: {
    name: 'Product showcase', version: 1, desc: 'Wide and visual. Product art, feature grid and bold color bands.',
    build(p) {
      const g = productTerms(p.id);
      const d = baseDoc(p, {font: 'humanist', bg: '#ffffff', radius: 'soft'}, {width: 'wide', dividers: false});
      d.sections = [
        sec('hero', {eyebrow: p.category, headline: p.line, sub: rt(P(comesWith(p) + ' ', {text: `$${p.price} one time.`, b: 1})), cta: `Get ${p.name}`, art: 'product'}),
        sec('benefits', {heading: 'Everything in one place', items: [{t: 'What it does', b: p.line}, {t: 'What’s included', b: p.perks}, {t: 'Yours to keep', b: 'One-time license with lifetime updates.'}]}, {style: {bg: 'mist'}}),
        sec('image', {style: 'product', caption: `${p.name} by ${p.maker}`, alt: `${p.name} product artwork`}),
        sec('testimonials', {heading: 'Customer stories', items: quoteNotes(2)}),
        sec('cta', {heading: `Start with ${p.name} today`, sub: rt(P(g.enabled ? `One price, with a ${guaranteeTitle(g)}.` : 'One price.')), button: `Get ${p.name} · $${p.price}`}, {style: {bg: 'ink'}}),
        sec('bullets', {heading: 'Included', items: [noDot(p.perks), 'Works in a modern browser', 'One-time license · lifetime updates']}),
        sec('checkout', secDefault('checkout', p), {style: {bg: 'tint'}}),
        sec('faq', {heading: 'Questions', items: factFaq(p)}),
      ];
      return d;
    },
  },
};
const TEMPLATE_ORDER = PAGE_TYPES.sales.templates;
const noteOnly = v => /^\[(?:Add|Write)\b[^\]]*\]$/.test(String(v).trim());   // the whole text is one note
// Labels of sections that still contain a template note (plain fields, list items and rich text alike).
function templateNotes(doc, pageType = 'sales') {
  const has = v => typeof v === 'string' ? TEMPLATE_NOTE.test(v) : isRich(v) ? TEMPLATE_NOTE.test(rtPlain(v)) : !!v && typeof v === 'object' && Object.values(v).some(has);
  return doc.sections.filter(s => Object.keys(s.data).some(k => k !== EXTRA_CONTENT && ['d', 'm'].some(v => renderedField(s, pageType, k, v)) && has(s.data[k])) ||
    sectionElements(s, pageType).some(node => node.extra && ['d', 'm'].some(v => elementVisible(node, v)) && has(extraContent(s, node.id))))
    .map(s => SECTIONS[s.type]?.label || s.type);
}
