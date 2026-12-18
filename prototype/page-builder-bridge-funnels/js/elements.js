'use strict';
/* Version 1 uses a flat list. IDs are stable within their section, alongside the existing data keys. */
const PAGE_TYPES = Object.freeze({
  sales: Object.freeze({
    sections: Object.freeze(['hero', 'text', 'bullets', 'benefits', 'image', 'video', 'testimonials', 'checkout', 'guarantee', 'cta', 'faq']),
    templates: Object.freeze(['classic', 'launch', 'showcase', 'starter']),
    destination: 'checkout', checks: doc => salesPageChecks(doc),
  }),
  bridge: Object.freeze({
    sections: Object.freeze(['hero', 'text', 'bullets', 'benefits', 'image', 'video', 'cta', 'faq', 'bonus']),
    templates: Object.freeze(['review', 'video', 'bonus']),
    destination: 'vendor', disclosure: true, checks: (doc, pg) => [...bridgeChecks(doc, pg), ...mediaIssues(doc, 'bridge')],
  }),
});
const pageAllowsSection = (pageType, sectionType) => PAGE_TYPES[pageType]?.sections.includes(sectionType) === true;
const ELEMENTS = Object.freeze({
  smallHeading: Object.freeze({label: 'Small heading', icon: 'text', profile: 'line'}),
  headline: Object.freeze({label: 'Headline', icon: 'text', profile: 'line'}),
  supporting: Object.freeze({label: 'Supporting text', icon: 'page', profile: 'body'}),
  text: Object.freeze({label: 'Body text', icon: 'page', profile: 'body'}),
  button: Object.freeze({label: 'Product button', icon: 'right', profile: 'line'}),
  price: Object.freeze({label: 'Promotional price', icon: 'tag', profile: 'line', pageTypes: Object.freeze(['sales'])}),
  trust: Object.freeze({label: 'Trust line', icon: 'shield', profile: 'line', pageTypes: Object.freeze(['sales'])}),
  picture: Object.freeze({label: 'Picture', icon: 'image'}),
  caption: Object.freeze({label: 'Caption', icon: 'text', profile: 'line'}),
  bullets: Object.freeze({label: 'Bullet list', icon: 'check'}),
  checkout: Object.freeze({label: 'Checkout', icon: 'cart', protected: true, pageTypes: Object.freeze(['sales'])}),
});
const elementSlot = (id, t, keys = [id], label = '') => Object.freeze({id, t, keys: Object.freeze(keys), label});
const headingSlot = () => elementSlot('heading', 'headline', ['heading', 'headingGraphic'], 'Heading');
const ELEMENT_PRESETS = Object.freeze({1: Object.freeze({
  hero: Object.freeze([
    elementSlot('eyebrow', 'smallHeading'), elementSlot('headline', 'headline', ['headline', 'headlineGraphic']), elementSlot('sub', 'text', ['sub'], 'Subheadline'),
    elementSlot('cta', 'button', ['cta', 'ctaStyle']), elementSlot('price', 'price'), elementSlot('trust', 'trust'),
    elementSlot('art', 'picture', ['art', 'src', 'alt', 'decorative', 'imageSize', 'imageAlign']),
  ]),
  cta: Object.freeze([headingSlot(), elementSlot('sub', 'text', ['sub'], 'Supporting text'), elementSlot('button', 'button', ['button', 'buttonStyle'])]),
  text: Object.freeze([headingSlot(), elementSlot('body', 'text', ['body'], 'Body text')]),
  image: Object.freeze([elementSlot('picture', 'picture', ['style', 'src', 'alt', 'decorative', 'imageSize', 'imageAlign']), elementSlot('caption', 'caption')]),
  bullets: Object.freeze([headingSlot(), elementSlot('items', 'bullets', ['items', 'listStyle'])]),
})});
const ELEMENT_VERSION = 1;
const presetSlots = (type, version = ELEMENT_VERSION) => Object.hasOwn(ELEMENT_PRESETS, version) && Object.hasOwn(ELEMENT_PRESETS[version], type)
  ? ELEMENT_PRESETS[version][type] : null;

const ELEMENT_PLACEMENTS = {
  hero: ['smallHeading', 'headline', 'supporting', 'text', 'bullets', 'button', 'picture', 'caption', 'trust', 'price'],
  text: ['smallHeading', 'headline', 'supporting', 'text', 'bullets', 'button', 'picture', 'caption', 'trust', 'price'],
  cta: ['smallHeading', 'headline', 'supporting', 'text', 'button', 'picture', 'caption', 'trust', 'price'],
  image: ['smallHeading', 'headline', 'supporting', 'text', 'picture', 'caption'],
  bullets: ['smallHeading', 'headline', 'supporting', 'text', 'bullets', 'button'],
};
const EXTRA_CONTENT = 'elements';
const pictureKeys = ['style', 'src', 'alt', 'decorative', 'imageSize', 'imageAlign'];
const extraField = (id, key) => EXTRA_CONTENT + '.' + id + (key ? '.' + key : '');
const extraContent = (s, id) => s.data[EXTRA_CONTENT]?.[id];
const elementKind = (s, node) => !node.extra && node.t === 'text' && node.id === 'sub' ? 'supporting' : node.t;
const allowedElementTypes = (s, pageType) => !pageAllowsSection(pageType, s.type) ? [] :
  (ELEMENT_PLACEMENTS[s.type] || []).filter(t => !ELEMENTS[t].pageTypes || ELEMENTS[t].pageTypes.includes(pageType));
function record(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
const safeElementId = id => typeof id === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id) && !Object.hasOwn(Object.prototype, id);
const authoredText = v => typeof v === 'string' || isRich(v);
function validExtraContent(type, data) {
  if (!record(data)) return false;
  if (type === 'bullets') return Object.keys(data).every(k => k === 'items' || k === 'listStyle') &&
    Array.isArray(data.items) && data.items.every(authoredText) && (!Object.hasOwn(data, 'listStyle') || record(data.listStyle));
  if (type === 'picture') return ['none', 'product', 'gradient', 'hosted'].includes(data.style) &&
    Object.keys(data).every(k => pictureKeys.includes(k) && (k === 'decorative' ? typeof data[k] === 'boolean' : typeof data[k] === 'string'));
  const also = {headline: ['graphic'], button: ['look', 'url']}[type] || [];
  return authoredText(data.text) && Object.keys(data).every(k => k === 'text' || also.includes(k)) &&
    (!Object.hasOwn(data, 'graphic') || validGraphic(data.graphic)) && (!Object.hasOwn(data, 'look') || record(data.look)) &&
    (!Object.hasOwn(data, 'url') || typeof data.url === 'string');
}
function validGraphic(g) {
  return record(g) && g.style === 'hosted' &&
    Object.keys(g).every(k => (k === 'mode' || pictureKeys.includes(k)) && (k === 'decorative' ? typeof g[k] === 'boolean' : typeof g[k] === 'string'));
}

function splitHeroPrice(text) {
  const m = /^(.*?)(\s+·\s+)(\$\d[\d,]*(?:\.\d{2})?)$/.exec(String(text || ''));
  return m && m[1].trim() ? {label: m[1], separator: m[2], price: m[3]} : null;
}
function parsedHeroPrice(section, pageType) {
  if (pageType !== 'sales' || section.type !== 'hero' || Object.hasOwn(section, 'els')) return null;
  const d = section.data;
  return Object.hasOwn(d, 'price') ? {label: d.cta, separator: d.priceSeparator || ' · ', price: d.price} : splitHeroPrice(d.cta);
}
function implicitElements(section, pageType) {
  const slots = presetSlots(section.type);
  if (!slots || !pageAllowsSection(pageType, section.type)) return [];
  return slots.filter(slot => {
    const spec = ELEMENTS[slot.t];
    if (spec.pageTypes && !spec.pageTypes.includes(pageType)) return false;
    return slot.t !== 'price' || !!parsedHeroPrice(section, pageType);
  }).map(({id, t}) => ({id, t}));
}

// Preset slots keep their original fields. Added elements carry independent authored content by ID.
function validElements(section, pageType) {
  const data = section.data[EXTRA_CONTENT];
  if (!Object.hasOwn(section, 'els')) return !Object.hasOwn(section, 'elsVersion') && data === undefined;
  const version = Object.hasOwn(section, 'elsVersion') ? section.elsVersion : ELEMENT_VERSION;
  if (!Number.isInteger(version)) return false;
  const slots = presetSlots(section.type, version);
  if (!slots || !pageAllowsSection(pageType, section.type) || !Array.isArray(section.els) || (data !== undefined && !record(data))) return false;
  const seen = new Set(), extra = new Set(), allowed = allowedElementTypes(section, pageType);
  for (const node of section.els) {
    if (!record(node) || !safeElementId(node.id) || seen.has(node.id) ||
        Object.keys(node).some(k => !['id', 't', 'show', 'extra'].includes(k)) || !Object.hasOwn(ELEMENTS, node.t)) return false;
    const spec = ELEMENTS[node.t];
    if (spec.protected || (spec.pageTypes && !spec.pageTypes.includes(pageType))) return false;
    if (Object.hasOwn(node, 'extra')) {
      if (node.extra !== true || !allowed.includes(node.t) || !data || !Object.hasOwn(data, node.id) || !validExtraContent(node.t, data[node.id])) return false;
      if (pageType !== 'sales' && node.t === 'button' && Object.hasOwn(data[node.id], 'url')) return false;   // vendor destinations only
      extra.add(node.id);
    } else if (!slots.some(slot => slot.id === node.id && slot.t === node.t)) return false;
    if (Object.hasOwn(node, 'show') && (!node.show || Object.keys(node.show).length !== 2 ||
        !['d', 'm'].every(k => Object.hasOwn(node.show, k) && typeof node.show[k] === 'boolean'))) return false;
    seen.add(node.id);
  }
  return Object.keys(data || {}).every(id => extra.has(id));
}
const hasExplicitElements = (s, pageType) => Object.hasOwn(s, 'els') && validElements(s, pageType);
const sectionElements = (s, pageType) => hasExplicitElements(s, pageType) ? s.els : implicitElements(s, pageType);
const elementById = (s, pageType, id) => sectionElements(s, pageType).find(node => node.id === id);
const slotFor = (s, id) => presetSlots(s.type, s.elsVersion ?? ELEMENT_VERSION)?.find(slot => slot.id === id);
const isLinkButton = (s, node) => !!node?.extra && node.t === 'button' && Object.hasOwn(extraContent(s, node.id) || {}, 'url');
const elementLabel = (s, node) => isLinkButton(s, node) ? 'Link button' : (!node.extra && slotFor(s, node.id)?.label) || ELEMENTS[node.t].label;
const elementVisible = (node, device) => node?.show?.[device] !== false;
function renderedField(section, pageType, key, device) {
  if (!hasExplicitElements(section, pageType)) return true;
  return section.els.some(node => (node.extra ? key.startsWith(extraField(node.id) + '.') : slotFor(section, node.id)?.keys.includes(key)) && layoutElementVisible(section, pageType, node, device));
}
function materializeElements(section, pageType) {
  if (!presetSlots(section.type) || !validElements(section, pageType) || !validRows(section, pageType)) return null;
  if (hasExplicitElements(section, pageType)) return section.els;
  const price = parsedHeroPrice(section, pageType);
  section.els = implicitElements(section, pageType);
  section.elsVersion = ELEMENT_VERSION;
  if (price) {
    section.data.cta = price.label;
    section.data.price = price.price;
    if (price.separator !== ' · ') section.data.priceSeparator = price.separator;
  }
  return section.els;
}
function removeSectionElement(section, pageType, id) {
  const node = elementById(section, pageType, id);
  if (!node || !materializeElements(section, pageType)) return false;
  section.els = section.els.filter(node => node.id !== id);
  forgetLayoutElement(section, id);
  deleteElementContent(section, node);
  return true;
}
function deleteElementContent(section, node) {
  if (node.extra) {
    const data = section.data[EXTRA_CONTENT];
    delete data[node.id];
    if (!Object.keys(data).length) delete section.data[EXTRA_CONTENT];
    return;
  }
  for (const key of slotFor(section, node.id).keys) delete section.data[key];
  if (node.id === 'price') delete section.data.priceSeparator;
}
function moveSectionElement(section, pageType, id, dir) {
  const nodes = sectionElements(section, pageType), siblings = elementSiblings(section, pageType, id);
  const from = nodes.findIndex(node => node.id === id);
  const next = siblings[siblings.findIndex(node => node.id === id) + dir];
  const to = nodes.findIndex(node => node.id === next?.id);
  return [-1, 1].includes(dir) && reorderSectionElement(section, pageType, from, to);
}
function elementSiblings(s, pageType, id) {
  const nodes = sectionElements(s, pageType), a = rowLayout(s, pageType);
  return a ? nodes.filter(node => columnIdFor(a, node.id) === columnIdFor(a, id)) : nodes;
}
function reorderSectionElement(section, pageType, from, to) {
  const nodes = sectionElements(section, pageType);
  if (![from, to].every(i => Number.isInteger(i) && i >= 0 && i < nodes.length) || from === to || !materializeElements(section, pageType)) return false;
  const [node] = section.els.splice(from, 1);
  section.els.splice(to, 0, node);
  return true;
}
function restoreSectionArrangement(section, pageType) {
  if (!hasExplicitElements(section, pageType)) return false;
  const old = section.els;
  const originals = presetSlots(section.type, section.elsVersion).flatMap(slot => old.filter(node => !node.extra && node.id === slot.id));
  const restored = old.map(node => node.extra ? node : originals.shift());
  if (restored.every((node, i) => node === old[i])) return false;
  section.els = restored;
  return true;
}

function defaultElementContent(t, p) {
  if (t === 'picture') return {style: 'product', alt: p.name + ' product art'};
  if (t === 'bullets') return {items: ['[Write a bullet point]']};
  return {text: ({
    smallHeading: '[Write a small heading]', headline: '[Write a headline]', supporting: '[Write supporting text]',
    text: '[Write a paragraph]', button: 'View ' + p.name, caption: '[Write a caption]',
    trust: '[Write a verified trust line]', price: '[Write promotional price text]',
  })[t]};
}
function savedElementContent(section, node) {
  if (node.extra) return clone(extraContent(section, node.id));
  const d = section.data, key = slotFor(section, node.id).keys[0];
  if (node.t === 'picture') {
    const data = {style: imageMode(section) || 'none'};
    for (const k of pictureKeys.slice(1)) if (Object.hasOwn(d, k)) data[k] = d[k];
    return clone(data);
  }
  if (node.t === 'bullets') return clone({items: d.items || [], listStyle: d.listStyle});
  const price = parsedHeroPrice(section, 'sales');
  const data = {text: (node.id === 'cta' ? price?.label : node.id === 'price' ? price?.price : undefined) ??
    d[key] ?? (node.t === 'trust' ? trustLineFor(productTerms(curPage().draft.product)) : '')};
  if (node.t === 'headline' && d[key + 'Graphic']) data.graphic = d[key + 'Graphic'];
  if (node.t === 'button' && d[key + 'Style']) data.look = d[key + 'Style'];
  return clone(data);
}
function storeExtraElement(s, node, value, index, replace = false) {
  (s.data[EXTRA_CONTENT] ||= {})[node.id] = value;
  s.els.splice(index, replace ? 1 : 0, node);
  return node;
}
const newElementId = () => 'e-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
function insertExtraElement(s, pageType, type, value, anchor, before, source = null) {
  const nodes = sectionElements(s, pageType);
  const at = anchor == null ? nodes.length : nodes.findIndex(n => n.id === anchor);
  if (at < 0 || !allowedElementTypes(s, pageType).includes(type) || !validExtraContent(type, value) || !materializeElements(s, pageType)) return null;
  let id;
  do { id = newElementId(); } while (elementById(s, pageType, id));
  const node = {id, t: type, extra: true, ...(source?.show ? {show: clone(source.show)} : {})};
  const inserted = storeExtraElement(s, node, value, at + (anchor != null && !before ? 1 : 0));
  if (s.arrangement && anchor != null) s.arrangement.places[id] = columnIdFor(s.arrangement, anchor);
  return inserted;
}
function duplicateSectionElement(s, pageType, id) {
  const node = elementById(s, pageType, id);
  const copy = node && insertExtraElement(s, pageType, elementKind(s, node), savedElementContent(s, node), id, false, node);
  if (copy) copyElementLayout(s, id, copy.id);
  return copy;
}
function refreshCopiedElementIds(section) {
  for (const node of section.els || []) {
    if (!node.extra) continue;
    const data = section.data[EXTRA_CONTENT];
    const next = newElementId();
    data[next] = data[node.id];
    delete data[node.id];
    copyElementLayout(section, node.id, next);
    forgetLayoutElement(section, node.id);
    node.id = next;
  }
}
function elementMoveAllowed(source, target, pageType, node) {
  return source !== target && validElements(source, pageType) && validElements(target, pageType) &&
    validRows(source, pageType) && validRows(target, pageType) &&
    allowedElementTypes(target, pageType).includes(elementKind(source, node)) && !elementById(target, pageType, node.id) &&
    ['d', 'm'].every(device => !source.show[device] || !layoutElementVisible(source, pageType, node, device) ||
      (target.show[device] && layoutElementVisible(target, pageType, node, device)));
}
function transferSectionElement(source, target, pageType, id) {
  const node = elementById(source, pageType, id);
  if (!node || !elementMoveAllowed(source, target, pageType, node)) return null;
  const data = savedElementContent(source, node);
  const appearance = source.arrangement?.items?.[id];
  const show = {d: source.show.d && layoutElementVisible(source, pageType, node, 'd'), m: source.show.m && layoutElementVisible(source, pageType, node, 'm')};
  const moved = {id, t: elementKind(source, node), extra: true, ...(!show.d || !show.m || node.show ? {show} : {})};
  if (!validExtraContent(moved.t, data)) return null;
  if (appearance && !target.arrangement) {
    if (!addLayoutRow(target, pageType, 'full')) return null;
  } else if (!materializeElements(target, pageType)) return null;
  removeSectionElement(source, pageType, id);
  if (appearance && target.arrangement) (target.arrangement.items ||= {})[id] = appearance;
  return storeExtraElement(target, moved, data, target.els.length);
}
function replacementFor(s, node, type, p) {
  const oldType = elementKind(s, node), from = ELEMENTS[oldType], to = ELEMENTS[type];
  const old = savedElementContent(s, node);
  if (from.profile && to.profile) {
    const text = old.text, doc = rtDoc(text);
    if (to.profile === 'body' && oldType === 'button') {
      const line = rtLineDoc(text);
      const link = Object.hasOwn(old, 'url') ? safeHref(old.url) : '@checkout';
      if (link) for (const block of line.blocks) for (const run of block.runs) run.link = link;
      return {data: {text: line}};
    }
    if (from.profile === 'body' && to.profile === 'line') {
      const warning = doc.blocks.length > 1 || doc.blocks.some(b => b.t !== 'p' || b.runs.some(r => r.br || r.link));
      return {data: {text: rtLineCompact(rtLineDoc(text))}, warning: warning ? 'Paragraphs, lists and links will become one line of text.' : ''};
    }
    return {data: {text}, warning: oldType === 'button' ? 'The button destination and style will be removed.' : old.graphic ? 'The headline graphic will be removed.' : ''};
  }
  const data = defaultElementContent(type, p);
  if (oldType === 'picture' && to.profile && old.alt) data.text = old.alt;
  return {data, warning: 'Replacing this element will discard its incompatible content.'};
}
function replaceSectionElement(s, pageType, id, type, p, confirmed = false) {
  const nodes = sectionElements(s, pageType), at = nodes.findIndex(node => node.id === id), node = nodes[at];
  if (!node || !allowedElementTypes(s, pageType).includes(type) || type === elementKind(s, node) || !validElements(s, pageType)) return {};
  const {data, warning} = replacementFor(s, node, type, p);
  if (warning && !confirmed) return {warning};
  if (!validExtraContent(type, data) || !materializeElements(s, pageType)) return {};
  deleteElementContent(s, node);
  return {node: storeExtraElement(s, {id, t: type, extra: true, ...(node.show ? {show: clone(node.show)} : {})}, data, at, true)};
}

function elementAttrs(s, x, id) {
  if (!x.edit && !hasExplicitElements(s, x.pageType)) return '';
  const node = elementById(s, x.pageType, id);
  if (!node) return '';
  const hidden = ['d', 'm'].filter(device => !elementVisible(node, device)).join(' ');
  return (x.edit ? ` data-element="${esc(id)}"` : '') + (hidden ? ` data-element-hidden="${hidden}"` : '');
}
function elementMarkup(s, x, parts) {
  const markup = id => parts[id]?.(elementAttrs(s, x, id)) || '';
  if (!hasExplicitElements(s, x.pageType)) return markup;
  return id => {
    const node = elementById(s, x.pageType, id);
    return !node ? '' : node.extra ? renderExtraElement(s, x, node) : markup(id);
  };
}
const renderedElements = (s, x, markup) => sectionElements(s, x.pageType).map(node => markup(node.id)).join('');

function authoredDestination(s, pageType, device) {
  if (!validElements(s, pageType) || !validRows(s, pageType)) return '';
  const visible = sectionElements(s, pageType).filter(node => node.extra && layoutElementVisible(s, pageType, node, device));
  if (visible.some(node => node.t === 'button' && !isLinkButton(s, node) && rtPlain(extraContent(s, node.id).text).trim())) return 'button';
  const button = s.type === 'hero' ? 'cta' : s.type === 'cta' ? 'button' : null;
  if (button && renderedField(s, pageType, button, device) && rtPlain(s.data[button]).trim()) return 'button';
  // A collapsed FAQ answer cannot be the only visible vendor destination.
  if (pageType === 'bridge' && s.type === 'faq') return '';
  const allRich = [...richFields(s), ...visible.filter(node => ELEMENTS[node.t].profile === 'body')
    .map(node => ({key: extraField(node.id, 'text'), value: extraContent(s, node.id).text}))];
  const hasLink = allRich.some(({key, value}) => renderedField(s, pageType, key, device) &&
    rtDoc(value).blocks.some(block => normBlock(block).runs.some(run => run.link === '@checkout' && run.text?.trim())));
  return hasLink ? 'link' : '';
}
function elementIssues(doc, pageType) {
  const seen = new Set(), issues = [];
  for (const s of doc.sections) {
    const valid = validElements(s, pageType);
    const ids = valid ? (s.els || []).filter(node => node.extra && node.id.startsWith('e-')).map(node => node.id) : [];
    if (!valid || !validRows(s, pageType) || ids.some(id => seen.has(id))) issues.push({
      id: 'element-layout', text: 'Unsupported element layout in ' + (SECTIONS[s.type]?.label || 'a section') + '.',
      fix: 'Undo the edit, restore a valid revision, or remove the affected section.',
    });
    ids.forEach(id => seen.add(id));
  }
  return issues;
}
