'use strict';
/* Rich text for page documents (Universal Page Studio).

   MODEL (stored in page drafts, frozen into published revisions; never HTML):
     {rt: 1, blocks: [{t: 'p'|'h2'|'h3'|'li', list?: 'ul'|'ol', align?: 'center'|'right', runs: [Run]}]}
     Run = {text, b?, i?, u?, hl?, color?, font?, size?, link?} | {br: 1}
     hl is 1 (the default yellow) or a #rrggbb colour. b/i/u/hl may be 0: "not this, although the bullet list says so".
     A bullet list may also carry an inherited style (section.data.listStyle); a run's own marks override it.
   Line fields use the same model with one paragraph and no links or lists.
   - Rendering escapes every string and re-validates every attribute, so stored content can never inject markup.
   - The editor's DOM is only ever *read* through rtParse(), an allowlist parser: unknown elements keep their text,
     scripts/embeds/images/forms are dropped, links must be https://, mailto: or '@checkout' (this page's checkout).
   - Fonts are system stacks (no font services). Sizes come from a short list. Colours are hex or the page 'brand'.
   - Legacy plain strings (V2 copy) render exactly as before and become rich text only when edited. */

const FONTS = {
  sans: ['Modern sans', 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif', 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif'],
  editorial: ['Editorial serif', 'Georgia,"Iowan Old Style","Palatino Linotype",serif', 'system-ui,-apple-system,"Segoe UI",Arial,sans-serif'],
  rounded: ['Friendly rounded', 'ui-rounded,"SF Pro Rounded","Segoe UI Variable Display","Segoe UI",system-ui,sans-serif', 'ui-rounded,"Segoe UI",system-ui,sans-serif'],
  classic: ['Classic', '"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif', '"Palatino Linotype",Palatino,Georgia,serif'],
  humanist: ['Humanist', 'Seravek,"Gill Sans Nova",Ubuntu,Calibri,"DejaVu Sans",sans-serif', 'Seravek,"Gill Sans Nova",Ubuntu,Calibri,"DejaVu Sans",sans-serif'],
  mono: ['Typewriter', 'ui-monospace,"Cascadia Code","Source Code Pro",Menlo,Consolas,monospace', 'ui-monospace,"Cascadia Code","Source Code Pro",Menlo,Consolas,monospace'],
};
const PAGE_FONTS = ['sans', 'editorial', 'rounded', 'classic', 'humanist'];   // font pairs offered for a whole page
const RT_SIZES = [12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72];
const RT_COLORS = [['Ink', '#19181e'], ['Slate', '#595763'], ['Brand', 'brand'], ['Terracotta', '#c43c20'], ['Amber', '#a86400'], ['Green', '#136847'], ['Teal', '#0f6f78'], ['Blue', '#2a58bc'], ['Violet', '#5c49cb'], ['Plum', '#834184'], ['White', '#ffffff']];
const RT_STYLES = [['p', 'Normal text'], ['h2', 'Heading'], ['h3', 'Subheading']];
const HEX = /^#[0-9a-f]{6}$/;
const HL_YELLOW = '#ffe68a';
const RT_HIGHLIGHTS = [['Yellow', HL_YELLOW], ['Green', '#c9f2c7'], ['Blue', '#cfe6ff'], ['Pink', '#ffd1dc'], ['Orange', '#ffdcb0'], ['Violet', '#e4d8ff']];
const FONT_FIRST = {'system-ui': 'sans', georgia: 'editorial', 'ui-rounded': 'rounded', 'palatino linotype': 'classic', seravek: 'humanist', 'ui-monospace': 'mono'};

/* ---------- validation ---------- */
// Returns a safe link value or null. '@checkout' is the semantic target "this page's checkout".
function safeHref(v) {
  const s = String(v ?? '').trim();
  if (!s) return null;
  if (s === '@checkout' || s === '#checkout') return '@checkout';
  if (/^mailto:/i.test(s)) { const addr = s.slice(7); return /^[^\s@<>"'()\\,;:]+@[^\s@<>"'()\\,;:]+\.[a-z]{2,}$/i.test(addr) ? 'mailto:' + addr : null; }
  if (!/^https:\/\//i.test(s)) return null;
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') ? u.href : null; } catch { return null; }
}
function normColor(c) {
  const s = String(c || '').trim().toLowerCase();
  if (!s || s === 'inherit' || s === 'initial' || s === 'currentcolor') return null;
  if (s.includes('--brand')) return 'brand';
  if (s === 'rgb(1, 2, 3)' || s === '#010203') return 'brand';   // editor sentinel for the live brand colour
  let m = s.match(/^#([0-9a-f]{3})$/); if (m) return '#' + m[1].split('').map(x => x + x).join('');
  if (HEX.test(s)) return s;
  m = s.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?\s*\)$/);
  if (m) { if (m[4] != null && parseFloat(m[4]) === 0) return null; return '#' + [m[1], m[2], m[3]].map(x => Math.min(255, +x).toString(16).padStart(2, '0')).join(''); }
  return null;
}
const colorOK = c => c === 'brand' || HEX.test(c);
function fontKeyOf(fam) {
  const first = String(fam || '').split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase();
  return FONT_FIRST[first] || null;
}
function sizeOf(v) {
  const m = String(v || '').match(/(\d+(?:\.\d+)?)px/);
  if (!m) return null;
  const n = +m[1];
  return RT_SIZES.reduce((best, z) => Math.abs(z - n) < Math.abs(best - n) ? z : best, RT_SIZES[0]);
}
// Large sizes shrink with the page container so phones never overflow.
const sizeCss = n => n <= 20 ? n + 'px' : `min(${n}px, ${(n > 48 ? n / 6.3 : n / 4.2).toFixed(2)}cqi)`;

/* ---------- model helpers ---------- */
const isRich = v => !!v && typeof v === 'object' && v.rt === 1 && Array.isArray(v.blocks);
const runLen = r => r.br ? 0 : r.text.length;
const blockLen = b => b.runs.reduce((n, r) => n + runLen(r), 0);
const MARKS = ['b', 'i', 'u', 'hl', 'color', 'font', 'size', 'link', 'acc', 'accColor'];
// Hand-drawn accents (drawn by accents.js). One per range, separate from underline, colour and highlight.
const RT_ACCENTS = [['underline', 'Hand-drawn underline'], ['circle', 'Circle'], ['box', 'Box'], ['strike', 'Strikethrough']];
const ACC_DEFAULT = '#c43c20';
const isAccent = v => RT_ACCENTS.some(a => a[0] === v);
const sameMarks = (a, b) => !a.br && !b.br && MARKS.every(k => (a[k] ?? null) === (b[k] ?? null));
function cleanRun(r) {
  const o = {text: r.text};
  for (const k of ['b', 'i', 'u']) { if (r[k]) o[k] = 1; else if (r[k] === 0) o[k] = 0; }
  if (r.hl === 0) o.hl = 0;
  else if (r.hl === 1 || r.hl === true || r.hl === HL_YELLOW) o.hl = 1;
  else if (HEX.test(r.hl)) o.hl = r.hl;
  if (r.color && colorOK(r.color)) o.color = r.color;
  if (r.font && Object.hasOwn(FONTS, r.font)) o.font = r.font;
  if (r.size && RT_SIZES.includes(r.size)) o.size = r.size;
  if (r.link && safeHref(r.link)) o.link = safeHref(r.link);
  if (isAccent(r.acc)) { o.acc = r.acc; o.accColor = colorOK(r.accColor) ? r.accColor : ACC_DEFAULT; }
  return o;
}
function normBlock(b) {
  const runs = [];
  for (const r of Array.isArray(b?.runs) ? b.runs : []) {
    if (r?.br) { runs.push(r.m ? {br: 1, m: 1} : {br: 1}); continue; }   // m: a deliberate headline break
    if (typeof r?.text !== 'string' || !r.text) continue;
    const c = cleanRun(r), last = runs[runs.length - 1];
    if (last && sameMarks(last, c)) last.text += c.text; else runs.push(c);
  }
  while (runs.length && runs[runs.length - 1].br) runs.pop();   // trailing <br> is only the editor's placeholder
  const o = {t: ['p', 'h2', 'h3', 'li'].includes(b?.t) ? b.t : 'p', runs};
  if (o.t === 'li') o.list = b.list === 'ol' ? 'ol' : 'ul';
  if (['left', 'center', 'right'].includes(b?.align)) o.align = b.align;
  return o;
}
function rtNorm(doc) {
  const blocks = (doc.blocks || []).map(normBlock);
  // drop empty blocks at the very start and end; keep intentional blank lines in between
  while (blocks.length && !blocks[0].runs.length && blocks.length > 1) blocks.shift();
  while (blocks.length && !blocks[blocks.length - 1].runs.length) blocks.pop();
  return {rt: 1, blocks};
}
// Legacy V2 plain text: blank lines separate paragraphs, single newlines read as spaces (as V2 rendered them).
function rtFromText(str) {
  const paras = String(str ?? '').split(/\n\s*\n/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  return {rt: 1, blocks: paras.map(text => ({t: 'p', runs: [{text}]}))};
}
const rtDoc = v => isRich(v) ? v : rtFromText(v);
// Unformatted rich text is stored back as the plain string it renders identically to, so V2 copy stays plain.
function rtCompact(doc) {
  if (!doc.blocks.length) return '';
  const plain = doc.blocks.length && doc.blocks.every(b => b.t === 'p' && !b.align && b.runs.length === 1 && !b.runs[0].br &&
    MARKS.every(k => b.runs[0][k] == null) && b.runs[0].text === b.runs[0].text.trim() && !/\s\s|\n/.test(b.runs[0].text));
  return plain ? doc.blocks.map(b => b.runs[0].text).join('\n\n') : doc;
}
function rtPlain(v) {
  if (!isRich(v)) return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
  return v.blocks.map(b => {
    const {runs} = normBlock(b), text = runs.map(r => r.br ? '\n' : r.text).join('');
    return runs.some(r => r.m) ? text.replace(/ *\n */g, ' ') : text;   // listing titles and metadata stay one line
  }).join('\n\n');
}
const rtLinks = v => isRich(v) ? v.blocks.flatMap(b => normBlock(b).runs.filter(r => r.link).map(r => r.link)) : [];
const rtHasCheckoutLink = v => rtLinks(v).includes('@checkout');
function rtLineDoc(v) {
  if (!isRich(v)) return rtNorm({blocks: [{t: 'p', runs: [{text: rtPlain(v).replace(/[\r\n]+/g, ' ')}]}]});
  const blocks = v.blocks.map(normBlock), runs = [];
  blocks.forEach((block, i) => {
    if (i) runs.push({text: ' '});
    for (const run of block.runs) {
      if (run.br) runs.push(run.m ? run : {text: ' '});
      else {
        const {link, ...lineRun} = run;
        runs.push({...lineRun, text: run.text.replace(/[\r\n]+/g, ' ')});
      }
    }
  });
  return rtNorm({blocks: [{t: 'p', runs, align: blocks[0]?.align}]});
}
function rtLineCompact(doc) {
  const b = rtLineDoc(doc).blocks[0];
  if (!b) return '';
  return b.align || b.runs.some(r => r.br || MARKS.some(k => r[k] != null)) ? {rt: 1, blocks: [b]} : rtPlain({rt: 1, blocks: [b]});
}
function rtReplaceLine(old, value) {
  if (!isRich(old)) return value;
  const b = rtLineDoc(old).blocks[0];
  if (!b) return value;
  const previous = b.runs.map(r => r.br ? '' : r.text).join('');   // same offsets as the runs
  let start = 0, end = previous.length, nextEnd = value.length;
  while (start < end && previous[start] === value[start]) start++;
  while (end > start && nextEnd > start && previous[end - 1] === value[nextEnd - 1]) { end--; nextEnd--; }
  const marks = runAtCaret(b, start);
  const first = splitRunsAt(b, start), last = splitRunsAt(b, end);
  const replacement = nextEnd > start ? [{...marks, text: value.slice(start, nextEnd)}] : [];
  b.runs.splice(first, last - first, ...replacement);
  return rtLineCompact({rt: 1, blocks: [b]});
}
// Template helper: p('Hello ', {text: 'world', b: 1}) etc.
function rt(...blocks) { return rtNorm({blocks: blocks.map(b => ({...b, runs: b.runs.map(r => typeof r === 'string' ? {text: r} : r)}))}); }

/* ---------- rendering (the only way rich text reaches HTML) ---------- */
function rtRunHTML(r, ctx) {
  if (r.br) return '<br>';
  let h = esc(r.text);
  const st = [];
  if (r.color && colorOK(r.color)) st.push('color:' + (r.color === 'brand' ? 'var(--brand)' : r.color));
  if (r.font && Object.hasOwn(FONTS, r.font)) st.push('font-family:' + FONTS[r.font][1]);
  if (r.size && RT_SIZES.includes(r.size)) st.push('font-size:' + sizeCss(r.size));
  if (st.length) h = `<span style="${esc(st.join(';'))}">${h}</span>`;
  // toggles: the run's own value wins, otherwise the bullet list's. The editor tags inherited and switched-off marks
  // so that rtParse never writes a list style into a bullet's own text.
  const inherit = ctx.inherit || {}, off = [];
  const wrap = (k, open, close) => {
    const own = r[k], value = own !== undefined ? own : inherit[k];
    if (ctx.edit && own === 0 && inherit[k]) off.push(k);
    if (value) h = `<${open(value)}${ctx.edit && own === undefined ? ` data-inh="${k}"` : ''}>${h}</${close}>`;
  };
  wrap('u', () => 'u', 'u');
  wrap('i', () => 'em', 'em');
  wrap('b', () => 'strong', 'strong');
  wrap('hl', value => {
    // a list colour must show through the highlight's own ink; a run's colour sits inside the mark and already does
    const listInk = inherit.color && !r.color ? 'color:inherit' : '';
    if (!HEX.test(value)) return 'mark class="rt-highlight"' + (listInk ? ` style="${listInk}"` : '');
    const ink = listInk || (r.color ? '' : 'color:' + readableInk(value));
    return `mark class="rt-highlight" style="--hl:${value}${ink ? ';' + ink : ''}"`;
  }, 'mark');
  if (off.length) h = `<span data-off="${off.join(' ')}">${h}</span>`;
  const href = r.link && safeHref(r.link);
  if (href) {
    if (href === '@checkout') {
      const target = ctx.bridge ? bridgeTarget(ctx.bridge, ctx.preview) : 'href="#checkout" data-act="goto-checkout"';
      h = ctx.edit || ctx.still ? `<a href="#checkout" class="rt-ck" title="Product link">${h}</a>` : `<a class="rt-ck" ${target}>${h}</a>`;
    } else h = ctx.edit ? `<a href="${esc(href)}" title="${esc(href)}">${h}</a>` : `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow${ctx.bridge ? ' ugc' : ''}">${h}</a>`;
  }
  return h;
}
// Neighbouring runs with the same accent share one wrapper, so bold or colour inside it does not split the drawing.
function rtRunsHTML(runs, ctx) {
  let out = '', i = 0;
  while (i < runs.length) {
    const {acc, accColor} = runs[i];
    if (runs[i].br || !isAccent(acc) || !colorOK(accColor)) { out += rtRunHTML(runs[i++], ctx); continue; }
    let inner = '';
    while (i < runs.length && !runs[i].br && runs[i].acc === acc && runs[i].accColor === accColor) inner += rtRunHTML(runs[i++], ctx);
    out += `<span class="rt-accent" data-accent="${acc}" data-accent-color="${accColor}">${inner}</span>`;
  }
  return out;
}
function rtLineHTML(v, ctx = {}) {
  const styled = ctx.inherit && ['b', 'i', 'u', 'hl'].some(k => ctx.inherit[k]);
  if (!isRich(v)) return styled && rtPlain(v) ? rtRunHTML({text: rtPlain(v)}, ctx) : esc(rtPlain(v));
  return rtRunsHTML(rtLineDoc(v).blocks[0]?.runs || [], ctx);
}
// The inherited style of a whole bullet list: only known, validated values survive.
function cleanListStyle(v) {
  const o = {};
  if (!v || typeof v !== 'object') return o;
  for (const k of ['b', 'i', 'u']) if (v[k] === 1) o[k] = 1;
  if (v.hl === 1 || HEX.test(v.hl)) o.hl = v.hl;
  if (v.color && colorOK(v.color)) o.color = v.color;
  if (v.font && Object.hasOwn(FONTS, v.font)) o.font = v.font;
  if (RT_SIZES.includes(v.size)) o.size = v.size;
  if (['left', 'center', 'right'].includes(v.align)) o.align = v.align;
  return o;
}
// Font, size and colour cascade from the list item, so a run's own value overrides them naturally.
function listStyleCss(ls) {
  const st = [];
  if (ls.font) st.push('font-family:' + FONTS[ls.font][1]);
  if (ls.size) st.push('font-size:' + sizeCss(ls.size));
  if (ls.color) st.push('color:' + (ls.color === 'brand' ? 'var(--brand)' : ls.color));
  return st.join(';');
}
const rtLineAlign = v => isRich(v) ? rtLineDoc(v).blocks[0]?.align : undefined;
const rtLineAttr = v => rtLineAlign(v) ? ` data-rt-align="${rtLineAlign(v)}"` : '';
function rtHTML(v, ctx = {}) {
  const doc = rtDoc(v), out = [];
  let list = null;
  doc.blocks.forEach((raw, i) => {
    const b = normBlock(raw);   // tag, list, alignment and marks are re-validated on every render
    const want = b.t === 'li' ? b.list : null;
    if (list !== want) { if (list) out.push(`</${list}>`); if (want) out.push(`<${want}>`); list = want; }
    const al = b.align ? ` style="text-align:${b.align}"` : '', di = ctx.edit ? ` data-b="${i}"` : '';
    const inner = b.runs.length ? rtRunsHTML(b.runs, ctx) + (b.runs[b.runs.length - 1].br ? '<br>' : '') : '<br>';
    out.push(`<${b.t}${di}${al}>${inner}</${b.t}>`);
  });
  if (list) out.push(`</${list}>`);
  if (!doc.blocks.length && ctx.edit) out.push('<p data-b="0"><br></p>');
  return out.join('');
}

/* ---------- parsing (editor DOM -> model). Allowlist: everything not understood keeps only its text. ---------- */
const RT_DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'FRAME', 'FRAMESET', 'OBJECT', 'EMBED', 'APPLET', 'IMG', 'PICTURE', 'SOURCE', 'SVG', 'MATH', 'VIDEO', 'AUDIO', 'CANVAS', 'TEMPLATE', 'NOSCRIPT', 'INPUT', 'BUTTON', 'SELECT', 'OPTION', 'TEXTAREA', 'FORM', 'LINK', 'META', 'BASE', 'HEAD', 'TITLE']);
const RT_BLOCK_TAGS = {P: 'p', DIV: 'p', SECTION: 'p', ARTICLE: 'p', HEADER: 'p', FOOTER: 'p', ASIDE: 'p', BLOCKQUOTE: 'p', PRE: 'p', ADDRESS: 'p', FIGURE: 'p', FIGCAPTION: 'p', DT: 'p', DD: 'p', TR: 'p', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', LI: 'li'};
const isBlockEl = n => n.nodeType === 1 && (RT_BLOCK_TAGS[n.tagName] || n.tagName === 'UL' || n.tagName === 'OL' || n.tagName === 'TABLE' || n.tagName === 'TBODY');
function alignOf(el) {
  const a = (el.style?.textAlign || el.getAttribute?.('align') || '').toLowerCase();
  return a === 'center' || a === 'right' ? a : a === 'left' || a === 'start' || a === 'justify' ? 'left' : null;
}
function marksOf(el, m, pending) {
  const o = {...m}, t = el.tagName, st = el.style;
  if (t === 'B' || t === 'STRONG') o.b = 1;
  if (t === 'I' || t === 'EM') o.i = 1;
  if (t === 'U' || t === 'INS') o.u = 1;
  if (t === 'MARK') o.hl = normColor(el.style?.getPropertyValue?.('--hl') || st?.backgroundColor) || 1;
  if (t === 'A') { const h = safeHref(el.getAttribute('href')); if (h) o.link = h; else delete o.link; }
  if (t === 'FONT') {
    const c = normColor(el.getAttribute('color')); if (c) o.color = c;
    const f = fontKeyOf(el.getAttribute('face')); if (f) o.font = f;
    if (el.getAttribute('size') === '7' && pending.size) o.size = pending.size;
  }
  if (st && st.length) {
    const fw = st.fontWeight;
    if (fw) { if (fw === 'bold' || fw === 'bolder' || +fw >= 600) o.b = 1; else delete o.b; }
    const fs = st.fontStyle;
    if (fs) { if (fs === 'italic' || fs === 'oblique') o.i = 1; else delete o.i; }
    const td = st.textDecorationLine || st.textDecoration;
    if (td) { if (/underline/.test(td)) o.u = 1; else if (/none/.test(td)) delete o.u; }
    if (st.color && t !== 'MARK') { const c = normColor(st.color); if (c) o.color = c; else delete o.color; }
    if (st.fontFamily) { const f = fontKeyOf(st.fontFamily); if (f) o.font = f; else delete o.font; }
    if (st.fontSize) { const z = st.fontSize === 'xxx-large' ? pending.size : sizeOf(st.fontSize); if (z) o.size = z; else if (/inherit|initial|medium/.test(st.fontSize)) delete o.size; }
  }
  if (el.classList.contains('rt-accent') && isAccent(el.dataset.accent)) { o.acc = el.dataset.accent; o.accColor = el.dataset.accentColor; }
  // marks that only show the bullet list's style are not part of the text; switched-off marks are
  for (const k of el.getAttribute('data-inh')?.split(' ') || []) { if (m[k] === undefined) delete o[k]; else o[k] = m[k]; }
  for (const k of el.getAttribute('data-off')?.split(' ') || []) if (['b', 'i', 'u', 'hl'].includes(k)) o[k] = 0;
  return o;
}
/* Returns {doc, map}: map links DOM nodes to model positions so a selection survives re-rendering.
   Block element -> {b}; text node -> {b, start}. Offsets count characters only (a <br> counts as 0 in both). */
function rtParse(root, pending = {}) {
  const blocks = [], map = new Map();
  const line = root.hasAttribute('data-rt-line');
  let cur = null;
  const open = (t, el, list, al) => {
    cur = {t, runs: [], _len: 0};
    if (t === 'li') cur.list = list || 'ul';
    const a = (el && alignOf(el)) || al; if (a) cur.align = a;
    blocks.push(cur);
    if (el) map.set(el, {b: blocks.length - 1});
  };
  const walk = (node, m, list, al) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) {
        const text = n.nodeValue.replace(/\u00a0/g, ' ').replace(/[\r\n\t\f\v]/g, ' ');   // same length, so selection offsets survive
        if (!cur) {
          const nearBlock = (n.previousSibling && isBlockEl(n.previousSibling)) || (n.nextSibling && isBlockEl(n.nextSibling));
          if (!text.trim() && (nearBlock || !blocks.length)) continue;   // layout whitespace between blocks
          open('p', null, null, al);
        }
        map.set(n, {b: blocks.length - 1, start: cur._len});
        cur.runs.push({...m, text}); cur._len += text.length;
        continue;
      }
      if (n.nodeType !== 1 || RT_DROP.has(n.tagName)) continue;
      const tag = n.tagName;
      if (tag === 'BR') {
        const manual = line && root.hasAttribute('data-rt-br');
        if (!line || manual) { if (!cur) open('p', null, null, al); cur.runs.push(manual ? {br: 1, m: 1} : {br: 1}); }
        continue;
      }
      if (line) { walk(n, marksOf(n, m, pending), null, null); continue; }
      if (tag === 'UL' || tag === 'OL') { cur = null; walk(n, m, tag === 'OL' ? 'ol' : 'ul', alignOf(n) || al); cur = null; continue; }
      const bt = RT_BLOCK_TAGS[tag];
      if (bt || tag === 'TABLE' || tag === 'TBODY') {
        cur = null;
        const nal = alignOf(n) || al;
        if (!bt || [...n.childNodes].some(isBlockEl)) { walk(n, marksOf(n, m, pending), list, nal); cur = null; continue; }   // a container of blocks is not itself a block
        open(bt, n, list, nal);
        walk(n, marksOf(n, m, pending), list, nal);
        cur = null; continue;
      }
      walk(n, marksOf(n, m, pending), list, al);
    }
  };
  walk(root, {}, null, null);
  if (line && blocks[0]) blocks[0].align = root.dataset.rtAlign;
  const raw = {rt: 1, blocks: blocks.map(b => normBlock(b))};
  const doc = line ? rtLineDoc(raw) : raw;
  return {doc, map};
}
const rtFromEl = (el, pending) => rtNorm(rtParse(el, pending).doc);

/* ---------- model edits over a selection (block index + character offset) ---------- */
function splitRunsAt(b, off) {   // ensure a run boundary at `off`; returns index of the first run at/after off
  let acc = 0;
  for (let i = 0; i < b.runs.length; i++) {
    const r = b.runs[i], L = runLen(r);
    if (off === acc) return i;
    if (off < acc + L) { const k = off - acc; b.runs.splice(i, 1, {...r, text: r.text.slice(0, k)}, {...r, text: r.text.slice(k)}); return i + 1; }
    acc += L;
  }
  return b.runs.length;
}
// Runs inside the selection; splits runs at the edges so marks apply exactly to the selected characters.
function runsIn(doc, s, e) {
  const out = [];
  for (let bi = s.b; bi <= e.b; bi++) {
    const b = doc.blocks[bi]; if (!b) continue;
    const from = bi === s.b ? s.o : 0, to = bi === e.b ? e.o : blockLen(b);
    if (to <= from) continue;
    splitRunsAt(b, to);
    const i = splitRunsAt(b, from);
    let acc = 0; for (let q = 0; q < i; q++) acc += runLen(b.runs[q]);
    for (let k = i; k < b.runs.length && acc < to; k++) { const r = b.runs[k]; if (!r.br) out.push(r); acc += runLen(r); }
  }
  return out;
}
// Normalise runs without dropping empty blocks (the editor keeps the line the caret is on).
const rtKeep = doc => ({rt: 1, blocks: (doc.blocks || []).map(normBlock)});
// The run under a caret: the character before it, or the first run of the block.
function runAtCaret(blk, o) {
  let acc = 0, first = null;
  for (const r of blk.runs) { if (r.br) continue; first = first || r; const L = runLen(r); if (o > acc && o <= acc + L) return r; acc += L; }
  return first || {};
}
// Expand a collapsed caret to the word around it (as familiar editors do for B / I / U).
function wordAt(doc, p) {
  const b = doc.blocks[p.b]; if (!b) return null;
  const text = b.runs.map(r => r.br ? '\n' : r.text).join('');
  let s = p.o, e = p.o;
  while (s > 0 && /[\p{L}\p{N}'’_-]/u.test(text[s - 1])) s--;
  while (e < text.length && /[\p{L}\p{N}'’_-]/u.test(text[e])) e++;
  return s < p.o && e > p.o ? [{b: p.b, o: s}, {b: p.b, o: e}] : null;
}
// Extent of the link under a caret (so "edit link" works without selecting it first).
function linkAt(doc, p) {
  const b = doc.blocks[p.b]; if (!b) return null;
  let acc = 0;
  for (let i = 0; i < b.runs.length; i++) {
    const r = b.runs[i], L = runLen(r);
    if (r.link && p.o >= acc && p.o <= acc + L) {
      let s = acc, e = acc + L;
      for (let k = i - 1; k >= 0 && b.runs[k].link === r.link; k--) s -= runLen(b.runs[k]);
      for (let k = i + 1; k < b.runs.length && b.runs[k].link === r.link; k++) e += runLen(b.runs[k]);
      return {href: r.link, s: {b: p.b, o: s}, e: {b: p.b, o: e}};
    }
    acc += L;
  }
  return null;
}
// The whole accented phrase under a caret, so it can be recoloured or removed without selecting it first.
function accentAt(doc, p) {
  const b = doc.blocks[p.b]; if (!b) return null;
  let acc = 0;
  for (let i = 0; i < b.runs.length; i++) {
    const r = b.runs[i], L = runLen(r);
    if (r.acc && p.o >= acc && p.o <= acc + L) {
      let s = acc, e = acc + L;
      const same = x => x.acc === r.acc && x.accColor === r.accColor;
      for (let k = i - 1; k >= 0 && same(b.runs[k]); k--) s -= runLen(b.runs[k]);
      for (let k = i + 1; k < b.runs.length && same(b.runs[k]); k++) e += runLen(b.runs[k]);
      return [{b: p.b, o: s}, {b: p.b, o: e}];
    }
    acc += L;
  }
  return null;
}
function insertRunAt(doc, p, run) {
  if (!doc.blocks.length) doc.blocks.push({t: 'p', runs: []});
  const b = doc.blocks[Math.min(p.b, doc.blocks.length - 1)], i = splitRunsAt(b, p.o);
  b.runs.splice(i, 0, run);
}

/* =========================== EDITOR CONTROLLER =========================== */
/* One controller for every rich field: a Docs-like toolbar, model-based commands, its own undo history.
   The host app supplies RTE.commit(el, doc) to store the value (the Studio writes it into the page draft). */
const RTE = {
  cur: null,          // the rich editor element with focus
  saved: null,        // selection saved when a popover (link, colour) takes focus
  hist: null,         // {key, stack: [{doc, sel}], i}
  pending: {},        // size chosen for the next execCommand-based typing style
  commit: null,       // (el, doc) => void, provided by the host
  inherit: null,      // el => inherited list style for that field, provided by the host
  group: null,        // a whole bullet list selected for formatting, provided by the host
};
const rteInherit = ed => RTE.inherit?.(ed) || {};
const rteTarget = () => RTE.cur || RTE.group;
// Applies (or removes) one mark, respecting what the bullet list already gives this run.
function setMark(r, mark, val, inherit) {
  if (val != null && val !== '') r[mark] = val;
  else if (mark === 'hl' && inherit.hl) r.hl = 0;
  else delete r[mark];
}
const rteKey = el => curPage()?.id + ':' + el.dataset.ed + ':' + el.dataset.k;
function rteState(el) {
  const {doc, map} = rtParse(el, RTE.pending), sel = getSelection();
  let s = {b: 0, o: 0}, e = {b: 0, o: 0}, collapsed = true;
  if (sel.rangeCount && el.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0);
    s = rtePoint(el, map, r.startContainer, r.startOffset); e = rtePoint(el, map, r.endContainer, r.endOffset); collapsed = r.collapsed;
    if (e.b < s.b || (e.b === s.b && e.o < s.o)) e = s;
    // a selection ending at the very start of a block (triple-click) belongs to the block before it
    if (!collapsed && e.b > s.b && e.o === 0) { e = {b: e.b - 1, o: blockLen(doc.blocks[e.b - 1])}; }
  }
  return {doc, s, e, collapsed};
}
function rtePoint(ed, map, node, off) {
  if (node.nodeType === 3 && map.has(node)) { const m = map.get(node); return {b: m.b, o: m.start + Math.min(off, node.length)}; }
  const texts = []; const tw = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); let t; while ((t = tw.nextNode())) if (map.has(t)) texts.push(t);
  const probe = document.createRange();
  try { probe.setStart(node, off); } catch { return {b: 0, o: 0}; }
  const isAfter = x => probe.comparePoint(x, 0) >= 0;
  const after = texts.find(isAfter), before = [...texts].reverse().find(x => !isAfter(x));
  let blk = null;
  for (let x = node.nodeType === 3 ? node.parentNode : node; x && x !== ed; x = x.parentNode) { const m = map.get(x); if (m && m.start == null) { blk = m.b; break; } }
  if (blk != null) {
    if (after && map.get(after).b === blk) return {b: blk, o: map.get(after).start};
    if (before && map.get(before).b === blk) return {b: blk, o: map.get(before).start + before.length};
    return {b: blk, o: 0};
  }
  if (after) return {b: map.get(after).b, o: map.get(after).start};
  if (before) return {b: map.get(before).b, o: map.get(before).start + before.length};
  return {b: 0, o: 0};
}
function rteSetPoint(ed, p) {
  const blk = ed.querySelector(`[data-b="${p.b}"]`) || ed.querySelector('[data-b]:last-of-type') || ed;
  const tw = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT); let t, acc = 0, last = null;
  while ((t = tw.nextNode())) { if (p.o <= acc + t.length) return [t, Math.max(0, p.o - acc)]; acc += t.length; last = t; }
  return last ? [last, last.length] : [blk, 0];
}
function rteRestore(ed, s, e) {
  try {
    const [sn, so] = rteSetPoint(ed, s), [en, eo] = rteSetPoint(ed, e || s), r = document.createRange();
    r.setStart(sn, so); r.setEnd(en, eo);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  } catch { /* selection could not be restored: caret stays where the browser put it */ }
}
function rtePaint(ed, doc) {
  if (ed.hasAttribute('data-rt-line')) {
    ed.innerHTML = rtLineHTML(doc, {edit: true, inherit: rteInherit(ed)});
    const align = rtLineAlign(doc);
    if (align) ed.dataset.rtAlign = align;
    else delete ed.dataset.rtAlign;
  } else ed.innerHTML = rtHTML(doc, {edit: true});
  ed.classList.toggle('is-empty', !rtPlain(doc).trim());
}
function rteRender(ed, doc, s, e) {
  rtePaint(ed, doc);
  if (document.activeElement !== ed) ed.focus({preventScroll: true});
  if (s) rteRestore(ed, s, e);
}
function rteSave(ed, doc, {snapshot = true, sel} = {}) {
  const clean = rtNorm(doc);
  RTE.commit?.(ed, clean, !snapshot);
  ed.classList.toggle('is-empty', !rtPlain(clean).trim());
  if (snapshot) rtePush(ed, clean, sel);
}
/* own undo history per field: formatting and typing undo together, predictably */
function rteHistInit(ed) {
  const k = rteKey(ed);
  if (RTE.hist?.key === k) return;
  RTE.hist = {key: k, stack: [{doc: rtFromEl(ed, RTE.pending), sel: null}], i: 0};
}
let rteTypingTimer = null;
function rtePush(ed, doc, sel) {
  rteHistInit(ed);
  const h = RTE.hist, top = h.stack[h.i];
  if (top && sameDoc(top.doc, doc)) return;
  h.stack.length = h.i + 1; h.stack.push({doc: clone(doc), sel: sel || null}); h.i = h.stack.length - 1;
  if (h.stack.length > 120) { h.stack.shift(); h.i--; }
}
function rteUndo(ed, dir) {
  rteHistInit(ed);
  clearTimeout(rteTypingTimer); rteTypingFlush(ed);
  const h = RTE.hist, j = h.i + dir;
  if (j < 0 || j >= h.stack.length) return;
  h.i = j;
  const {doc, sel} = h.stack[j];
  rteRender(ed, doc, sel?.s, sel?.e);
  RTE.commit?.(ed, rtNorm(doc));
}
function rteTypingFlush(ed) { if (ed?.isConnected && RTE.hist?.key === rteKey(ed)) rtePush(ed, rtFromEl(ed, RTE.pending), null); }

/* commands */
function rteApply(fn, {expandWord = false, ed = RTE.cur, state} = {}) {
  if (!ed || !ed.isConnected) return false;
  rteHistInit(ed);
  const st = state || rteState(ed), {doc} = st;
  if (!doc.blocks.length) doc.blocks.push({t: 'p', runs: []});
  let {s, e} = st;
  if (st.collapsed && expandWord) { const w = wordAt(doc, s); if (w) [s, e] = w; else return 'collapsed'; }
  const changed = fn(doc, s, e, st);
  if (changed === false) return false;
  const kept = rtKeep(doc);   // same block indices as the selection
  rteRender(ed, kept, s, e);
  rteSave(ed, kept, {sel: {s, e}});
  rteToolbar();
  return true;
}
function rteToggleMark(mark) {
  if (RTE.group) { RTE.group.update(st => { if (st[mark]) delete st[mark]; else st[mark] = 1; }); return; }
  const ed = RTE.cur; if (!ed) return;
  const st = rteState(ed), inherit = rteInherit(ed);
  const res = rteApply((doc, s, e) => {
    const rs = runsIn(doc, s, e); if (!rs.length) return false;
    const on = rs.every(r => r[mark] ?? inherit[mark]);
    rs.forEach(r => {
      if (on) { if (inherit[mark]) r[mark] = 0; else delete r[mark]; }
      else if (inherit[mark]) delete r[mark];
      else r[mark] = 1;
    });
  }, {expandWord: true, state: st});
  const command = {b: 'bold', i: 'italic', u: 'underline'}[mark];
  if (res === 'collapsed' && command && !inherit[mark]) { document.execCommand('styleWithCSS', false, false); document.execCommand(command); rteToolbar(); }
}
function rteSetMark(mark, val) {
  if (RTE.group) { RTE.saved = null; RTE.group.update(st => setMark(st, mark, val, {})); return; }
  const ed = RTE.cur || RTE.saved?.ed; if (!ed) return;
  const st = RTE.saved?.ed === ed && RTE.saved.state ? RTE.saved.state : rteState(ed);
  RTE.saved = null;
  const wholeField = mark === 'size' && st.collapsed && st.doc.blocks.length;
  const res = rteApply((doc, s, e) => {
    const rs = wholeField ? doc.blocks.flatMap(b => b.runs.filter(r => !r.br)) : runsIn(doc, s, e); if (!rs.length) return false;
    rs.forEach(r => setMark(r, mark, val, rteInherit(ed)));
  }, {expandWord: !wholeField, ed, state: st});
  if (res === 'collapsed' && val) {   // typing style for the next characters (parsed back by rtParse)
    ed.focus({preventScroll: true}); if (st) rteRestore(ed, st.s, st.e);
    document.execCommand('styleWithCSS', false, true);
    if (mark === 'color') document.execCommand('foreColor', false, val === 'brand' ? '#010203' : val);
    if (mark === 'font') document.execCommand('fontName', false, FONTS[val][1]);
    if (mark === 'size') { RTE.pending.size = val; document.execCommand('fontSize', false, '7'); }
  }
}
// The accent on the selection (or the phrase around the caret), if there is one.
function rteAccentOf(state) {
  const {doc, s, e, collapsed} = state, ext = collapsed ? accentAt(doc, s) : [s, e];
  return ext ? runsIn(clone(doc), ext[0], ext[1]).find(r => r.acc) || null : null;
}
// '' removes only the accent; every other mark stays.
function rteAccent(type, saved) {
  const {ed, state} = saved; if (!ed.isConnected) return;
  const color = rteAccentOf(state)?.accColor || ACC_DEFAULT;
  const res = rteApply((doc, s, e, x) => {
    if (x.collapsed) [s, e] = accentAt(doc, s) || wordAt(doc, s) || [s, s];
    const rs = runsIn(doc, s, e); if (!rs.length) return false;
    rs.forEach(r => { if (type) { r.acc = type; r.accColor = color; } else { delete r.acc; delete r.accColor; } });
  }, {ed, state});
  if (res === false && type) toast('Select a word or phrase first');
  ed.focus({preventScroll: true}); rteRestore(ed, state.s, state.e); rteToolbar();
}
function rteBlocks(fn) {
  return rteApply((doc, s, e) => { for (let i = s.b; i <= e.b; i++) if (doc.blocks[i]) fn(doc.blocks[i], doc, s, e); });
}
function rteSetStyle(t) { rteBlocks(b => { b.t = t; delete b.list; }); }
function rteToggleList(kind) {
  const ed = RTE.cur; if (!ed || ed.hasAttribute('data-rt-line')) return;
  const st = rteState(ed), sel = st.doc.blocks.slice(st.s.b, st.e.b + 1);
  const all = sel.length && sel.every(b => b.t === 'li' && b.list === kind);
  rteApply((doc, s, e) => { for (let i = s.b; i <= e.b; i++) { const b = doc.blocks[i]; if (!b) continue; if (all) { b.t = 'p'; delete b.list; } else { b.t = 'li'; b.list = kind; } } }, {state: st});
}
function rteAlign(a) {
  const ed = RTE.cur;
  if (!['left', 'center', 'right'].includes(a)) return;
  if (RTE.group) { RTE.group.update(st => { st.align = a; }); return; }
  if (!ed) return;
  const defaultLeft = !ed.hasAttribute('data-rt-line') && ['left', 'start'].includes(getComputedStyle(ed).textAlign);
  rteBlocks(b => {
    if (a === 'left' && defaultLeft) delete b.align;
    else b.align = a;
  });
}
function rteClear() {
  if (RTE.group) { RTE.group.clear(); return; }
  rteApply((doc, s, e, state) => {
    const rs = state.collapsed ? doc.blocks[s.b]?.runs || [] : runsIn(doc, s, e);
    if (!rs.length) return false;
    rs.forEach(r => MARKS.filter(k => k !== 'link').forEach(k => delete r[k]));
    for (let i = s.b; i <= e.b; i++) delete doc.blocks[i]?.align;
  });
}
function rteLink(href, saved) {
  const v = safeHref(href);
  const ed = saved?.ed || RTE.cur; if (!ed || ed.hasAttribute('data-rt-line')) return {ok: false, msg: 'Click into body text first'};
  if (href !== null && !v) return {ok: false, msg: /^http:\/\//i.test(String(href).trim()) ? 'Use a secure https:// link' : 'Enter a web address starting with https://, an email (mailto:) or choose the checkout'};
  const st = saved?.state || rteState(ed);
  rteApply((doc, s, e, x) => {
    const L = x.collapsed ? linkAt(doc, s) : null;
    if (L) { s = L.s; e = L.e; }
    if (x.collapsed && !L) {   // nothing selected: insert the link text itself
      if (!v) return false;
      insertRunAt(doc, s, {text: v === '@checkout' ? (bridgePage(curPage()) ? 'Visit the product page' : 'Go to checkout') : v.replace(/^mailto:/, ''), link: v});
      return;
    }
    runsIn(doc, s, e).forEach(r => { if (v) r.link = v; else delete r.link; });
  }, {ed, state: st});
  return {ok: true};
}

/* ---------- toolbar (Docs-like, always visible above the canvas; active while a rich field has focus) ---------- */
Object.assign(IP, {
  bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z',
  italic: 'M10 5h8M6 19h8M14 5l-4 14',
  underline: 'M7 4v7a5 5 0 0 0 10 0V4M5 20h14',
  highlight: 'm5 14 9-9 5 5-9 9H5zM4 21h16',
  ul: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  ol: 'M10 6h10M10 12h10M10 18h10M4 4.5h1.5V9M4 9h3M4 14.5c.5-.8 2.6-.8 2.6.7 0 1-2.6 2-2.6 3.3h2.8',
  alL: 'M4 6h16M4 10h10M4 14h16M4 18h10', alC: 'M4 6h16M7 10h10M4 14h16M7 18h10', alR: 'M4 6h16M10 10h10M4 14h16M10 18h10',
  clearf: 'M6 5h12M12 5l-3 14M4 20l16-16',
  textc: 'M6 16 11 4h2l5 12M8 12h8',
  chev: 'M7 10l5 5 5-5',
  width: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4',
});
function fmtBar() {
  const b = (act, ic, label, v = '', extra = '') => `<button type="button" class="fb-b" data-act="${act}" data-v="${esc(v)}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${icon(ic, 16)}</button>`;
  const dd = (act, label, cls) => `<button type="button" class="fb-dd ${cls}" data-act="${act}" aria-haspopup="menu" title="${esc(label)}"><span>${esc(label)}</span>${icon('chev', 13)}</button>`;
  return `<div class="fmt-bar" role="toolbar" aria-label="Text formatting">
    ${dd('fb-style', 'Normal text', 'fb-style')}${dd('fb-font', 'Page font', 'fb-font')}${dd('fb-size', 'Size', 'fb-size')}
    <i class="fb-sep"></i>${b('fb-mark', 'bold', 'Bold (Ctrl+B)', 'b')}${b('fb-mark', 'italic', 'Italic (Ctrl+I)', 'i')}${b('fb-mark', 'underline', 'Underline (Ctrl+U)', 'u')}${b('fb-mark', 'highlight', 'Highlight', 'hl')}
    <button type="button" class="fb-b fb-color" data-act="fb-color" aria-label="Text colour" title="Text colour">${icon('textc', 16)}<i class="fb-swatch"></i></button>
    <button type="button" class="fb-b fb-hlc" data-act="fb-hlcolor" aria-haspopup="dialog" aria-label="Highlight colour" title="Highlight colour">${icon('chev', 13)}<i class="fb-hlswatch"></i></button>
    ${b('fb-link', 'link', 'Link (Ctrl+K)')}
    <i class="fb-sep"></i>${b('fb-list', 'ul', 'Bulleted list', 'ul')}${b('fb-list', 'ol', 'Numbered list', 'ol')}
    <i class="fb-sep"></i>${b('fb-align', 'alL', 'Align left', 'left')}${b('fb-align', 'alC', 'Align center', 'center')}${b('fb-align', 'alR', 'Align right', 'right')}
    ${dd('fb-simple-align', 'Align', 'fb-simple-align')}${dd('fb-simple-more', 'More', 'fb-simple-more')}
    <i class="fb-sep fb-sep-acc">&nbsp;</i>${dd('fb-accent', 'Accents', 'fb-accent')}
    <i class="fb-sep"></i>${b('fb-clear', 'clearf', 'Clear formatting (Ctrl+\\)')}
  </div>`;
}
function rteToolbar() {
  const bar = $('.fmt-bar'); if (!bar) return;
  const ed = RTE.cur && RTE.cur.isConnected ? RTE.cur : null;
  if (RTE.group && (ed || !RTE.group.valid())) RTE.group = null;
  bar.classList.toggle('on', !!rteTarget() && (!!ed || !!RTE.group));
  bar.querySelectorAll('button').forEach(x => { x.disabled = !ed && !RTE.group; });
  const hint = $('.fb-hint');
  if (RTE.group) { rteGroupToolbar(bar, hint); return; }
  if (hint) hint.innerHTML = ed ? `${icon('edit', 13)}<span>${esc(ed.getAttribute('aria-label') || 'Text')} · Select words to format them</span>` : `${icon('edit', 13)}<span>Click any text on the page to edit it</span>`;
  if (!ed) { bar.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', 'false')); return; }
  if (ed.hasAttribute('data-rt-line')) bar.querySelectorAll('[data-act=fb-style], [data-act=fb-list], [data-act=fb-link]').forEach(x => { x.disabled = true; });
  if (ed.closest('.sp-btn')) bar.querySelector('[data-act=fb-accent]').disabled = true;
  const st = rteState(ed), blk = st.doc.blocks[st.s.b] || {t: 'p', runs: []}, inherit = rteInherit(ed);
  const rs = st.collapsed ? null : runsIn(clone(st.doc), st.s, st.e);
  const at = runAtCaret(blk, st.s.o);
  const has = k => rs && rs.length ? rs.every(r => r[k] ?? inherit[k]) : !!(at[k] ?? inherit[k]) || (k !== 'hl' && !inherit[k] && st.collapsed && document.queryCommandState({b: 'bold', i: 'italic', u: 'underline'}[k]));
  for (const k of ['b', 'i', 'u', 'hl']) bar.querySelector(`[data-act=fb-mark][data-v=${k}]`)?.setAttribute('aria-pressed', String(!!has(k)));
  for (const k of ['ul', 'ol']) bar.querySelector(`[data-act=fb-list][data-v=${k}]`)?.setAttribute('aria-pressed', String(blk.t === 'li' && blk.list === k));
  for (const k of ['left', 'center', 'right']) bar.querySelector(`[data-act=fb-align][data-v=${k}]`)?.setAttribute('aria-pressed', String((blk.align || inherit.align || 'left') === k));
  const value = (r, k) => r[k] ?? inherit[k];
  const one = k => rs && rs.length ? (rs.every(r => value(r, k) === value(rs[0], k)) ? value(rs[0], k) : undefined) : value(at, k);
  bar.querySelector('.fb-style span').textContent = (RT_STYLES.find(x => x[0] === (blk.t === 'li' ? 'p' : blk.t)) || RT_STYLES[0])[1];
  rteShowValues(bar, one('font'), one('size'), one('color'), one('hl'));
  bar.querySelector('[data-act=fb-link]')?.setAttribute('aria-pressed', String(!!(rs && rs.length ? rs.some(r => r.link) : at.link)));
}

function rteShowValues(bar, f, z, c, hl) {
  bar.querySelector('.fb-font span').textContent = f ? FONTS[f][0] : 'Page font';
  bar.querySelector('.fb-size span').textContent = z ? String(z) : 'Size';
  bar.querySelector('.fb-swatch').style.background = c ? (c === 'brand' ? 'var(--pbrand, var(--signal))' : c) : 'currentColor';
  bar.querySelector('.fb-hlswatch').style.background = hl ? (hl === 1 ? HL_YELLOW : hl) : 'transparent';
}
function rteGroupToolbar(bar, hint) {
  const st = RTE.group.get();
  if (hint) hint.innerHTML = `${icon('edit', 13)}<span>Whole bullet list · changes apply to every bullet</span>`;
  bar.querySelectorAll('[data-act=fb-style], [data-act=fb-list], [data-act=fb-link], [data-act=fb-accent]').forEach(x => { x.disabled = true; x.setAttribute('aria-pressed', 'false'); });
  for (const k of ['b', 'i', 'u', 'hl']) bar.querySelector(`[data-act=fb-mark][data-v=${k}]`)?.setAttribute('aria-pressed', String(!!st[k]));
  for (const k of ['left', 'center', 'right']) bar.querySelector(`[data-act=fb-align][data-v=${k}]`)?.setAttribute('aria-pressed', String(st.align === k));
  bar.querySelector('.fb-style span').textContent = RT_STYLES[0][1];
  rteShowValues(bar, st.font, st.size, st.color, st.hl);
}

/* ---------- text and highlight colour through the universal picker ---------- */
function rteBackdropOf(el) {
  for (let x = el; x; x = x.parentElement) {
    const c = getComputedStyle(x).backgroundColor;
    if (c && !/rgba\(.*,\s*0\)$/.test(c) && c !== 'transparent') return normColor(c) || '#ffffff';
  }
  return '#ffffff';
}
// The selection's document with one mark applied: used for both the live preview and the commit.
function rteMarked(saved, mark, val) {
  const {state, ed} = saved, doc = clone(state.doc);
  if (!doc.blocks.length) return null;
  let {s, e} = state, rs = null;
  if (state.collapsed) {
    const w = wordAt(doc, s);
    if (w) [s, e] = w;
    else if (mark === 'hl') rs = doc.blocks.flatMap(b => b.runs.filter(r => !r.br));
    else return null;
  }
  if (mark === 'accColor' && state.collapsed) [s, e] = accentAt(state.doc, state.s) || [s, e];
  rs = rs || runsIn(doc, s, e);
  if (mark === 'accColor') rs = rs.filter(r => r.acc);
  if (!rs.length) return null;
  rs.forEach(r => setMark(r, mark, val, rteInherit(ed)));
  return {doc: rtKeep(doc), s: state.s, e: state.e};
}
function rteColorPick(anchor, mark) {
  const target = rteTarget(); if (!target) return;
  const brand = curPage().draft.theme.brand, group = RTE.group;
  const saved = group ? null : rteSaveSel();
  const inherit = group ? {} : rteInherit(saved.ed);
  const current = group ? group.get()[mark] : (() => {
    const {state} = saved, rs = state.collapsed ? [runAtCaret(state.doc.blocks[state.s.b] || {runs: []}, state.s.o)] : runsIn(clone(state.doc), state.s, state.e);
    const values = new Set(rs.map(r => r[mark] ?? inherit[mark]));
    return values.size === 1 ? [...values][0] : undefined;
  })();
  const isHl = mark === 'hl', isAcc = mark === 'accColor';
  const stored = v => isHl && v === HL_YELLOW ? 1 : v;
  const shown = v => v === 1 ? HL_YELLOW : v || '';
  const surface = () => group ? rteBackdropOf(group.element()) : rteBackdropOf(saved.ed);
  const textInk = () => normColor(getComputedStyle(group ? group.element() : saved.ed).color) || '#19181e';
  let groupBefore = null;
  openColorPicker(anchor, {
    title: isHl ? 'Highlight colour' : isAcc ? 'Accent colour' : 'Text colour',
    value: shown(current),
    presetAct: isHl ? 'fb-hl-set' : 'fb-color-set',
    inherit: isAcc ? null : {label: isHl ? 'No highlight' : 'Default colour'},
    presets: (isHl ? RT_HIGHLIGHTS : RT_COLORS).map(([label, value]) => ({label, value, css: value === 'brand' ? brand : value})),
    resolve: v => v === 'brand' ? brand : v,
    contrast: hex => {
      const other = isHl ? textInk() : surface();
      return {ratio: contrastRatio(hex, other), note: isHl ? 'with the text' : 'against the background'};
    },
    preview: v => {
      if (group) { if (groupBefore === null) groupBefore = group.snapshot(); group.update(st => setMark(st, mark, stored(v), {}), {preview: true}); return; }
      const next = rteMarked(saved, mark, stored(v));
      if (next && saved.ed.isConnected) rtePaint(saved.ed, next.doc);
    },
    commit: (v, {outside}) => {
      RTE.saved = null;
      if (group) { group.update(st => setMark(st, mark, stored(v), {}), {outside}); return; }
      const {ed, state} = saved; if (!ed.isConnected) return;
      const next = rteMarked(saved, mark, stored(v));
      if (!next) {   // nothing selected: set the style for the next characters typed
        rtePaint(ed, state.doc);
        if (!outside) { RTE.saved = saved; rteSetMark(mark, stored(v)); }
        return;
      }
      rteHistInit(ed);
      rtePaint(ed, next.doc);
      rteSave(ed, next.doc, {sel: {s: next.s, e: next.e}});
      if (!outside) { ed.focus({preventScroll: true}); rteRestore(ed, next.s, next.e); }
      rteToolbar();
    },
    cancel: () => {
      RTE.saved = null;
      if (group) { group.restore(groupBefore); return; }
      const {ed, state} = saved; if (!ed.isConnected) return;
      rtePaint(ed, state.doc); ed.focus({preventScroll: true}); rteRestore(ed, state.s, state.e); rteToolbar();
    },
    dismiss: ({outside}) => { RTE.saved = null; if (!outside && saved?.ed.isConnected) { saved.ed.focus({preventScroll: true}); rteRestore(saved.ed, saved.state.s, saved.state.e); } },
  });
}

/* ---------- popovers (menus keep the text selection: their buttons never take focus) ---------- */
function rtePop(anchor, html, cls = '') {
  closePop();
  const p = document.createElement('div');
  p.className = 'st-pop dark ' + cls; p.id = 'st-pop'; p.setAttribute('role', 'menu'); p.innerHTML = html;
  p.style.setProperty('--pbrand', getComputedStyle(anchor).getPropertyValue('--pbrand'));   // popovers live outside the studio root
  document.body.append(p);
  const r = anchor.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  p.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  return p;
}
function closePop() {
  finishColorPicker(true, {outside: true});   // a press elsewhere completes an open colour choice
  $('#st-pop')?.remove();
}
document.addEventListener('mousedown', e => {
  if (e.target.closest?.('.fmt-bar button, #st-pop button, .sp-edit .sp-tools button, [data-act=st-save-draft]')) e.preventDefault();   // keep the editor's selection
  if (!e.target.closest?.('#st-pop') && !e.target.closest?.('[aria-haspopup],[data-act=st-ins],[data-act=st-add-menu],[data-act=fb-color],[data-act=fb-hlcolor],[data-act=fb-link]')) closePop();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#st-pop')) { closePop(); RTE.saved?.ed?.focus(); } });
const popItem = (act, v, label, extra = '', cls = '') => `<button type="button" class="pop-i ${cls}" data-act="${act}" data-v="${esc(v)}" role="menuitem" ${extra}>${label}</button>`;
const rteSaveSel = () => { const ed = RTE.group ? null : RTE.cur; RTE.saved = ed ? {ed, state: rteState(ed)} : null; return RTE.saved; };
Object.assign(ACT, {
  'fb-mark': el => rteToggleMark(el.dataset.v),
  'fb-list': el => rteToggleList(el.dataset.v),
  'fb-align': el => rteAlign(el.dataset.v),
  'fb-clear': () => rteClear(),
  'fb-style': el => { if (!RTE.cur) return; rteSaveSel(); rtePop(el, RT_STYLES.map(([t, l]) => popItem('fb-style-set', t, `<span class="pop-${t}">${l}</span>`)).join(''), 'pop-styles'); },
  'fb-style-set': el => { closePop(); const s = RTE.saved; RTE.saved = null; if (s) rteApply((doc, a, b) => { for (let i = a.b; i <= b.b; i++) if (doc.blocks[i]) { doc.blocks[i].t = el.dataset.v; delete doc.blocks[i].list; } }, {ed: s.ed, state: s.state}); },
  'fb-font': el => { if (!rteTarget()) return; rteSaveSel(); rtePop(el, popItem('fb-font-set', '', 'Page font <small>default</small>') + Object.entries(FONTS).map(([k, [l, fam]]) => popItem('fb-font-set', k, `<span style="font-family:${esc(fam)}">${esc(l)}</span>`)).join(''), 'pop-fonts'); },
  'fb-font-set': el => { closePop(); rteSetMark('font', el.dataset.v || null); },
  'fb-size': el => { if (!rteTarget()) return; rteSaveSel(); rtePop(el, popItem('fb-size-set', '', 'Default') + RT_SIZES.map(z => popItem('fb-size-set', z, `<span>${z}</span>`)).join(''), 'pop-sizes'); },
  'fb-size-set': el => { closePop(); rteSetMark('size', el.dataset.v ? +el.dataset.v : null); },
  'fb-color': el => rteColorPick(el, 'color'),
  'fb-accent': el => {
    if (!RTE.cur || RTE.cur.closest('.sp-btn')) return;
    const {state} = rteSaveSel(), current = rteAccentOf(state);
    const sample = k => `<span class="acc-sample acc-${k}" aria-hidden="true">Aa</span>`;
    rtePop(el, popItem('fb-accent-set', '', `<span class="acc-sample" aria-hidden="true">Aa</span><span>None</span>`) +
      RT_ACCENTS.map(([k, label]) => popItem('fb-accent-set', k, `${sample(k)}<span>${label}</span>`, `aria-checked="${current?.acc === k}"`)).join('') +
      popItem('fb-accent-color', '', `<i class="acc-dot" style="background:${current && current.accColor !== 'brand' ? esc(current.accColor) : current ? 'var(--pbrand)' : ACC_DEFAULT}"></i><span>Accent colour…</span>`, current ? '' : 'disabled'), 'pop-accents');
  },
  'fb-accent-set': el => { closePop(); const s = RTE.saved; RTE.saved = null; if (s) rteAccent(el.dataset.v, s); },
  'fb-accent-color': () => {
    const s = RTE.saved; closePop(); if (!s?.ed.isConnected) return;
    s.ed.focus({preventScroll: true}); rteRestore(s.ed, s.state.s, s.state.e);
    rteColorPick($('.fmt-bar [data-act=fb-accent]'), 'accColor');
  },
  'fb-hlcolor': el => rteColorPick(el, 'hl'),
  'fb-color-set': el => { if (CP) { if (cpSet(el.dataset.v)) finishColorPicker(true); } },
  'fb-hl-set': el => { if (CP) { if (cpSet(el.dataset.v)) finishColorPicker(true); } },
  'fb-link': el => {
    if (!RTE.cur || RTE.cur.hasAttribute('data-rt-line')) return;
    const s = rteSaveSel(), L = s.state.collapsed ? linkAt(s.state.doc, s.state.s) : runsIn(clone(s.state.doc), s.state.s, s.state.e).find(r => r.link);
    const cur = L ? (L.href || L.link) : '';
    const bridge = bridgePage(curPage());
    rtePop(el, `<form class="pop-link" data-on="fb-link-form"><label class="fld"><span>Link to</span><input name="href" value="${esc(cur === '@checkout' ? '' : cur)}" placeholder="https://… or mailto:…" autocomplete="off" spellcheck="false"></label>
      <div class="row-a"><button type="submit" class="btn b-primary b-sm">Apply</button>${popItem('fb-link-ck', '', icon('cart', 14) + (bridge ? ' Vendor product page' : ' Checkout on this page'), '', 'btn b-ghost b-sm')}${cur ? popItem('fb-link-rm', '', 'Remove link', '', 'btn b-ghost b-sm') : ''}</div>
      <p class="fine pop-err" hidden></p><p class="fine">Only secure https:// links and email links are allowed. ${bridge ? 'Use Vendor product page for a tracked link to the approved destination.' : 'Buttons and the checkout link always reach the checkout that is visible on each screen size.'}</p></form>`, 'pop-linkbox');
    setTimeout(() => $('#st-pop input[name=href]')?.focus(), 0);
  },
  'fb-link-ck': () => { const s = RTE.saved; closePop(); RTE.saved = null; rteLink('@checkout', s); },
  'fb-link-rm': () => { const s = RTE.saved; closePop(); RTE.saved = null; rteLink(null, s); },
});
ON.submit['fb-link-form'] = f => {
  const r = rteLink(f.querySelector('input').value, RTE.saved);
  if (!r.ok) { const m = f.querySelector('.pop-err'); m.hidden = false; m.textContent = r.msg; return; }
  closePop(); RTE.saved = null;
};

/* ---------- manual headline breaks ---------- */
// The <br> immediately before (dir -1) or after (dir 1) a collapsed caret, if there is one.
function rtBreakBeside(ed, dir) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || !ed.contains(sel.anchorNode)) return null;
  let node = sel.anchorNode, next;
  if (node.nodeType === 3) {
    if (sel.anchorOffset !== (dir < 0 ? 0 : node.nodeValue.length)) return null;
  } else {
    next = node.childNodes[sel.anchorOffset + (dir < 0 ? -1 : 0)];
  }
  for (;;) {
    while (!next && node !== ed) { next = dir < 0 ? node.previousSibling : node.nextSibling; if (!next) node = node.parentNode; }
    if (!next) return null;
    while (next.nodeType === 1 && next.tagName !== 'BR' && next.childNodes.length) next = dir < 0 ? next.lastChild : next.firstChild;
    if (next.nodeName === 'BR') return next;
    if (next.textContent) return null;
    node = next; next = null;   // skip empty nodes
  }
}

/* ---------- editor events ---------- */
document.addEventListener('focusin', e => {
  const ed = e.target.closest?.('[data-rich][contenteditable]');
  if (ed && RTE.group) { RTE.group = null; $$('.list-selected').forEach(x => x.classList.remove('list-selected')); }
  if (ed) { if (RTE.cur !== ed) { RTE.cur = ed; rteHistInit(ed); } rteToolbar(); }
  else if (!e.target.closest?.('#st-pop, .fmt-bar')) { RTE.cur = null; rteToolbar(); }
});
let rteSelRaf = 0;
document.addEventListener('selectionchange', () => {
  if (!RTE.cur) return;
  cancelAnimationFrame(rteSelRaf); rteSelRaf = requestAnimationFrame(() => { if (RTE.cur?.contains(getSelection().anchorNode)) rteToolbar(); });
});
document.addEventListener('keydown', e => {
  const ed = e.target.closest?.('[data-rich][contenteditable]');
  if (!ed && RTE.group && (e.ctrlKey || e.metaKey) && !e.altKey && !e.target.closest?.('input,textarea,select')) {
    const k = e.key.toLowerCase();
    if (['b', 'i', 'u'].includes(k)) { e.preventDefault(); rteToggleMark(k); }
    else if (k === '\\') { e.preventDefault(); rteClear(); }
    return;
  }
  if (!ed) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (k === 'enter' && ed.hasAttribute('data-rt-br')) {
    e.preventDefault();
    if (e.isComposing) return;
    clearTimeout(rteTypingTimer); rteTypingFlush(ed);   // the break is its own undo step
    document.execCommand('insertLineBreak');
    rteTypingFlush(ed); return;
  }
  // Remove the break ourselves: the browser would also drop the space in front of it.
  const br = !mod && (k === 'backspace' || k === 'delete') && ed.hasAttribute('data-rt-br') && rtBreakBeside(ed, k === 'backspace' ? -1 : 1);
  if (br) {
    e.preventDefault();
    clearTimeout(rteTypingTimer); rteTypingFlush(ed);
    br.remove(); rteInput(ed); clearTimeout(rteTypingTimer); rteTypingFlush(ed); return;
  }
  if (k === 'enter' && ed.hasAttribute('data-rt-line')) { e.preventDefault(); ACT['st-ed-enter']?.(ed, e); return; }
  if (mod && !e.altKey && ['b', 'i', 'u'].includes(k)) { e.preventDefault(); rteToggleMark(k); return; }
  if (mod && k === 'k') { e.preventDefault(); const lb = $('.fmt-bar [data-act=fb-link]'); if (lb) ACT['fb-link'](lb); return; }
  if (mod && k === '\\') { e.preventDefault(); rteClear(); return; }
  if (mod && k === 'z') { e.preventDefault(); rteUndo(ed, e.shiftKey ? 1 : -1); return; }
  if (mod && k === 'y') { e.preventDefault(); rteUndo(ed, 1); return; }
  if (e.key === 'Escape') { ed.blur(); return; }
});
document.addEventListener('beforeinput', e => {
  const ed = e.target.closest?.('[data-rich][contenteditable]'); if (!ed) return;
  const t = e.inputType;
  if (t === 'insertLineBreak' && ed.hasAttribute('data-rt-br')) return;
  if (ed.hasAttribute('data-rt-line') && ['insertParagraph', 'insertLineBreak', 'insertOrderedList', 'insertUnorderedList'].includes(t)) { e.preventDefault(); return; }
  if (t === 'historyUndo' || t === 'historyRedo') { e.preventDefault(); rteUndo(ed, t === 'historyUndo' ? -1 : 1); }
  if (t === 'formatBold' || t === 'formatItalic' || t === 'formatUnderline') { e.preventDefault(); rteToggleMark({formatBold: 'b', formatItalic: 'i', formatUnderline: 'u'}[t]); }
});
// Paste and drop arrive as plain text: foreign markup never enters the editor.
document.addEventListener('paste', e => {
  const ed = e.target.closest?.('[data-ed][contenteditable]'); if (!ed) return;
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
  document.execCommand('insertText', false, ed.hasAttribute('data-rt-line') ? text.replace(/\s*\n\s*/g, ' ') : text);
});
document.addEventListener('drop', e => { if (e.target.closest?.('[data-ed][contenteditable]')) e.preventDefault(); });
// Typing: parse after each input, snapshot for undo when the user pauses.
function rteInput(ed) {
  const doc = rtFromEl(ed, RTE.pending);
  rteSave(ed, doc, {snapshot: false});
  clearTimeout(rteTypingTimer); rteTypingTimer = setTimeout(() => rteTypingFlush(ed), 450);
  // apply the chosen size to typing-style spans created by execCommand (fontSize 7 -> the real size)
  if (RTE.pending.size) ed.querySelectorAll('span[style*="xxx-large"], font[size="7"]').forEach(x => { x.style.fontSize = sizeCss(RTE.pending.size); x.removeAttribute('size'); });
  ed.querySelectorAll('span[style*="rgb(1, 2, 3)"]').forEach(x => { x.style.color = 'var(--brand)'; });
  // the first characters of a new bullet have no wrapper yet: repaint so the list's bold, italic etc. show at once
  const inherit = rteInherit(ed);
  if (['b', 'i', 'u', 'hl'].some(k => inherit[k]) && [...ed.childNodes].some(n => n.nodeType === 3 && n.nodeValue)) {
    const st = rteState(ed);
    rteRender(ed, st.doc, st.s, st.e);
  }
}
try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* older engines */ }
