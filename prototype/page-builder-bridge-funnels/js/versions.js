'use strict';
/* Campaign versions, participant identity and enrollment (Phase 0, part C).
   - Campaign: independently editable DRAFT terms plus immutable published VERSIONS.
     Terms = qualifying activity (mechanic), reward tiers/thresholds, and recovery-offer terms.
     The published version is the one authority: DEMO.CAMPAIGNS is only a projection of it
     for views about "the campaign today" (lists, drilldown, new enrollments).
   - Identity: Maya is an explicit demo persona; each simulated buyer gets their own identity.
   - Enrollment: {identity, campaign, versionNo, sourceOrderId, frozen terms}. Progress and rewards
     are always computed against the enrollment's frozen terms, never against newer versions.
   Verification stays simulated. This file adds no commission logic of any kind. */

const PEOPLE_BASE = DEMO.PEOPLE.length;   // seeded people occupy 0..63; buyer identities are appended after them
const TERM_FIELDS = ['name', 'mechanic', 'unit', 'unitShort', 'tiers', 'refundDays', 'points', 'recovery', 'rules', 'settings'];
const BASE_CAMPS = DEMO.CAMPAIGNS.length;   // seeded campaigns; campaigns created in the builder are appended after them
const termsOf = c => clone(Object.fromEntries(TERM_FIELDS.filter(k => c[k] !== undefined).map(k => [k, c[k]])));
// Captured once at load, before any projection can change DEMO.CAMPAIGNS: version 1 of every campaign.
const ORIG_TERMS = DEMO.CAMPAIGNS.map(c => { const t = termsOf(c); delete t.name; if (c.id === 'unlock') t.recovery = {halfPct: 50, reward: 'bump'}; return t; });

/* ---------- campaign drafts and versions ---------- */
function CMP() {
  if (!S.camps) {
    S.camps = {};
    DEMO.CAMPAIGNS.forEach((c, i) => { S.camps[c.id] = {id: c.id, draft: clone(ORIG_TERMS[i]), versions: [{no: 1, at: SEED_AT, note: 'Original terms', terms: clone(ORIG_TERMS[i])}], published: 1}; });
  }
  for (const k of Object.keys(S.camps)) S.camps[k].versions.forEach(v => Object.isFrozen(v) || deepFreezeRev(v));
  return S.camps;
}
const campRec = cid => CMP()[cid];
const publishedVersion = cid => campRec(cid).versions.find(v => v.no === campRec(cid).published);
const publishedTerms = cid => publishedVersion(cid).terms;
const draftTerms = cid => campRec(cid).draft;
const termsState = cid => !campRec(cid).published ? 'unpublished' : sameDoc(draftTerms(cid), publishedTerms(cid)) ? 'published' : 'changes';

/* ---------- builder vocabulary (labels shown in the campaign views once terms carry settings) ---------- */
const SET_LABEL = {
  join: {buyers: 'Buyers after checkout (post-purchase)', customers: 'Existing customers (invite)', anyone: 'Anyone with the join page', bump: 'Buyers who declined an order bump'},
  destination: {hosted: 'Hosted sales page', listing: 'Marketplace listing', external: 'External page · kitestudio.co', signup: 'Email signup page'},
};
const RULE_DEFAULTS = {engaged: 8, window: 30, optin: true, disposable: true, refund: 14, cap: 40, review: 100, stack: false};
const SEED_SETTINGS = {
  unlock: {join: 'bump', destination: 'hosted', leaderboard: true, display: 'first-initial', disclose: true, ends: ''},
  launch: {join: 'anyone', destination: 'hosted', leaderboard: true, display: 'first-initial', disclose: true, ends: ''},
  ambassador: {join: 'customers', destination: 'listing', leaderboard: false, display: 'first-initial', disclose: true, ends: ''},
  fall: {join: 'customers', destination: 'external', leaderboard: true, display: 'first-initial', disclose: true, ends: ''},
};
const SEED_NAMES = Object.fromEntries(DEMO.CAMPAIGNS.map(c => [c.id, c.name]));
const KIND_OUT = {coupon: 'Coupon', fixed: 'Fixed amount', free: 'Free product', upgrade: 'Free product', credit: 'Store credit'};
const KIND_IN = {'Coupon': 'coupon', 'Fixed amount': 'fixed', 'Free product': 'free', 'Store credit': 'credit'};
const TIER_VALUE = {coupon: 10, fixed: 10, credit: 10, upgrade: 20, free: 15};   // the builder's existing planning values

// DEMO.CAMPAIGNS is a projection of the published versions. Campaigns made in the builder join it when first published.
function syncCreated() {
  DEMO.CAMPAIGNS.length = BASE_CAMPS;
  for (const k of Object.keys(DEMO.ci)) if (DEMO.ci[k] >= BASE_CAMPS) delete DEMO.ci[k];
  // indexes follow publication order, so a stored campaign index (e.g. in simulated activity) never moves
  for (const r of Object.values(CMP()).filter(r => r.created && r.published).sort((x, y) => x.pubSeq - y.pubSeq)) {
    DEMO.ci[r.id] = DEMO.CAMPAIGNS.length;
    DEMO.CAMPAIGNS.push({id: r.id, name: r.id, mechanic: 'email', status: 'live', start: DEMO.DAYS - 1, end: null, product: 'cutroom', origin: 'Campaign builder', join: '', destination: '', unit: '', unitShort: '', emails: false, intensity: 0, leaderboard: true, tiers: []});
  }
}
function projectCampaigns() {
  syncCreated();
  for (const c of DEMO.CAMPAIGNS) {
    TERM_FIELDS.forEach(k => { delete c[k]; });
    const t = clone(publishedTerms(c.id)); Object.assign(c, t);
    c.name = t.name || SEED_NAMES[c.id] || c.id;
    c.emails = t.mechanic === 'email' || t.mechanic === 'points';
    if (t.settings) { c.join = SET_LABEL.join[t.settings.join]; c.destination = SET_LABEL.destination[t.settings.destination]; c.leaderboard = t.settings.leaderboard; }
  }
}
function termIssues(t, cid) {
  const out = [];
  if (!t.tiers.length || t.tiers.some(x => !(x.at >= 1))) out.push('Every reward threshold must be at least 1.');
  for (let i = 1; i < t.tiers.length; i++) if (t.tiers[i].at <= t.tiers[i - 1].at) out.push('Each reward needs a higher threshold than the one before it.');
  if (cid === 'unlock' && t.tiers.length < 2) out.push('Studio Pack Unlock needs both reward tiers: checkout recovery uses the half-off and the free threshold.');
  if (!String(t.name ?? SEED_NAMES[cid] ?? '').trim()) out.push('The campaign needs a name.');
  return out;
}

/* ---------- campaign builder <-> campaign DRAFT terms (the builder holds no terms of its own) ---------- */
function formOf(cid) {
  const t = draftTerms(cid), set = t.settings || SEED_SETTINGS[cid], pts = t.points || {visit: 1, email: 10, sale: 30};
  const rules = {...RULE_DEFAULTS, ...(t.rules || {})}; if (t.mechanic === 'sales' && t.refundDays != null) rules.refund = t.refundDays;
  return {name: t.name || SEED_NAMES[cid], mechanic: t.mechanic, points: {...pts}, rules, ...set,
    tiers: t.tiers.map(x => ({at: x.at, kind: x.bk || KIND_IN[x.kind] || 'free', label: x.label}))};
}
function termsFromForm(b, prev, cid) {
  const t = clone(prev), seed = SEED_SETTINGS[cid];
  if (!seed || b.name !== SEED_NAMES[cid]) t.name = b.name; else delete t.name;
  if (b.mechanic !== t.mechanic) { t.mechanic = b.mechanic; [t.unit, t.unitShort] = UNITS[b.mechanic]; }
  if (b.mechanic === 'points') t.points = {visit: b.points.visit, email: b.points.email, sale: b.points.sale}; else delete t.points;
  if (b.mechanic === 'sales') t.refundDays = b.rules.refund; else delete t.refundDays;
  t.tiers = b.tiers.map((x, i) => {
    const p = (prev.tiers || [])[i], kind = KIND_OUT[x.kind];
    if (p && p.label === x.label && p.kind === kind && (p.bk || KIND_IN[p.kind]) === x.kind) return {...p, at: x.at};
    return {at: x.at, label: x.label, value: TIER_VALUE[x.kind], kind, ...(x.kind === 'upgrade' ? {bk: 'upgrade'} : {})};
  });
  const rules = Object.fromEntries(Object.entries(b.rules).filter(([k, v]) => v !== RULE_DEFAULTS[k]));
  if (Object.keys(rules).length) t.rules = rules; else delete t.rules;
  const set = {join: b.join, destination: b.destination, leaderboard: !!b.leaderboard, display: b.display, disclose: !!b.disclose, ends: b.ends || ''};
  if (seed && sameDoc(set, seed)) delete t.settings; else t.settings = set;
  return t;
}
const writeDraft = (cid, b) => { campRec(cid).draft = termsFromForm(b, draftTerms(cid), cid); };
function newCampaignId(name) {
  const base = 'c_' + (String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'campaign');
  let id = base, n = 2; while (CMP()[id]) id = base + '-' + n++;
  return id;
}
// A new campaign starts as an unpublished draft record. It is not a campaign (no reporting, no enrollments) until published.
function createCampaignDraft(b) {
  const id = newCampaignId(b.name), base = {tiers: []};
  CMP()[id] = {id, created: true, draft: termsFromForm(b, base, id), versions: [], published: 0};
  return id;
}
function publishTerms(cid) {
  const rec = campRec(cid), issues = termIssues(rec.draft, cid);
  if (issues.length) return {ok: false, issues};
  if (termsState(cid) === 'published') return {ok: true, unchanged: true, no: rec.published};   // (an unpublished draft is never 'published')
  if (rec.created && !rec.pubSeq) rec.pubSeq = Object.values(CMP()).reduce((m, r) => Math.max(m, r.pubSeq || 0), 0) + 1;
  const no = rec.versions.reduce((m, v) => Math.max(m, v.no), 0) + 1;
  rec.versions.push(deepFreezeRev({no, at: Date.now(), note: no === 1 ? 'Launched' : 'Published terms', terms: clone(rec.draft)}));
  rec.published = no;
  return {ok: true, no};
}
const discardTermDraft = cid => { if (campRec(cid).published) campRec(cid).draft = clone(publishedTerms(cid)); };

/* ---------- recovery-offer terms live in the campaign version, not in presentation state ---------- */
const TERM_KEYS = ['reward', 'activity', 'half', 'free', 'halfPct'];
const UNITS = {traffic: ['qualified visitors', 'qualified visitors'], email: ['verified email signups', 'verified signups'], sales: ['referred sales', 'sales'], points: ['points', 'points']};
const REWARD_NAME = {bump: 'Studio Pack', coupon: 'Studio Pack coupon', other: 'Caption Styles pack', credit: '$20 store credit'};
const recoveryTerms = t => ({activity: t.mechanic, half: t.tiers[0].at, free: t.tiers[1].at, halfPct: t.recovery?.halfPct ?? 50, reward: t.recovery?.reward ?? 'bump'});
function setTermField(k, v) {
  const t = draftTerms('unlock'), cur = recoveryTerms(t); cur[k] = v;
  if (k === 'activity') {
    t.mechanic = v; [t.unit, t.unitShort] = UNITS[v];
    if (v === 'points') t.points = {visit: 1, email: 10, sale: 30}; else delete t.points;
    if (v === 'sales') t.refundDays = 14; else delete t.refundDays;
  }
  const name = REWARD_NAME[cur.reward], price = R().bumpPrice;
  t.recovery = {halfPct: cur.halfPct, reward: cur.reward};
  t.tiers = [
    {at: cur.half, label: `${cur.halfPct}% off the ${name}`, value: Math.round(price * cur.halfPct / 100), kind: 'Coupon'},
    {at: cur.free, label: cur.reward === 'credit' ? name : `${name} free`, value: price, kind: cur.reward === 'credit' ? 'Store credit' : 'Free product'},
  ];
}

/* ---------- identities (explicit personas) ---------- */
const MAYA_ID = {id: 'maya', person: 0, first: 'Maya', name: 'Maya O.', email: 'maya.o•••@gmail.com', rawEmail: 'maya.okafor@example.com', slug: 'maya7k', code: 'MAYA', demo: true};
function decorate(i) {
  const local = i.rawEmail.split('@')[0], dom = i.rawEmail.split('@')[1] || 'example.com';
  const first = (local.replace(/[^a-z]+/gi, ' ').trim().split(' ')[0] || 'You').replace(/^./, ch => ch.toUpperCase());
  let h = 0; for (const ch of i.rawEmail) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return {...i, first, name: first, email: local[0] + '•••@' + dom, slug: first.toLowerCase() + h.toString(36).slice(0, 3), code: first.toUpperCase().slice(0, 6), demo: false};
}
const identityList = () => [MAYA_ID, ...S.idents.map(decorate)];
const activeIdentity = () => identityList().find(i => i.id === S.persona) || MAYA_ID;
const MYP = () => activeIdentity().person;
function createBuyerIdentity(order) {
  const id = 'u_' + order.email.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  if (!S.idents.some(i => i.id === id)) { S.idents.push({id, person: PEOPLE_BASE + S.idents.length, rawEmail: order.email, sourceOrderId: order.id, at: Date.now()}); ensureIdentities(); }
  return decorate(S.idents.find(i => i.id === id));
}
// Buyer identities appear in DEMO.PEOPLE (so seller views can name them). Rebuilt from state on every sync.
function ensureIdentities() {
  DEMO.PEOPLE.length = PEOPLE_BASE;
  for (const raw of S.idents) {
    const i = decorate(raw);
    DEMO.PEOPLE.push({id: 'p' + i.person, idx: i.person, first: i.first, last: '', name: i.first + ' (buyer)', display: i.first, initials: i.first[0], hue: i.person % 8, city: 'Demo', activity: 0, mix: [1, 0, 0, 0, 0], quality: 1, public: true, joined: Object.fromEntries(S.enroll.filter(e => e.participantId === i.id).map(e => [e.campaignId, DEMO.DAYS - 1])), flagged: null, email: i.email});
  }
}

/* ---------- enrollments ---------- */
const enrollmentsOf = identId => identId === 'maya'
  ? Object.keys(DEMO.MAYA.joined).map(cid => ({id: 'en_maya_' + cid, participantId: 'maya', campaignId: cid, versionNo: 1, terms: campRec(cid).versions[0].terms, seeded: true}))
  : S.enroll.filter(e => e.participantId === identId);
const enrollmentOf = (identId, cid) => enrollmentsOf(identId).find(e => e.campaignId === cid) || null;
const enrollmentById = id => S.enroll.find(e => e.id === id) || null;
function enrollBuyer(order, cid = 'unlock') {
  const ident = createBuyerIdentity(order);
  let en = enrollmentOf(ident.id, cid);
  if (!en) {
    const v = publishedVersion(cid);   // new enrollments take whatever is published right now
    en = {id: 'en_' + (S.enroll.length + 1), participantId: ident.id, campaignId: cid, versionNo: v.no, sourceOrderId: order.id, at: Date.now(), terms: clone(v.terms)};
    S.enroll.push(en); ensureIdentities();
  }
  return {en, ident};
}
// Which terms version (and frozen terms) applies to this person in this campaign; null = not enrolled.
function enrollmentFor(p, cid) {
  const identId = p === 0 ? 'maya' : p >= PEOPLE_BASE ? S.idents[p - PEOPLE_BASE]?.id : null;
  if (identId) { const en = enrollmentOf(identId, cid); return en ? {versionNo: en.versionNo, terms: en.terms} : null; }
  return DEMO.PEOPLE[p]?.joined[cid] != null ? {versionNo: 1, terms: campRec(cid).versions[0].terms} : null;   // seeded people enrolled under version 1
}
// progress hook (data.js): the terms a participant's progress, rewards and aggregates are measured against
DEMO.setTermsFor((p, ci) => enrollmentFor(p, DEMO.CAMPAIGNS[ci].id)?.terms || null);

/* ---------- persona switching: states never merge ---------- */
function newParticipantState(ident) { return {signedIn: true, remember: true, optIn: true, displayName: ident.first, claimed: {}, passkey: false, nudges: 0}; }
function switchPersona(id) {
  const ident = identityList().find(i => i.id === id);
  if (!ident || id === S.persona) return;
  S.pstates[S.persona] = S.participant;
  S.participant = S.pstates[id] || newParticipantState(ident);
  delete S.pstates[id];
  S.persona = id; save();
}
function prepareState() {
  CMP();
  if (S.drafts) {   // legacy builder drafts (saved before campaigns had versions) become campaign drafts; nothing is lost
    for (const d of S.drafts) { try { createCampaignDraft({...builderDefault(d.mechanic), ...d}); } catch { /* skip an unreadable legacy draft */ } }
    delete S.drafts;
  }
  delete S.builderFrom;
  projectCampaigns();
  for (const k of Object.keys(S.fulfilled || {})) if (/^rw\d+$/.test(k)) delete S.fulfilled[k];   // old positional ids cannot be mapped to a reward safely
  if (!identityList().some(i => i.id === S.persona)) { S.persona = 'maya'; S.pstates = {}; }
  ensureIdentities();
}
function personaBar() {
  return `<div class="pt-as"><div class="pt-in"><label>Viewing as <select data-on="p-persona" aria-label="Viewing as">${identityList().map(i => `<option value="${i.id}" ${i.id === S.persona ? 'selected' : ''}>${esc(i.name)}${i.demo ? ' · demo persona' : ' · from order ' + esc(i.sourceOrderId)}</option>`).join('')}</select></label></div></div>`;
}
ON.change['p-persona'] = el => { switchPersona(el.value); go('p/home'); };
ACT['p-open'] = el => { switchPersona(el.dataset.v); go('p/' + (el.dataset.to || 'home')); };
