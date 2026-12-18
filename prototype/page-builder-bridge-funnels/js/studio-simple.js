'use strict';

// Only the editor chrome reads this preference. The canvas and page data are shared.
const STUDIO_MODE_KEY = STORE_KEY + '.editor-mode';
let editorMode = 'simple';
try { if (sessionStorage.getItem(STUDIO_MODE_KEY) === 'advanced') editorMode = 'advanced'; } catch { /* session memory only */ }
const simpleStudio = () => editorMode === 'simple';
let simpleSettingsPage = null, simpleOutlineOpen = false;
const studioModeSwitch = () => `<div class="seg st-mode" role="group" aria-label="Editor mode">${['simple', 'advanced'].map(mode =>
  btn('st-mode', mode === 'simple' ? 'Simple' : 'Advanced', 'b-ghost b-sm', mode, `aria-pressed="${editorMode === mode}"`)).join('')}</div>`;
const simpleMenuButton = (act, label, value = '') => btn(act, label, 'b-ghost b-sm', value, 'aria-haspopup="menu"');
const simpleItem = (act, label, value = '') => popItem(act, value, esc(label));
const editableSimplePage = () => {
  const pg = curPage();
  return simpleStudio() && canEditPage(studioActor(), pg) ? pg : null;
};

function switchStudioMode(mode) {
  if (!['simple', 'advanced'].includes(mode) || mode === editorMode || !$('.studio')) return;
  rteTypingFlush(RTE.cur);
  captureStudioView();
  closePop();
  editorMode = mode;
  try { sessionStorage.setItem(STUDIO_MODE_KEY, mode); } catch { /* session memory only */ }
  simpleSettingsPage = null;
  simpleOutlineOpen = false;
  $('.studio').classList.toggle('st-simple', simpleStudio());
  $$('[data-act=st-mode]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.v === mode)));
  refreshPanels();
  fitZoom();
  syncElementOutline();
  rteToolbar();
  restoreStudioView();
}

// A pointer press on editor chrome must not blur the words being edited.
document.addEventListener('mousedown', event => {
  if (event.target.closest?.('[data-act=st-mode]') && RTE.cur?.isConnected) event.preventDefault();
});

function simpleOutline(pg) {
  const sections = pg.draft.sections;
  return `<div class="st-ph"><b>Outline</b></div><ol class="st-list" aria-label="Page sections">${sections.map(s =>
    `<li class="st-li${s.id === S.studio.sel ? ' on' : ''}" data-sid="${esc(s.id)}">
      ${s.type === 'checkout' ? '<span class="st-grip-space" aria-hidden="true"></span>' : sectionGrip()}
      <button type="button" class="st-li-b" data-act="st-pick" data-v="${esc(s.id)}"><span><b>${esc(s.type === 'bullets' ? rtPlain(s.data.heading) || 'Bullet points' : SECTIONS[s.type].label)}</b></span></button>
      <button type="button" class="iconbtn" data-act="st-simple-section-menu" data-v="${esc(s.id)}" aria-label="${esc(SECTIONS[s.type].label)} actions" aria-haspopup="menu">⋯</button>
    </li>`).join('')}</ol>
    ${simpleMenuButton('st-simple-add-menu', '+ Add section', 'section')}
    ${!bridgePage(pg) && !sections.some(s => s.type === 'checkout') ? btn('st-insert-ck', 'Insert checkout', 'b-soft b-sm') : ''}`;
}

// Simple exposes plain equal columns. A stored layout with additional styling or
// device rules keeps its full rendering and can be edited through Advanced.
function simpleColumns(s, type) {
  if (!supportsRows(s, type)) return null;
  const layout = rowLayout(s, type);
  if (!layout) {
    if (Object.hasOwn(s, 'arrangement') || !validElements(s, type)) return 'custom';
    if (s.type !== 'hero' || s.data.align === 'center') return 1;
    const nodes = sectionElements(s, type);
    return nodes.length > 1 && [nodes[0], nodes.at(-1)].some(node => node.t === 'picture' && layoutPicturePresent(s, node)) ? 'custom' : 1;
  }
  const row = layout.rows[0], columns = row.columns;
  return layout.rows.length === 1 && Object.keys(layout).every(k => ['rows', 'places'].includes(k)) &&
    Object.keys(row).length === 1 && columns.length <= 2 && columns.every(col =>
      col.weight === columns[0].weight && Object.keys(col).every(k => ['id', 'weight'].includes(k))) ? columns.length : 'custom';
}
const simpleSelect = (label, action, key, value, choices) => `<label class="fld"><span>${esc(label)}</span><select data-on="${action}" data-k="${key}">${choices.map(([id, name]) =>
  `<option value="${esc(id)}"${String(id) === String(value) ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;

function simpleInspector() {
  const pg = curPage(), s = SEL(), node = selectedElement();
  if (!s || simpleSettingsPage !== pg.id) return '';
  const sty = styleOf(s), count = simpleColumns(s, pg.type), ck = s.type === 'checkout', p = studioProduct(pg);
  const bgChoices = Object.entries(SEC_BG).filter(([, v]) => !ck || v[2] !== 'dark').map(([key, [name]]) => [key, name]);
  let content = '';
  if (ck) {
    const amounts = promotionalAmounts(pg.draft, p);
    content = `<p class="sm">${esc(p.name)} · ${esc(usdC(offerOf(p).plans.once.cents))}<br>${esc(summaryOfTerms(productTerms(p.id)))}</p>
      ${simpleSelect('Full name', 'st-fsel', 'nameMode', customerNameMode(s.data.nameMode), [['off', 'Off'], ['optional', 'Optional'], ['required', 'Required']])}
      <p class="fine">Email for license delivery is required.</p>
      ${amounts.length && s.data.promoPrice !== 'hide' ? `<p class="fine" data-price-note>Check the typed price. ${esc(amounts.join(', '))} differs from the matching offer price.</p>` : ''}
      ${btn('st-mode', 'Open in Advanced', 'b-ghost b-sm', 'advanced')}`;
  } else if (s.type === 'video' || node?.t === 'picture' || node?.t === 'headline' || s.type === 'image') {
    const media = node?.extra ? extraInspectorFields(s, node) : s.type === 'image' || node?.t === 'picture' ? imageMediaFields(s) : '';
    if (s.type === 'video') content = videoMediaFields(s, {simple: true});
    else if (node?.t === 'headline') {
      const g = headlineGraphic(s, node);
      content = `${g ? imageMediaFields(s, graphicPath(s, node) + '.', {noAlt: graphicMode(g) === 'replace'}) : ''}
        ${btn(g ? 'st-simple-use-text' : 'st-simple-graphic', g ? 'Use text' : 'Use image', 'b-soft b-sm')}
        ${g && graphicMode(g) === 'replace' ? insField(s, {kind: 'text', k: headlineTextPath(s, node), label: 'Headline words'}) : ''}`;
    } else content = media + (!usesHostedImage(selectedMedia().media)
      ? btn('st-simple-picture', 'Use hosted image', 'b-soft b-sm') : '');
  }
  if (node?.t === 'button') content = `<p class="sm">${esc(isLinkButton(s, node) ? extraContent(s, node.id).url || 'External address needed' :
    bridgePage(pg) ? 'Opens the vendor’s approved product page.' : 'Opens checkout on this page.')}</p>`;
  return `<div class="ins-h"><b class="grow">${esc(SECTIONS[s.type].label)}</b>${btn('st-simple-settings', 'Close', 'b-ghost b-sm')}</div>
    <div class="ins-body">${content}${ck ? '' : `
      ${count === 'custom' ? btn('st-simple-advanced-layout', 'Custom layout · Edit in Advanced', 'b-ghost b-sm') :
        count ? simpleSelect('Columns', 'st-simple-columns', 'columns', count, [[1, 'One column'], [2, 'Two columns']]) : ''}
      ${simpleSelect('Background', 'st-simple-style', 'bg', sty.bgc ? 'custom' : sty.bg, [['', 'Page'], ...bgChoices, ['custom', 'Custom…']])}
      ${sty.bgc ? btn('st-color-pick', 'Edit custom color', 'b-ghost b-sm', '', 'data-k="sectionBg"') : ''}
      ${simpleSelect('Appearance', 'st-simple-style', 'box', sty.box, [['flat', 'Full width'], ['card', 'Card']])}
      ${simpleSelect('Spacing', 'st-simple-style', 'pad', sty.pad, Object.entries(SEC_PAD))}
      ${!['video', 'image'].includes(s.type) ? simpleSelect('Text alignment', 'st-simple-style', 'align', sty.align, [['', 'Default'], ['left', 'Left'], ['center', 'Center']]) : ''}`}</div>`;
}

const headlineTextPath = (s, node) => node.extra ? extraField(node.id, 'text') : slotFor(s, node.id).keys[0];
function syncSimpleStudio() {
  const root = $('.studio'), context = $('.st-simple-context');
  if (!root || !context) return;
  const pg = curPage(), s = SEL(), node = selectedElement(), simple = simpleStudio();
  const history = $('.st-history-buttons');
  if (simple && history?.parentElement !== $('.st-format')) $('.st-format').prepend(history);
  else if (!simple && history?.parentElement !== $('.st-top')) $('.st-mode').before(history);
  root.classList.toggle('st-settings-open', simple && !!s && simpleSettingsPage === pg.id);
  root.classList.toggle('st-outline-open', simple && simpleOutlineOpen);
  context.hidden = !simple;
  if (!simple) return;
  const hasSplit = s && simpleColumns(s, pg.type) === 2;
  const content = node ? simpleMenuButton('st-simple-element-menu', elementLabel(s, node) + ' ⋯') : '';
  const label = s?.type === 'checkout' ? 'Checkout settings' : s?.type === 'video' || node?.t === 'picture' || s?.type === 'image' ? 'Media settings' : 'Section settings';
  const html = btn('st-simple-outline', 'Outline', 'b-ghost b-sm', '', `aria-expanded="${simpleOutlineOpen}"`) +
    (s ? `${hasSplit ? simpleMenuButton('st-simple-add-menu', '+ Add left', 'left') + simpleMenuButton('st-simple-add-menu', '+ Add right', 'right') :
      s.type !== 'checkout' ? simpleMenuButton('st-simple-add-menu', '+ Add', 'inside') : ''}
      ${btn('st-simple-settings', label, 'b-ghost b-sm', '', `aria-expanded="${simpleSettingsPage === pg.id}"`)}${content}` : '');
  if (context.innerHTML !== html) context.innerHTML = html;
}
function closeSimpleOutline() {
  if (!simpleOutlineOpen) return;
  simpleOutlineOpen = false;
  syncSimpleStudio();
}

const SIMPLE_INSERTS = [
  ['text', 'Text', 'text'], ['image', 'Image', 'picture'], ['video', 'Video', null],
  ['cta', 'Button', 'button'], ['bullets', 'Bullet points', 'bullets'],
];
function simpleInsertChoices(pg, s, position) {
  const columns = s && simpleColumns(s, pg.type), allowed = allowedSections(pg.draft, pg.type);
  const types = s && position !== 'section' && columns !== 'custom' ? allowedElementTypes(s, pg.type) : [];
  return SIMPLE_INSERTS.flatMap(([section, label, element]) => {
    if (element && types.includes(element)) return [{element, section, label}];
    if (position !== 'left' && position !== 'right' || section === 'video') {
      return allowed.includes(section) ? [{section, label: position === 'section' ? label : label + ' · New section below'}] : [];
    }
    return [];
  });
}
function insertSimpleContent(pg, s, choice, position, url = '', alt = '') {
  let inserted, node;
  if (choice.element) {
    const data = choice.section === 'image' ? {style: 'hosted', src: url, alt} : defaultElementContent(choice.element, studioProduct(pg));
    node = insertExtraElement(s, pg.type, choice.element, data, null, false);
    if (!node) return;
    if (position === 'left' || position === 'right') {
      const columns = s.arrangement.rows[0].columns;
      s.arrangement.places[node.id] = columns[position === 'left' ? 0 : 1].id;
    }
    finishElementEdit(pg, s, node);
    inserted = s;
  } else {
    const at = s ? pg.draft.sections.indexOf(s) + 1 : pg.draft.sections.length;
    const options = {
      image: {fields: {style: 'hosted', src: url, alt, caption: ''}},
      video: {fields: {url, caption: '', length: ''}},
      cta: {fields: {button: defaultElementContent('button', studioProduct(pg)).text}, elements: [{id: 'button', t: 'button'}]},
      text: {elements: [{id: 'body', t: 'text'}]},
    };
    inserted = insertSection(choice.section, at, options[choice.section]);
  }
  closeSimpleOutline();
  if (!inserted) return;
  const key = node ? extraField(node.id, node.t === 'bullets' ? 'items.0' : 'text') : {text: 'body', cta: 'button', bullets: 'items.0'}[choice.section];
  if (key && choice.section !== 'image') focusField(inserted.id, key);
}

let simpleMediaRequest;
function simpleMediaDialog(kind, apply) {
  simpleMediaRequest = {kind, apply};
  const video = kind === 'video';
  openModal(video ? 'Add video' : kind === 'graphic' ? 'Use a headline image' : 'Add image',
    `<form id="simple-media-form" data-on="st-simple-media"><label class="fld"><span>${video ? 'Video URL' : 'Image URL'}</span>
      <input name="url" required type="url" placeholder="https://…"></label>
      ${kind === 'image' ? '<label class="fld"><span>Alternative text</span><input name="alt" required maxlength="180"></label>' : ''}
      <p class="fine" role="status" data-simple-media-error></p></form>`,
    {foot: btn('close-modal', 'Cancel', 'b-ghost') + '<button type="submit" form="simple-media-form" class="btn b-primary">Apply</button>'});
}
ON.submit['st-simple-media'] = form => {
  if (!simpleMediaRequest) return;
  const {kind, apply} = simpleMediaRequest, data = new FormData(form), url = String(data.get('url')).trim();
  const alt = String(data.get('alt') || '').trim();
  const error = kind === 'video' ? parseVideo(url).error : !hostedImageUrl(url) ? 'Enter a hosted HTTPS image URL.' :
    kind === 'image' && !alt ? 'Describe the image for readers who cannot see it.' : '';
  if (error) { $('[data-simple-media-error]', form).textContent = error; return; }
  simpleMediaRequest = null;
  closeModal();
  apply(url, alt);
};
document.addEventListener('close', event => { if (event.target.id === 'modal') simpleMediaRequest = null; }, true);

Object.assign(ACT, {
  'fb-simple-align': el => {
    if (!rteTarget()) return;
    rtePop(el, ['left', 'center', 'right'].map(v => simpleItem('fb-simple-command', 'Align ' + v, 'fb-align:' + v)).join(''));
  },
  'fb-simple-more': el => {
    if (!rteTarget()) return;
    const commands = [['fb-font', 'Font'], ['fb-size', 'Size'], ['fb-mark:b', 'Bold'], ['fb-mark:i', 'Italic'],
      ['fb-mark:u', 'Underline'], ['fb-color', 'Text color'], ['fb-mark:hl', 'Highlight'], ['fb-hlcolor', 'Highlight color'],
      ['fb-simple-align', 'Alignment'], ['fb-list:ul', 'Bulleted list']];
    rtePop(el, commands.filter(([cmd]) => {
      const [act, value] = cmd.split(':');
      return !$('.fmt-bar [data-act="' + act + '"]' + (value ? '[data-v="' + value + '"]' : ''))?.disabled;
    }).map(([cmd, label]) => simpleItem('fb-simple-command', label, cmd)).join(''));
  },
  'fb-simple-command': el => {
    const [act, value] = el.dataset.v.split(':'), menu = $('.fmt-bar [data-act=fb-simple-more]');
    const target = $('.fmt-bar [data-act="' + act + '"]' + (value ? '[data-v="' + value + '"]' : ''));
    closePop();
    if (!target || target.disabled) return;
    if (target.getClientRects().length) ACT[act]?.(target);
    else if (['fb-font', 'fb-size', 'fb-color', 'fb-hlcolor', 'fb-simple-align'].includes(act)) ACT[act]?.(menu);
    else ACT[act]?.(target);
  },
  'st-mode': el => switchStudioMode(el.dataset.v),
  'st-simple-outline': () => { simpleOutlineOpen = !simpleOutlineOpen; syncSimpleStudio(); },
  'st-simple-more': el => {
    const pg = curPage();
    rtePop(el, (bridgePage(pg) ? '' : simpleItem('st-new-page', 'New sales page')) + simpleItem('st-history', 'History') +
      (publishedRev(pg) ? liveLink(pg, 'View live', 'pop-i') : ''), 'pop-element');
  },
  'st-simple-settings': el => {
    const pg = editableSimplePage();
    if (!pg || !SEL()) return;
    if (el.closest('.st-right')) simpleSettingsPage = null;
    else simpleSettingsPage = simpleSettingsPage === pg.id ? null : pg.id;
    refreshPanels({left: false});
    fitZoom();
    if (simpleSettingsPage) $('.st-right .ins-h button')?.focus();
    else $('.st-simple-context [data-act=st-simple-settings]')?.focus();
  },
  'st-simple-section-menu': el => {
    const pg = editableSimplePage(), s = pg && secById(el.dataset.v);
    if (!s) return;
    const i = pg.draft.sections.indexOf(s);
    const ordinary = s.type !== 'checkout';
    rtePop(el, (ordinary && i ? simpleItem('st-move', 'Move up', s.id + ':-1') : '') +
      (ordinary && i + 1 < pg.draft.sections.length ? simpleItem('st-move', 'Move down', s.id + ':1') : '') +
      simpleItem('st-simple-open-settings', 'Section settings', s.id) +
      (ordinary ? simpleItem('st-del', 'Remove section', s.id) : ''), 'pop-element');
  },
  'st-simple-open-settings': el => {
    closePop();
    const pg = editableSimplePage();
    if (!pg || !secById(el.dataset.v)) return;
    simpleSettingsPage = pg.id;
    closeSimpleOutline();
    selectSection(el.dataset.v, {scroll: true});
    fitZoom();
    $('.st-right .ins-h button')?.focus();
  },
  'st-simple-add-menu': el => {
    const pg = editableSimplePage();
    if (!pg) return;
    const s = SEL(), position = el.dataset.v;
    rtePop(el, simpleInsertChoices(pg, s, position).map(c => simpleItem('st-simple-insert', c.label, `${position}:${c.section}`)).join(''), 'pop-element');
  },
  'st-simple-insert': el => {
    closePop();
    const pg = editableSimplePage(), s = pg && SEL(), [position, section] = el.dataset.v.split(':');
    const choice = pg && simpleInsertChoices(pg, s, position).find(c => c.section === section);
    if (!choice) return;
    const apply = (url, alt) => { if (editableSimplePage() === pg && SEL() === s) insertSimpleContent(pg, s, choice, position, url, alt); };
    if (section === 'image' || section === 'video') simpleMediaDialog(section, apply);
    else apply();
  },
  'st-simple-element-menu': el => {
    const pg = editableSimplePage(), s = pg && SEL(), node = selectedElement();
    if (!s || !node) return;
    const siblings = elementSiblings(s, pg.type, node.id), i = siblings.findIndex(n => n.id === node.id);
    const layout = rowLayout(s, pg.type), split = simpleColumns(s, pg.type) === 2;
    const right = split && columnIdFor(layout, node.id) === layout.rows[0].columns[1].id;
    rtePop(el, (i > 0 ? simpleItem('st-element-move', 'Move up', '-1') : '') +
      (i + 1 < siblings.length ? simpleItem('st-element-move', 'Move down', '1') : '') +
      (split ? simpleItem('st-simple-side', right ? 'Move to left' : 'Move to right', right ? '0' : '1') : '') +
      (node.t === 'headline' ? simpleItem(headlineGraphic(s, node) ? 'st-simple-use-text' : 'st-simple-graphic',
        headlineGraphic(s, node) ? 'Use text' : 'Use image') : '') + simpleItem('st-element-remove', 'Remove'), 'pop-element');
  },
  'st-simple-side': el => {
    closePop();
    const pg = editableSimplePage(), s = pg && SEL(), node = selectedElement(), index = Number(el.dataset.v);
    if (!node || !s || simpleColumns(s, pg.type) !== 2 || ![0, 1].includes(index)) return;
    s.arrangement.places[node.id] = s.arrangement.rows[0].columns[index].id;
    finishElementEdit(pg, s, node);
  },
  'st-simple-graphic': () => {
    closePop();
    const target = elementEdit('headline');
    if (!target || !simpleStudio()) return;
    simpleMediaDialog('graphic', url => {
      const {pg, s, node} = target;
      if (editableSimplePage() !== pg || SEL() !== s || selectedElement()?.id !== node.id || !materializeElements(s, pg.type)) return;
      storeOptional(s.data, graphicPath(s, node), {style: 'hosted', mode: 'replace', src: url});
      simpleSettingsPage = pg.id;
      finishElementEdit(pg, s, node);
    });
  },
  'st-simple-use-text': () => { closePop(); ON.change['st-graphic']({value: ''}); },
  'st-simple-picture': () => {
    const pg = editableSimplePage(), s = pg && SEL(), node = selectedElement();
    if (!s || (s.type !== 'image' && node?.t !== 'picture')) return;
    simpleMediaDialog('image', (url, alt) => {
      if (editableSimplePage() !== pg || SEL() !== s || selectedElement()?.id !== node?.id) return;
      const {media} = selectedMedia();
      if (!media || media.type === 'video') return;
      Object.assign(media.data, {[imageModeKey(media)]: 'hosted', src: url, alt});
      saveStudio();
      studioRefresh();
    });
  },
  'st-simple-advanced-layout': () => {
    S.studio.itab = 'layout';
    if (selectedElement()) setElementSelection(curPage(), null);
    switchStudioMode('advanced');
  },
  'st-fix-advanced': el => {
    closeModal();
    switchStudioMode('advanced');
    const pg = curPage(), id = el.dataset.v;
    const media = /^(image|video|headline-words)/.test(id), external = id.startsWith('external');
    const guess = pg.draft.sections.find(s => {
      const subset = {...pg.draft, sections: [s]};
      if (id.startsWith('ck-hidden')) return s.type === 'checkout';
      if (id === 'template-notes') return templateNotes(subset, pg.type).length;
      if (id === 'element-layout') return elementIssues(subset, pg.type).length;
      if (external) return externalButtonIssues(subset, pg.type).some(issue => issue.id === id);
      if (media) return mediaIssues(subset, pg.type).some(issue => issue.id === id);
      if (id === 'bridge-cta') return ['hero', 'cta', 'text'].includes(s.type);
      return false;
    });
    if (guess) {
      S.studio.itab = id === 'element-layout' ? 'layout' : 'content';
      const node = sectionElements(guess, pg.type).find(node => external ? isLinkButton(guess, node) :
        media && (headlineGraphic(guess, node) || node.extra && node.t === 'picture'));
      selectSection(guess.id, {scroll: true, element: node?.id});
    }
    if (id === 'bridge-disclosure' && bridgePage(pg)) ACT['st-panel']({dataset: {v: 'disclosure'}});
    else if (id.startsWith('guarantee') && !bridgePage(pg)) ACT['st-panel']({dataset: {v: 'listing'}});
  },
});
ON.change['st-simple-style'] = el => {
  const pg = editableSimplePage(), s = pg && SEL();
  if (!s || s.type === 'checkout') return;
  if (el.dataset.k === 'bg' && el.value === 'custom') {
    el.dataset.k = 'sectionBg';
    ACT['st-color-pick'](el);
    el.dataset.k = 'bg';
    el.value = styleOf(s).bgc ? 'custom' : styleOf(s).bg;
  } else ACT['st-sty']({dataset: {k: el.dataset.k, v: el.value}});
};
ON.change['st-simple-columns'] = el => {
  const pg = editableSimplePage(), s = pg && SEL(), count = s && simpleColumns(s, pg.type), next = Number(el.value);
  if (![1, 2].includes(count) || ![1, 2].includes(next) || count === next) return;
  const a = rowLayout(s, pg.type);
  if (!a) {
    if (!addLayoutRow(s, pg.type, 'equal')) return;
  } else {
    const row = a.rows[0];
    if (next === 1) s.els = row.columns.flatMap(col => s.els.filter(n => columnIdFor(a, n.id) === col.id));
    changeRowPreset(a, row, next === 1 ? 'full' : 'equal');
    if (next === 2) s.els.filter(n => n.t === 'picture').forEach(n => { a.places[n.id] = row.columns[1].id; });
  }
  finishElementEdit(pg, s, selectedElement());
};
