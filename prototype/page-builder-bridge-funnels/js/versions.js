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
const TERM_FIELDS = ['mechanic', 'unit', 'unitShort', 'tiers', 'refundDays', 'points', 'recovery'];
const termsOf = c => clone(Object.fromEntries(TERM_FIELDS.filter(k => c[k] !== undefined).map(k => [k, c[k]])));
// Captured once at load, before any projection can change DEMO.CAMPAIGNS: version 1 of every campaign.
const ORIG_TERMS = DEMO.CAMPAIGNS.map(c => { const t = termsOf(c); if (c.id === 'unlock') t.recovery = {halfPct: 50, reward: 'bump'}; return t; });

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
const termsState = cid => sameDoc(draftTerms(cid), publishedTerms(cid)) ? 'published' : 'changes';
function projectCampaigns() {
  for (const c of DEMO.CAMPAIGNS) { TERM_FIELDS.forEach(k => { delete c[k]; }); Object.assign(c, clone(publishedTerms(c.id))); }
}
function termIssues(t) {
  const out = [];
  if (!t.tiers.length || t.tiers.some(x => !(x.at >= 1))) out.push('Every reward threshold must be at least 1.');
  for (let i = 1; i < t.tiers.length; i++) if (t.tiers[i].at <= t.tiers[i - 1].at) out.push('Each reward needs a higher threshold than the one before it.');
  return out;
}
function publishTerms(cid) {
  const rec = campRec(cid), issues = termIssues(rec.draft);
  if (issues.length) return {ok: false, issues};
  if (termsState(cid) === 'published') return {ok: true, unchanged: true, no: rec.published};
  const no = rec.versions.reduce((m, v) => Math.max(m, v.no), 0) + 1;
  rec.versions.push(deepFreezeRev({no, at: Date.now(), note: 'Published terms', terms: clone(rec.draft)}));
  rec.published = no;
  return {ok: true, no};
}
const discardTermDraft = cid => { campRec(cid).draft = clone(publishedTerms(cid)); };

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
// progress.js hook: which terms apply to this person in this campaign (null = the campaign as it is today)
DEMO.setTermsFor((p, ci) => {
  const cid = DEMO.CAMPAIGNS[ci].id;
  const identId = p === 0 ? 'maya' : p >= PEOPLE_BASE ? S.idents[p - PEOPLE_BASE]?.id : null;
  if (identId) return enrollmentOf(identId, cid)?.terms || null;
  return DEMO.PEOPLE[p]?.joined[cid] != null ? campRec(cid).versions[0].terms : null;   // seeded people enrolled under version 1
});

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
  CMP(); projectCampaigns();
  for (const k of Object.keys(S.fulfilled || {})) if (/^rw\d+$/.test(k)) delete S.fulfilled[k];   // old positional ids cannot be mapped to a reward safely
  if (!identityList().some(i => i.id === S.persona)) { S.persona = 'maya'; S.pstates = {}; }
  ensureIdentities();
}
function personaBar() {
  return `<div class="pt-as"><div class="pt-in"><label>Viewing as <select data-on="p-persona" aria-label="Viewing as">${identityList().map(i => `<option value="${i.id}" ${i.id === S.persona ? 'selected' : ''}>${esc(i.name)}${i.demo ? ' · demo persona' : ' · from order ' + esc(i.sourceOrderId)}</option>`).join('')}</select></label></div></div>`;
}
ON.change['p-persona'] = el => { switchPersona(el.value); go('p/home'); };
ACT['p-open'] = el => { switchPersona(el.dataset.v); go('p/' + (el.dataset.to || 'home')); };
