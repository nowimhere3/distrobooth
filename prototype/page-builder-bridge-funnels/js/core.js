'use strict';
/* =========================================================================
   Core runtime for the DistroBooth Opus prototype.
   Router, persisted prototype state, shells, icons, charts, tooltip, modal.
   PROTOTYPE ONLY: no network calls, no payments, no tracking, no email.
   State lives in localStorage under its own key and never touches the
   production demo's key (marketplace.lab.v2).
   ========================================================================= */
const EMBED = new URLSearchParams(location.search).has('embed');
const PVFRAME = new URLSearchParams(location.search).has('pv');   // the phone-sized frame inside draft preview
// The Studio and draft preview have their own Desktop/Phone switch, so the prototype's phone frame never wraps them.
const isStudioPath = path => path === 'seller/studio' || path.startsWith('a/studio/');
const ownsDevice = (path, q) => isStudioPath(path) || /^(go|r)\//.test(path) || (path.startsWith('page/') && q.get('preview') === '1');
const STORE_KEY = 'distrobooth.proto.pbbf.v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const F = {
  n: v => Math.round(v).toLocaleString('en-US'),
  c: v => Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : Math.round(v).toLocaleString('en-US'),
  usd: v => '$' + Math.round(v).toLocaleString('en-US'),
  usd2: v => '$' + v.toFixed(2).replace(/\.00$/, ''),
  pct: (a, b, dp = 1) => b ? (100 * a / b).toFixed(dp).replace(/\.0$/, '') + '%' : '—',
  delta: (now, prev) => {
    if (!prev) return {txt: 'new', dir: 0};
    const d = (now - prev) / prev * 100;
    return {txt: (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(0) + '%', dir: Math.sign(Math.round(d))};
  },
};

/* ---------------- persisted prototype state ---------------- */
const fresh = () => ({
  v: 1,
  filters: {campaign: 'all', range: 30, type: 'visitors', source: 'all'},
  lbSort: 'metric', lbQuery: '', lbShowRaw: true,
  labels: true, device: 'desktop', story: null,
  extra: [],                 // simulated activity added during the session (participant side)
  reviewed: {},              // review queue decisions
  fulfilled: {},             // reward ids fulfilled by the seller in the prototype
  participant: {signedIn: true, remember: true, optIn: true, displayName: 'Maya O.', claimed: {}, passkey: false, nudges: 0},   // state of the ACTIVE persona
  persona: 'maya', pstates: {},   // active persona id; saved state of the other personas (see versions.js)
  idents: [], enroll: [], camps: null,   // buyer identities, campaign enrollments, campaign drafts + versions
  recovery: null,            // seller config for checkout recovery (see buyer.js defaults)
  pages: null,               // page document collection with draft/published revisions (see pages.js)
  studio: {sel: null, device: 'desktop', panel: 'content', pageId: null},
  ent: {sessions: {}, orders: [], post: {}, seq: 0},   // entity store: checkout sessions, orders (see store.js)
  setup: null,               // onboarding answers
  builder: null,             // campaign builder draft
});
let S = fresh();
try {
  const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
  if (saved && saved.v === 1) S = {...fresh(), ...saved, participant: {...fresh().participant, ...saved.participant}, studio: {...fresh().studio, ...saved.studio}};
} catch { /* temporary in-memory state */ }
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); return true; }
  catch { return false; }
}
function resetDemo() { S = fresh(); clearAffiliateSession(); save(); location.hash = '#/hub'; render(); if (typeof forgetStudioViews === 'function') forgetStudioViews(); toast('Prototype demo reset'); }

// Re-apply simulated session activity into the demo record set so every view agrees.
const BASE_REC_COUNT = DEMO.REC.length;
function syncExtra() {
  if (typeof prepareState === 'function') prepareState();   // versions.js: identities and campaign terms first
  DEMO.REC.length = BASE_REC_COUNT;
  for (const r of S.extra) if (DEMO.CAMPAIGNS[r.c]) DEMO.REC.push(r);   // (a created campaign joins DEMO.CAMPAIGNS in prepareState, which can run after the first sync)
  DEMO.buildRewards();
}
syncExtra();

/* ---------------- icons ---------------- */
const IP = {
  map: 'M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13M15 7v13',
  gauge: 'M12 14l4-4M4.5 18a9 9 0 1 1 15 0',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3M12 13v4M8.5 21h7M10 17h4',
  mega: 'M3 10v4h3l7 5V5l-7 5zM17 9a3 3 0 0 1 0 6M19.5 6.5a7 7 0 0 1 0 11',
  gift: 'M4 11v10h16V11M2 7h20v4H2zM12 7v14M12 7Q2 7 6 3q4-3 6 4 3-7 6-4 4 4-6 4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  page: 'M4 3h16v18H4zM4 8h16M8 12h8M8 16h5',
  cart: 'M2 3h3l3 12h11l3-9H6M10 20a1 1 0 1 0-2 0 1 1 0 0 0 2 0M20 20a1 1 0 1 0-2 0 1 1 0 0 0 2 0',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12h.01',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 0 1 0 7.5M22 21c0-3-1.5-5-4-5.7',
  user: 'M16 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0M4 21q0-7 8-7t8 7',
  link: 'M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3',
  copy: 'M8 8h13v13H8zM3 16V3h13',
  check: 'M4 12l5 5L20 6', x: 'M6 6l12 12M18 6 6 18',
  right: 'M4 12h16m-6-6 6 6-6 6', back: 'M20 12H4m6-6-6 6 6 6',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  find: 'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0m-2 5 6 6',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  dollar: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  phone: 'M7 2h10v20H7zM11 18h2', monitor: 'M2 4h20v13H2zM8 21h8M12 17v4',
  plus: 'M12 5v14M5 12h14', trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  arrowUp: 'M12 19V5M5 12l7-7 7 7', arrowDown: 'M12 5v14M5 12l7 7 7-7',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  key: 'M15 7a4 4 0 1 1-3.8 5.2L4 19.4V22h3v-2h2v-2h2l1.8-1.8M16 6.5h.01',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  sliders: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  play: 'M7 4l13 8-13 8z',
  star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  refresh: 'M20 11a8 8 0 0 0-14-5L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  download: 'M12 3v12M7 10l5 5 5-5M4 19h16', upload: 'M12 15V3M7 8l5-5 5 5M4 19h16',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  layers: 'm3 8 9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5',
  wand: 'M4 20 15 9M17 3v3M20 6h-3M19 11v2M13 3h-2',
  ticket: 'M3 7h18v3.5a2 2 0 0 0 0 4V18H3v-3.5a2 2 0 0 0 0-4zM15 7v11',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v6M12 7.5h.01',
  store: 'M4 10v11h16V10M2 10l3-7h14l3 7q-2 5-5 0-2 5-5 0-3 5-5 0-3 5-5 0zm8 11v-6h4v6',
  edit: 'M4 20h4L20 8l-4-4L4 16zM14 6l4 4',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  msg: 'M4 5h16v11H9l-5 4z',
  hourglass: 'M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9',
  hand: 'M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7H9a5 5 0 0 1-4-2l-3-4a1.5 1.5 0 0 1 2.3-2L8 15',
};
const icon = (n, size = 18, extra = '') => `<svg class="i ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${IP[n] || IP.dots}"/></svg>`;
const logoMark = (s = 28) => `<svg viewBox="0 0 34 34" width="${s}" height="${s}" aria-hidden="true"><rect width="34" height="34" rx="10" fill="var(--accent)"/><path d="M7 24L16 8h6l-9 16Zm9 0 5-9 6 9Z" fill="#fff"/></svg>`;

/* ---------------- small UI atoms ---------------- */
const CAP = {
  exists: ['Exists today', 'Implemented in the current repo demo (site/)'],
  extends: ['Extends existing', 'Builds on a mechanic that exists in the current repo demo'],
  new: ['New concept', 'Prototype concept only · not implemented in production'],
  mock: ['Simulated', 'Simulated in the browser · no real processing'],
};
const cap = (k, txt) => `<span class="cap cap-${k}" title="${esc(CAP[k][1])}">${esc(txt || CAP[k][0])}</span>`;
const STATUS = {
  verified: ['Verified', 'check'], pending: ['Pending', 'clock'], rejected: ['Rejected', 'x'], rewarded: ['Rewarded', 'gift'],
  redeemed: ['Redeemed', 'check'], issued: ['Issued · unredeemed', 'ticket'], awaiting: ['Awaiting fulfillment', 'hourglass'], review: ['Held for review', 'shield'],
  live: ['Live', 'bolt'], ended: ['Ended', 'clock'], draft: ['Draft', 'edit'], scheduled: ['Scheduled', 'clock'],
};
const STATUS_CLASS = {verified: 'ok', redeemed: 'ok', live: 'ok', pending: 'warn', awaiting: 'warn', scheduled: 'warn', rejected: 'bad', review: 'bad', rewarded: 'gift', issued: 'gift', ended: 'mute', draft: 'mute'};
const status = (k, label) => `<span class="st st-${STATUS_CLASS[k] || 'mute'}">${icon(STATUS[k]?.[1] || 'dots', 13)}${esc(label || STATUS[k]?.[0] || k)}</span>`;
const AV = ['#4b5a8f', '#7a4a6e', '#3a6e64', '#7a5a34', '#5a4a8c', '#3a6686', '#7d4646', '#4f6a3a'];
const avatar = (p, size = 32) => `<span class="av" style="--s:${size}px;background:${AV[p.hue]}" aria-hidden="true">${esc(p.initials)}</span>`;
const btn = (act, label, cls = 'b-primary', val = '', attr = '') => `<button type="button" class="btn ${cls}" data-act="${act}" data-v="${esc(val)}" ${attr}>${label}</button>`;
const a = (href, label, cls = '') => `<a href="#/${href}" class="${cls}">${label}</a>`;
const mech = m => `<span class="mech mech-${m}">${icon({traffic: 'eye', email: 'mail', sales: 'dollar', points: 'star'}[m], 13)}${esc(DEMO.MECHANICS[m].short)}</span>`;
const toggle = (act, on, label, val = '') => `<button type="button" class="tgl" role="switch" aria-checked="${!!on}" data-act="${act}" data-v="${esc(val)}"><span class="tgl-k"></span><span>${label}</span></button>`;
const campaign = id => DEMO.CAMPAIGNS.find(c => c.id === id);
const product = id => DEMO.CATALOG.find(p => p.id === id);
const person = idx => DEMO.PEOPLE[idx];

/* ---------------- toast & modal ---------------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
function openModal(title, body, opts = {}) {
  const d = $('#modal');
  d.className = 'modal ' + (opts.cls || '');
  d.innerHTML = `<div class="m-in"><header><h2>${title}</h2><button class="iconbtn" data-act="close-modal" aria-label="Close">${icon('x')}</button></header><div class="m-body">${body}</div>${opts.foot ? `<footer>${opts.foot}</footer>` : ''}</div>`;
  if (!d.open) d.showModal();
  opts.after?.(d);
}
function closeModal() { const d = $('#modal'); if (d.open) d.close(); }

/* ---------------- tooltip (values lead, labels follow; textContent only) ---------------- */
function showTip(el, ev) {
  const tip = $('#tip'); let rows;
  try { rows = JSON.parse(el.dataset.tip); } catch { rows = [[el.dataset.tip]]; }
  tip.replaceChildren(...rows.map(r => {
    const line = document.createElement('div'); line.className = r.length > 1 ? 'tr' : 'th';
    if (r[2]) { const k = document.createElement('i'); k.style.background = r[2]; line.append(k); }
    const v = document.createElement('b'); v.textContent = r[0]; line.append(v);
    if (r[1]) { const l = document.createElement('span'); l.textContent = r[1]; line.append(l); }
    return line;
  }));
  tip.classList.add('show');
  const box = el.getBoundingClientRect();
  const x = ev && ev.clientX ? ev.clientX : box.left + box.width / 2;
  const y = ev && ev.clientY ? ev.clientY : box.top;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
  tip.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + 'px';
  // crosshair for trend charts
  const tr = el.closest('.trend');
  if (tr && el.dataset.ix != null) {
    const ix = +el.dataset.ix, ys = JSON.parse(tr.dataset.ys), n = ys[0].length;
    const xp = n > 1 ? ix / (n - 1) * 100 : 50;
    const xh = $('.xh', tr); xh.style.left = xp + '%'; xh.style.opacity = 1;
    $$('.dot', tr).forEach((d, i) => { d.style.left = xp + '%'; d.style.top = ys[i][ix] + '%'; d.style.opacity = 1; });
  }
}
function hideTip(el) {
  $('#tip')?.classList.remove('show');
  const tr = el?.closest?.('.trend');
  if (tr) { $('.xh', tr).style.opacity = 0; $$('.dot', tr).forEach(d => d.style.opacity = 0); }
}
document.addEventListener('pointerover', e => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el, e); });
document.addEventListener('pointermove', e => { const el = e.target.closest?.('[data-tip]'); if (el && el.closest('.trend')) showTip(el, e); });
document.addEventListener('pointerout', e => { const el = e.target.closest?.('[data-tip]'); if (el && !el.contains(e.relatedTarget)) hideTip(el); });
document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el); });
document.addEventListener('focusout', e => { const el = e.target.closest?.('[data-tip]'); if (el) hideTip(el); });

/* ---------------- charts (validated palettes; see README) ---------------- */
const RAMP = ['#8a4433', '#b04f33', '#d2603a', '#e88466', '#f4b19c'];   // ordinal, dark→light, single hue
const GRAY = '#6f747b';
const CH = {};
function niceMax(v) {
  if (v <= 0) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
CH.trend = ({labels, series, height = 230, fmt = F.n, ticks = 4}) => {
  const n = labels.length, max = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
  const X = i => n > 1 ? i / (n - 1) * 1000 : 500, Y = v => 100 - v / max * 100;
  const ys = series.map(s => s.values.map(v => +Y(v).toFixed(2)));
  const grid = Array.from({length: ticks + 1}, (_, k) => k / ticks);
  const path = s => s.values.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(2)).join(' ');
  const band = 1000 / Math.max(1, n);
  const xl = [0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1].filter((v, i, arr) => arr.indexOf(v) === i);
  return `<div class="chart trend" style="--h:${height}px" data-ys='${JSON.stringify(ys)}'>
    <div class="yax">${grid.map(g => `<span style="top:${100 - g * 100}%">${esc(fmt(max * g))}</span>`).join('')}</div>
    <div class="plot">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="${esc(series.map(s => s.name).join(' and '))} by day">
        ${grid.map(g => `<line x1="0" x2="1000" y1="${100 - g * 100}" y2="${100 - g * 100}" class="${g ? 'gl' : 'bl'}"/>`).join('')}
        ${series.map(s => s.area ? `<path d="${path(s)} L1000 100 L0 100Z" fill="${s.color}" opacity=".1"/>` : '').join('')}
        ${series.map(s => `<path d="${path(s)}" fill="none" stroke="${s.color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}
        ${labels.map((l, i) => `<rect class="hit" x="${(X(i) - band / 2).toFixed(1)}" y="0" width="${band.toFixed(1)}" height="100" data-ix="${i}" data-tip='${esc(JSON.stringify([[l], ...series.map(s => [fmt(s.values[i]), s.name, s.color])]))}'/>`).join('')}
      </svg>
      <div class="xh"></div>${series.map(s => `<i class="dot" style="--c:${s.color}"></i>`).join('')}
      ${series.filter(s => s.label !== false).map((s, k) => `<span class="endlab" style="top:${ys[k][n - 1]}%">${esc(fmt(s.values[n - 1]))}</span>`).join('')}
    </div>
    <div class="xax">${xl.map(i => `<span style="left:${n > 1 ? i / (n - 1) * 100 : 50}%">${esc(labels[i])}</span>`).join('')}</div>
  </div>`;
};
CH.legend = items => `<div class="legend">${items.map(([name, color, kind]) => `<span><i class="${kind === 'line' ? 'lk' : 'sw'}" style="background:${color}"></i>${esc(name)}</span>`).join('')}</div>`;
CH.hbars = (rows, {fmt = F.n, max, color = 'var(--signal)'} = {}) => {
  const m = max || Math.max(1e-9, ...rows.map(r => r.value));
  return `<div class="hbars">${rows.map(r => `<div class="hb" tabindex="0" data-tip='${esc(JSON.stringify(r.tip || [[fmt(r.value), r.label]]))}'>
    <span class="hb-l">${r.key ? `<i class="sw" style="background:${r.key}"></i>` : ''}${esc(r.label)}</span>
    <span class="hb-t"><span class="hb-f" style="width:${Math.max(.8, r.value / m * 100)}%;background:${r.color || color}"></span><b>${esc(r.display ?? fmt(r.value))}</b></span></div>`).join('')}</div>`;
};
CH.segbar = (parts, {fmt = F.n, label = ''} = {}) => {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return `<div class="segbar" role="img" aria-label="${esc(label + ': ' + parts.map(p => p.name + ' ' + fmt(p.value)).join(', '))}">${parts.filter(p => p.value > 0).map(p => {
    const w = p.value / total * 100;
    return `<span tabindex="0" style="flex:${w} 1 0;background:${p.color};color:${p.ink || '#fff'}" data-tip='${esc(JSON.stringify([[fmt(p.value), p.name], [F.pct(p.value, total, 0), 'of total']]))}'>${w > 11 ? esc(F.pct(p.value, total, 0)) : ''}</span>`;
  }).join('')}</div>${CH.legend(parts.map(p => [p.name, p.color]))}`;
};
CH.spark = (vals, {w = 92, h = 26, color = 'var(--signal)'} = {}) => {
  if (!vals || vals.length < 2) vals = vals?.length ? [vals[0], vals[0]] : [0, 0];
  const m = Math.max(1, ...vals), n = vals.length;
  const pts = vals.map((v, i) => `${(i / (n - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - v / m * (h - 6)).toFixed(1)}`);
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${GRAY}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${pts[n - 1].split(',')[0]}" cy="${pts[n - 1].split(',')[1]}" r="3" fill="${color}"/></svg>`;
};
CH.columns = (cols, {fmt = F.n, h = 150} = {}) => {
  const m = niceMax(Math.max(1, ...cols.map(c => c.value)));
  return `<div class="cols" style="--h:${h}px">${cols.map(c => `<div class="col" tabindex="0" data-tip='${esc(JSON.stringify([[fmt(c.value), c.tipLabel || c.label]]))}'><b>${esc(fmt(c.value))}</b><span class="col-bar" style="height:${c.value / m * 100}%;background:${c.color || 'var(--signal)'}"></span><small>${esc(c.label)}</small></div>`).join('')}</div>`;
};
CH.ring = (value, max, {size = 132, stroke = 11, color = 'var(--brand)', track = 'var(--track)'} = {}) => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, value / max));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-f"/></svg>`;
};
// Distribution Flow: sources → quality gate → outcomes (the replacement for the static 4-step diagram)
CH.flow = t => {
  const SRC = DEMO.SOURCES;
  const filtered = t.raw - t.qual;
  const emailsDone = Math.min(t.qual, t.ev), pend = Math.min(t.qual - emailsDone, t.ep);
  const sales = Math.min(t.qual - emailsDone - pend, t.sales);
  const visitOnly = Math.max(0, t.qual - emailsDone - pend - sales);
  const cols = [
    SRC.map((s, i) => ({id: 's' + i, name: s.name, value: t.src[i].raw, color: s.color})),
    [{id: 'q', name: 'Qualified visitors', value: t.qual, color: RAMP[2]}, {id: 'f', name: 'Filtered out', value: filtered, color: '#4a4e54'}],
    [{id: 'sale', name: 'Referred sales', value: sales, color: RAMP[4]}, {id: 'ev', name: 'Verified emails', value: emailsDone, color: RAMP[3]},
      {id: 'ep', name: 'Emails pending', value: pend, color: RAMP[1]}, {id: 'vo', name: 'Engaged visit only', value: visitOnly, color: RAMP[0]},
      {id: 'rb', name: 'Link previews & bots', value: t.rb, color: '#3d4146'}, {id: 'rr', name: 'Repeat visitors', value: t.rr, color: '#3d4146'},
      {id: 'ro', name: 'Bounced < 5s', value: t.ro, color: '#3d4146'}, {id: 'rs', name: 'Self-visits', value: t.rs, color: '#3d4146'}],
  ];
  const H = 360, PAD = 9, NW = 12, XS = [0, 494, 988];
  const k = Math.min(...cols.map(c => (H - PAD * (c.length - 1)) / Math.max(1, c.reduce((s, n) => s + n.value, 0))));
  const pos = {};
  cols.forEach((col, ci) => {
    const used = col.reduce((s, n) => s + Math.max(n.value ? 1.5 : 0, n.value * k), 0) + PAD * (col.length - 1);
    let y = (H - used) / 2;
    col.forEach(n => { const h = n.value ? Math.max(1.5, n.value * k) : 0; pos[n.id] = {x: XS[ci], y, h, in: 0, out: 0, ...n}; y += h + PAD; });
  });
  const links = [];
  SRC.forEach((s, i) => {
    links.push({from: 's' + i, to: 'q', value: t.src[i].qual, color: s.color});
    links.push({from: 's' + i, to: 'f', value: t.src[i].raw - t.src[i].qual, color: s.color, dim: true});
  });
  for (const id of ['sale', 'ev', 'ep', 'vo']) links.push({from: 'q', to: id, value: pos[id].value, color: pos[id].color});
  for (const id of ['rb', 'rr', 'ro', 'rs']) links.push({from: 'f', to: id, value: pos[id].value, color: '#5a5f66', dim: true});
  const band = l => {
    const A = pos[l.from], B = pos[l.to], h = l.value * k;
    const y0 = A.y + A.out, y1 = B.y + B.in; A.out += h; B.in += h;
    const x0 = A.x + NW, x1 = B.x, xm = (x0 + x1) / 2;
    return `<path d="M${x0} ${y0}C${xm} ${y0} ${xm} ${y1} ${x1} ${y1}L${x1} ${y1 + h}C${xm} ${y1 + h} ${xm} ${y0 + h} ${x0} ${y0 + h}Z" fill="${l.color}" opacity="${l.dim ? .16 : .38}" class="fl" data-tip='${esc(JSON.stringify([[F.n(l.value), A.name + ' → ' + B.name], [F.pct(l.value, A.value, 0), 'of ' + A.name.toLowerCase()]]))}'/>`;
  };
  const svgLinks = links.filter(l => l.value > 0).map(band).join('');
  const nodes = Object.values(pos).filter(n => n.value > 0).map(n => `<rect x="${n.x}" y="${n.y}" width="${NW}" height="${n.h}" rx="2" fill="${n.color}" data-tip='${esc(JSON.stringify([[F.n(n.value), n.name], [F.pct(n.value, t.raw, 1), 'of raw clicks']]))}'/>`).join('');
  const lab = (n, side) => `<span class="fl-lab ${side}" style="top:${((n.y + n.h / 2) / H * 100).toFixed(2)}%;${side === 'l' ? '' : side === 'm' ? 'left:50%' : ''}"><b>${esc(F.n(n.value))}</b> ${esc(n.name)}</span>`;
  return `<div class="flow" style="--fh:${H}px">
    <div class="fl-cols"><span>Where clicks came from</span><span>Quality gate</span><span>What they became</span></div>
    <div class="fl-stage">
      <div class="fl-labs l">${cols[0].filter(n => n.value).map(n => lab(pos[n.id], 'l')).join('')}</div>
      <svg viewBox="0 0 1000 ${H}" preserveAspectRatio="none" role="img" aria-label="Distribution flow from referral sources through the quality gate to outcomes">${svgLinks}${nodes}</svg>
      <div class="fl-labs m">${cols[1].filter(n => n.value).map(n => lab(pos[n.id], 'm')).join('')}</div>
      <div class="fl-labs r">${cols[2].filter(n => n.value).map(n => lab(pos[n.id], 'r')).join('')}</div>
    </div></div>`;
};
// Verification waterfall: the flow's table view, and its mobile layout
CH.waterfall = t => {
  const max = Math.max(1, t.raw);
  const row = (label, v, off, kind, note = '') => `<div class="wf wf-${kind}"><span class="wf-l">${label}</span><span class="wf-t"><span class="wf-f" style="left:${off / max * 100}%;width:${Math.max(.4, v / max * 100)}%"></span></span><b>${kind === 'cut' ? '−' : ''}${F.n(v)}</b><small>${note}</small></div>`;
  let off = t.qual;
  const cuts = [['Link previews & bots', t.rb], ['Repeat visitors (30 days)', t.rr], ['Bounced in under 5 seconds', t.ro], ['Self-visits', t.rs]];
  return `<div class="wfall">
    ${row('Raw clicks', t.raw, 0, 'raw', 'Every click on a share link')}
    ${cuts.map(([l, v]) => { const r = row(l, v, off, 'cut'); off += v; return r; }).join('')}
    ${row('Qualified visitors', t.qual, 0, 'ok', F.pct(t.qual, t.raw) + ' of raw')}
    ${row('Email signups verified', t.ev, 0, 'ok', t.ep ? F.n(t.ep) + ' pending · ' + F.n(t.er) + ' rejected' : F.n(t.er) + ' rejected')}
    ${row('Referred sales', t.sales, 0, 'ok', F.usd(t.rev) + ' · ' + F.n(t.sales - t.salesOk) + ' in refund window')}
  </div>`;
};
// Generic table view twin for charts
CH.table = (head, rows) => `<div class="tview"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/* ---------------- router ---------------- */
const ROUTES = [];
const route = (pattern, fn) => ROUTES.push([new RegExp('^' + pattern.replace(/:(\w+)/g, '([^/]+)') + '$'), fn]);
const ACT = {};         // click handlers: data-act
const ON = {input: {}, change: {}, submit: {}};
let CURRENT = {path: 'hub', q: new URLSearchParams()};
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const i = h.indexOf('?');
  return {path: (i < 0 ? h : h.slice(0, i)) || 'hub', q: new URLSearchParams(i < 0 ? '' : h.slice(i + 1))};
}
const go = to => { if (location.hash === '#/' + to) render(); else location.hash = '/' + to; };

/* ---------------- shells ---------------- */
const PERSONAS = [
  ['hub', 'Map', 'map'], ['seller/command', 'Seller', 'gauge'], ['p/home', 'Participant', 'user'],
  ['page/cutroom', 'Buyer journey', 'cart'], ['shop', 'Marketplace', 'store'], ['a/home', 'Affiliate', 'users'],
];
function personaOf(path) {
  if (path.startsWith('seller')) return 'seller/command';
  if (path.startsWith('p/')) return 'p/home';
  if (path.startsWith('a/')) return 'a/home';
  if (path.startsWith('page') || path.startsWith('go/') || path.startsWith('thanks') || path.startsWith('checkout')) return 'page/cutroom';
  if (path.startsWith('shop')) return 'shop';
  return 'hub';
}
function protoBar(path) {
  const per = personaOf(path);
  return `<div class="pbar" role="banner">
    <a class="pb-brand" href="#/hub">${logoMark(22)}<b>${esc(document.title)}</b></a>
    <span class="pb-demo" title="All people, numbers and events are fictional and generated in your browser">${icon('info', 13)} Demo data</span>
    <nav class="pb-nav" aria-label="Prototype personas">${PERSONAS.map(([to, label, ic]) => `<a href="#/${to}" class="${per === to ? 'on' : ''}">${icon(ic, 15)}<span>${label}</span></a>`).join('')}</nav>
    <div class="pb-end">
      <details class="pb-menu"><summary title="Controls for this prototype, not part of the product">Prototype ${icon('down', 13)}</summary>
        <div class="pb-pop">
          ${ownsDevice(path, CURRENT.q) ? (isStudioPath(path) || CURRENT.q.get('preview') === '1' ? '<p>Use the Desktop / Phone control in Studio or draft preview.</p>' : '') : `<span class="pb-lbl">Show this screen as</span>
          <div class="seg" role="group" aria-label="Prototype device frame">
            <button type="button" data-act="device" data-v="desktop" aria-pressed="${S.device !== 'mobile'}">${icon('monitor', 15)} Desktop</button>
            <button type="button" data-act="device" data-v="mobile" aria-pressed="${S.device === 'mobile'}">${icon('phone', 15)} Phone frame</button>
          </div>`}
          ${toggle('labels', S.labels, 'Labels')}
          <button type="button" class="pb-reset" data-act="reset" title="Erase prototype state in this browser">${icon('refresh', 14)}<span>Reset</span></button>
        </div></details>
    </div></div>`;
}
const SELLER_NAV = [
  ['Distribution', [['seller/command', 'Command center', 'gauge'], ['seller/leaderboard', 'Leaderboard', 'trophy'], ['seller/campaigns', 'Campaigns', 'mega'], ['seller/rewards', 'Rewards', 'gift'], ['seller/review', 'Review queue', 'shield']]],
  ['Selling', [['seller/studio', 'Sales pages', 'page'], ['seller/resources', 'Sales resources', 'copy'], ['seller/recovery', 'Checkout & recovery', 'cart'], ['shop/cutroom', 'Marketplace listing', 'store']]],
  ['Setup', [['seller/setup', 'Getting started', 'spark'], ['seller/tracking', 'Tracking & attribution', 'target']]],
];
function sellerShell(path, title, body, {actions = '', sub = ''} = {}) {
  const open = DEMO.REVIEW.filter(r => !S.reviewed[r.id]).length;
  const nav = SELLER_NAV.map(([g, items]) => `<div class="sn-g"><span>${g}</span>${items.map(([to, label, ic]) => {
    const on = path === to || (to === 'seller/campaigns' && /^seller\/(campaign|builder)/.test(path)) || (to === 'seller/leaderboard' && path.startsWith('seller/participant'));
    return `<a href="#/${to}" class="${on ? 'on' : ''}">${icon(ic, 17)}<span>${label}</span>${to === 'seller/review' && open ? `<em>${open}</em>` : ''}</a>`;
  }).join('')}</div>`).join('');
  return `<div class="seller dark">
    <aside class="sn" aria-label="Seller navigation">
      <div class="sn-ws"><span class="ws-logo" style="background:#5c49cb">K</span><div><b>Kite Studio</b><small>Seller workspace · demo</small></div></div>
      <nav>${nav}</nav>
      <div class="sn-foot"><a href="../../site/index.html#/partners" target="_blank" rel="noopener">${icon('users', 16)}<span>Affiliates</span>${icon('ext', 12)}</a>
        <small>Opens the existing affiliate demo ${cap('exists', 'Exists')}</small></div>
    </aside>
    <div class="sm">
      <header class="sh"><div class="grow"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="sh-a">${actions}</div></header>
      ${body}
    </div></div>`;
}
function filterBar({showType = true, showSource = false, extra = ''} = {}) {
  const f = S.filters;
  return `<div class="fbar" role="group" aria-label="Filters">
    <div class="seg seg-txt" role="group" aria-label="Date range">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], ['all', 'All time']].map(([v, l]) => `<button type="button" data-act="filter" data-k="range" data-v="${v}" aria-pressed="${String(f.range) === String(v)}">${l}</button>`).join('')}</div>
    <label class="sel">${icon('mega', 15)}<select data-on="filter" data-k="campaign" aria-label="Campaign"><option value="all">All campaigns</option>${DEMO.CAMPAIGNS.map(c => `<option value="${c.id}" ${f.campaign === c.id ? 'selected' : ''}>${esc(c.name)}${c.status === 'ended' ? ' (ended)' : ''}</option>`).join('')}</select></label>
    ${showType ? `<div class="seg seg-txt" role="group" aria-label="Referral type">${[['visitors', 'Visitors', 'eye'], ['emails', 'Emails', 'mail'], ['sales', 'Sales', 'dollar']].map(([v, l, ic]) => `<button type="button" data-act="filter" data-k="type" data-v="${v}" aria-pressed="${f.type === v}">${icon(ic, 14)}${l}</button>`).join('')}</div>` : ''}
    ${showSource ? `<label class="sel">${icon('share', 15)}<select data-on="filter" data-k="source" aria-label="Referral source"><option value="all">All sources</option>${DEMO.SOURCES.map(s => `<option value="${s.id}" ${f.source === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
    ${extra}
    <span class="fb-note">${icon('calendar' in IP ? 'calendar' : 'clock', 14)} ${esc(rangeText())}</span>
  </div>`;
}
function rangeText() {
  const r = S.filters.range, to = DEMO.DAYS - 1, from = r === 'all' ? 0 : to - Number(r) + 1;
  return DEMO.dayLabel(from) + ' – ' + DEMO.dayLabel(to) + ', 2026 · demo';
}
function participantShell(body, {back = '', title = ''} = {}) {
  return `<div class="pt light">
    <header class="pt-h"><div class="pt-in">
      ${back ? `<a class="pt-back" href="#/${back}" aria-label="Back">${icon('back', 18)}</a>` : `<span class="pt-logo" style="background:#5c49cb">K</span>`}
      <div class="grow"><b>${title || 'Kite Studio Rewards'}</b><small>Your referral dashboard</small></div>
      ${S.participant.signedIn ? `<a class="pt-me" href="#/p/settings" aria-label="Account">${avatar(person(MYP()), 32)}</a>` : ''}
    </div></header>
    ${personaBar()}
    <main class="pt-in pt-main">${body}</main>
    <footer class="pt-f"><div class="pt-in">${logoMark(16)}<span>Rewards powered by DistroBooth · Demo · Fictional data</span></div></footer>
  </div>`;
}

/* ---------------- mount ---------------- */
let lastPath = '';
function render() {
  if (typeof captureStudioView === 'function') captureStudioView();   // while the old screen is still there
  CURRENT = parseHash();
  const {path, q} = CURRENT;
  if (path !== lastPath && (path.startsWith('a/') || lastPath.startsWith('a/')) && $('#modal')?.open) closeModal();
  // a Studio or preview link followed inside the prototype's phone frame opens in the full window instead
  if (EMBED && !PVFRAME && window.parent !== window && ownsDevice(path, q)) { try { window.parent.location.hash = location.hash; } catch { /* file:// */ } }
  let out = null;
  for (const [re, fn] of ROUTES) {
    const m = path.match(re);
    if (m) { out = fn(...m.slice(1).map(v => v == null ? v : decodeURIComponent(v)), q); break; }
  }
  if (!out) out = {title: 'Not found', html: `<div class="center-msg"><h1>Not in this prototype</h1><p>That screen does not exist.</p>${a('hub', 'Open the prototype map', 'btn b-primary')}</div>`};
  document.body.classList.toggle('no-labels', !S.labels);
  document.body.classList.toggle('embed', EMBED);
  const app = $('#app');
  CURRENT.watch = out.watch;
  if (S.device === 'mobile' && !EMBED && !ownsDevice(path, q)) {
    const src = 'index.html?embed=1' + location.hash;
    const existing = $('#phone-frame');
    if (existing && $('.pbar')) {
      $('.pbar').outerHTML = protoBar(path);
      if (existing.dataset.src !== src) { existing.dataset.src = src; existing.src = src; }
      $('.story')?.remove();
      if (S.story != null) app.insertAdjacentHTML('beforeend', storyPanel());
    } else {
      app.innerHTML = protoBar(path) + `<div class="phone-stage"><div class="phone"><div class="phone-notch"></div><iframe id="phone-frame" title="Mobile preview" data-src="${esc(src)}" src="${esc(src)}"></iframe></div>
        <div class="phone-note"><b>Mobile layout · 390 × 844</b><p>The same screen rendered in a real narrow viewport, so mobile layouts run their own breakpoints rather than a scaled-down desktop.</p><p>Navigate inside the phone, or use the persona tabs above.</p>${btn('device', icon('monitor', 15) + ' Back to desktop', 'b-ghost', 'desktop')}</div></div>${storyPanel()}`;
    }
  } else {
    app.innerHTML = (EMBED ? '' : protoBar(path)) + `<div id="view" class="view">${out.html}</div>` + (EMBED ? '' : storyPanel());
  }
  if (path !== lastPath) { window.scrollTo(0, 0); lastPath = path; }
  out.after?.();
  enhance();
}
function enhance() {
  // animate rings and progress bars in from zero for a touch of life (respecting reduced motion)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('.ring-f').forEach(c => { const d = c.getAttribute('stroke-dasharray'); c.setAttribute('stroke-dasharray', '0 999'); requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute('stroke-dasharray', d))); });
}

/* ---------------- guided walkthrough ---------------- */
const STORY = [
  ['shop', 'Marketplace', 'Listings now show live share-to-earn offers and connect to hosted sales pages.'],
  ['page/cutroom', 'Hosted sales page', 'Checkout sits in the page flow near the bottom, with the guarantee beneath it. Leave the Studio Pack unticked and buy.'],
  ['thanks', 'Order bump recovery', 'The receipt comes first. Then the buyer may join a free referral path to unlock the declined add-on. Joining never adds a charge.'],
  ['p/home', 'Participant dashboard', 'One mobile-first home for every campaign: progress, what is still needed, rewards and sharing.'],
  ['p/access', 'Secure return', 'Magic link or passkey. No password, and share links never grant dashboard access.'],
  ['seller/command', 'Distribution command center', 'Raw clicks pass a quality gate. Every headline number is verified activity.'],
  ['seller/leaderboard', 'Leaderboard', 'Rank by verified visitors, emails or sales. Filter by campaign, date range and source.'],
  ['seller/recovery', 'Recovery settings', 'The seller configures the declined-bump offer: reward, activity, thresholds, destination and fulfillment.'],
  ['seller/studio', 'Sales page studio', 'Sections, one-click checkout, desktop and mobile previews, and bullet import from your own AI assistant.'],
  ['seller/tracking', 'Hosted vs external', 'Native tracking on hosted pages; a tag, decorated links and webhooks for external pages, with honest coverage limits.'],
  ['seller/setup', 'Onboarding', 'DistroBooth detects what the seller already has and adds only the missing pieces.'],
];
function storyPanel() {
  if (S.story == null) return '';
  const i = S.story, [, title, text] = STORY[i];
  return `<aside class="story" aria-label="Guided walkthrough"><div class="st-h"><span>Walkthrough · ${i + 1} of ${STORY.length}</span><button class="iconbtn" data-act="story-exit" aria-label="Exit walkthrough">${icon('x', 15)}</button></div>
    <b>${esc(title)}</b><p>${esc(text)}</p>
    <div class="st-a">${i ? btn('story', icon('back', 14) + ' Back', 'b-ghost b-sm', i - 1) : '<span></span>'}${i < STORY.length - 1 ? btn('story', 'Next ' + icon('right', 14), 'b-primary b-sm', i + 1) : btn('story-exit', 'Finish', 'b-primary b-sm')}</div></aside>`;
}

/* ---------------- global actions ---------------- */
Object.assign(ACT, {
  'close-modal': closeModal,
  reset: el => {
    if (el.dataset.confirm !== 'yes') { el.dataset.confirm = 'yes'; el.querySelector('span').textContent = 'Confirm reset'; setTimeout(() => { if (el.isConnected) { el.dataset.confirm = ''; el.querySelector('span').textContent = 'Reset'; } }, 3500); return; }
    resetDemo();
  },
  labels: () => { S.labels = !S.labels; save(); render(); },
  device: el => { S.device = el.dataset.v; save(); render(); },
  filter: el => { S.filters[el.dataset.k] = el.dataset.v === 'all' || isNaN(el.dataset.v) ? el.dataset.v : Number(el.dataset.v); save(); render(); },
  story: el => { S.story = Number(el.dataset.v); save(); go(STORY[S.story][0]); },
  'story-start': () => { S.story = 0; save(); go(STORY[0][0]); },
  'story-exit': () => { S.story = null; save(); render(); },
  copy: async el => {
    const v = el.dataset.v;
    try { await navigator.clipboard.writeText(v); toast('Copied to clipboard'); }
    catch { toast('Copy blocked by the browser · select the text instead'); }
  },
  go: el => go(el.dataset.v),
});
ON.change.filter = el => { S.filters[el.dataset.k] = el.value; save(); render(); };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (!(el.dataset.act === 'st-pick' && e.target.closest('summary,input,label,select,textarea'))) e.preventDefault();
  try { fn(el, e); } catch (err) { console.error(err); toast(err.message || 'Something went wrong in the prototype'); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const el = e.target.closest('[data-act][tabindex="0"]');
  if (el && el === e.target && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el, e); }
});
for (const type of ['input', 'change']) {
  document.addEventListener(type, e => {
    const el = e.target.closest('[data-on]');
    if (!el) return;
    ON[type][el.dataset.on]?.(el, e);
  });
}
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-on]');
  if (!f) return;
  e.preventDefault();
  ON.submit[f.dataset.on]?.(f, e);
});
$('#modal')?.addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
window.addEventListener('hashchange', render);
// Another tab (or the preview frame) saved. A screen with a `watch` signature redraws only if what it shows changed, and
// keeps this tab's own selection, panel and device, so unrelated saves never interrupt typing.
window.addEventListener('storage', e => {
  if (e.key !== STORE_KEY || !e.newValue) return;
  try {
    const watch = CURRENT.watch, before = watch?.(), mine = {studio: S.studio, lastDeleted: S.lastDeleted, imp: S.imp};
    S = {...fresh(), ...JSON.parse(e.newValue)};
    if (watch) Object.assign(S, mine);
    syncExtra();
    if (!watch || watch() !== before) render();
  } catch { /* ignore */ }
});
document.addEventListener('click', e => { const m = $('.pb-menu[open]'); if (m && !m.contains(e.target)) m.open = false; });
document.addEventListener('keydown', e => { const m = e.key === 'Escape' && $('.pb-menu[open]'); if (m) m.open = false; });
