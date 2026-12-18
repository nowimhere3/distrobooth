'use strict';
/* Headline graphics, button appearance and ordinary external buttons.
   A headline keeps its words in the field it always used; a graphic is a sibling record ({style: 'hosted', mode, src, ...})
   so the existing hosted-image controls, validation and rendering apply to it unchanged.
   A button's appearance is a small record of validated overrides. No record means the button looks as it always did.
   A button whose content has a `url` is an ordinary link: never a checkout or a vendor destination. */

/* ---------- button appearance ---------- */
const BTN_VARIANTS = [['solid', 'Solid'], ['outline', 'Outline'], ['link', 'Text link']];
const LOOK_NUMBERS = {bw: ['Border thickness', 0, 8], radius: ['Corner radius', 0, 40], px: ['Horizontal padding', 0, 64], py: ['Vertical padding', 0, 32]};
const LOOK_COLORS = {bg: 'Button color', ink: 'Button text color', border: 'Border color'};
function cleanLook(v) {
  const o = {};
  if (!v || typeof v !== 'object') return o;
  if (v.variant === 'outline' || v.variant === 'link') o.variant = v.variant;
  for (const k of Object.keys(LOOK_COLORS)) if (v[k] === 'brand' || validHex(v[k])) o[k] = v[k];
  for (const [k, [, min, max]] of Object.entries(LOOK_NUMBERS)) if (Number.isInteger(v[k]) && v[k] >= min && v[k] <= max) o[k] = v[k];
  if (v.weight === 'regular') o.weight = v.weight;
  if (v.width === 'full') o.width = v.width;
  if (['left', 'center', 'right'].includes(v.align)) o.align = v.align;
  return o;
}
function lookClassStyle(look) {
  const keys = Object.keys(look);
  if (!keys.length) return {cls: '', attr: ''};
  const color = v => v === 'brand' ? 'var(--brand)' : v, css = [];
  if (look.bg) css.push('background:' + color(look.bg));
  if (look.ink) css.push('color:' + color(look.ink));
  if (look.bw === 0) css.push('border:0');
  else if (look.bw != null || look.border) css.push(`border:${look.bw ?? 2}px solid ${color(look.border || 'brand')}`);
  if (look.radius != null) css.push(`border-radius:${look.radius}px`);
  if (look.px != null) css.push(`padding-left:${look.px}px;padding-right:${look.px}px`);
  if (look.py != null) css.push(`padding-top:${look.py}px;padding-bottom:${look.py}px`);
  const cls = ['sp-look', look.variant && 'sp-look-' + look.variant, look.weight && 'sp-look-regular', look.width && 'sp-look-full', look.align && 'sp-look-' + look.align].filter(Boolean).join(' ');
  return {cls: ' ' + cls, attr: css.length ? ` style="${esc(css.join(';'))}"` : ''};
}
const buttonExtraId = key => /^elements\.([a-zA-Z0-9_-]+)\.text$/.exec(key)?.[1];
// Appearance and destination for the button that edits `key` in this section.
function buttonSettings(s, key) {
  const id = buttonExtraId(key), content = id ? extraContent(s, id) : null;
  const external = !!content && Object.hasOwn(content, 'url');
  return {look: cleanLook(id ? content?.look : s.data[key + 'Style']), external, url: external ? content.url : ''};
}

/* ---------- ordinary external buttons ---------- */
const externalUrl = v => mediaAddress(v) && safeHref(v) || '';
// Words that would let a plain link pass for the protected checkout.
const CHECKOUT_WORDS = /\b(?:buy|pay|checkout|check out|order now|purchase|add to cart|subscribe)\b|\$\s?\d/i;
function externalButtonIssues(doc, pageType) {
  const issues = [];
  for (const s of doc.sections) for (const node of sectionElements(s, pageType)) {
    const content = node.extra && node.t === 'button' ? extraContent(s, node.id) : null;
    if (!content || !Object.hasOwn(content, 'url')) continue;
    if (!externalUrl(content.url)) issues.push({id: 'external-url', text: 'A link button needs a valid https:// web address.', fix: 'Enter the full address, or remove the button.'});
    if (CHECKOUT_WORDS.test(rtPlain(content.text))) issues.push({id: 'external-checkout-words', text: `A link button reads like checkout: “${rtPlain(content.text)}”.`, fix: 'Use a product button to sell, or reword the link button.'});
    if (!rtPlain(content.text).trim()) issues.push({id: 'external-label', text: 'A link button needs a label.', fix: 'Add words to the button, or remove it.'});
  }
  return issues;
}

/* ---------- headline graphics ---------- */
const GRAPHIC_MODES = [['replace', 'Graphic instead of the words'], ['above', 'Graphic above the words'], ['below', 'Graphic below the words'], ['left', 'Graphic left of the words'], ['right', 'Graphic right of the words']];
const graphicMode = g => GRAPHIC_MODES.some(([v]) => v === g?.mode) ? g.mode : 'replace';
const graphicKey = key => buttonExtraId(key) ? key.slice(0, -'text'.length) + 'graphic' : key + 'Graphic';
const graphicPath = (s, node) => node.extra ? extraField(node.id, 'graphic') : slotFor(s, node.id)?.keys[0] + 'Graphic';
const headlineGraphic = (s, node) => node?.t === 'headline' ? getPath(s.data, graphicPath(s, node)) : undefined;
function graphicImage(g, mode) {
  const src = hostedImageUrl(g.src);
  if (!src) return '';
  const size = ['small', 'medium', 'large', 'full'].includes(g.imageSize) ? g.imageSize : 'full';
  const align = ['left', 'center', 'right'].includes(g.imageAlign) ? g.imageAlign : 'center';
  // instead of the words, the heading text itself is the alternative text
  const alt = mode === 'replace' || g.decorative === true ? '' : String(g.alt ?? '').trim();
  return `<span class="media-image media-image-${size} media-image-${align}"><img src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer" decoding="async"></span>`;
}
// brk marks a headline: Enter inserts a manual line break there.
function edHead(x, s, key, val, tag, cls, label, attrs = '', brk = false) {
  const br = x.edit && brk ? ' data-rt-br' : '';
  const g = getPath(s.data, graphicKey(key));
  if (!g || typeof g !== 'object' || x.thumb) return edText(x, s, key, val, tag, cls, label, attrs + br);
  const mode = graphicMode(g), image = graphicImage(g, mode);
  if (!image) {
    return x.edit ? `<div class="sp-gh-wrap"${attrs}><p class="media-image-note">Enter a valid HTTPS image address for the headline graphic.</p>${edText(x, s, key, val, tag, cls, label, br)}</div>`
      : edText(x, s, key, val, tag, cls, label, attrs);
  }
  if (mode === 'replace') {
    if (!x.edit) return `<${tag} class="${cls ? cls + ' ' : ''}sp-gh"${attrs}${rtLineAttr(val)}><span class="sp-vh">${rtLineHTML(val)}</span>${image}</${tag}>`;
    return `<div class="sp-gh-wrap is-edit"${attrs}>${image}${edText(x, s, key, val, tag, cls ? cls + ' sp-gh-words' : 'sp-gh-words', label, br)}<small class="sp-gh-note">Headline words: read aloud by screen readers and used on your listing</small></div>`;
  }
  const words = edText(x, s, key, val, tag, cls, label, br), first = mode === 'above' || mode === 'left';
  return `<div class="sp-gh-wrap sp-gh-${mode}"${attrs}>${first ? image + words : words + image}</div>`;
}
function graphicIssues(doc, pageType) {
  const issues = [];
  // an unsupported layout is already refused as element-layout
  for (const s of doc.sections.filter(s => validElements(s, pageType))) for (const node of sectionElements(s, pageType)) {
    const g = headlineGraphic(s, node);
    if (!g) continue;
    const mode = graphicMode(g), words = rtPlain(node.extra ? extraContent(s, node.id).text : s.data[slotFor(s, node.id).keys[0]]).trim();
    if (!hostedImageUrl(g.src)) issues.push({id: 'image-url', text: 'A headline graphic needs a valid HTTPS image URL.', fix: 'Replace or remove the graphic.'});
    if (mode === 'replace' ? !words : g.decorative !== true && !String(g.alt ?? '').trim()) {
      issues.push(mode === 'replace' ? {id: 'headline-words', text: 'A graphic headline needs headline words.', fix: 'Type the words the graphic shows.'}
        : {id: 'image-alt', text: 'A headline graphic needs alternative text.', fix: 'Describe the image or mark it decorative.'});
    }
  }
  return issues;
}
// The page's main heading: the first headline element a visitor can see. This is what the listing reads.
function mainHeadline(doc) {
  for (const s of doc.sections) {
    if (!(s.show.d || s.show.m)) continue;
    const node = sectionElements(s, 'sales').find(n => n.t === 'headline' && (n.extra || s.type === 'hero') && ['d', 'm'].some(v => s.show[v] && elementVisible(n, v)));
    if (node) return rtPlain(node.extra ? extraContent(s, node.id).text : s.data.headline).trim();
  }
  return '';
}
