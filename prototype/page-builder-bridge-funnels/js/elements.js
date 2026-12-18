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
    destination: 'vendor', disclosure: true, checks: (doc, pg) => [...bridgeChecks(doc, pg), ...mediaIssues(doc)],
  }),
});
const pageAllowsSection = (pageType, sectionType) => PAGE_TYPES[pageType]?.sections.includes(sectionType) === true;
const ELEMENTS = Object.freeze({
  smallHeading: Object.freeze({label: 'Small heading', icon: 'text'}),
  headline: Object.freeze({label: 'Headline', icon: 'text'}),
  text: Object.freeze({label: 'Text', icon: 'page'}),
  button: Object.freeze({label: 'Product button', icon: 'right'}),
  price: Object.freeze({label: 'Promotional price', icon: 'tag', pageTypes: Object.freeze(['sales'])}),
  trust: Object.freeze({label: 'Trust line', icon: 'shield', pageTypes: Object.freeze(['sales'])}),
  picture: Object.freeze({label: 'Picture', icon: 'image'}),
  caption: Object.freeze({label: 'Caption', icon: 'text'}),
  bullets: Object.freeze({label: 'Bullet list', icon: 'check'}),
  checkout: Object.freeze({label: 'Checkout', icon: 'cart', protected: true, pageTypes: Object.freeze(['sales'])}),
});
const elementSlot = (id, t, keys = [id], label = '') => Object.freeze({id, t, keys: Object.freeze(keys), label});
const ELEMENT_PRESETS = Object.freeze({1: Object.freeze({
  hero: Object.freeze([
    elementSlot('eyebrow', 'smallHeading'), elementSlot('headline', 'headline'), elementSlot('sub', 'text', ['sub'], 'Subheadline'),
    elementSlot('cta', 'button'), elementSlot('price', 'price'), elementSlot('trust', 'trust'),
    elementSlot('art', 'picture', ['art', 'src', 'alt', 'decorative', 'imageSize', 'imageAlign']),
  ]),
  cta: Object.freeze([elementSlot('heading', 'headline', ['heading'], 'Heading'), elementSlot('sub', 'text', ['sub'], 'Supporting text'), elementSlot('button', 'button')]),
  text: Object.freeze([elementSlot('heading', 'headline', ['heading'], 'Heading'), elementSlot('body', 'text', ['body'], 'Body text')]),
  image: Object.freeze([elementSlot('picture', 'picture', ['style', 'src', 'alt', 'decorative', 'imageSize', 'imageAlign']), elementSlot('caption', 'caption')]),
  bullets: Object.freeze([elementSlot('heading', 'headline', ['heading'], 'Heading'), elementSlot('items', 'bullets')]),
})});
const ELEMENT_VERSION = 1;
const presetSlots = (type, version = ELEMENT_VERSION) => Object.hasOwn(ELEMENT_PRESETS, version) && Object.hasOwn(ELEMENT_PRESETS[version], type)
  ? ELEMENT_PRESETS[version][type] : null;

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

// Accept only supported preset slots and a boolean device visibility pair. Unknown versions,
// duplicate IDs, rows, or unsupported styling are refused when publishing.
function validElements(section, pageType) {
  if (!Object.hasOwn(section, 'els')) return !Object.hasOwn(section, 'elsVersion');
  const version = Object.hasOwn(section, 'elsVersion') ? section.elsVersion : ELEMENT_VERSION;
  if (!Number.isInteger(version)) return false;
  const slots = presetSlots(section.type, version);
  if (!slots || !pageAllowsSection(pageType, section.type) || !Array.isArray(section.els) || section.els.length > slots.length) return false;
  const seen = new Set();
  for (const node of section.els) {
    const slot = node && slots.find(x => x.id === node.id && x.t === node.t);
    if (!slot || seen.has(node.id) || Object.keys(node).some(k => !['id', 't', 'show'].includes(k))) return false;
    const spec = ELEMENTS[node.t];
    if (spec.protected || (spec.pageTypes && !spec.pageTypes.includes(pageType))) return false;
    if (Object.hasOwn(node, 'show') && (!node.show || Object.keys(node.show).length !== 2 ||
        !['d', 'm'].every(k => Object.hasOwn(node.show, k) && typeof node.show[k] === 'boolean'))) return false;
    seen.add(node.id);
  }
  return true;
}
const hasExplicitElements = (s, pageType) => Object.hasOwn(s, 'els') && validElements(s, pageType);
const sectionElements = (s, pageType) => hasExplicitElements(s, pageType) ? s.els : implicitElements(s, pageType);
const elementById = (s, pageType, id) => sectionElements(s, pageType).find(node => node.id === id);
const slotFor = (s, id) => presetSlots(s.type, s.elsVersion ?? ELEMENT_VERSION)?.find(slot => slot.id === id);
const elementLabel = (s, node) => slotFor(s, node.id)?.label || ELEMENTS[node.t].label;
const elementVisible = (node, device) => node?.show?.[device] !== false;
function renderedField(section, pageType, key, device) {
  if (!hasExplicitElements(section, pageType)) return true;
  return section.els.some(node => slotFor(section, node.id)?.keys.includes(key) && elementVisible(node, device));
}
function materializeElements(section, pageType) {
  if (!presetSlots(section.type) || !validElements(section, pageType)) return null;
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
  if (!elementById(section, pageType, id) || !materializeElements(section, pageType)) return false;
  section.els = section.els.filter(node => node.id !== id);
  for (const key of slotFor(section, id).keys) delete section.data[key];
  if (id === 'price') delete section.data.priceSeparator;
  return true;
}
function moveSectionElement(section, pageType, id, dir) {
  const nodes = sectionElements(section, pageType), from = nodes.findIndex(node => node.id === id), to = from + dir;
  if (from < 0 || ![-1, 1].includes(dir) || to < 0 || to >= nodes.length || !materializeElements(section, pageType)) return false;
  [section.els[from], section.els[to]] = [section.els[to], section.els[from]];
  return true;
}
function restoreSectionArrangement(section, pageType) {
  if (!hasExplicitElements(section, pageType)) return false;
  const old = section.els;
  const restored = presetSlots(section.type, section.elsVersion).flatMap(slot => old.filter(node => node.id === slot.id));
  if (restored.every((node, i) => node === old[i])) return false;
  section.els = restored;
  return true;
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
  const ids = s.els.map(node => node.id);
  return id => ids.includes(id) ? markup(id) : '';
}
const renderedElements = (s, x, markup) => sectionElements(s, x.pageType).map(node => markup(node.id)).join('');

function authoredDestination(s, pageType, device) {
  const button = s.type === 'hero' ? 'cta' : s.type === 'cta' ? 'button' : null;
  if (button && renderedField(s, pageType, button, device) && rtPlain(s.data[button]).trim()) return 'button';
  // A collapsed FAQ answer cannot be the only visible vendor destination.
  if (pageType === 'bridge' && s.type === 'faq') return '';
  const hasLink = richFields(s).some(({key, value}) => renderedField(s, pageType, key, device) &&
    rtDoc(value).blocks.some(block => normBlock(block).runs.some(run => run.link === '@checkout' && run.text?.trim())));
  return hasLink ? 'link' : '';
}
function elementIssues(doc, pageType) {
  return doc.sections.filter(s => !validElements(s, pageType)).map(s => ({
    id: 'element-layout', text: 'Unsupported element layout in ' + (SECTIONS[s.type]?.label || 'a section') + '.',
    fix: 'Undo the edit, restore a valid revision, or remove the affected section.',
  }));
}
