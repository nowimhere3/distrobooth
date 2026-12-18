'use strict';

const layoutLabels = values => values.map(key => [key, key[0].toUpperCase() + key.slice(1)]);
const layoutChoices = (text, path, value, options) =>
  `<label class="fld"><span>${esc(text)}</span><select data-on="st-arrangement" data-k="${esc(path)}">${options.map(([v, label]) =>
    `<option value="${esc(v)}"${String(value ?? '') === String(v) ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>`;
const layoutNumber = (label, path, value, max = 64, min = 0) =>
  `<label class="fld"><span>${label}</span><input type="number" min="${min}" max="${max}" step="1" value="${value}" data-on="st-arrangement" data-k="${esc(path)}"></label>`;
const layoutToggle = (label, path, value) =>
  `<label class="layout-check"><input type="checkbox" data-on="st-arrangement" data-k="${esc(path)}"${value ? ' checked' : ''}> ${label}</label>`;
function layoutDetails(s, key, title, html) {
  const id = s.id + ':' + key;
  const open = $$('.st-right details[data-layout]').some(el => el.open && el.dataset.layout === id);
  return `<details class="st-layout-detail" data-layout="${esc(id)}"${open ? ' open' : ''}><summary>${esc(title)}</summary>${html}</details>`;
}
const layoutPaintButton = (label, path, value) =>
  `<button type="button" class="b-soft b-sm st-layout-paint" data-act="st-color-pick" data-k="arrangement:${esc(path)}">${value ? `<i style="background:${value}" aria-hidden="true"></i>` : ''}${label}</button>`;
function layoutCardControls(s, path, style = {}) {
  const card = k => path + '.card.' + k;
  return layoutDetails(s, path + '.card', 'Card appearance',
    layoutChoices('Card', card('mode'), style.mode, [['', 'None'], ['full', 'Full width'], ['center', 'Centered']]) +
    (style.mode ? `<div class="st-layout-fields">${layoutPaintButton('Background color', card('bg'), style.bg)}
      ${layoutPaintButton('Border color', card('borderColor'), style.borderColor)}
      ${layoutNumber('Border (px)', card('border'), style.border ?? 1, 8)}
      ${layoutNumber('Corner radius (px)', card('radius'), style.radius ?? 16)}
      ${layoutNumber('Padding (px)', card('pad'), style.pad ?? 16)}
      ${layoutNumber('Outer spacing (px)', card('space'), style.space ?? 0)}</div>` : ''));
}
function layoutInspector(s) {
  const type = curPage().type, a = rowLayout(s, type);
  if (!validRows(s, type) || !validElements(s, type)) return '<p class="fine">Restore a valid draft before editing this layout.</p>';
  const presets = Object.entries(ROW_RATIOS).map(([key, [label]]) =>
    btn('st-row-add', esc(label), 'b-soft b-sm', key)).join('');
  if (!a) return `<p class="fine">Choose a row layout for this section.</p><div class="st-layout-presets">${presets}</div>`;
  const rows = a.rows.map((row, i) => {
    const path = 'root.rows.' + i;
    const choices = Object.entries(ROW_RATIOS).map(([key, [label]]) => [key, label]);
    const cols = row.columns.map((col, j) => {
      const c = path + '.columns.' + j;
      const names = s.els.filter(node => columnIdFor(a, node.id) === col.id).map(node => elementLabel(s, node));
      return layoutDetails(s, c, 'Column ' + (j + 1), `
        <p class="fine">${esc(names.join(', ') || 'Empty column')}</p>
        <div class="st-layout-fields">
        ${layoutNumber('Relative width', c + '.weight', col.weight, 10, 1)}
        ${layoutChoices('Horizontal alignment', c + '.align', col.align, [['', 'Inherit'], ...layoutLabels(H_ALIGN)])}
        ${layoutChoices('Vertical alignment', c + '.vertical', col.vertical || 'top', layoutLabels(V_ALIGN))}
        ${layoutToggle('Keep when empty', c + '.keep', col.keep)}</div>
        ${layoutDetails(s, c + '.phone', 'Phone overrides',
          layoutChoices('Phone alignment', c + '.phone.align', col.phone?.align, [['', 'Inherit'], ...layoutLabels(H_ALIGN)]) +
          layoutNumber('Phone item gap (px)', c + '.phone.gap', col.phone?.gap ?? 14) +
          layoutToggle('Hide column on phone', c + '.phone.hidden', col.phone?.hidden))}
        ${layoutCardControls(s, c, col.card)}`);
    }).join('');
    return layoutDetails(s, path, 'Row ' + (i + 1) + ' · ' + row.columns.length + (row.columns.length === 1 ? ' column' : ' columns'), `
      <div class="st-layout-presets">
      ${btn('st-row-change', 'Up', 'b-ghost b-sm', i + ':up', i === 0 ? 'disabled' : '')}
      ${btn('st-row-change', 'Down', 'b-ghost b-sm', i === a.rows.length - 1 ? 'disabled' : '')}
      ${btn('st-row-change', 'Remove row', 'b-ghost b-sm', i + ':remove')}</div>
      <p class="fine">Removing a row moves its elements to the first column. Removing the last row restores the standard section layout.</p>
      ${layoutChoices('Column preset', path + '.preset', '', [['', 'Choose a preset'], ...choices])}
      ${cols}
      ${layoutDetails(s, path + '.spacing', 'Spacing and divider', `<div class="st-layout-fields">
        ${layoutNumber('Column gap (px)', path + '.gap', row.gap ?? 24)}
        ${layoutNumber('Divider (px)', path + '.divider', row.divider ?? 0, 8)}
        ${layoutPaintButton('Divider color', path + '.dividerColor', row.dividerColor)}</div>`)}
      ${layoutDetails(s, path + '.phone', 'Phone layout',
        layoutChoices('Stacking order', path + '.phoneOrder', row.phoneOrder || 'normal',
          [['normal', 'As shown'], ['reverse', 'Reverse'], ['picture', 'Picture columns first'], ['text', 'Text columns first']]) +
        layoutChoices('Phone alignment', path + '.phone.align', row.phone?.align, [['', 'Inherit'], ...layoutLabels(H_ALIGN)]) +
        layoutNumber('Phone column gap (px)', path + '.phone.gap', row.phone?.gap ?? 16) +
        layoutToggle('Hide row on phone', path + '.phone.hidden', row.phone?.hidden))}
      ${layoutCardControls(s, path, row.card)}`);
  }).join('');
  return `${rows}${a.rows.length < ROW_LIMIT ? `<p class="fine">Add a row</p><div class="st-layout-presets">${presets}</div>` : ''}
    ${layoutNumber('Row gap (px)', 'root.gap', a.gap ?? 24)}${layoutCardControls(s, 'root', a.card)}`;
}
function layoutElementInspector(s, node) {
  const a = s.arrangement, path = 'item.' + node.id, style = a.items?.[node.id];
  const options = a.rows.flatMap((row, i) => row.columns.map((col, j) => [col.id, `Row ${i + 1}, column ${j + 1}`]));
  return layoutDetails(s, path, 'Element layout',
    layoutChoices('Move to column', 'place.' + node.id, columnIdFor(a, node.id), options) +
    `<div class="checks">${toggle('st-layout-visibility', elementVisible(node, 'd'), 'Desktop', 'd')}${toggle('st-layout-visibility', elementVisible(node, 'm'), 'Phone', 'm')}</div>` +
    layoutChoices('Alignment', path + '.align', style?.align, [['', 'Inherit'], ...layoutLabels(H_ALIGN)]) +
    layoutChoices('Phone alignment', path + '.phone.align', style?.phone?.align, [['', 'Inherit'], ...layoutLabels(H_ALIGN)]) +
    layoutCardControls(s, path, style?.card));
}
function layoutField(s, path) {
  const a = s.arrangement, [scope, token, ...rest] = path.split('.');
  const target = (holder, keys, rules) => {
    const [key, ...tail] = keys;
    if (key === 'phone' && tail.length === 1 && Object.hasOwn(PHONE_RULES, tail[0])) return {holder, group: 'phone', key: tail[0], rule: PHONE_RULES[tail[0]]};
    if (key === 'card' && tail.length === 1 && Object.hasOwn(CARD_RULES, tail[0])) return {holder, group: 'card', key: tail[0], rule: CARD_RULES[tail[0]]};
    if (!tail.length && Object.hasOwn(rules, key)) return {holder, key, rule: rules[key]};
  };
  if (scope === 'place' && !rest.length && s.els.some(node => node.id === token)) {
    return {holder: () => a.places, key: token, rule: v => a.rows.some(r => r.columns.some(col => col.id === v))};
  }
  if (scope === 'item' && s.els.some(node => node.id === token)) {
    return target(create => create ? ((a.items ||= {})[token] ||= {}) : a.items?.[token], rest, {align: inOptions(H_ALIGN)});
  }
  if (scope !== 'root') return;
  if (token !== 'rows') return target(() => a, [token, ...rest], {gap: pixels});
  const [i, kind, col, ...sub] = rest, row = /^\d+$/.test(i) && a.rows[Number(i)];
  if (!row) return;
  if (kind === 'preset' && col === undefined) return {preset: row};
  if (kind === 'columns') {
    const column = /^\d+$/.test(col) && row.columns[Number(col)];
    return column && target(() => column, sub, {weight: COL_RULES.weight, align: COL_RULES.align, vertical: COL_RULES.vertical, keep: COL_RULES.keep});
  }
  return target(() => row, [kind, ...rest.slice(2)], {gap: pixels, divider: ROW_RULES.divider, dividerColor: validHex, phoneOrder: ROW_RULES.phoneOrder});
}
function setLayoutField(field, value) {
  if (!field?.rule || (value !== '' && !field.rule(value))) return false;
  if (value === '' && !['mode', 'align', 'bg', 'borderColor', 'dividerColor'].includes(field.key)) return false;
  const holder = field.holder(value !== '');
  if (!holder) return false;
  const group = field.group ? value === '' ? holder[field.group] : (holder[field.group] ||= {}) : holder;
  if (!group) return false;
  if (value === '') delete group[field.key]; else group[field.key] = value;
  return true;
}
function layoutColorTarget(kind, pg, section, contrast) {
  const path = kind.slice('arrangement:'.length);
  const field = () => rowLayout(section(), pg.type) && layoutField(section(), path);
  const f = section() && field(), titles = {bg: 'Card background', borderColor: 'Card border', dividerColor: 'Divider color'};
  if (!f || !Object.hasOwn(titles, f.key)) return null;
  const holder = f.holder(), value = (f.group ? holder?.[f.group] : holder)?.[f.key];
  return {
    set: v => setLayoutField(field(), v || ''),
    ui: {title: titles[f.key], value: value || '', inherit: {label: 'Default'},
      presets: BRANDS.map(c => ({value: c, label: c, css: c})), contrast: f.key === 'bg' ? contrast : undefined},
  };
}
function editableLayoutSection() {
  const pg = curPage(), s = pg && SEL();
  return s && canEditPage(studioActor(), pg) && supportsRows(s, pg.type) && validRows(s, pg.type) ? s : null;
}
ACT['st-row-add'] = el => {
  const s = editableLayoutSection();
  if (s && addLayoutRow(s, curPage().type, el.dataset.v)) { saveStudio(); studioRefresh(); }
};
ACT['st-row-change'] = el => {
  const s = editableLayoutSection(), [i, action] = el.dataset.v.split(':');
  if (!s?.arrangement || !['up', 'down', 'remove'].includes(action) || !changeLayoutRows(s, Number(i), action)) return;
  saveStudio(); studioRefresh();
};
ACT['st-layout-visibility'] = el => {
  const s = editableLayoutSection(), node = selectedElement(), device = el.dataset.v;
  if (!s?.arrangement || !node || !['d', 'm'].includes(device)) return;
  (node.show ||= {d: true, m: true})[device] = !elementVisible(node, device);
  if (node.show.d && node.show.m) delete node.show;
  saveStudio(); studioRefresh();
};
ON.change['st-arrangement'] = el => {
  const s = editableLayoutSection();
  if (!s?.arrangement) return;
  const field = layoutField(s, el.dataset.k);
  if (el.type === 'number' && !el.value) { refreshPanels({left: false}); return; }
  const value = el.type === 'number' ? el.valueAsNumber : el.type === 'checkbox' ? el.checked : el.value;
  const changed = field?.preset ? changeRowPreset(s.arrangement, field.preset, value) : setLayoutField(field, value);
  if (changed) { saveStudio(); studioRefresh(); } else refreshPanels({left: false});
};
