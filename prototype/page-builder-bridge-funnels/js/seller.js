'use strict';
/* Prototype map + Viral Engine 2.0 seller views: command center, leaderboard,
   participant drilldown. All figures come from DEMO.agg() over fictional data. */

const TYPE = {
  visitors: {key: 'qual', raw: 'raw', name: 'Qualified visitors', rawName: 'Raw clicks', unit: 'qualified visitors', ic: 'eye'},
  emails: {key: 'ev', raw: null, name: 'Verified email referrals', rawName: 'Signups started', unit: 'verified emails', ic: 'mail'},
  sales: {key: 'sales', raw: null, name: 'Referred sales', rawName: 'Sales', unit: 'referred sales', ic: 'dollar'},
};
const rewardStatus = w => S.fulfilled[w.id] || w.status;
const OUTSTANDING = ['issued', 'awaiting', 'review'];
function rewardsIn(f) {
  const n = f.range === 'all' ? DEMO.DAYS : Number(f.range), from = DEMO.DAYS - n;
  return DEMO.REWARDS.filter(w => w.day >= from && (f.campaign === 'all' || DEMO.CAMPAIGNS[w.c].id === f.campaign));
}
const deltaChip = d => `<span class="dl ${d.dir > 0 ? 'up' : d.dir < 0 ? 'dn' : ''}">${d.dir > 0 ? '▲' : d.dir < 0 ? '▼' : ''} ${esc(d.txt)}</span>`;
const tile = ({label, value, sub = '', delta, spark = '', ic = 'dots', cls = ''}) =>
  `<div class="tile ${cls}"><div class="t-h">${icon(ic, 15)}<span>${label}</span></div><div class="t-v">${value}</div><div class="t-s">${delta ? deltaChip(delta) : ''}<small>${sub}</small></div>${spark}</div>`;
const sparkOf = (byD, key) => {
  const vals = byD.map(d => typeof key === 'function' ? key(d) : d[key]);
  if (vals.length > 30) { const out = []; for (let i = 0; i < vals.length; i += 3) out.push(vals.slice(i, i + 3).reduce((a, b) => a + b, 0)); return CH.spark(out); }
  return CH.spark(vals);
};
const tableToggle = (id, chart, table) => `<div class="tv-wrap" data-tv="${id}">${chart}<details class="tv"><summary>${icon('layers', 14)} Table view</summary>${table}</details></div>`;

/* =========================== PROTOTYPE MAP =========================== */
route('hub', () => {
  const groups = [
    ['Seller · Viral Engine 2.0', 'gauge', [
      ['seller/command', 'Distribution command center', 'Verified vs raw, who is winning, sources, campaigns and rewards owed.', 'extends'],
      ['seller/leaderboard', 'Leaderboard', 'Filter by campaign, date range, referral type and source. Public preview.', 'new'],
      ['seller/campaigns', 'Campaigns & drilldowns', 'Campaign-level and participant-level detail with progress distribution.', 'extends'],
      ['seller/builder', 'Campaign configuration', 'Traffic, email, sales or points mechanics with reward tiers and rules.', 'new'],
      ['seller/rewards', 'Rewards & fulfillment', 'Unlocked, redeemed, outstanding and held rewards with actions.', 'new'],
      ['seller/review', 'Review queue', 'Velocity spikes, disposable emails, self-purchases, high-value rewards.', 'extends'],
    ]],
    ['Selling', 'page', [
      ['seller/studio', 'Hosted sales page studio', 'Section editor, one-click checkout, desktop and mobile previews, bullet import.', 'new'],
      ['seller/recovery', 'Checkout & order bump recovery', 'Seller settings for the declined-bump referral offer, with a live preview.', 'extends'],
      ['seller/tracking', 'Hosted & external tracking', 'Tag, decorated links, webhooks, attribution rules, privacy limits.', 'new'],
      ['seller/setup', 'Seller onboarding', 'Detect what the seller already has; add only what is missing.', 'new'],
    ]],
    ['Buyer journey', 'cart', [
      ['shop', 'Improved marketplace', 'Discovery with share-to-earn badges and hosted-page links.', 'extends'],
      ['shop/cutroom', 'Product listing', 'Listing layout with inline checkout (no sidebar lock-in).', 'extends'],
      ['page/cutroom', 'Published hosted sales page', 'Long-form page with checkout in the flow and guarantee beneath.', 'new'],
      ['thanks', 'Post-purchase recovery', 'Receipt first, then a free referral path to the declined add-on.', 'extends'],
    ]],
    ['Participant', 'user', [
      ['p/home', 'Participant dashboard', 'Progress, remaining requirements, rewards wallet, sharing tools.', 'new'],
      ['p/campaign/launch', 'Campaign detail · traffic', '17 of 25 qualified visitors with pending, verified and rejected activity.', 'new'],
      ['p/rewards', 'Rewards & redemption', 'Coupons, free products and credit with explicit claim steps.', 'new'],
      ['p/access', 'Secure return', 'Magic link and passkey; share links never grant access.', 'new'],
    ]],
  ];
  return {title: 'Prototype map', html: `<div class="hub dark">
    <section class="hub-hero">
      <div><div class="eyebrow"><span class="live"></span> Opus one-page update · interactive prototype</div>
        <h1>Distribution you can verify.<br><span>Pages that sell.</span></h1>
        <p>A connected prototype of DistroBooth's next step: Viral Engine 2.0 for sellers and participants, viral checkout recovery, and a hosted sales page studio that puts checkout anywhere in the page.</p>
        <div class="row-a">${btn('story-start', icon('play', 15) + ' Start guided walkthrough', 'b-primary')}${a('seller/command', 'Open the command center ' + icon('right', 15), 'btn b-ghost')}</div>
        <p class="fine">${icon('info', 13)} Every person, number and event is fictional demo data generated in your browser. No payments, emails, tracking or reward fulfillment happen. Prototype state is stored only in this browser, separate from the existing demo.</p>
      </div>
      <div class="hub-legend"><b>How to read the labels</b>
        <div>${cap('exists')}<span>Implemented in the current repo demo (<code>site/</code>), verified by reading the code.</span></div>
        <div>${cap('extends')}<span>Builds on an existing mechanic: the Viral Upsell, verification states, affiliates or the direct checkout link.</span></div>
        <div>${cap('new')}<span>New concept shown only in this prototype.</span></div>
        <div>${cap('mock')}<span>Interaction is simulated in the browser.</span></div>
        <small>Turn labels off with the <b>Labels</b> switch in the top bar. The phone icon shows any screen at 390 px.</small>
      </div>
    </section>
    ${groups.map(([g, ic, items]) => `<section class="hub-g"><h2>${icon(ic, 18)} ${g}</h2><div class="hub-grid">${items.map(([to, t, d, k]) => `<a class="hub-card" href="#/${to}"><div class="hc-art hc-${to.replace(/[^a-z]/g, '')}">${hubArt(to)}</div><div class="hc-b"><b>${t}</b><p>${d}</p>${cap(k)}</div></a>`).join('')}</div></section>`).join('')}
    <section class="hub-g"><h2>${icon('layers', 18)} Existing demo</h2><p class="fine">The current production prototype in <code>site/</code> is untouched. ${'<a href="../../site/index.html" target="_blank" rel="noopener">Open the existing demo ' + icon('ext', 12) + '</a>'}</p></section>
  </div>`};
});
function hubArt(to) {
  // small abstract previews (no third-party images)
  const bars = n => Array.from({length: n}, (_, i) => `<i style="height:${20 + ((i * 37) % 60)}%"></i>`).join('');
  if (to.includes('command')) return `<div class="ha-bars">${bars(18)}</div><div class="ha-num">2,433</div>`;
  if (to.includes('leaderboard')) return `<div class="ha-pod"><i style="height:62%"></i><i style="height:86%"></i><i style="height:48%"></i></div>`;
  if (to.startsWith('p/')) return `<div class="ha-ring">${CH.ring(17, 25, {size: 64, stroke: 7, color: '#8f7ff0', track: '#ffffff22'})}<span>17/25</span></div>`;
  if (to.includes('studio') || to.startsWith('page')) return `<div class="ha-page"><b></b><i></i><i></i><i class="s"></i><em></em></div>`;
  if (to.includes('thanks') || to.includes('recovery')) return `<div class="ha-gift">${icon('gift', 34)}</div>`;
  if (to.startsWith('shop')) return `<div class="ha-list"><i></i><i></i><i></i></div>`;
  return `<div class="ha-gift">${icon({'seller/tracking': 'target', 'seller/setup': 'spark', 'seller/rewards': 'ticket', 'seller/review': 'shield', 'seller/campaigns': 'mega', 'seller/builder': 'sliders'}[to] || 'dots', 34)}</div>`;
}

/* =========================== COMMAND CENTER =========================== */
route('seller/command', () => {
  const f = S.filters, T = TYPE[f.type] || TYPE.visitors;
  const A = DEMO.agg(f), B = DEMO.agg(f, 1), t = A.total, p = B.total;
  const hero = t[T.key], heroPrev = p[T.key];
  const rewards = rewardsIn(f);
  const out = rewards.filter(w => OUTSTANDING.includes(rewardStatus(w)));
  const liability = out.reduce((s, w) => s + w.value, 0);
  const active = [...A.byP.values()].filter(v => v.qual > 0).length;
  const enrolled = new Set(DEMO.PEOPLE.filter(pp => Object.keys(pp.joined).some(c => f.campaign === 'all' || c === f.campaign)).map(pp => pp.idx)).size;
  const ranked = [...A.byP.entries()].sort((x, y) => y[1][T.key] - x[1][T.key] || y[1].qual - x[1].qual);
  const top = ranked.slice(0, 3);
  const openReview = DEMO.REVIEW.filter(r => !S.reviewed[r.id]);

  // trend series by referral type
  const labels = Array.from({length: A.n}, (_, i) => DEMO.dayLabel(A.from + i));
  const series = f.type === 'emails'
    ? [{name: 'Signups started', color: GRAY, values: A.byD.map(d => d.ev + d.ep + d.er)}, {name: 'Verified emails', color: 'var(--signal)', values: A.byD.map(d => d.ev), area: true}]
    : f.type === 'sales'
      ? [{name: 'Referred sales', color: 'var(--signal)', values: A.byD.map(d => d.sales), area: true}]
      : [{name: 'Raw clicks', color: GRAY, values: A.byD.map(d => d.raw)}, {name: 'Qualified visitors', color: 'var(--signal)', values: A.byD.map(d => d.qual), area: true}];
  // source conversion
  const srcRows = DEMO.SOURCES.map((s, i) => {
    const b = A.byS[i], conv = b.qual ? (b.ev + b.sales) / b.qual * 100 : 0;
    return {label: s.name, key: s.color, value: conv, display: conv.toFixed(1), tip: [[conv.toFixed(1) + ' per 100', s.name + ' · verified emails + sales per 100 qualified visitors'], [F.pct(b.qual, b.raw, 0), 'passed the quality gate'], [F.n(b.raw), 'raw clicks']], qualRate: b.raw ? b.qual / b.raw : 0, b};
  }).sort((x, y) => y.value - x.value);
  const best = srcRows[0], worst = srcRows[srcRows.length - 1];

  // campaign performance rows
  const camps = DEMO.CAMPAIGNS.map((c, i) => {
    const b = A.byC[i], rw = rewardsIn({...f, campaign: c.id});
    const actions = b.qual * (c.mechanic === 'traffic' ? 1 : 0) + b.ev + b.salesOk;
    const cost = rw.reduce((s, w) => s + w.value, 0);
    const parts = new Set(); for (const [k] of A.pc) if (+k.split(':')[1] === i) parts.add(k.split(':')[0]);
    return {c, b, rw, cost, actions, parts: parts.size, out: rw.filter(w => OUTSTANDING.includes(rewardStatus(w))).length};
  }).filter(x => f.campaign === 'all' || x.c.id === f.campaign);

  // next best actions
  const near = nearUnlock(f.campaign);
  const topNonAmb = ranked.find(([pi]) => !DEMO.PEOPLE[pi].joined.ambassador && !DEMO.PEOPLE[pi].flagged);
  const social = A.byS[3];

  const html = sellerShell('seller/command', 'Distribution command center', `
    <a class="res-shortcut" href="#/seller/resources">Help writing your sales page?</a>
    ${filterBar()}
    ${openReview.length ? `<a class="alert" href="#/seller/review">${icon('shield', 16)}<span><b>${openReview.length} items held for review.</b> Their activity is excluded from rankings and reward progress until you decide.</span>${icon('right', 15)}</a>` : ''}
    <div class="cc-top">
      <section class="card hero-card">
        <div class="eyebrow"><span class="live"></span> Verified distribution · ${esc(T.name.toLowerCase())}</div>
        <div class="hero-n">${F.n(hero)}</div>
        <div class="hero-s">${deltaChip(F.delta(hero, heroPrev))}<span>vs previous ${A.n} days</span></div>
        <div class="gate">
          <div><small>Raw clicks</small><b>${F.n(t.raw)}</b></div>
          <div class="gate-arrow">${icon('right', 16)}<span>${F.pct(t.qual, t.raw, 0)} pass</span></div>
          <div><small>Qualified visitors</small><b>${F.n(t.qual)}</b></div>
          <div class="gate-arrow">${icon('right', 16)}<span>${F.pct(t.ev + t.sales, t.qual, 1)} act</span></div>
          <div><small>Verified emails + sales</small><b>${F.n(t.ev + t.sales)}</b></div>
        </div>
        <p class="fine">Headline numbers count only activity that passed verification. Raw clicks are shown for context and never rank participants.</p>
      </section>
      <section class="card win-card">
        <div class="card-h"><h2>${icon('trophy', 17)} Who is winning</h2><span class="muted">by ${esc(T.unit)}</span>${a('seller/leaderboard', 'Full leaderboard ' + icon('right', 14), 'lnk')}</div>
        <div class="podium">${top.map(([pi, v], i) => {
          const P = DEMO.PEOPLE[pi], share = F.pct(v[T.key], t[T.key], 0);
          return `<a class="pod pod-${i + 1}" href="#/seller/participant/${pi}"><span class="medal">${i + 1}</span>${avatar(P, 44)}<b>${esc(P.name)}</b><span class="pod-n">${F.n(v[T.key])}</span><small>${esc(T.unit)} · ${share} of total</small>
            <div class="mini-mix">${DEMO.SOURCES.map((s, k) => `<i style="flex:${v.src[k] || 0};background:${s.color}"></i>`).join('')}</div>${P.flagged ? `<span class="flag">${icon('alert', 12)} ${esc(P.flagged)}</span>` : ''}</a>`;
        }).join('') || '<p class="muted">No activity in this range.</p>'}</div>
      </section>
    </div>
    <div class="tiles">
      ${tile({label: 'Qualified visitors', ic: 'eye', value: F.n(t.qual), delta: F.delta(t.qual, p.qual), sub: F.n(t.raw) + ' raw clicks', spark: sparkOf(A.byD, 'qual')})}
      ${tile({label: 'Verified email referrals', ic: 'mail', value: F.n(t.ev), delta: F.delta(t.ev, p.ev), sub: F.n(t.ep) + ' pending · ' + F.n(t.er) + ' rejected', spark: sparkOf(A.byD, 'ev')})}
      ${tile({label: 'Referred sales', ic: 'dollar', value: F.n(t.sales), delta: F.delta(t.sales, p.sales), sub: F.usd(t.rev) + ' revenue', spark: sparkOf(A.byD, 'sales')})}
      ${tile({label: 'Active sharers', ic: 'users', value: F.n(active), sub: 'of ' + F.n(enrolled) + ' enrolled participants'})}
      ${tile({label: 'Rewards unlocked', ic: 'gift', value: F.n(rewards.length), sub: F.usd(rewards.reduce((s, w) => s + w.value, 0)) + ' retail value'})}
      ${tile({label: 'Outstanding rewards', ic: 'ticket', value: F.n(out.length), sub: F.usd(liability) + ' owed · ' + out.filter(w => rewardStatus(w) === 'review').length + ' held', cls: out.length ? 'tile-attn' : ''})}
    </div>
    <section class="card">
      <div class="card-h"><h2>${icon('share', 17)} Distribution flow</h2>${cap('new', 'Replaces the static 4-step diagram')}<span class="muted grow">From share-link clicks, through the quality gate, to verified outcomes. Hover any band.</span></div>
      ${tableToggle('flow', `<div class="flow-wrap">${CH.flow({...t, src: A.byS})}</div><div class="flow-mobile">${CH.waterfall(t)}</div>`, CH.waterfall(t))}
    </section>
    <div class="grid-2">
      <section class="card">
        <div class="card-h"><h2>${icon('trend', 17)} Daily distribution</h2><span class="muted">${series.length > 1 ? 'raw activity vs verified' : 'referred sales per day'}</span></div>
        ${series.length > 1 ? CH.legend(series.map(s => [s.name, s.color, 'line'])) : ''}
        ${tableToggle('trend', CH.trend({labels, series, height: 210}), CH.table(['Day', ...series.map(s => s.name)], labels.map((l, i) => [l, ...series.map(s => F.n(s.values[i]))])))}
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('target', 17)} Which sources convert best</h2></div>
        <p class="muted sm">Verified emails + sales per 100 qualified visitors</p>
        ${tableToggle('src', CH.hbars(srcRows, {fmt: v => v.toFixed(1)}), CH.table(['Source', 'Per 100 qualified', 'Pass rate', 'Raw clicks'], srcRows.map(r => [r.label, r.display, F.pct(r.b.qual, r.b.raw, 0), F.n(r.b.raw)])))}
        <p class="fine">${esc(best.label)} converts ${worst.value ? (best.value / worst.value).toFixed(1) + '×' : 'far'} better than ${esc(worst.label.toLowerCase())}s. Pass rate: ${srcRows.map(r => esc(r.label) + ' ' + F.pct(r.b.qual, r.b.raw, 0)).join(' · ')}.</p>
      </section>
    </div>
    <section class="card">
      <div class="card-h"><h2>${icon('mega', 17)} Campaign performance</h2>${a('seller/builder', icon('plus', 14) + ' New campaign', 'btn b-ghost b-sm')}</div>
      <div class="tbl-scroll"><table class="tbl">
        <thead><tr><th>Campaign</th><th>Mechanic</th><th class="num">Participants</th><th class="num">Qualified visitors</th><th class="num">Verified emails</th><th class="num">Sales</th><th class="num">Revenue</th><th class="num">Rewards</th><th class="num">Reward cost / verified action</th><th>Trend</th></tr></thead>
        <tbody>${camps.map(x => `<tr class="rowlink" data-act="go" data-v="seller/campaign/${x.c.id}" tabindex="0">
          <td><b>${esc(x.c.name)}</b><small>${status(x.c.status)} ${esc(x.c.origin)}</small></td>
          <td>${mech(x.c.mechanic)}</td><td class="num">${F.n(x.parts)}</td>
          <td class="num">${F.n(x.b.qual)}<small>${F.n(x.b.raw)} raw</small></td>
          <td class="num">${x.c.emails ? F.n(x.b.ev) + `<small>${F.n(x.b.ep)} pending</small>` : '<span class="muted">not collected</span>'}</td>
          <td class="num">${F.n(x.b.sales)}${x.c.mechanic === 'sales' ? `<small>${F.n(x.b.sales - x.b.salesOk)} in refund window</small>` : ''}</td>
          <td class="num">${F.usd(x.b.rev)}</td>
          <td class="num">${F.n(x.rw.length)}<small>${x.out} outstanding</small></td>
          <td class="num">${x.actions ? F.usd2(x.cost / x.actions) : '—'}</td>
          <td>${CH.spark(sliceDays(x.c.id, f))}</td></tr>`).join('')}</tbody></table></div>
    </section>
    <div class="grid-2">
      <section class="card">
        <div class="card-h"><h2>${icon('bolt', 17)} Next best actions</h2>${cap('new')}</div>
        <div class="nba">
          ${near.length ? nba('hand', `<b>${near.length} participants are within ${near.length ? 'a few' : '0'} actions of a reward.</b> A nudge with their remaining count usually tips them over.`, btn('nudge', 'Send nudge (simulated)', 'b-ghost b-sm', near.length)) : ''}
          ${nba('target', `<b>${esc(best.label)} converts best.</b> Put a "send to a friend" template first in the participant share kit.`, a('p/share', 'View share kit', 'btn b-ghost b-sm'))}
          ${social.raw ? nba('filter', `<b>Only ${F.pct(social.qual, social.raw, 0)} of social-post clicks qualify.</b> ${F.pct(social.rb, social.raw - social.qual || 1, 0)} of the rejects are link previews and bots, not people. Nothing to fix. They never count toward rewards.`, '') : ''}
          ${topNonAmb ? nba('users', `<b>${esc(DEMO.PEOPLE[topNonAmb[0]].name)} drove ${F.n(topNonAmb[1].qual)} qualified visitors</b> but is not an ambassador. Invite them to the sales-based campaign.`, btn('invite', 'Invite (simulated)', 'b-ghost b-sm', topNonAmb[0])) : ''}
          ${openReview.length ? nba('shield', `<b>${openReview.length} review items are waiting.</b> Decide them to release or reject the held activity.`, a('seller/review', 'Open queue', 'btn b-ghost b-sm')) : ''}
        </div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('gift', 17)} Rewards status</h2>${a('seller/rewards', 'Manage ' + icon('right', 14), 'lnk')}</div>
        ${rewardSeg(rewards)}
        <div class="kv">
          <div><small>Unlocked</small><b>${F.n(rewards.length)}</b></div>
          <div><small>Redeemed</small><b>${F.n(rewards.filter(w => rewardStatus(w) === 'redeemed').length)}</b></div>
          <div><small>Outstanding value</small><b>${F.usd(liability)}</b></div>
        </div>
      </section>
    </div>`, {sub: 'Kite Studio · all viral campaigns · fictional demo data', actions: `${cap('extends', 'Extends the Seller lab campaign report')} ${a('seller/campaigns', icon('mega', 15) + ' Campaigns', 'btn b-ghost')}`});
  return {title: 'Command center', html};
});
function rewardSeg(rewards) {
  const parts = [['redeemed', 'Redeemed', '#338ced'], ['issued', 'Issued · unredeemed', '#e76624'], ['awaiting', 'Awaiting fulfillment', '#00a888'], ['review', 'Held for review', '#d28e05', '#0b0b0b']]
    .map(([k, name, color, ink]) => ({name, color, ink, value: rewards.filter(w => rewardStatus(w) === k).length}));
  return CH.segbar(parts, {label: 'Rewards by status'});
}
const nba = (ic, text, action) => `<div class="nba-i">${icon(ic, 18)}<p>${text}</p>${action}</div>`;
function sliceDays(cid, f) {
  const A = DEMO.agg({...f, campaign: cid});
  return A.byD.length > 30 ? A.byD.filter((_, i) => i % 3 === 0).map((d, i) => A.byD.slice(i * 3, i * 3 + 3).reduce((s, x) => s + x.qual, 0)) : A.byD.map(d => d.qual);
}
function nearUnlock(cid = 'all') {
  const out = [];
  for (const P of DEMO.PEOPLE) for (const c of DEMO.CAMPAIGNS) {
    if (c.status !== 'live' || P.joined[c.id] == null || (cid !== 'all' && cid !== c.id)) continue;
    const pr = DEMO.progress(P.idx, c.id);
    if (pr.next && pr.remaining <= Math.max(2, Math.ceil(pr.next.at * .15))) out.push({P, c, pr});
  }
  return out.sort((x, y) => x.pr.remaining - y.pr.remaining);
}
Object.assign(ACT, {
  nudge: el => { S.participant.nudges++; save(); toast(`Nudge queued for ${el.dataset.v} participants (simulated · nothing sent)`); },
  invite: el => toast(`Invite to Creator Ambassadors prepared for ${person(+el.dataset.v).name} (simulated · nothing sent)`),
});

/* =========================== LEADERBOARD =========================== */
route('seller/leaderboard', (_, q) => {
  const f = S.filters, T = TYPE[f.type] || TYPE.visitors;
  const A = DEMO.agg(f), B = DEMO.agg(f, 1);
  const pub = CURRENT.q.get('view') === 'public';
  const sortKey = S.lbSort === 'metric' ? T.key : S.lbSort;
  const prevRank = new Map([...B.byP.entries()].sort((x, y) => y[1][T.key] - x[1][T.key]).map(([pi], i) => [pi, i + 1]));
  let rows = [...A.byP.entries()].map(([pi, v]) => ({P: DEMO.PEOPLE[pi], v}))
    .sort((x, y) => y.v[T.key] - x.v[T.key] || y.v.qual - x.v.qual).map((r, i) => ({...r, rank: i + 1}));
  if (sortKey !== T.key) rows = rows.slice().sort((x, y) => y.v[sortKey] - x.v[sortKey]);
  const qy = (S.lbQuery || '').toLowerCase();
  if (qy) rows = rows.filter(r => r.P.name.toLowerCase().includes(qy));
  const total = A.total[T.key] || 1;
  const all = CURRENT.q.get('all') === '1';
  const shown = all ? rows : rows.slice(0, 25);
  const head = (k, label) => `<th class="num"><button type="button" class="th-s ${sortKey === k ? 'on' : ''}" data-act="lb-sort" data-v="${k === T.key ? 'metric' : k}">${label}${sortKey === k ? ' ▾' : ''}</button></th>`;
  const move = r => { const pr = prevRank.get(r.P.idx); if (!pr) return '<span class="mv new">new</span>'; const d = pr - r.rank; return d > 0 ? `<span class="mv up">▲${d}</span>` : d < 0 ? `<span class="mv dn">▼${-d}</span>` : '<span class="mv">–</span>'; };
  const rewardsOf = pi => DEMO.REWARDS.filter(w => w.p === pi && (f.campaign === 'all' || DEMO.CAMPAIGNS[w.c].id === f.campaign)).length;
  const topSrc = v => { const k = v.src.indexOf(Math.max(...v.src)); return v.src[k] ? DEMO.SOURCES[k] : null; };

  const podium = rows.slice().sort((x, y) => x.rank - y.rank).slice(0, 3);
  const publicView = `<div class="pub-lb light">
      <div class="pub-h"><span class="pt-logo" style="background:#5c49cb">K</span><div><b>${esc(f.campaign === 'all' ? 'Kite Studio' : campaign(f.campaign).name)} · leaderboard</b><small>What participants see. Display names only, hidden participants anonymized, no raw counts or contact details.</small></div></div>
      ${rows.slice().sort((x, y) => x.rank - y.rank).slice(0, 10).map(r => `<div class="pub-r ${r.P.idx === 0 ? 'me' : ''}"><span class="pr-n">${r.rank}</span>${r.P.public ? avatar(r.P, 30) : '<span class="av anon" style="--s:30px">?</span>'}<b>${r.P.public ? esc(r.P.display) : 'Anonymous participant'}</b><span class="grow"></span><span class="pr-v">${F.n(r.v[T.key])}</span><small>${esc(T.unit)}</small></div>`).join('')}
    </div>`;
  const html = sellerShell('seller/leaderboard', 'Leaderboard', `
    ${filterBar({showSource: true})}
    <div class="lb-tools">
      <label class="search">${icon('find', 16)}<input type="search" placeholder="Find a participant" value="${esc(S.lbQuery)}" data-on="lb-q" aria-label="Find a participant"></label>
      ${toggle('lb-raw', S.lbShowRaw, 'Show raw activity')}
      <div class="seg seg-txt"><a href="#/seller/leaderboard" class="${pub ? '' : 'on'}" aria-current="${!pub}">Seller view</a><a href="#/seller/leaderboard?view=public" class="${pub ? 'on' : ''}" aria-current="${pub}">Public preview</a></div>
      <span class="grow"></span><span class="muted sm">Ranked by verified ${esc(T.unit)}. Raw activity never ranks.</span>
    </div>
    ${pub ? publicView : `
    <div class="podium big">${podium.map(r => `<a class="pod pod-${r.rank}" href="#/seller/participant/${r.P.idx}"><span class="medal">${r.rank}</span>${avatar(r.P, 52)}<b>${esc(r.P.name)}</b><span class="pod-n">${F.n(r.v[T.key])}</span><small>${esc(T.unit)} · ${F.pct(r.v[T.key], total, 0)} of all</small>
      <div class="pod-stats"><span>${icon('eye', 12)} ${F.n(r.v.qual)}</span><span>${icon('mail', 12)} ${F.n(r.v.ev)}</span><span>${icon('dollar', 12)} ${F.n(r.v.sales)}</span></div>${r.P.flagged ? `<span class="flag">${icon('alert', 12)} ${esc(r.P.flagged)}</span>` : ''}</a>`).join('')}</div>
    <section class="card flush"><div class="tbl-scroll"><table class="tbl lb">
      <thead><tr><th>#</th><th>Participant</th>${S.lbShowRaw ? head('raw', 'Raw clicks') : ''}${head('qual', 'Qualified visitors')}${head('ev', 'Verified emails')}${head('sales', 'Sales')}${head('rev', 'Revenue')}<th class="num">Rewards</th><th>Top source</th><th>Last 14 days</th><th></th></tr></thead>
      <tbody>${shown.map(r => { const s = topSrc(r.v); return `<tr class="rowlink ${r.P.idx === 0 ? 'me' : ''}" data-act="go" data-v="seller/participant/${r.P.idx}" tabindex="0">
        <td><span class="rk">${r.rank}</span>${move(r)}</td>
        <td><div class="who">${avatar(r.P, 30)}<div><b>${esc(r.P.name)}</b><small>${[...r.v.camps].map(ci => esc(DEMO.CAMPAIGNS[ci].name)).join(' · ')}</small></div>${r.P.public ? '' : `<span class="vis" title="Hidden from the public leaderboard">${icon('lock', 12)}</span>`}</div></td>
        ${S.lbShowRaw ? `<td class="num dim">${F.n(r.v.raw)}</td>` : ''}
        <td class="num"><b>${F.n(r.v.qual)}</b><span class="qbar" title="${F.pct(r.v.qual, r.v.raw, 0)} passed the quality gate"><i style="width:${r.v.raw ? r.v.qual / r.v.raw * 100 : 0}%"></i></span></td>
        <td class="num"><b>${F.n(r.v.ev)}</b>${r.v.ep ? `<small>+${r.v.ep} pending</small>` : ''}</td>
        <td class="num"><b>${F.n(r.v.sales)}</b></td><td class="num">${F.usd(r.v.rev)}</td>
        <td class="num">${rewardsOf(r.P.idx) ? `${icon('gift', 13)} ${rewardsOf(r.P.idx)}` : '<span class="muted">–</span>'}</td>
        <td>${s ? `<span class="src"><i class="sw" style="background:${s.color}"></i>${esc(s.name)}</span>` : ''}</td>
        <td>${CH.spark(r.v.spark)}</td>
        <td>${r.P.flagged ? `<span class="flag">${icon('alert', 12)} Review</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
      ${rows.length > 25 && !all ? `<div class="more">${a('seller/leaderboard?all=1', `Show all ${rows.length} participants`, 'btn b-ghost b-sm')}</div>` : ''}
      ${!rows.length ? '<p class="empty-msg">No participants match this filter.</p>' : ''}
    </section>`}`, {sub: 'Who generates the most qualified traffic, email referrals and sales', actions: cap('new')});
  return {title: 'Leaderboard', html};
});
Object.assign(ACT, {
  'lb-sort': el => { S.lbSort = el.dataset.v; save(); render(); },
  'lb-raw': () => { S.lbShowRaw = !S.lbShowRaw; save(); render(); },
});
let lbTimer;
ON.input['lb-q'] = el => { S.lbQuery = el.value; clearTimeout(lbTimer); lbTimer = setTimeout(() => { save(); render(); const i = $('[data-on="lb-q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };

/* =========================== PARTICIPANT DRILLDOWN (seller side) =========================== */
route('seller/participant/:idx', idx => {
  const P = DEMO.PEOPLE[+idx];
  if (!P) return null;
  const f = S.filters;
  const A = DEMO.agg({...f, campaign: 'all'}), v = A.byP.get(P.idx) || {...DEMO.zero(), src: DEMO.SOURCES.map(() => 0), spark: []};
  const camps = Object.keys(P.joined).map(id => ({c: campaign(id), pr: DEMO.progress(P.idx, id), rank: DEMO.rankIn(P.idx, id)}));
  const rws = DEMO.REWARDS.filter(w => w.p === P.idx);
  const recs = DEMO.REC.filter(r => r.p === P.idx).sort((x, y) => y.d - x.d || y.raw - x.raw).slice(0, 14);
  const labels = Array.from({length: A.n}, (_, i) => DEMO.dayLabel(A.from + i));
  const daily = Array.from({length: A.n}, () => [0, 0]);
  for (const r of DEMO.REC) if (r.p === P.idx && r.d >= A.from) { daily[r.d - A.from][0] += r.raw; daily[r.d - A.from][1] += r.qual; }
  const html = sellerShell('seller/participant', `<span class="crumb">${a('seller/leaderboard', 'Leaderboard')} /</span> ${esc(P.name)}`, `
    <section class="card p-head">
      ${avatar(P, 64)}
      <div class="grow"><h2>${esc(P.name)} ${P.flagged ? `<span class="flag">${icon('alert', 12)} ${esc(P.flagged)}</span>` : ''}</h2>
        <p class="muted">${esc(P.email)} · ${esc(P.city)} · ${Object.keys(P.joined).length} campaigns · ${P.public ? 'Public on leaderboards as “' + esc(P.display) + '”' : 'Hidden from public leaderboards'}</p></div>
      <div class="row-a">${btn('p-msg', icon('msg', 15) + ' Message', 'b-ghost', P.idx)}${btn('p-pause', icon('lock', 15) + ' Pause participant', 'b-ghost', P.idx)}${P.idx === 0 ? a('p/home', icon('user', 15) + ' Open their dashboard', 'btn b-primary') : ''}</div>
    </section>
    ${filterBar({showType: false})}
    <div class="tiles">
      ${tile({label: 'Raw clicks', ic: 'bolt', value: F.n(v.raw), sub: 'all link clicks'})}
      ${tile({label: 'Qualified visitors', ic: 'eye', value: F.n(v.qual), sub: F.pct(v.qual, v.raw, 0) + ' passed the gate'})}
      ${tile({label: 'Verified emails', ic: 'mail', value: F.n(v.ev), sub: v.ep + ' pending · ' + v.er + ' rejected'})}
      ${tile({label: 'Referred sales', ic: 'dollar', value: F.n(v.sales), sub: F.usd(v.rev)})}
      ${tile({label: 'Rewards', ic: 'gift', value: F.n(rws.length), sub: rws.filter(w => OUTSTANDING.includes(rewardStatus(w))).length + ' outstanding'})}
    </div>
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2>${icon('target', 17)} Campaign progress</h2><span class="muted">lifetime</span></div>
        ${camps.map(({c, pr, rank}) => `<div class="cp">
          <div class="cp-h"><b>${esc(c.name)}</b>${mech(c.mechanic)}${status(c.status)}<span class="grow"></span><small>#${rank.rank} of ${rank.of}</small></div>
          ${ladder(c, pr.metric)}
          <p class="sm">${pr.next ? `<b>${F.n(pr.metric)} of ${F.n(pr.next.at)}</b> ${esc(c.unitShort)} · ${F.n(pr.remaining)} more for “${esc(pr.next.label)}”` : `<b>All tiers unlocked</b> · ${F.n(pr.metric)} ${esc(c.unitShort)}`}${pr.pending ? ` · <span class="st-inline warn">${pr.pending} pending</span>` : ''}${pr.rejected ? ` · <span class="st-inline bad">${pr.rejected} rejected</span>` : ''}</p></div>`).join('')}
      </section>
      <section class="card"><div class="card-h"><h2>${icon('share', 17)} Where their visitors come from</h2></div>
        ${CH.segbar(DEMO.SOURCES.map((s, i) => ({name: s.name, color: s.color, value: v.src[i] || 0})), {label: 'Qualified visitors by source'})}
        <div class="card-h mt"><h2>${icon('trend', 17)} Daily activity</h2></div>
        ${CH.legend([['Raw clicks', GRAY, 'line'], ['Qualified visitors', 'var(--signal)', 'line']])}
        ${CH.trend({labels, height: 150, series: [{name: 'Raw clicks', color: GRAY, values: daily.map(d => d[0])}, {name: 'Qualified visitors', color: 'var(--signal)', values: daily.map(d => d[1]), area: true}]})}
      </section>
    </div>
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2>${icon('clock', 17)} Recent activity</h2><span class="muted">grouped by day and source</span></div>
        <div class="log">${recs.map(r => `<div class="log-r"><small>${DEMO.dayLabel(r.d)}</small><span class="src"><i class="sw" style="background:${DEMO.SOURCES[r.s].color}"></i>${esc(DEMO.SOURCES[r.s].name)}</span>
          <span class="grow">${esc(DEMO.CAMPAIGNS[r.c].name)} · ${r.raw} click${r.raw === 1 ? '' : 's'}</span>
          ${r.qual ? status('verified', r.qual + ' qualified') : ''}${r.raw - r.qual ? status('rejected', (r.raw - r.qual) + ' filtered') : ''}${r.ev ? status('verified', r.ev + ' email') : ''}${r.ep ? status('pending', r.ep + ' email') : ''}${r.sales ? status('rewarded', r.sales + ' sale') : ''}</div>`).join('') || '<p class="muted">No activity yet.</p>'}</div>
      </section>
      <section class="card"><div class="card-h"><h2>${icon('gift', 17)} Rewards</h2></div>
        ${rws.length ? rws.map(w => rewardRow(w, false)).join('') : '<p class="muted">No rewards unlocked yet.</p>'}
      </section>
    </div>`, {sub: 'Participant drilldown', actions: cap('new')});
  return {title: P.name, html};
});
function ladder(c, metric) {
  const max = c.tiers[c.tiers.length - 1].at;
  return `<div class="ladder" role="img" aria-label="${esc(F.n(metric) + ' of ' + max + ' ' + c.unitShort)}"><span class="ld-f" style="width:${Math.min(100, metric / max * 100)}%"></span>${c.tiers.map(t => `<span class="ld-t ${metric >= t.at ? 'on' : ''}" style="left:${t.at / max * 100}%" title="${esc(t.label)}"><i>${icon(metric >= t.at ? 'check' : 'gift', 11)}</i><small>${F.n(t.at)}</small></span>`).join('')}</div>`;
}
function rewardRow(w, withPerson = true) {
  const st = rewardStatus(w), c = DEMO.CAMPAIGNS[w.c], P = DEMO.PEOPLE[w.p];
  const action = st === 'awaiting' ? btn('rw-fulfill', 'Fulfill now', 'b-primary b-sm', w.id) : st === 'review' ? btn('rw-approve', 'Approve', 'b-primary b-sm', w.id) + btn('rw-reject', 'Reject', 'b-ghost b-sm', w.id) : st === 'issued' ? btn('rw-resend', 'Resend code', 'b-ghost b-sm', w.id) : '';
  return `<div class="rw-r">${withPerson ? `<a href="#/seller/participant/${P.idx}" class="who">${avatar(P, 28)}<b>${esc(P.name)}</b></a>` : ''}
    <div class="grow"><b>${esc(w.label)}</b><small>${esc(c.name)} · ${esc(w.kind)} · ${F.usd(w.value)} value · unlocked ${DEMO.dayLabel(w.day)}${w.code ? ' · ' + esc(w.code) : ''}</small></div>${status(st)}<div class="rw-a">${action}</div></div>`;
}
Object.assign(ACT, {
  'p-msg': el => toast(`Message to ${person(+el.dataset.v).name} drafted (simulated · nothing sent)`),
  'p-pause': el => toast(`${person(+el.dataset.v).name} paused (simulated) · existing rewards are kept`),
  'rw-fulfill': el => { S.fulfilled[el.dataset.v] = 'redeemed'; save(); render(); toast('Marked fulfilled (simulated · nothing delivered)'); },
  'rw-approve': el => { S.fulfilled[el.dataset.v] = 'issued'; save(); render(); toast('Approved · reward issued (simulated)'); },
  'rw-reject': el => { S.fulfilled[el.dataset.v] = 'rejected'; save(); render(); toast('Reward rejected (simulated) · participant would be notified'); },
  'rw-resend': () => toast('Reward code resent (simulated · nothing sent)'),
});
