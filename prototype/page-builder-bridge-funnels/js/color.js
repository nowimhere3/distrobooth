'use strict';
/* Universal colour picker and the owner-private colour library.

   STORED VALUES are either an existing preset name (section background, backdrop, 'brand') or a lowercase #rrggbb.
   The picker previews while it is open and reports exactly one completed interaction: commit() or cancel().
     openColorPicker(anchor, {title, value, presets:[{value,label,css}], presetAct, inherit:{label}|null,
       resolve(value) -> hex, validate(hex) -> message|null, contrast(hex) -> {ratio, note}|null,
       preview(value), commit(value, {outside}), cancel()})
   Value '' means "inherit / default". Saved and recent colours live in S.library[owner], never in a page document. */

const COLOR_HEX = /^#[0-9a-f]{6}$/;
const RECENT_MAX = 8, SAVED_MAX = 24;
const validHex = v => typeof v === 'string' && COLOR_HEX.test(v);
// What a person may type: #rgb or #rrggbb, with or without '#'. Anything else is refused.
function parseHex(v) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v ?? '').trim());
  if (!m) return null;
  const h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? [...h].map(c => c + c).join('') : h);
}
const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const rgbHex = rgb => '#' + rgb.map(n => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('');
function hexToHsv(hex) {
  const [r, g, b] = hexRgb(hex).map(n => n / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return {h: h * 60, s: max ? d / max : 0, v: max};
}
function hsvToHex({h, s, v}) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return rgbHex([f(5), f(3), f(1)].map(x => x * 255));
}
const mixHex = (a, b, share) => rgbHex(hexRgb(a).map((n, i) => n * share + hexRgb(b)[i] * (1 - share)));
function luminance(hex) {
  const [r, g, b] = hexRgb(hex).map(n => { n /= 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const INK_DARK = '#19181e', INK_LIGHT = '#ffffff';
const readableInk = bg => contrastRatio(bg, INK_LIGHT) >= contrastRatio(bg, INK_DARK) ? INK_LIGHT : INK_DARK;

/* ---------- owner library (compatible with the Build 10 owner library) ---------- */
const colorOwnerKey = () => { const a = studioActor(); return a.role === 'seller' ? 'seller' : 'affiliate:' + a.id; };
function colorLibrary(key = colorOwnerKey()) {
  const all = S.library ||= {}, lib = all[key] ||= {};
  lib.brandColors = (Array.isArray(lib.brandColors) ? lib.brandColors : []).filter(validHex).slice(0, SAVED_MAX);
  lib.recentColors = (Array.isArray(lib.recentColors) ? lib.recentColors : []).filter(validHex).slice(0, RECENT_MAX);
  return lib;
}
function saveBrandColor(hex, key) {
  if (!validHex(hex)) return false;
  const lib = colorLibrary(key);
  if (lib.brandColors.includes(hex) || lib.brandColors.length >= SAVED_MAX) return false;
  lib.brandColors.push(hex);
  return save();
}
function removeBrandColor(hex, key) {
  const lib = colorLibrary(key);
  lib.brandColors = lib.brandColors.filter(c => c !== hex);
  save();
}
function addRecentColor(hex, key) {
  if (!validHex(hex)) return;
  const lib = colorLibrary(key);
  lib.recentColors = [hex, ...lib.recentColors.filter(c => c !== hex)].slice(0, RECENT_MAX);
  save();
}

/* ---------- picker ---------- */
let CP = null, cpPointerDown = false;
document.addEventListener('pointerdown', () => { cpPointerDown = true; }, true);
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => { cpPointerDown = false; }, true);
// Re-rendering during a mouse press would swallow the click in progress, so panel refreshes wait for the release.
function afterPointer(fn) {
  if (!cpPointerDown) { fn(); return; }
  document.addEventListener('pointerup', () => setTimeout(fn, 0), {once: true, capture: true});
}

const cpSwatch = (act, value, css, label, extra = '') => `<button type="button" class="pop-i" data-act="${act}" data-v="${esc(value)}" title="${esc(label)}" aria-label="${esc(label)}" ${extra}><i style="background:${esc(css)}"></i></button>`;
function cpLibraryHTML() {
  const lib = colorLibrary(CP.owner);
  return `<div class="cp-label"><span>Saved brand colors</span><button type="button" class="cp-save" data-act="cp-save">Save current</button></div>
    ${lib.brandColors.length ? `<div class="pop-sw">${lib.brandColors.map(c => `<span class="cp-saved">${cpSwatch('cp-pick', c, c, 'Saved color ' + c)}<button type="button" class="cp-x" data-act="cp-remove" data-v="${c}" aria-label="Remove saved color ${c}" title="Remove">×</button></span>`).join('')}</div>` : '<p class="cp-empty">None saved yet</p>'}
    <div class="cp-label"><span>Recent</span></div>
    ${lib.recentColors.length ? `<div class="pop-sw cp-recent">${lib.recentColors.map(c => cpSwatch('cp-pick', c, c, 'Recent color ' + c)).join('')}</div>` : '<p class="cp-empty">Colors you apply appear here</p>'}`;
}
function openColorPicker(anchor, opts) {
  closePop();
  const resolve = v => validHex(v) ? v : parseHex(opts.resolve?.(v)) || '#5c49cb';
  const start = resolve(opts.value);
  const html = `<div class="cp" role="dialog" aria-label="${esc(opts.title)}">
    <b class="cp-title">${esc(opts.title)}</b>
    <div class="cp-sv" tabindex="0" role="slider" aria-label="Saturation and brightness"><i></i></div>
    <div class="cp-hue" tabindex="0" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="359"><i></i></div>
    <div class="cp-row"><i class="cp-preview" aria-label="Current color" role="img"></i><label>HEX <input class="cp-hex" maxlength="7" spellcheck="false" autocomplete="off" aria-label="HEX color"></label></div>
    <p class="cp-msg" aria-live="polite"></p>
    <div class="cp-label"><span>Presets</span></div>
    <div class="pop-sw">${opts.inherit ? `<button type="button" class="pop-i" data-act="${opts.presetAct || 'cp-pick'}" data-v="" title="${esc(opts.inherit.label)}" aria-label="${esc(opts.inherit.label)}"><i class="sw-auto"></i></button>` : ''}${opts.presets.map(p => cpSwatch(opts.presetAct || 'cp-pick', p.value, p.css, p.label)).join('')}</div>
    <div class="cp-library"></div>
    <div class="cp-actions"><button type="button" class="btn b-ghost b-sm" data-act="cp-cancel">Cancel</button><button type="button" class="btn b-primary b-sm" data-act="cp-done">Done</button></div>
  </div>`;
  rtePop(anchor, html, 'pop-cp');   // closes (and completes) anything already open
  CP = {opts, resolve, original: opts.value || '', value: opts.value || '', hsv: hexToHsv(start), previewed: false, owner: colorOwnerKey()};
  const root = $('#st-pop');
  root.removeAttribute('role');
  $('.cp-library', root).innerHTML = cpLibraryHTML();
  cpPaint();
  cpWire(root);
  // the library can grow the popover: keep it inside the window
  const box = root.getBoundingClientRect();
  if (box.bottom > innerHeight - 8) root.style.top = Math.max(8, innerHeight - 8 - box.height) + 'px';
  $('.cp-sv', root).focus({preventScroll: true});
}
function cpPaint({keepHex = false} = {}) {
  const root = $('#st-pop'); if (!CP || !root) return;
  const {h, s, v} = CP.hsv, hex = CP.value ? CP.resolve(CP.value) : hsvToHex(CP.hsv);
  const sv = $('.cp-sv', root), hue = $('.cp-hue', root);
  sv.style.setProperty('--h', h);
  sv.firstElementChild.style.cssText = `left:${s * 100}%;top:${(1 - v) * 100}%`;
  sv.setAttribute('aria-valuetext', `Saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`);
  sv.setAttribute('aria-valuenow', String(Math.round(s * 100)));
  hue.firstElementChild.style.left = h / 360 * 100 + '%';
  hue.setAttribute('aria-valuenow', String(Math.round(h) % 360));
  $('.cp-preview', root).style.background = CP.value ? hex : 'transparent';
  if (!keepHex) $('.cp-hex', root).value = CP.value ? hex : '';
  const msg = $('.cp-msg', root), c = CP.value ? CP.opts.contrast?.(hex) : null;
  msg.textContent = !CP.value ? 'Using the inherited color' : c ? `${c.ratio < (c.min || 4.5) ? 'Low contrast' : 'Contrast'} ${c.ratio.toFixed(1)}:1 ${c.note}` : '';
  msg.classList.toggle('warn', !!c && c.ratio < (c.min || 4.5));
}
function cpSet(value, {fromHsv = false, keepHex = false} = {}) {
  if (!CP) return false;
  if (value && validHex(value)) {
    const refusal = CP.opts.validate?.(value);
    if (refusal) { cpPaint({keepHex}); const msg = $('#st-pop .cp-msg'); msg.textContent = refusal; msg.classList.add('warn'); return false; }
  }
  CP.value = value;
  if (!fromHsv && value) CP.hsv = hexToHsv(CP.resolve(value));
  CP.previewed = true;
  CP.opts.preview?.(value);
  cpPaint({keepHex});
  return true;
}
function cpHsv(next) {
  const previous = CP.hsv;
  CP.hsv = {...previous, ...next};
  if (!cpSet(hsvToHex(CP.hsv), {fromHsv: true})) { CP.hsv = previous; }
}
function cpWire(root) {
  const clamp = n => Math.max(0, Math.min(1, n));
  const drag = (el, apply) => {
    const move = e => { const r = el.getBoundingClientRect(); apply(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.focus({preventScroll: true}); el.setPointerCapture(e.pointerId); move(e); });
    el.addEventListener('pointermove', e => { if (CP && el.hasPointerCapture(e.pointerId)) move(e); });
  };
  const sv = $('.cp-sv', root), hue = $('.cp-hue', root), input = $('.cp-hex', root);
  drag(sv, (x, y) => cpHsv({s: x, v: 1 - y}));
  drag(hue, x => cpHsv({h: Math.min(359, x * 360)}));
  const keys = (el, fn) => el.addEventListener('keydown', e => {
    const step = e.shiftKey ? 10 : 1;
    const dir = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step], Home: [-999, 0], End: [999, 0]}[e.key];
    if (e.key === 'Enter') { e.preventDefault(); finishColorPicker(true); return; }
    if (!dir) return;
    e.preventDefault(); fn(...dir);
  });
  keys(sv, (x, y) => cpHsv({s: clamp(CP.hsv.s + x / 100), v: clamp(CP.hsv.v + y / 100)}));
  keys(hue, (x, y) => cpHsv({h: Math.max(0, Math.min(359, CP.hsv.h + (x || y)))}));
  input.addEventListener('input', () => {
    const typed = input.value.trim();
    if (/^#?[0-9a-f]{6}$/i.test(typed)) cpSet(parseHex(typed), {keepHex: true});
  });
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const hex = parseHex(input.value);
    if (!hex) { const msg = $('.cp-msg', root); msg.textContent = 'Enter a HEX color such as #1c6959'; msg.classList.add('warn'); return; }
    if (cpSet(hex)) finishColorPicker(true);
  });
}
// Ends the interaction. `outside` means the press that closed it belongs to something else on screen.
function finishColorPicker(commit, {outside = false} = {}) {
  const cp = CP; if (!cp) return;
  CP = null;
  $('#st-pop')?.remove();
  if (commit && cp.value !== cp.original) {
    cp.opts.commit(cp.value, {outside});
    if (validHex(cp.value)) addRecentColor(cp.value, cp.owner);
  } else if (cp.previewed) cp.opts.cancel();
  else cp.opts.dismiss?.({outside});
}
Object.assign(ACT, {
  'cp-pick': el => { if (cpSet(el.dataset.v)) finishColorPicker(true); },
  'cp-done': () => finishColorPicker(true),
  'cp-cancel': () => finishColorPicker(false),
  'cp-save': () => {
    if (!CP) return;
    const hex = CP.value ? CP.resolve(CP.value) : hsvToHex(CP.hsv);
    if (!saveBrandColor(hex, CP.owner)) { toast(colorLibrary(CP.owner).brandColors.includes(hex) ? 'Color is already saved' : 'Unable to save color'); return; }
    $('#st-pop .cp-library').innerHTML = cpLibraryHTML();
  },
  'cp-remove': el => {
    if (!CP) return;
    removeBrandColor(el.dataset.v, CP.owner);
    $('#st-pop .cp-library').innerHTML = cpLibraryHTML();
  },
});
// Escape cancels before any other Escape handling (menus, editors, element selection) can act.
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !CP) return;
  e.preventDefault(); e.stopImmediatePropagation();
  finishColorPicker(false);
}, true);
window.addEventListener('hashchange', () => finishColorPicker(false));
