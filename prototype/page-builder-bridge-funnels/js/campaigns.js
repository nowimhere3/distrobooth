'use strict';
/* Campaign list, campaign drilldown, campaign builder, rewards, review queue. */

/* =========================== CAMPAIGNS =========================== */
route('seller/campaigns', () => {
  const f = {...S.filters, campaign: 'all'};
  const A = DEMO.agg(f);
  const drafts = S.drafts || [];
  const card = (c, i) => {
    const b = A.byC[i], rw = rewardsIn({...f, campaign: c.id});
    const members = DEMO.PEOPLE.filter(p => p.joined[c.id] != null);
    const unlockedBy = c.tiers.map(t => members.filter(p => DEMO.progress(p.idx, c.id).metric >= t.at).length);
    const metric = c.mechanic === 'traffic' ? b.qual : c.mechanic === 'email' ? b.ev : c.mechanic === 'sales' ? b.salesOk : b.points;
    return `<a class="camp" href="#/seller/campaign/${c.id}">
      <div class="camp-h">${status(c.status)}${mech(c.mechanic)}<span class="grow"></span>${CH.spark(sliceDays(c.id, f))}</div>
      <h3>${esc(c.name)}</h3><p class="muted sm">${esc(c.origin)} · ${esc(c.join)}</p>
      <div class="camp-n"><div><b>${F.n(metric)}</b><small>${esc(c.unitShort)} · ${S.filters.range === 'all' ? 'all time' : S.filters.range + ' days'}</small></div><div><b>${F.n(members.length)}</b><small>participants</small></div><div><b>${F.n(rw.filter(w => OUTSTANDING.includes(rewardStatus(w))).length)}</b><small>rewards outstanding</small></div></div>
      <div class="tiers">${c.tiers.map((t, k) => `<div class="tier"><span class="tier-at">${F.n(t.at)}</span><span class="grow">${esc(t.label)}</span><small>${unlockedBy[k]} unlocked</small></div>`).join('')}</div>
    </a>`;
  };
  const html = sellerShell('seller/campaigns', 'Campaigns', `
    ${filterBar({showType: false})}
    <div class="camps">${DEMO.CAMPAIGNS.map(card).join('')}
      ${drafts.map((d, i) => `<a class="camp draft" href="#/seller/builder/${i}"><div class="camp-h">${status('draft')}${mech(d.mechanic)}</div><h3>${esc(d.name)}</h3><p class="muted sm">Saved in this browser only · not launched</p><div class="tiers">${d.tiers.map(t => `<div class="tier"><span class="tier-at">${F.n(t.at)}</span><span class="grow">${esc(t.label)}</span></div>`).join('')}</div></a>`).join('')}
      <a class="camp new" href="#/seller/builder">${icon('plus', 28)}<b>New campaign</b><small>Traffic, email, sales or points</small></a>
    </div>
    <section class="card"><div class="card-h"><h2>${icon('layers', 17)} Start from a template</h2>${cap('new')}</div>
      <div class="tpls">${[
        ['email', 'Declined-bump recovery', 'Buyers who skip the order bump can earn it with verified email referrals. Mirrors today’s Viral Upsell (5 = 50% off, 10 = free).', 'extends'],
        ['traffic', 'Launch traffic sprint', 'Reward qualified visitors for a short launch window. Best on hosted pages or tagged external pages.', 'new'],
        ['sales', 'Customer ambassadors', 'Customers earn credit or free time for referred sales after the refund window. Separate from affiliate commission.', 'new'],
        ['points', 'Points race', 'Mix visits, emails and sales with weights. Optional leaderboard prizes.', 'extends'],
      ].map(([m, t, d, k]) => `<button type="button" class="tpl" data-act="b-template" data-v="${m}">${mech(m)}<b>${t}</b><small>${d}</small>${cap(k)}</button>`).join('')}</div>
    </section>`, {sub: 'Every campaign, its mechanic, reward tiers and outstanding rewards', actions: a('seller/builder', icon('plus', 15) + ' New campaign', 'btn b-primary')});
  return {title: 'Campaigns', html};
});

route('seller/campaign/:id', id => {
  const c = campaign(id); if (!c) return null;
  const ci = DEMO.ci[id];
  const f = {...S.filters, campaign: id};
  const A = DEMO.agg(f), B = DEMO.agg(f, 1), t = A.total, p = B.total;
  const members = DEMO.PEOPLE.filter(P => P.joined[c.id] != null).map(P => ({P, pr: DEMO.progress(P.idx, c.id)})).sort((x, y) => y.pr.metric - x.pr.metric);
  const rw = rewardsIn(f);
  // progress distribution buckets relative to the tiers
  const [t1, t2] = [c.tiers[0].at, c.tiers[1]?.at];
  const cuts = t1 >= 6 ? [0, Math.ceil(t1 / 3), Math.ceil(2 * t1 / 3), t1] : [0, 1, t1];
  const edges = [...cuts, ...(t2 ? [Math.ceil((t1 + t2) / 2), t2] : []), Infinity];
  const buckets = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = edges[i], hi = edges[i + 1];
    const near = hi === t1 || hi === t2;
    const n = members.filter(m => m.pr.metric >= lo && m.pr.metric < hi).length;
    buckets.push({label: hi === Infinity ? F.n(lo) + '+' : lo === hi - 1 ? F.n(lo) : F.n(lo) + '–' + F.n(hi - 1), value: n, color: lo >= t1 ? RAMP[4] : near ? RAMP[3] : RAMP[1], tipLabel: 'participants at ' + (hi === Infinity ? F.n(lo) + '+' : F.n(lo) + '–' + F.n(hi - 1)) + ' ' + c.unitShort + (near ? ' · close to a reward' : lo >= t1 ? ' · reward unlocked' : '')});
  }
  const nearN = members.filter(m => m.pr.next && m.pr.remaining <= Math.max(2, Math.ceil(m.pr.next.at * .15))).length;
  const key = DEMO.MECHANICS[c.mechanic].metric;
  const html = sellerShell('seller/campaigns', `<span class="crumb">${a('seller/campaigns', 'Campaigns')} /</span> ${esc(c.name)}`, `
    <div class="camp-meta">${status(c.status)}<span title="Existing participants keep the terms they joined under">${icon('layers', 14)} Terms v${campRec(c.id).published}</span>${mech(c.mechanic)}<span>${icon('mega', 14)} ${esc(c.origin)}</span><span>${icon('users', 14)} ${esc(c.join)}</span><span>${icon('globe', 14)} ${esc(c.destination)}</span><span>${icon('trophy', 14)} Leaderboard ${c.leaderboard ? 'on' : 'off'}</span></div>
    ${filterBar({showType: false})}
    <div class="tiles">
      ${tile({label: 'Qualified visitors', ic: 'eye', value: F.n(t.qual), delta: F.delta(t.qual, p.qual), sub: F.n(t.raw) + ' raw clicks', spark: sparkOf(A.byD, 'qual')})}
      ${c.emails ? tile({label: 'Verified email referrals', ic: 'mail', value: F.n(t.ev), delta: F.delta(t.ev, p.ev), sub: t.ep + ' pending · ' + t.er + ' rejected', spark: sparkOf(A.byD, 'ev')}) : tile({label: 'Email referrals', ic: 'mail', value: '—', sub: 'This campaign does not collect emails'})}
      ${tile({label: c.mechanic === 'sales' ? 'Reward-eligible sales' : 'Referred sales', ic: 'dollar', value: F.n(c.mechanic === 'sales' ? t.salesOk : t.sales), sub: c.mechanic === 'sales' ? (t.sales - t.salesOk) + ' in the 14-day refund window' : F.usd(t.rev) + ' · not reward-qualifying', spark: sparkOf(A.byD, 'sales')})}
      ${c.mechanic === 'points' ? tile({label: 'Points earned', ic: 'star', value: F.n(t.points), sub: `${c.points.visit} per visitor · ${c.points.email} per email · ${c.points.sale} per sale`}) : ''}
      ${tile({label: 'Rewards unlocked', ic: 'gift', value: F.n(rw.length), sub: F.usd(rw.reduce((s, w) => s + w.value, 0)) + ' value · ' + rw.filter(w => OUTSTANDING.includes(rewardStatus(w))).length + ' outstanding'})}
    </div>
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2>${icon('users', 17)} Where participants stand</h2><span class="muted">lifetime ${esc(c.unitShort)}</span></div>
        ${tableToggle('dist', CH.columns(buckets), CH.table(['Progress', 'Participants'], buckets.map(b => [b.label, F.n(b.value)])))}
        <div class="ladder-legend">${c.tiers.map(tr => `<span>${icon('gift', 13)} <b>${F.n(tr.at)}</b> ${esc(tr.label)}</span>`).join('')}</div>
        <div class="nba"><div class="nba-i">${icon('hand', 18)}<p><b>${nearN} participants are close to a reward.</b> They need 15% or less of the next threshold.</p>${btn('nudge', 'Nudge them (simulated)', 'b-ghost b-sm', nearN)}</div></div>
      </section>
      <section class="card"><div class="card-h"><h2>${icon('share', 17)} Verification waterfall</h2></div>${CH.waterfall(t)}</section>
    </div>
    <section class="card flush"><div class="card-h pad"><h2>${icon('trophy', 17)} Participants</h2><span class="muted">${members.length} enrolled · lifetime progress</span></div>
      <div class="tbl-scroll"><table class="tbl">
        <thead><tr><th>#</th><th>Participant</th><th>Progress to next reward</th><th class="num">${esc(DEMO.MECHANICS[c.mechanic].short)}</th><th class="num">Pending</th><th class="num">Rejected</th><th>Rewards</th></tr></thead>
        <tbody>${members.slice(0, 30).map((m, i) => `<tr class="rowlink" data-act="go" data-v="seller/participant/${m.P.idx}" tabindex="0"><td><span class="rk">${i + 1}</span></td>
          <td><div class="who">${avatar(m.P, 28)}<b>${esc(m.P.name)}</b>${m.P.flagged ? `<span class="flag">${icon('alert', 12)}</span>` : ''}</div></td>
          <td class="w-ladder">${ladder(c, m.pr.metric)}<small>${m.pr.next ? F.n(m.pr.remaining) + ' more for ' + esc(m.pr.next.label) : 'All tiers unlocked'}</small></td>
          <td class="num"><b>${F.n(m.pr.metric)}</b></td><td class="num">${m.pr.pending || '–'}</td><td class="num">${m.pr.rejected || '–'}</td>
          <td>${m.pr.unlocked.map(u => status('rewarded', u.label)).join(' ') || '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table></div>
    </section>
    <section class="card"><div class="card-h"><h2>${icon('sliders', 17)} Configuration</h2>${a('seller/builder?from=' + c.id, icon('edit', 14) + ' Edit as new version', 'btn b-ghost b-sm')}</div>
      <div class="cfg">
        <div><small>Qualifying activity</small><b>${esc(DEMO.MECHANICS[c.mechanic].name)}</b></div>
        <div><small>Who can join</small><b>${esc(c.join)}</b></div>
        <div><small>Share destination</small><b>${esc(c.destination)}</b></div>
        <div><small>Qualified visitor</small><b>Unique in 30 days · stayed 8s+ · not a bot or the participant</b></div>
        <div><small>Emails</small><b>${c.emails ? 'Double opt-in · disposable domains blocked · one per person' : 'Not collected'}</b></div>
        <div><small>Sales</small><b>${c.mechanic === 'sales' ? 'Count after the 14-day refund window · self-purchases excluded' : 'Tracked · not reward-qualifying'}</b></div>
        <div><small>Fulfillment</small><b>Coupons auto-issued · free products delivered as $0 orders · over $100 held for approval</b></div>
        <div><small>Edits</small><b>Live campaigns snapshot their rules. Edits apply to new participants only.</b></div>
      </div>
    </section>`, {sub: 'Campaign drilldown', actions: `${a('p/campaign/' + c.id, icon('phone', 15) + ' Participant view', 'btn b-ghost')}${btn('copy', icon('link', 15) + ' Copy join link', 'b-ghost', 'https://kite.distrobooth.example/join/' + c.id)}`});
  return {title: c.name, html};
});

/* =========================== CAMPAIGN BUILDER =========================== */
const KIND = {coupon: 'Percent-off coupon', fixed: 'Fixed-amount coupon', free: 'Free product', upgrade: 'Free one-time add-on', credit: 'Store credit'};
const MECH_INFO = {
  traffic: {t: 'Qualified visitors', d: 'Rewards people who bring real, engaged visitors. Fastest to reach, so set higher thresholds.', warn: 'External pages need the DistroBooth tag to measure qualified visits. Without it, only clicks are recorded and this mechanic is unavailable.'},
  email: {t: 'Email referrals', d: 'Friends sign up and confirm their email. No purchase is needed. This is today’s Viral Upsell default.', warn: 'Requires double opt-in. The friend consents to the seller’s list, not to marketing from the participant.'},
  sales: {t: 'Referred sales', d: 'Customers earn when friends buy. Counts after the refund window. Separate from affiliate commission.', warn: 'Decide whether one sale can earn both a participant reward and an affiliate commission (default: no).'},
  points: {t: 'Points (mixed)', d: 'Weight visitors, emails and sales. Flexible, but explain the scoring clearly to participants.', warn: 'Visitor points are capped per day to discourage low-quality blasting.'},
};
const builderDefault = (m = 'email') => ({
  name: {email: 'Studio Pack Unlock · v2', traffic: 'Spring Launch Sprint', sales: 'Customer Ambassadors · 2027', points: 'Winter Points Race'}[m],
  mechanic: m, join: m === 'email' ? 'buyers' : m === 'sales' ? 'customers' : 'anyone',
  tiers: {email: [{at: 5, kind: 'coupon', label: '50% off the Studio Pack'}, {at: 10, kind: 'upgrade', label: 'Studio Pack free'}],
    traffic: [{at: 25, kind: 'coupon', label: '30% off any Kite add-on'}, {at: 60, kind: 'free', label: 'Free Caption Styles pack'}],
    sales: [{at: 1, kind: 'credit', label: '$10 store credit'}, {at: 3, kind: 'free', label: '12 months of Cutroom free'}],
    points: [{at: 100, kind: 'upgrade', label: 'Studio Pack free'}, {at: 250, kind: 'free', label: 'Pro bundle free'}]}[m],
  points: {visit: 1, email: 10, sale: 30},
  rules: {engaged: 8, window: 30, optin: true, disposable: true, refund: 14, cap: 40, review: 100, stack: false},
  destination: 'hosted', leaderboard: m !== 'sales', display: 'first-initial', disclose: true, ends: '',
});
function B() { if (!S.builder) S.builder = builderDefault(); return S.builder; }
route('seller/builder(?:/(\\d+))?', (draftIdx) => {
  const from = CURRENT.q.get('from');
  if (draftIdx != null && S.drafts?.[+draftIdx] && S.builderFrom !== 'd' + draftIdx) { S.builder = JSON.parse(JSON.stringify(S.drafts[+draftIdx])); S.builderFrom = 'd' + draftIdx; }
  if (from && S.builderFrom !== from) { const c = campaign(from); S.builder = {...builderDefault(c.mechanic), name: c.name + ' · v2'}; S.builderFrom = from; }
  const b = B(), info = MECH_INFO[b.mechanic];
  const sec = (n, title, body, k = 'new') => `<section class="card bsec" id="bs${n}"><div class="card-h"><span class="bnum">${n}</span><h2>${title}</h2>${cap(k)}</div>${body}</section>`;
  const html = sellerShell('seller/campaigns', `<span class="crumb">${a('seller/campaigns', 'Campaigns')} /</span> New campaign`, `
    <div class="builder">
      <div class="b-main">
        <section class="card"><label class="fld big"><span>Campaign name</span><input value="${esc(b.name)}" data-on="b-text" data-k="name" maxlength="60"></label></section>
        ${sec(1, 'What should count?', `<div class="mechs">${Object.entries(MECH_INFO).map(([m, x]) => `<button type="button" class="mechcard ${b.mechanic === m ? 'on' : ''}" data-act="b-mech" data-v="${m}" aria-pressed="${b.mechanic === m}">${mech(m)}<b>${x.t}</b><small>${x.d}</small></button>`).join('')}</div>
          <p class="note">${icon('info', 15)} ${esc(info.warn)}</p>
          ${b.mechanic === 'points' ? `<div class="pts">${[['visit', 'Per qualified visitor'], ['email', 'Per verified email'], ['sale', 'Per eligible sale']].map(([k, l]) => `<label class="fld"><span>${l}</span><input type="number" min="0" max="100" value="${b.points[k]}" data-on="b-num" data-k="points.${k}"></label>`).join('')}</div>` : ''}`, b.mechanic === 'email' ? 'extends' : 'new')}
        ${sec(2, 'Rewards', `<div class="tiers-ed">${b.tiers.map((t, i) => `<div class="tier-ed"><span class="tier-at">${i + 1}</span>
            <label class="fld"><span>Unlock at</span><input type="number" min="1" max="10000" value="${t.at}" data-on="b-num" data-k="tiers.${i}.at"></label>
            <label class="fld"><span>Reward type</span><select data-on="b-sel" data-k="tiers.${i}.kind">${Object.entries(KIND).map(([k, l]) => `<option value="${k}" ${t.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            <label class="fld grow"><span>What the participant sees</span><input value="${esc(t.label)}" data-on="b-text" data-k="tiers.${i}.label" maxlength="60"></label>
            ${b.tiers.length > 1 ? `<button type="button" class="iconbtn" data-act="b-tier-del" data-v="${i}" aria-label="Remove tier ${i + 1}">${icon('trash', 16)}</button>` : ''}</div>`).join('')}
          ${b.tiers.length < 4 ? btn('b-tier-add', icon('plus', 14) + ' Add tier', 'b-ghost b-sm') : ''}</div>
          <p class="note">${icon('ticket', 15)} Coupons are single-use and tied to the participant’s email. Free products are delivered as $0 orders so receipts and licenses stay consistent. Claiming a lower tier is optional; the participant decides whether to claim now or keep going.</p>`, 'extends')}
        ${sec(3, 'Verification rules', `<div class="rules">
          ${b.mechanic !== 'sales' ? `<label class="fld"><span>Visitor must stay at least</span><div class="unit"><input type="number" min="0" max="60" value="${b.rules.engaged}" data-on="b-num" data-k="rules.engaged"><i>seconds</i></div></label>` : ''}
          <label class="fld"><span>Count each visitor once per</span><div class="unit"><input type="number" min="1" max="365" value="${b.rules.window}" data-on="b-num" data-k="rules.window"><i>days</i></div></label>
          <label class="fld"><span>Hold for review above</span><div class="unit"><input type="number" min="1" max="999" value="${b.rules.cap}" data-on="b-num" data-k="rules.cap"><i>clicks / 10 min</i></div></label>
          ${b.mechanic === 'sales' || b.mechanic === 'points' ? `<label class="fld"><span>Sales count after</span><div class="unit"><input type="number" min="0" max="60" value="${b.rules.refund}" data-on="b-num" data-k="rules.refund"><i>day refund window</i></div></label>` : ''}
          <label class="fld"><span>Manual approval for rewards over</span><div class="unit"><i>$</i><input type="number" min="0" max="9999" value="${b.rules.review}" data-on="b-num" data-k="rules.review"></div></label>
          </div>
          <div class="checks">
            ${b.mechanic !== 'traffic' && b.mechanic !== 'sales' ? toggle('b-flag', b.rules.optin, 'Require email confirmation (double opt-in)', 'rules.optin') : ''}
            ${b.mechanic !== 'traffic' && b.mechanic !== 'sales' ? toggle('b-flag', b.rules.disposable, 'Block disposable email domains', 'rules.disposable') : ''}
            ${b.mechanic === 'sales' || b.mechanic === 'points' ? toggle('b-flag', b.rules.stack, 'Allow a sale to earn a reward and an affiliate commission', 'rules.stack') : ''}
            <p class="sm muted">Always on: no self-referrals, one reward per person per tier, link-preview bots ignored, refunds reverse pending credit${cap('exists', 'self, duplicate and refund rules exist today')}</p>
          </div>`, 'extends')}
        ${sec(4, 'Who joins and where links go', `<div class="rules">
          <label class="fld"><span>Who can join</span><select data-on="b-sel" data-k="join">${[['buyers', 'Buyers after checkout (post-purchase)'], ['customers', 'Existing customers (invite)'], ['anyone', 'Anyone with the join page'], ['bump', 'Buyers who declined an order bump']].map(([k, l]) => `<option value="${k}" ${b.join === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="fld"><span>Share links send friends to</span><select data-on="b-sel" data-k="destination">${[['hosted', 'Hosted sales page · kite.distrobooth.example/cutroom'], ['listing', 'Marketplace listing'], ['external', 'External page · kitestudio.co/cutroom (tag verified)'], ['signup', 'Email signup page (no purchase needed)']].map(([k, l]) => `<option value="${k}" ${b.destination === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="fld"><span>Ends</span><input type="date" value="${esc(b.ends)}" data-on="b-sel" data-k="ends"></label></div>
          <div class="checks">${toggle('b-flag', b.disclose, 'Add a reward disclosure to every share message', 'disclose')}</div>`)}
        ${sec(5, 'Leaderboard', `<div class="checks">${toggle('b-flag', b.leaderboard, 'Show participants a leaderboard', 'leaderboard')}</div>
          ${b.leaderboard ? `<div class="rules"><label class="fld"><span>Public names</span><select data-on="b-sel" data-k="display">${[['first-initial', 'First name + last initial (Maya O.)'], ['handle', 'Participant-chosen handle'], ['anon', 'Anonymous ranks only']].map(([k, l]) => `<option value="${k}" ${b.display === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
          <p class="note">${icon('info', 15)} Participants can always hide themselves. Prize contests for top ranks may need official rules; review with counsel before offering them.</p>` : ''}`)}
        ${sec(6, 'Review and launch', `<div class="cfg">${builderSummary(b)}</div>
          <div class="row-a">${btn('b-save', icon('download', 15) + ' Save draft', 'b-ghost')}${btn('b-launch', icon('bolt', 15) + ' Launch campaign (simulated)', 'b-primary')}</div>`)}
      </div>
      <aside class="b-side"><div class="b-sticky"><div class="eyebrow">Live participant preview</div><div id="bprev">${builderPreview(b)}</div>
        <div class="cost">${costEstimate(b)}</div></div></aside>
    </div>`, {sub: 'Configure mechanics, rewards, rules, sharing and leaderboard', actions: btn('b-reset', icon('refresh', 14) + ' Start over', 'b-ghost')});
  return {title: 'Campaign builder', html};
});
function builderSummary(b) {
  return [
    ['Counts', MECH_INFO[b.mechanic].t], ['Tiers', b.tiers.map(t => F.n(t.at) + ' → ' + t.label).join(' · ')],
    ['Joins', {buyers: 'Buyers after checkout', customers: 'Existing customers', anyone: 'Anyone', bump: 'Declined-bump buyers'}[b.join]],
    ['Destination', {hosted: 'Hosted sales page', listing: 'Marketplace listing', external: 'External page (tag)', signup: 'Email signup page'}[b.destination]],
    ['Leaderboard', b.leaderboard ? 'On · ' + {['first-initial']: 'Maya O.', handle: 'handles', anon: 'anonymous'}[b.display] : 'Off'],
    ['Disclosure', b.disclose ? 'Added to share messages' : 'Off · not recommended'],
  ].map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('');
}
function builderPreview(b) {
  const t = b.tiers[0], have = Math.max(0, Math.round(t.at * .68)), unit = {traffic: 'qualified visitors', email: 'verified signups', sales: 'sales', points: 'points'}[b.mechanic];
  return `<div class="mini-phone light"><div class="mp-in">
    <small class="muted">Kite Studio Rewards</small><b class="mp-t">${esc(b.name)}</b>
    <div class="mp-ring">${CH.ring(have, t.at, {size: 104, stroke: 9})}<div><b>${have}</b><small>of ${F.n(t.at)}</small></div></div>
    <p class="mp-p"><b>${F.n(t.at - have)} more ${esc(unit)}</b> to unlock<br>${esc(t.label)}</p>
    <div class="mp-tiers">${b.tiers.map(x => `<span>${icon('gift', 11)} ${F.n(x.at)} · ${esc(x.label)}</span>`).join('')}</div>
    <span class="mp-btn">${icon('share', 13)} Share my link</span>
    ${b.disclose ? '<small class="mp-d">Share messages include “I may get a reward if you sign up.”</small>' : ''}
  </div></div>`;
}
function costEstimate(b) {
  // A deliberately simple, labeled heuristic. Not a forecast.
  const value = t => t.kind === 'coupon' ? 10 : t.kind === 'fixed' ? 10 : t.kind === 'credit' ? 10 : t.kind === 'upgrade' ? 20 : 15;
  const rate = {traffic: [.42, .14], email: [.35, .16], sales: [.3, .06], points: [.3, .1]}[b.mechanic];
  const per100 = b.tiers.reduce((s, t, i) => s + 100 * (rate[i] ?? .04) * value(t), 0);
  return `<b>${icon('dollar', 14)} Rough reward cost</b><p>About ${F.usd(per100)} per 100 participants, based on Kite Studio’s past unlock rates. Digital rewards cost margin, not cash. Treat as a planning hint, not a forecast.</p>`;
}
function setPath(obj, path, val) { const k = path.split('.'); let o = obj; while (k.length > 1) o = o[k.shift()]; o[k[0]] = val; }
function getPath(obj, path) { return path.split('.').reduce((o, k) => o?.[k], obj); }
ON.input['b-text'] = el => { setPath(B(), el.dataset.k, el.value); save(); const p = $('#bprev'); if (p) p.innerHTML = builderPreview(B()); };
ON.change['b-num'] = el => { const v = Math.max(0, Math.round(Number(el.value) || 0)); setPath(B(), el.dataset.k, v); if (el.dataset.k.startsWith('tiers')) B().tiers.sort((x, y) => x.at - y.at); save(); render(); };
ON.change['b-sel'] = el => { setPath(B(), el.dataset.k, el.value); save(); render(); };
Object.assign(ACT, {
  'b-mech': el => { const keep = B().name; S.builder = {...builderDefault(el.dataset.v)}; if (!/v2$|Sprint$|2027$|Race$/.test(keep)) S.builder.name = keep; save(); render(); },
  'b-template': el => { S.builder = builderDefault(el.dataset.v); S.builderFrom = null; save(); go('seller/builder'); },
  'b-tier-add': () => { const t = B().tiers, last = t[t.length - 1]; t.push({at: last.at * 2, kind: 'free', label: 'New reward'}); save(); render(); },
  'b-tier-del': el => { B().tiers.splice(+el.dataset.v, 1); save(); render(); },
  'b-flag': el => { setPath(B(), el.dataset.v, !getPath(B(), el.dataset.v)); save(); render(); },
  'b-reset': () => { S.builder = builderDefault(); S.builderFrom = null; save(); render(); },
  'b-save': () => { S.drafts = S.drafts || []; S.drafts.push(JSON.parse(JSON.stringify(B()))); save(); toast('Draft saved in this browser'); go('seller/campaigns'); },
  'b-launch': () => {
    const b = B();
    if (b.tiers.some((t, i) => i && t.at <= b.tiers[i - 1].at)) { toast('Each tier needs a higher threshold than the one before'); return; }
    openModal('Launch “' + esc(b.name) + '”?', `<p>In production this would snapshot these rules, create the join page and start accepting participants. In this prototype nothing is created.</p><div class="cfg">${builderSummary(b)}</div>`,
      {foot: btn('close-modal', 'Keep editing', 'b-ghost') + btn('b-launched', 'Launch (simulated)', 'b-primary')});
  },
  'b-launched': () => { closeModal(); S.drafts = S.drafts || []; S.drafts.push({...JSON.parse(JSON.stringify(B())), launched: true}); save(); toast('Campaign launch simulated · shown as a draft card'); go('seller/campaigns'); },
});

/* =========================== REWARDS =========================== */
route('seller/rewards', () => {
  const f = S.filters, tab = S.rwTab || 'outstanding';
  const all = rewardsIn(f).slice().sort((x, y) => y.day - x.day);
  const list = all.filter(w => tab === 'all' || (tab === 'outstanding' ? OUTSTANDING.includes(rewardStatus(w)) : rewardStatus(w) === tab));
  const out = all.filter(w => OUTSTANDING.includes(rewardStatus(w)));
  const html = sellerShell('seller/rewards', 'Rewards', `
    ${filterBar({showType: false})}
    <div class="tiles">
      ${tile({label: 'Unlocked', ic: 'gift', value: F.n(all.length), sub: F.usd(all.reduce((s, w) => s + w.value, 0)) + ' retail value'})}
      ${tile({label: 'Redeemed', ic: 'check', value: F.n(all.filter(w => rewardStatus(w) === 'redeemed').length), sub: 'claimed or delivered'})}
      ${tile({label: 'Outstanding', ic: 'ticket', value: F.n(out.length), sub: F.usd(out.reduce((s, w) => s + w.value, 0)) + ' owed', cls: out.length ? 'tile-attn' : ''})}
      ${tile({label: 'Held for review', ic: 'shield', value: F.n(all.filter(w => rewardStatus(w) === 'review').length), sub: 'high value or flagged'})}
    </div>
    <section class="card">${rewardSeg(all)}</section>
    <section class="card flush">
      <div class="card-h pad"><div class="seg seg-txt">${[['outstanding', 'Outstanding'], ['awaiting', 'Awaiting fulfillment'], ['review', 'Held'], ['issued', 'Issued'], ['redeemed', 'Redeemed'], ['all', 'All']].map(([k, l]) => `<button type="button" data-act="rw-tab" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div></div>
      <div class="rw-list">${list.map(w => rewardRow(w)).join('') || '<p class="empty-msg">Nothing here for this filter.</p>'}</div>
    </section>
    <section class="card"><div class="card-h"><h2>${icon('info', 17)} Fulfillment rules in this design</h2></div>
      <ul class="bul">
        <li><b>Coupons</b> are single-use, bound to the participant’s email, and expire after 60 days by default.</li>
        <li><b>Free products and add-ons</b> are delivered as $0 orders, so receipts, licenses and downloads use the normal path. ${cap('extends', 'today: “Claim free upgrade”')}</li>
        <li><b>Store credit</b> sits in a ledger and applies at checkout. It is never cash.</li>
        <li><b>Refunds</b> of a referred sale reverse pending credit. If a reward was already redeemed, it is flagged for review and never auto-charged. ${cap('exists', 'no automatic rebill exists today')}</li>
        <li><b>Rewards over $100</b>, or from flagged activity, wait for manual approval.</li>
      </ul></section>`, {sub: 'What has been unlocked, what is owed and what needs a decision', actions: cap('new')});
  return {title: 'Rewards', html};
});
ACT['rw-tab'] = el => { S.rwTab = el.dataset.v; save(); render(); };

/* =========================== REVIEW QUEUE =========================== */
route('seller/review', () => {
  const open = DEMO.REVIEW.filter(r => !S.reviewed[r.id]), done = DEMO.REVIEW.filter(r => S.reviewed[r.id]);
  const item = r => { const P = person(r.p), c = campaign(r.c), d = S.reviewed[r.id];
    return `<div class="rv ${d ? 'done' : ''}"><div class="rv-sev sev-${r.severity.toLowerCase()}">${icon(r.severity === 'Policy' ? 'gift' : 'alert', 16)}<span>${esc(r.severity)}</span></div>
      <div class="grow"><b>${esc(r.kind)}</b> · <a href="#/seller/participant/${P.idx}">${esc(P.name)}</a> · ${esc(c.name)}<p>${esc(r.detail)}</p><small>${icon('lock', 12)} ${esc(r.hold)} · Suggested: ${esc(r.suggestion)}</small></div>
      <div class="rv-a">${d ? status(d === 'approved' ? 'verified' : 'rejected', d === 'approved' ? 'Approved' : 'Rejected') + btn('rv-undo', 'Undo', 'b-ghost b-sm', r.id) : btn('rv-approve', 'Approve as valid', 'b-ghost b-sm', r.id) + btn('rv-reject', 'Reject activity', 'b-primary b-sm', r.id)}</div></div>`; };
  const html = sellerShell('seller/review', 'Review queue', `
    <section class="card">${open.length ? open.map(item).join('') : `<p class="empty-msg">${icon('check', 18)} Queue clear. Held activity has been released or rejected.</p>`}</section>
    ${done.length ? `<section class="card"><div class="card-h"><h2>Decided</h2></div>${done.map(item).join('')}</section>` : ''}
    <section class="card"><div class="card-h"><h2>${icon('shield', 17)} Automatic protections</h2></div>
      <div class="prot">${[
        ['Self-referral', 'Participant’s own alias, device or payment fingerprint', 'exists', 'alias check exists'],
        ['Duplicate signup', 'One credit per email per campaign, across all links', 'exists'],
        ['Failed verification', 'Unconfirmed or failed emails never count', 'exists'],
        ['Refund reversal', 'Refunds revoke links and reverse pending credit', 'exists'],
        ['Link-preview bots', 'iMessage, Slack and Discord unfurlers are not visitors', 'new'],
        ['Velocity holds', 'Bursts above the campaign limit wait for review', 'new'],
        ['Disposable domains', 'Throwaway email providers are rejected', 'new'],
        ['Refund window', 'Sales count only after the window closes', 'new'],
        ['High-value approval', 'Rewards above the threshold need a person', 'new'],
      ].map(([t, d, k, lbl]) => `<div class="pr">${icon(k === 'exists' ? 'check' : 'shield', 16)}<div><b>${t}</b><small>${d}</small>${cap(k, lbl)}</div></div>`).join('')}</div></section>`,
  {sub: 'Activity held out of rankings and rewards until a person decides', actions: cap('extends', 'Extends “Leads Blocked”')});
  return {title: 'Review queue', html};
});
Object.assign(ACT, {
  'rv-approve': el => { S.reviewed[el.dataset.v] = 'approved'; save(); render(); toast('Approved · held activity released (simulated)'); },
  'rv-reject': el => { S.reviewed[el.dataset.v] = 'rejected'; save(); render(); toast('Rejected · activity excluded (simulated)'); },
  'rv-undo': el => { delete S.reviewed[el.dataset.v]; save(); render(); },
});
