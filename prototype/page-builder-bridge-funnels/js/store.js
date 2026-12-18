'use strict';
/* Minimal entity store for the checkout and order boundary (Phase 0, part A).
   - Offer: derived from the catalog product, priced in integer cents.
   - Checkout session: ONE per product/offer. Plan, bump, coupon and buyer input
     live here, so nothing can leak between unrelated products.
   - quote(): the single authoritative price calculation, integer cents only.
   - Order: an immutable, frozen snapshot created at simulated payment.
   Everything lives under S.ent, in this prototype's own localStorage key. */

const cents = dollars => Math.round(dollars * 100);
const usdC = c => (c < 0 ? '−$' : '$') + (Math.abs(c) / 100).toFixed(2);

/* ---------- offers (read-only views over the catalog) ---------- */
function offerOf(p) {
  const plans = {once: {label: 'One-time license', cents: cents(p.price)}};
  if (p.plan) plans.month = {label: 'Monthly', cents: cents(p.plan)};
  // Only Cutroom has a configured order bump in the prototype (seller settings).
  const bump = p.id === 'cutroom' ? {id: p.id + '-bump@v1', name: p.upgrade, cents: cents(R().bumpPrice)} : null;
  return {id: p.id + '@v1', productId: p.id, version: 1, plans, bump};
}

/* ---------- checkout sessions (one per product/offer) ---------- */
const ENT = () => {
  const e = S.ent || (S.ent = {sessions: {}, orders: [], post: {}, seq: 0});
  if (!e.redemptions) e.redemptions = {};   // stable reward id -> {orderId, identityId, at, discountCents}
  e.orders.forEach(o => Object.isFrozen(o) || deepFreeze(o));   // saved orders are re-frozen after a reload
  return e;
};
function session(p) {
  const e = ENT(), o = offerOf(p);
  let s = e.sessions[p.id];
  if (!s || s.offerId !== o.id) s = e.sessions[p.id] = {productId: p.id, offerId: o.id, plan: 'once', bump: false, coupon: '', couponDraft: null, email: 'you@example.com'};
  if (!o.plans[s.plan]) s.plan = 'once';
  if (!o.bump) s.bump = false;
  return s;
}

/* ---------- the single quote selector (integer cents) ---------- */
function quote(p) {
  const s = session(p), o = offerOf(p);
  const base = o.plans[s.plan].cents, bump = s.bump && o.bump ? o.bump.cents : 0;
  const code = (s.coupon || '').trim().toUpperCase();
  let off = 0, note = '';
  if (code === 'FIRST20') { off = Math.round(base * 20 / 100); note = 'FIRST20 · 20% off ' + (s.plan === 'month' ? 'the first month' : p.name); }
  else if (code === 'MAYA-STUDIO-50') {
    if (bump) { off = Math.round(bump / 2); note = 'Reward coupon · 50% off the ' + o.bump.name; }
    else note = o.bump ? 'This coupon applies to the ' + o.bump.name + '. Tick the add-on to use it.' : 'This coupon does not apply to ' + p.name + '.';
  } else if (code) note = 'Code not recognized';
  const lines = [{key: 'base', label: p.name + (s.plan === 'month' ? ' · first month' : ''), cents: base}];
  if (bump) lines.push({key: 'bump', label: o.bump.name + ' add-on', cents: bump});
  return {base, bump, off, total: base + bump - off, note, ok: !code || off > 0, lines, plan: s.plan, offerId: o.id};
}
const priceLine = p => { const q = quote(p); return usdC(q.total) + (q.plan === 'month' ? ' first month' : ' today'); };

/* ---------- orders (immutable snapshots) ---------- */
function deepFreeze(o) { Object.values(o).forEach(v => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); }
function placeOrder(p, {customerName = '', guarantee = liveTerms(p.id)} = {}) {
  const e = ENT(), s = session(p), q = quote(p), o = offerOf(p);
  const attribution = orderAffiliateTouch(p.id, s.email, e.orders);
  e.seq++;
  const order = deepFreeze({
    id: 'KS-' + (10480 + e.seq), at: Date.now(), test: true, status: 'simulated',
    productId: p.id, productName: p.name, productMaker: p.maker, offerId: o.id, plan: q.plan, planLabel: o.plans[q.plan].label,
    lines: q.lines.map(l => ({...l})), discountCents: q.off, couponNote: q.note && q.off ? q.note : '', totalCents: q.total,
    guarantee: cleanTerms(guarantee),   // snapshot the terms shown with the checkout
    ...(customerName ? {customerName} : {}),
    email: s.email, hasBump: !!q.bump, bumpName: q.bump ? o.bump.name : null, bumpOfferCents: o.bump ? o.bump.cents : 0,
    ...(attribution ? {attribution} : {}),
  });
  e.orders.push(order);
  e.post[order.id] = {joined: false, declined: false, bought: false};
  // fresh session for the next purchase of this product; coupon and bump never carry over
  delete e.sessions[p.id];
  return order;
}
const orderById = id => ENT().orders.find(o => o.id === id) || null;
const latestOrder = () => { const o = ENT().orders; return o[o.length - 1] || null; };
const postOf = id => ENT().post[id] || (ENT().post[id] = {joined: false, declined: false, bought: false});

/* ---------- reward-coupon redemption (Studio Pack coupon from the recovery campaign) ---------- */
// The code a participant sees for a reward. Seeded rewards may carry their own code (Maya's story).
const rewardCode = w => {
  const ident = identityList().find(i => i.person === w.p), c = DEMO.CAMPAIGNS[w.c];
  return w.code || ((ident?.code || 'P' + w.p) + '-' + c.id.toUpperCase().slice(0, 5) + '-' + (w.tier + 1) * 7);
};
// Is this reward redeemable by this participant right now? Terms come from the participant's own enrollment.
function redeemCheck(rewardId, ident) {
  const w = DEMO.REWARDS.find(x => x.id === rewardId);
  if (!w) return {ok: false, why: 'unknown', msg: 'We can’t find that reward.'};
  if (w.p !== ident.person) return {ok: false, why: 'other', msg: 'This reward belongs to another participant. Switch to the right account to use it.'};
  const red = ENT().redemptions[w.id];
  if (red || rewardStatus(w) === 'redeemed') return {ok: false, why: 'redeemed', orderId: red?.orderId || null, msg: 'This reward has already been redeemed.'};
  const c = DEMO.CAMPAIGNS[w.c], en = enrollmentOf(ident.id, c.id), tier = en?.terms.tiers[w.tier];
  if (c.id !== 'unlock' || !en || !tier || !/coupon/i.test(tier.kind)) return {ok: false, why: 'terms', msg: 'This reward isn’t a Studio Pack coupon under your campaign terms.'};
  if (pStatus(w) !== 'ready') return {ok: false, why: 'not-ready', msg: 'This reward isn’t ready to use yet.'};
  return {ok: true, w, en, tier, code: rewardCode(w)};
}
function rewardQuote(chk) {
  const o = offerOf(product('cutroom')), base = o.bump.cents, pct = chk.en.terms.recovery?.halfPct ?? 50, off = Math.round(base * pct / 100);
  return {lines: [{key: 'addon', label: o.bump.name + ' add-on', cents: base}], base, off, total: base - off, note: `Reward ${chk.code} · ${pct}% off the ${o.bump.name}`, bumpName: o.bump.name, offerId: o.bump.id};
}
// Creates the simulated order, records the redemption against the stable reward id, marks the reward redeemed. Re-checks first.
function redeemReward(rewardId, ident) {
  const chk = redeemCheck(rewardId, ident);
  if (!chk.ok) return {ok: false, chk};
  const e = ENT(), q = rewardQuote(chk);
  e.seq++;
  const order = deepFreeze({
    id: 'KS-' + (10480 + e.seq), at: Date.now(), test: true, status: 'simulated', kind: 'reward-addon',
    productId: 'cutroom', productName: q.bumpName, offerId: q.offerId, plan: 'once', planLabel: 'Add-on',
    lines: q.lines.map(l => ({...l})), discountCents: q.off, couponNote: q.note, totalCents: q.total,
    email: ident.rawEmail, hasBump: false, bumpName: null, bumpOfferCents: 0,
    reward: {id: chk.w.id, code: chk.code, campaignId: 'unlock', versionNo: chk.en.versionNo}, parentOrderId: chk.en.sourceOrderId || null,
  });
  e.orders.push(order);
  e.post[order.id] = {joined: false, declined: false, bought: false};
  e.redemptions[chk.w.id] = {orderId: order.id, identityId: ident.id, at: Date.now(), discountCents: q.off};
  S.fulfilled[chk.w.id] = 'redeemed';
  return {ok: true, order};
}
