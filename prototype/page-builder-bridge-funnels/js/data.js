'use strict';
/* =========================================================================
   DEMO DATA · DistroBooth "Opus One Page Update" prototype
   -------------------------------------------------------------------------
   Every person, product, number, order, email and event in this file is
   FICTIONAL. It is generated deterministically in the browser from a fixed
   seed. Nothing is read from, or sent to, any server. This is not production
   data, production logic, live tracking, payment or reward fulfillment.
   The catalog mirrors site/config.js (read-only copy; production untouched).
   ========================================================================= */
const DEMO = (() => {
  const DAYS = 90;                         // day index 0 … 89; 89 = demo "today"
  const TODAY = Date.UTC(2026, 11, 16);    // fixed so numbers never drift
  const DAY_MS = 864e5;
  const dateOf = d => new Date(TODAY - (DAYS - 1 - d) * DAY_MS);
  const dayLabel = d => dateOf(d).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});

  /* ---------- seeded randomness (mulberry32) ---------- */
  let seed = 0x5eed1216;
  function rnd() {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function gauss() { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function poisson(l) {
    if (l <= 0) return 0;
    if (l > 25) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss()));
    const L = Math.exp(-l); let k = 0, p = 1;
    do { k++; p *= rnd(); } while (p > L);
    return k - 1;
  }
  function binom(n, p) {
    if (n <= 0 || p <= 0) return 0;
    if (n > 60) { const m = n * p; return Math.max(0, Math.min(n, Math.round(m + Math.sqrt(m * (1 - p)) * gauss()))); }
    let k = 0; for (let i = 0; i < n; i++) if (rnd() < p) k++; return k;
  }

  /* ---------- catalog (mirror of site/config.js) ---------- */
  const CATALOG = [
    {id: 'cutroom', name: 'Cutroom', line: 'Turn one recording into ready-to-post clips.', category: 'Content', maker: 'Kite Studio', price: 39, plan: 15, votes: 184, color: '#5c49cb', upgrade: 'Studio Pack', upgradePrice: 20, perks: '12 caption styles, title animations and export presets.', viral: 'Share to unlock the Studio Pack', hosted: true, guarantee: {days: 30}},
    {id: 'wave', name: 'Waveform', line: 'Polish voice tracks and trim long pauses.', category: 'Content', maker: 'Sound Works', price: 24, votes: 132, color: '#1c6959', upgrade: 'Mastering pack', upgradePrice: 12, perks: 'Broadcast settings and a library of voice presets.', guarantee: {days: 30}},
    {id: 'orbit', name: 'Orbit', line: 'See which partners are bringing in customers.', category: 'Growth', maker: 'Day Shift', price: 49, votes: 120, color: '#2a58bc', upgrade: 'Partner pack', upgradePrice: 15, perks: 'Attribution templates and monthly partner summaries.', viral: '25 visitors → 30% off', guarantee: {days: 30}},
    {id: 'stack', name: 'Daystack', line: 'Sort scattered tasks into one daily plan.', category: 'Productivity', maker: 'Apricot Lab', price: 19, votes: 99, color: '#b14a25', upgrade: 'Planning pack', upgradePrice: 9, perks: 'A weekly review, meeting planner and focus templates.', guarantee: {days: 30}},
    {id: 'pulse', name: 'Reply Kit', line: 'Keep sales follow-ups from slipping away.', category: 'Sales', maker: 'Oak & Lake', price: 29, votes: 86, color: '#834184', upgrade: 'Sales pack', upgradePrice: 14, perks: 'Follow-up sequences and proposal templates.', guarantee: {days: 30}},
    {id: 'sprout', name: 'Sprout', line: 'Run a referral challenge for your community.', category: 'Growth', maker: 'Cedar Desk', price: 35, votes: 71, color: '#43672c', upgrade: 'Campaign pack', upgradePrice: 20, perks: 'Launch plans and challenge layouts.', viral: '10 signups → pack free', guarantee: {days: 30}},
    {id: 'scope', name: 'Scope Pad', line: 'Turn a client brief into an itemized quote.', category: 'Sales', maker: 'Small Foundry', price: 22, votes: 58, color: '#b14b67', upgrade: 'Proposal pack', upgradePrice: 10, perks: 'Quote templates and scope checklists.', guarantee: {days: 30}},
    {id: 'stitch', name: 'Stitch', line: 'Collect decisions from every project handoff.', category: 'Productivity', maker: 'Open Desk', price: 18, votes: 42, color: '#36536c', upgrade: 'Briefing pack', upgradePrice: 8, perks: 'Reusable kickoff prompts and handoff templates.', guarantee: {days: 30}},
  ];

  /* ---------- referral sources (colors = validated dark categorical slots 1–5) ---------- */
  const SOURCES = [
    {id: 'dm', name: 'Direct message', color: '#338ced', q: .86, e: .24, v: .92, s: .055},
    {id: 'email', name: 'Email', color: '#e76624', q: .78, e: .19, v: .90, s: .042},
    {id: 'community', name: 'Community', color: '#00a888', q: .61, e: .11, v: .84, s: .021},
    {id: 'social', name: 'Social post', color: '#d28e05', q: .44, e: .06, v: .80, s: .012},
    {id: 'qr', name: 'QR / in person', color: '#e24d8b', q: .72, e: .15, v: .88, s: .030},
  ];
  // Why a raw click does not become a qualified visitor
  const VISIT_REJECT = [
    {id: 'bot', name: 'Link previews & bots', w: [.52, .30, .38, .46, .10]},
    {id: 'repeat', name: 'Repeat visitor (30 days)', w: [.22, .32, .30, .24, .40]},
    {id: 'bounce', name: 'Left in under 5 seconds', w: [.20, .33, .28, .27, .45]},
    {id: 'self', name: 'Self-visit', w: [.06, .05, .04, .03, .05]},
  ];
  const EMAIL_REJECT = [
    {id: 'duplicate', name: 'Duplicate email'},
    {id: 'disposable', name: 'Disposable domain'},
    {id: 'unconfirmed', name: 'Never confirmed'},
    {id: 'selfmail', name: 'Self-referral'},
  ];

  /* ---------- campaigns (seller: Kite Studio) ---------- */
  const CAMPAIGNS = [
    {id: 'unlock', name: 'Studio Pack Unlock', mechanic: 'email', status: 'live', start: 16, end: null, product: 'cutroom',
      origin: 'Checkout recovery · declined order bump', join: 'Buyers who declined the Studio Pack', destination: 'Hosted sales page',
      unit: 'verified email signups', unitShort: 'verified signups', emails: true, emailBoost: 2.1, intensity: 1.15, leaderboard: true,
      tiers: [{at: 5, label: '50% off the Studio Pack', value: 10, kind: 'Coupon'}, {at: 10, label: 'Studio Pack free', value: 20, kind: 'Free product'}]},
    {id: 'launch', name: 'Launch Week Spread', mechanic: 'traffic', status: 'live', start: 69, end: null, product: 'cutroom',
      origin: 'Public join page', join: 'Anyone · open join page', destination: 'Hosted sales page',
      unit: 'qualified visitors', unitShort: 'qualified visitors', emails: false, intensity: 1.55, leaderboard: true,
      tiers: [{at: 25, label: '30% off any Kite add-on', value: 12, kind: 'Coupon'}, {at: 60, label: 'Free Caption Styles pack', value: 15, kind: 'Free product'}]},
    {id: 'ambassador', name: 'Creator Ambassadors', mechanic: 'sales', status: 'live', start: 30, end: null, product: 'cutroom',
      origin: 'Invite from receipt email', join: 'Invite-only · existing customers', destination: 'Marketplace listing',
      unit: 'referred sales', unitShort: 'sales', emails: false, intensity: 1.3, leaderboard: false, refundDays: 14,
      tiers: [{at: 1, label: '$10 store credit', value: 10, kind: 'Store credit'}, {at: 3, label: '12 months of Cutroom free', value: 180, kind: 'Free product'}]},
    {id: 'fall', name: 'Fall Points Race', mechanic: 'points', status: 'ended', start: 0, end: 44, product: 'cutroom',
      origin: 'Customer newsletter', join: 'Customers', destination: 'External page · kitestudio.co',
      unit: 'points', unitShort: 'points', emails: true, emailBoost: 1.2, intensity: 1.1, leaderboard: true, points: {visit: 1, email: 10, sale: 30},
      tiers: [{at: 100, label: 'Studio Pack free', value: 20, kind: 'Free product'}, {at: 250, label: 'Pro bundle free', value: 59, kind: 'Free product'}]},
  ];
  const MECHANICS = {
    traffic: {name: 'Qualified visitors', short: 'Visitors', metric: 'qual'},
    email: {name: 'Email referrals', short: 'Emails', metric: 'ev'},
    sales: {name: 'Referred sales', short: 'Sales', metric: 'salesOk'},
    points: {name: 'Points (mixed)', short: 'Points', metric: 'points'},
  };

  /* ---------- participants (fictional) ---------- */
  const FIRST = ['Maya', 'Theo', 'Priya', 'Jonah', 'Lucía', 'Kenji', 'Amara', 'Sam', 'Rae', 'Noor', 'Elliot', 'Grace', 'Diego', 'Hannah', 'Ibrahim', 'Freya', 'Marcus', 'Zoe', 'Arjun', 'Chloe', 'Owen', 'Leila', 'Tomás', 'Ivy', 'Malik', 'Sofia', 'Ben', 'Aisha', 'Lars', 'Mei', 'Caleb', 'Nadia', 'Felix', 'Hana', 'Omar', 'Ruby', 'Dev', 'Elena', 'Kofi', 'Tess', 'Yusuf', 'Clara', 'Rohan', 'June', 'Mateo', 'Esme', 'Idris', 'Willa', 'Anton', 'Layla', 'Pablo', 'Saoirse', 'Haruto', 'Bea', 'Emeka', 'Lina', 'Jasper', 'Riya', 'Nico', 'Odile', 'Kai', 'Ada', 'Femi', 'Iris'];
  const LAST = ['Okafor', 'Lindqvist', 'Raman', 'Brooks', 'Ferrer', 'Watanabe', 'Diallo', 'Whitaker', 'Castillo', 'Haddad', 'Park', 'Mbeki', 'Santos', 'Cole', 'Young', 'Nilsen', 'Bell', 'Kaplan', 'Mehta', 'Dubois', 'Gallagher', 'Rahimi', 'Vega', 'Chen', 'Osei', 'Rossi', 'Hart', 'Karimi', 'Berg', 'Lin', 'Moreau', 'Petrov', 'Wagner', 'Sato', 'Farah', 'Quinn', 'Iyer', 'Novak', 'Mensah', 'Reid', 'Aydin', 'Fischer', 'Kapoor', 'Hale', 'Ortiz', 'Byrne', 'Hassan', 'Shaw', 'Volkov', 'Nasser', 'Ruiz', 'Doyle', 'Mori', 'Lowe', 'Eze', 'Sousa', 'Grant', 'Bose', 'Conti', 'Laurent', 'Ahn', 'Ward', 'Adeyemi', 'Stone'];
  const CITIES = ['Toronto', 'Austin', 'Lisbon', 'Manchester', 'Melbourne', 'Nairobi', 'Berlin', 'Vancouver', 'Denver', 'Dublin', 'Lagos', 'Osaka'];

  const PEOPLE = FIRST.map((first, i) => {
    const last = LAST[i];
    const act = Math.min(16, .72 / Math.pow(1 - rnd() * .985, 1 / 1.3));    // Pareto long tail
    const dom = Math.floor(rnd() * 5);
    const mix = SOURCES.map((_, s) => (s === dom ? 2.2 : .2) + rnd());
    const total = mix.reduce((a, b) => a + b, 0);
    return {
      id: 'p' + String(i).padStart(2, '0'), idx: i, first, last, name: first + ' ' + last,
      display: first + ' ' + last[0] + '.', initials: first[0] + last[0], hue: i % 8,
      city: CITIES[i % CITIES.length], activity: act, mix: mix.map(m => m / total),
      quality: .93 + rnd() * .12, public: rnd() > .14, joined: {}, flagged: null,
      email: (first.normalize('NFD').replace(/[^a-z]/gi, '')[0] + '•••@' + ['gmail.com', 'outlook.com', 'icloud.com', 'proton.me', 'fastmail.com'][i % 5]).toLowerCase(),
    };
  });
  const MAYA = PEOPLE[0];
  MAYA.activity = 0; MAYA.public = true; MAYA.email = 'maya.o•••@gmail.com';
  // Two participants with suspicious patterns feed the review queue
  const SUS = [PEOPLE[23], PEOPLE[41]];
  SUS[0].quality = .2; SUS[0].activity = 9; SUS[0].flagged = 'Velocity spike';
  SUS[1].quality = .55; SUS[1].activity = 4.5; SUS[1].flagged = 'Disposable emails';

  // Campaign membership
  for (const p of PEOPLE.slice(1)) {
    if (rnd() < .58) p.joined.unlock = 16 + Math.floor(Math.pow(rnd(), 1.6) * 70);
    if (rnd() < .78) p.joined.launch = 69 + Math.floor(Math.pow(rnd(), 2.2) * 18);
    if (p.activity > 1.1 && rnd() < .55) p.joined.ambassador = 30 + Math.floor(rnd() * 45);
    if (rnd() < .6) p.joined.fall = Math.floor(Math.pow(rnd(), 2) * 30);
  }
  SUS[0].joined.launch = 72; SUS[1].joined.unlock = 60;
  MAYA.joined = {unlock: 62, launch: 69, ambassador: 66};

  /* ---------- activity records ----------
     One record per participant × campaign × day × source with any activity.
     raw = all link clicks; uniq = raw minus repeats; qual = qualified visitors;
     rb/rr/ro/rs = rejected visits (bots, repeat, bounce, self);
     ev/ep/er = verified / pending / rejected email signups; sales; rev (USD). */
  const REC = [];
  const ci = Object.fromEntries(CAMPAIGNS.map((c, i) => [c.id, i]));

  function splitReject(n, s) {
    const out = [0, 0, 0, 0]; let left = n;
    const w = VISIT_REJECT.map(r => r.w[s]);
    for (let k = 0; k < 3 && left > 0; k++) {
      const rest = w.slice(k).reduce((a, b) => a + b, 0);
      out[k] = binom(left, w[k] / rest); left -= out[k];
    }
    out[3] = left; return out;
  }
  function saleValue() { return (rnd() < .65 ? 39 : 15) + (rnd() < .22 ? 20 : 0); }

  for (const p of PEOPLE.slice(1)) {
    for (const c of CAMPAIGNS) {
      const j = p.joined[c.id]; if (j == null) continue;
      const end = c.end ?? DAYS - 1;
      const spike = Math.floor(rnd() * 90);
      for (let d = j; d <= end; d++) {
        const wd = dateOf(d).getUTCDay();
        const wk = [.78, 1, 1.02, 1.05, 1.1, 1, .82][wd];
        let lam = p.activity * c.intensity * (.32 + 1.05 * Math.exp(-(d - j) / 11) + .4 * Math.exp(-(d - c.start) / 4)) * wk;
        if (d === spike || d === spike + 1) lam *= 3.2;      // a post that took off
        if (p === SUS[0] && (d === 84 || d === 85)) lam *= 14; // bot-like burst
        const raw = poisson(lam); if (!raw) continue;
        let left = raw;
        for (let s = 0; s < SOURCES.length && left > 0; s++) {
          const rest = p.mix.slice(s).reduce((a, b) => a + b, 0);
          const n = s === SOURCES.length - 1 ? left : binom(left, p.mix[s] / rest);
          left -= n; if (!n) continue;
          const S = SOURCES[s];
          const qual = binom(n, Math.min(.97, S.q * p.quality));
          const [rb, rr, ro, rs] = splitReject(n - qual, s);
          let ev = 0, ep = 0, er = 0;
          if (c.emails) {
            const att = binom(qual, Math.min(.8, S.e * (c.emailBoost || 1) * (p === SUS[1] ? 1.8 : 1)));
            const ok = p === SUS[1] ? .35 : S.v;
            // confirmation lag: recent signups are still waiting for the friend to click the email
            ep = d >= DAYS - 5 ? binom(att, [.15, .22, .3, .45, .6][d - (DAYS - 5)]) : 0;
            ev = binom(att - ep, ok);
            er = att - ep - ev;
          }
          const sales = binom(qual, S.s * (c.mechanic === 'sales' ? 1.7 : c.mechanic === 'points' ? 1.2 : 1));
          let rev = 0; for (let k = 0; k < sales; k++) rev += saleValue();
          REC.push({p: p.idx, c: ci[c.id], d, s, raw: n, uniq: n - rr, qual, rb, rr, ro, rs, ev, ep, er, sales, rev});
        }
      }
    }
  }

  /* ---------- Maya Okafor: hand-set totals so seller and participant views agree ---------- */
  function exact(pIdx, cid, join, t) {
    // t: {raw, qual, bot, repeat, bounce, self, ev, ep, er, sales:[days], mix}
    const units = [];
    const days = DAYS - join;
    const dayFor = () => join + Math.min(days - 1, Math.floor(Math.pow(rnd(), .8) * days));
    const srcFor = () => { let r = rnd(), s = 0; while (s < 4 && (r -= t.mix[s]) > 0) s++; return s; };
    const kinds = [...Array(t.qual).fill('q'), ...Array(t.bot).fill('rb'), ...Array(t.repeat).fill('rr'), ...Array(t.bounce).fill('ro'), ...Array(t.self).fill('rs')];
    for (const k of kinds) units.push({k, d: dayFor(), s: srcFor()});
    const q = units.filter(u => u.k === 'q').sort((a, b) => a.d - b.d);
    // emails ride on qualified visits: verified earliest, pending in the last 3 days
    q.slice(0, t.ev).forEach(u => u.ev = 1);
    q.slice(t.ev, t.ev + t.er).forEach(u => u.er = 1);
    for (let i = 0; i < t.ep; i++) units.push({k: 'q', d: DAYS - 1 - i, s: 0, ep: 1});
    (t.sales || []).forEach((d, i) => units.push({k: 'q', d, s: i % 2, sale: 1}));
    const map = new Map();
    for (const u of units) {
      const key = u.d + ':' + u.s;
      if (!map.has(key)) map.set(key, {p: pIdx, c: ci[cid], d: u.d, s: u.s, raw: 0, uniq: 0, qual: 0, rb: 0, rr: 0, ro: 0, rs: 0, ev: 0, ep: 0, er: 0, sales: 0, rev: 0});
      const r = map.get(key);
      r.raw++; if (u.k !== 'rr') r.uniq++;
      if (u.k === 'q') r.qual++; else r[u.k]++;
      if (u.ev) r.ev++; if (u.ep) r.ep++; if (u.er) r.er++;
      if (u.sale) { r.sales++; r.rev += 39; }
    }
    REC.push(...[...map.values()].sort((a, b) => a.d - b.d));
  }
  const MAYA_MIX = [.52, .1, .24, .14];
  exact(0, 'unlock', 62, {raw: 55, qual: 38, bot: 8, repeat: 6, bounce: 3, self: 0, ev: 7, ep: 0, er: 1, sales: [], mix: MAYA_MIX});
  // the 2 pending signups arrive as their own qualified visits (+2 raw, +2 qual) → 57 raw / 40 qual
  exact(0, 'launch', 69, {raw: 26, qual: 17, bot: 5, repeat: 3, bounce: 0, self: 1, ev: 0, ep: 0, er: 0, sales: [], mix: MAYA_MIX});
  exact(0, 'ambassador', 66, {raw: 12, qual: 7, bot: 2, repeat: 2, bounce: 1, self: 0, ev: 0, ep: 0, er: 0, sales: [71, 86], mix: MAYA_MIX});
  // pending emails for unlock (2)
  REC.push({p: 0, c: ci.unlock, d: 88, s: 0, raw: 1, uniq: 1, qual: 1, rb: 0, rr: 0, ro: 0, rs: 0, ev: 0, ep: 1, er: 0, sales: 0, rev: 0});
  REC.push({p: 0, c: ci.unlock, d: 89, s: 2, raw: 1, uniq: 1, qual: 1, rb: 0, rr: 0, ro: 0, rs: 0, ev: 0, ep: 1, er: 0, sales: 0, rev: 0});

  /* ---------- rewards (derived from cumulative progress) ---------- */
  function metricOf(c, r, matured) {
    if (c.mechanic === 'traffic') return r.qual;
    if (c.mechanic === 'email') return r.ev;
    if (c.mechanic === 'sales') return matured ? r.sales : 0;
    return r.qual * c.points.visit + r.ev * c.points.email + r.sales * c.points.sale;
  }
  const REWARDS = [];
  // Hook set by versions.js: (participantIdx, campaignIdx) -> frozen enrollment terms, or null for the current campaign.
  let termsFor = null;
  const setTermsFor = f => { termsFor = f; };
  // A participant's campaign is the campaign as it was when they joined: stale optional terms never leak in from a newer version.
  const withTerms = (p, ci) => {
    const c = CAMPAIGNS[ci], t = termsFor && termsFor(p, ci);
    if (!t) return c;
    const o = {...c, ...t, name: c.name, emails: t.mechanic === 'email' || t.mechanic === 'points'};
    for (const k of ['points', 'refundDays']) if (!(k in t)) delete o[k];
    return o;
  };
  const c0id = i => CAMPAIGNS[i].id;
  function buildRewards() {
    REWARDS.length = 0;
    const cum = new Map();
    const sorted = REC.slice().sort((a, b) => a.d - b.d);
    for (const r of sorted) {
      const c = withTerms(r.p, r.c);
      const matured = c.mechanic !== 'sales' || r.d < DAYS - c.refundDays;
      const key = r.p + ':' + r.c;
      const before = cum.get(key) || 0;
      const after = before + metricOf(c, r, matured);
      cum.set(key, after);
      c.tiers.forEach((t, ti) => {
        if (before < t.at && after >= t.at) {
          const age = DAYS - 1 - r.d;
          const roll = ((r.p * 31 + r.c * 7 + ti * 13) % 100) / 100;
          let status = age < 3 ? 'awaiting' : roll < .6 ? 'redeemed' : roll < .9 ? 'issued' : 'review';
          if (t.value >= 100 && status !== 'redeemed') status = 'review';
          const rid = `rw_p${r.p}_${c0id(r.c)}_t${ti}`;   // stable: person (enrollment) + campaign + tier, never list position
          if (!REWARDS.some(x => x.id === rid)) REWARDS.push({id: rid, p: r.p, c: r.c, tier: ti, label: t.label, kind: t.kind, value: t.value, day: r.d, status});
        }
      });
    }
    // Maya's two rewards follow the participant story exactly
    for (const w of REWARDS.filter(w => w.p === 0)) {
      if (CAMPAIGNS[w.c].id === 'unlock') { w.status = 'issued'; w.code = 'MAYA-STUDIO-50'; w.day = 83; }
      if (CAMPAIGNS[w.c].id === 'ambassador') { w.status = 'redeemed'; w.note = 'Applied to Waveform · Dec 14'; w.day = 85; }
    }
  }
  buildRewards();

  /* ---------- aggregation (all dashboard numbers come from here) ---------- */
  const zero = () => ({raw: 0, uniq: 0, qual: 0, rb: 0, rr: 0, ro: 0, rs: 0, ev: 0, ep: 0, er: 0, sales: 0, salesOk: 0, rev: 0, points: 0, m: 0});
  // m = the reward metric of the participant's OWN enrolled mechanic (visitors, emails, sales or points) for this record.
  function add(t, r, c) {
    for (const k of ['raw', 'uniq', 'qual', 'rb', 'rr', 'ro', 'rs', 'ev', 'ep', 'er', 'sales', 'rev']) t[k] += r[k];
    if (c.mechanic !== 'sales' || r.d < DAYS - (c.refundDays || 0)) t.salesOk += r.sales;
    if (c.points) t.points += r.qual * c.points.visit + r.ev * c.points.email + r.sales * c.points.sale;
    t.m += metricOf(c, r, c.mechanic !== 'sales' || r.d < DAYS - (c.refundDays || 0));
  }
  const rangeDays = range => range === 'all' ? DAYS : Number(range);
  function inScope(r, f, from, to) {
    if (r.d < from || r.d > to) return false;
    if (f.campaign && f.campaign !== 'all' && CAMPAIGNS[r.c].id !== f.campaign) return false;
    if (f.source && f.source !== 'all' && SOURCES[r.s].id !== f.source) return false;
    return true;
  }
  function agg(f = {}, offset = 0) {
    const n = rangeDays(f.range || 30);
    const to = DAYS - 1 - offset * n, from = Math.max(0, to - n + 1);
    const total = zero(), byP = new Map(), byC = CAMPAIGNS.map(() => zero()), byS = SOURCES.map(() => zero());
    const byD = Array.from({length: n}, () => zero());
    const pc = new Map(), tc = new Map();
    for (const r of REC) {
      if (!inScope(r, f, from, to)) continue;
      const tk = r.p * 64 + r.c;
      if (!tc.has(tk)) tc.set(tk, withTerms(r.p, r.c));
      const c = tc.get(tk);   // each record is evaluated under the terms its participant enrolled with
      add(total, r, c); add(byC[r.c], r, c); add(byS[r.s], r, c);
      const di = r.d - from; if (di >= 0 && di < n) add(byD[di], r, c);
      if (!byP.has(r.p)) byP.set(r.p, {...zero(), spark: new Array(14).fill(0), camps: new Set(), src: SOURCES.map(() => 0)});
      const P = byP.get(r.p); add(P, r, c); P.camps.add(r.c); P.src[r.s] += r.qual;
      if (r.d > DAYS - 15) P.spark[r.d - (DAYS - 14)] += r.qual;
      const key = r.p + ':' + r.c;
      if (!pc.has(key)) pc.set(key, zero());
      add(pc.get(key), r, c);
    }
    return {from, to, n, total, byP, byC, byS, byD, pc};
  }
  // Lifetime progress for one participant in one campaign
  function progress(pIdx, cid) {
    const c = withTerms(pIdx, ci[cid]), t = zero();
    for (const r of REC) if (r.p === pIdx && r.c === ci[cid]) add(t, r, c);
    const metric = c.mechanic === 'traffic' ? t.qual : c.mechanic === 'email' ? t.ev : c.mechanic === 'sales' ? t.salesOk : t.points;
    const pending = c.mechanic === 'email' ? t.ep : c.mechanic === 'sales' ? t.sales - t.salesOk : 0;
    const rejected = c.mechanic === 'email' ? t.er : c.mechanic === 'traffic' ? t.raw - t.qual : 0;
    const next = c.tiers.find(x => x.at > metric) || null;
    const unlocked = c.tiers.filter(x => x.at <= metric);
    return {c, t, metric, pending, rejected, next, unlocked, remaining: next ? next.at - metric : 0};
  }
  // Rank a participant within a campaign by its reward metric (lifetime)
  function rankIn(pIdx, cid) {
    const scores = new Map();
    for (const r of REC) {
      if (r.c !== ci[cid]) continue;
      if (!scores.has(r.p)) scores.set(r.p, zero());
      add(scores.get(r.p), r, withTerms(r.p, r.c));
    }
    const list = [...scores.entries()].sort((a, b) => b[1].m - a[1].m);
    return {rank: list.findIndex(([p]) => p === pIdx) + 1, of: list.length};
  }

  /* ---------- seller review queue (fictional signals) ---------- */
  const REVIEW = [
    {id: 'rv1', p: SUS[0].idx, c: 'launch', kind: 'Velocity spike', severity: 'High', detail: '212 clicks in 9 minutes from 3 networks. 4% met the qualified-visitor rules.', hold: 'Visits held from leaderboard and reward progress', suggestion: 'Reject the burst, keep the participant'},
    {id: 'rv2', p: SUS[1].idx, c: 'unlock', kind: 'Disposable emails', severity: 'Medium', detail: '5 of 8 recent signups used disposable domains. 2 confirmed from the same device.', hold: '2 signups held as pending', suggestion: 'Reject 5 signups'},
    {id: 'rv3', p: 7, c: 'ambassador', kind: 'Possible self-purchase', severity: 'Medium', detail: 'Referred buyer shares a payment fingerprint and device with the participant.', hold: 'Sale excluded from progress until decided', suggestion: 'Exclude sale · affiliate commission unaffected'},
    {id: 'rv4', p: 12, c: 'ambassador', kind: 'High-value reward', severity: 'Policy', detail: '12 months of Cutroom ($180 value) unlocked. Rewards over $100 need manual approval.', hold: 'Fulfillment paused', suggestion: 'Approve and fulfill'},
  ];

  /* ---------- Maya's participant feed (most recent first) ---------- */
  const MAYA_FEED = [
    {t: 'Today · 9:42', c: 'unlock', kind: 'email', who: 'l•••@proton.me', via: 'Community', status: 'pending', note: 'Waiting for your friend to confirm their email'},
    {t: 'Today · 8:15', c: 'launch', kind: 'visit', who: 'Visitor · Lisbon', via: 'Direct message', status: 'verified', note: 'Qualified visitor'},
    {t: 'Yesterday · 21:03', c: 'unlock', kind: 'email', who: 'd•••@gmail.com', via: 'Direct message', status: 'pending', note: 'Confirmation email sent'},
    {t: 'Yesterday · 18:40', c: 'launch', kind: 'visit', who: 'Link preview (iMessage)', via: 'Direct message', status: 'rejected', note: 'Automatic link previews are not visitors'},
    {t: 'Dec 14 · 15:30', c: 'ambassador', kind: 'reward', who: '$10 store credit', via: '', status: 'rewarded', note: 'Redeemed on Waveform'},
    {t: 'Dec 14 · 12:22', c: 'unlock', kind: 'email', who: 'a•••@outlook.com', via: 'Direct message', status: 'verified', note: 'Verified signup'},
    {t: 'Dec 13 · 16:05', c: 'ambassador', kind: 'sale', who: 'R••• bought Cutroom', via: 'Direct message', status: 'pending', note: 'Counts after the 14-day refund window · Dec 27'},
    {t: 'Dec 12 · 10:31', c: 'unlock', kind: 'email', who: 'k•••@icloud.com', via: 'Community', status: 'rejected', note: 'Already signed up through another link'},
    {t: 'Dec 12 · 09:00', c: 'ambassador', kind: 'sale', who: 'T••• bought Cutroom (Nov 28)', via: 'Email', status: 'verified', note: 'Verified after the 14-day refund window · $10 credit unlocked'},
    {t: 'Dec 10 · 19:48', c: 'unlock', kind: 'reward', who: '50% off the Studio Pack', via: '', status: 'rewarded', note: 'Unlocked at 5 verified signups'},
  ];

  return {DAYS, TODAY, dateOf, dayLabel, CATALOG, SOURCES, VISIT_REJECT, EMAIL_REJECT, CAMPAIGNS, MECHANICS, PEOPLE, MAYA, REC, REWARDS, REVIEW, MAYA_FEED, agg, progress, rankIn, buildRewards, setTermsFor, withTerms, zero, ci, rnd};
})();
