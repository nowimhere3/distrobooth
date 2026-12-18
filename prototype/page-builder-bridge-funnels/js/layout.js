'use strict';

// Columns reference the existing element order and never own authored content.
const ROW_LIMIT = 12;
const ROW_RATIOS = Object.freeze({
  full: ['Full width', [1]], equal: ['50 / 50', [1, 1]], wide: ['60 / 40', [3, 2]],
  wideReverse: ['40 / 60', [2, 3]], split: ['70 / 30', [7, 3]], splitReverse: ['30 / 70', [3, 7]],
  thirds: ['Three equal columns', [1, 1, 1]],
});
const H_ALIGN = ['left', 'center', 'right'];
const V_ALIGN = ['top', 'middle', 'bottom'];
const PICTURE_ORDER = ['normal', 'reverse', 'picture', 'text'];
const integerBetween = (min, max) => v => Number.isInteger(v) && v >= min && v <= max;
const inOptions = options => v => options.includes(v);
const pixels = integerBetween(0, 64);
const CARD_RULES = {
  mode: inOptions(['full', 'center']), bg: validHex, borderColor: validHex,
  border: integerBetween(0, 8), radius: pixels, pad: pixels, space: pixels,
};
const PHONE_RULES = {align: inOptions(H_ALIGN), gap: pixels, hidden: v => typeof v === 'boolean'};
const COL_RULES = {
  id: safeElementId, weight: integerBetween(1, 10), align: inOptions(H_ALIGN), vertical: inOptions(V_ALIGN),
  keep: v => typeof v === 'boolean', card: v => layoutOptions(v, CARD_RULES), phone: v => layoutOptions(v, PHONE_RULES),
};
const ROW_RULES = {
  columns: v => Array.isArray(v) && v.length >= 1 && v.length <= 3 && Array.from(v).every(c =>
    layoutOptions(c, COL_RULES) && Object.hasOwn(c, 'id') && Object.hasOwn(c, 'weight')),
  gap: pixels, divider: integerBetween(0, 8), dividerColor: validHex, phoneOrder: inOptions(PICTURE_ORDER),
  phone: v => layoutOptions(v, PHONE_RULES), card: v => layoutOptions(v, CARD_RULES),
};
function layoutOptions(value, rules) {
  return record(value) && Object.entries(value).every(([key, val]) => Object.hasOwn(rules, key) && rules[key](val));
}
const supportsRows = (s, type) => !!presetSlots(s.type) && pageAllowsSection(type, s.type);
function validRows(s, type) {
  if (!Object.hasOwn(s, 'arrangement')) return true;
  const a = s.arrangement;
  if (!supportsRows(s, type) || !hasExplicitElements(s, type) || !layoutOptions(a, {
    rows: v => Array.isArray(v) && v.length >= 1 && v.length <= ROW_LIMIT &&
      Array.from(v).every(row => layoutOptions(row, ROW_RULES) && Object.hasOwn(row, 'columns')),
    places: record, card: v => layoutOptions(v, CARD_RULES), gap: pixels,
    items: v => record(v) && Object.values(v).every(item => layoutOptions(item, {
      align: inOptions(H_ALIGN), phone: v => layoutOptions(v, {align: inOptions(H_ALIGN)}), card: v => layoutOptions(v, CARD_RULES),
    })),
  }) || !Object.hasOwn(a, 'rows') || !Object.hasOwn(a, 'places')) return false;
  const ids = a.rows.flatMap(row => row.columns.map(col => col.id));
  const elements = new Set(s.els.map(node => node.id)), columns = new Set(ids);
  return ids.length === columns.size && Object.entries(a.places).every(([id, col]) => elements.has(id) && columns.has(col)) &&
    Object.keys(a.items || {}).every(id => elements.has(id));
}
const rowLayout = (s, type) => validRows(s, type) ? s.arrangement : undefined;
const columnIdFor = (layout, id) => Object.hasOwn(layout.places, id) ? layout.places[id] : layout.rows[0].columns[0].id;
function columnFor(layout, id) {
  const columnId = columnIdFor(layout, id);
  for (const row of layout.rows) {
    const column = row.columns.find(col => col.id === columnId);
    if (column) return {row, column};
  }
}
function layoutElementVisible(s, type, node, device) {
  if (!elementVisible(node, device)) return false;
  const a = rowLayout(s, type);
  if (!a || device !== 'm') return true;
  const {row, column} = columnFor(a, node.id);
  return !row.phone?.hidden && !column.phone?.hidden;
}
const columnPreset = key => ROW_RATIOS[key][1].map(weight => ({id: newElementId(), weight}));
function addLayoutRow(s, type, preset) {
  if (!Object.hasOwn(ROW_RATIOS, preset) || !supportsRows(s, type) || !validRows(s, type) ||
      (s.arrangement?.rows.length || 0) >= ROW_LIMIT || !materializeElements(s, type)) return false;
  const columns = columnPreset(preset);
  if (s.arrangement) {
    s.arrangement.rows.push({columns});
  } else {
    const places = {};
    if (s.type === 'hero' && columns.length > 1) {
      for (const node of s.els) if (node.t === 'picture') places[node.id] = columns[1].id;
    }
    s.arrangement = {rows: [{columns}], places};
  }
  return true;
}
function changeRowPreset(a, row, preset) {
  if (!Object.hasOwn(ROW_RATIOS, preset)) return false;
  const weights = ROW_RATIOS[preset][1], prior = row.columns;
  const columns = columnPreset(preset).map((col, i) => prior[i] ? {...prior[i], weight: weights[i]} : col);
  for (const [id, col] of Object.entries(a.places)) {
    if (prior.some(v => v.id === col) && !columns.some(v => v.id === col)) a.places[id] = columns[0].id;
  }
  row.columns = columns;
  return true;
}
function changeLayoutRows(s, i, action) {
  const a = s.arrangement, row = a.rows[i];
  if (!row) return false;
  const next = i + (action === 'up' ? -1 : 1);
  if (action !== 'remove' && !a.rows[next]) return false;
  // Preserve implicit first-column assignments across a row move or deletion.
  for (const node of s.els) a.places[node.id] = columnIdFor(a, node.id);
  a.rows.splice(i, 1);
  if (action !== 'remove') {
    a.rows.splice(next, 0, row);
  } else if (!a.rows.length) {
    delete s.arrangement;
  } else {
    const removed = new Set(row.columns.map(col => col.id));
    for (const id of Object.keys(a.places)) if (removed.has(a.places[id])) delete a.places[id];
  }
  return true;
}
function forgetLayoutElement(s, id) {
  if (!s.arrangement) return;
  delete s.arrangement.places[id];
  if (s.arrangement.items) delete s.arrangement.items[id];
}
function copyElementLayout(s, from, to) {
  if (!s.arrangement) return;
  s.arrangement.places[to] = columnIdFor(s.arrangement, from);
  if (Object.hasOwn(s.arrangement.items || {}, from)) s.arrangement.items[to] = clone(s.arrangement.items[from]);
}
function elementColumnLabel(s, a, id) {
  const {row, column} = columnFor(a, id);
  return 'R' + (a.rows.indexOf(row) + 1) + ' C' + (row.columns.indexOf(column) + 1);
}

function cardAttributes(card, baseClass) {
  if (!card?.mode) return `class="${baseClass}"`;
  const vars = ['--row-card-bg:' + (card.bg || 'var(--sec-bg, transparent)'),
    '--row-card-border-color:' + (card.borderColor || 'var(--sp-line, currentColor)')];
  for (const [key, fallback] of Object.entries({border: 1, radius: 16, pad: 16, space: 0})) vars.push(`--row-card-${key}:${card[key] ?? fallback}px`);
  const tone = card.bg ? ' sp-tone-' + (isDark(card.bg) ? 'dark' : 'light') : '';
  return `class="${baseClass}${tone} sp-layout-card sp-layout-card-${card.mode}" style="${vars.join(';')}"`;
}
function layoutPicturePresent(s, node) {
  const data = node.extra ? extraContent(s, node.id) : s.data;
  const picture = node.extra ? {type: 'image', data} : s;
  return usesHostedImage(picture) ? !!hostedImageUrl(data.src) : node.extra || s.type === 'image'
    ? imageMode(picture) !== 'none' : imageMode(picture) === 'product';
}
function renderLayout(s, x, markup) {
  const a = rowLayout(s, x.pageType);
  const content = s.els.map(node => ({node, html: markup(node.id), id: columnIdFor(a, node.id)}));
  const rows = a.rows.map(row => {
    const cols = row.columns.map((col, index) => {
      const elements = content.filter(item => item.id === col.id && item.html);
      const used = device => col.keep || elements.some(({node}) => elementVisible(node, device) &&
        (node.t !== 'picture' || layoutPicturePresent(s, node)));
      const phone = !col.phone?.hidden && used('m'), desktop = used('d');
      const picture = elements.some(({node}) => node.t === 'picture' && elementVisible(node, 'm') && layoutPicturePresent(s, node));
      const order = ({reverse: -index, picture: picture ? -1 : 0, text: picture ? 1 : 0})[row.phoneOrder] || 0;
      const style = `--row-weight:${col.weight};--row-order:${order};--col-gap-m:${col.phone?.gap ?? 14}px`;
      const items = elements.map(({node, html}) => {
        const ap = a.items?.[node.id];
        const align = ap?.align || col.align || '';
        const mobile = ap?.phone?.align || col.phone?.align || row.phone?.align || align;
        const hidden = ['d', 'm'].filter(device => !elementVisible(node, device)).join(' ');
        return `<div class="sp-layout-item" data-align="${align}" data-align-m="${mobile}"${hidden ? ` data-element-hidden="${hidden}"` : ''}><div ${cardAttributes(ap?.card, 'sp-layout-item-body')}>${html}</div></div>`;
      }).join('');
      const html = `<div class="sp-layout-col${desktop ? '' : ' layout-empty-d'}${phone ? '' : ' layout-empty-m'}" data-vertical="${col.vertical || 'top'}" style="${style}"><div ${cardAttributes(col.card, 'sp-layout-col-body')}>${items}</div></div>`;
      return {html, desktop, phone};
    });
    const flags = (cols.some(col => col.desktop) ? '' : ' layout-empty-d') +
      (!row.phone?.hidden && cols.some(col => col.phone) ? '' : ' layout-empty-m');
    const vars = `--row-gap:${row.gap ?? 24}px;--row-gap-m:${row.phone?.gap ?? 16}px;--row-divider:${row.divider || 0}px;--row-line:${row.dividerColor || 'currentColor'}`;
    return `<div class="sp-layout-row${flags}" style="${vars}"><div ${cardAttributes(row.card, 'sp-layout-row-body')}>${cols.map(col => col.html).join('')}</div></div>`;
  });
  return `<div class="sp-w sp-layout" style="--layout-gap:${a.gap ?? 24}px"><div ${cardAttributes(a.card, 'sp-layout-body')}>${rows.join('')}</div></div>`;
}
