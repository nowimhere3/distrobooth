'use strict';
/* Viral Engine 2.0 participant experience (Maya Okafor, fictional).
   Mobile-first, seller-branded, light theme. Progress comes from the same
   DEMO records the seller sees, so both sides always agree. */

// Identity, enrollment and campaign terms come from versions.js; nothing here assumes a particular participant.
const MY_CAMPS = () => enrollmentsOf(S.persona).map(e => e.campaignId);
const LINK = id => 'https://kite.distrobooth.example/r/' + activeIdentity().slug + '-' + id.slice(0, 2);
const VERB = {traffic: ['qualified visitor', 'qualified visitors'], email: ['verified signup', 'verified signups'], sales: ['sale', 'sales'], points: ['point', 'points']};
const unitOf = (c, n) => VERB[c.mechanic][n === 1 ? 0 : 1];
const myRewards = () => DEMO.REWARDS.filter(w => w.p === MYP());
const pStatus = w => { const s = rewardStatus(w); return s === 'redeemed' ? 'redeemed' : s === 'review' ? 'review' : s === 'rejected' ? 'rejected' : 'ready'; };
function guard() { return S.participant.signedIn ? null : {title: 'Sign in', html: participantShell(accessView(), {title: 'Kite Studio Rewards'})}; }
const ptabs = cur => `<nav class="ptabs" aria-label="Participant">${[['p/home', 'Home', 'map'], ['p/rewards', 'Rewards', 'gift'], ['p/share', 'Share', 'share'], ['p/activity', 'Activity', 'clock']].map(([to, l, ic]) => `<a href="#/${to}" class="${cur === to ? 'on' : ''}" aria-current="${cur === to}">${icon(ic, 19)}<span>${l}</span></a>`).join('')}</nav>`;

function campCard(cid, {big = false} = {}) {
  const pr = DEMO.progress(MYP(), cid), c = pr.c;
  const target = pr.next ? pr.next.at : c.tiers[c.tiers.length - 1].at;
  const counts = c.mechanic === 'traffic'
    ? [['verified', F.n(pr.t.qual) + ' counted'], ['rejected', F.n(pr.t.raw - pr.t.qual) + ' filtered']]
    : c.mechanic === 'email' ? [['verified', pr.t.ev + ' verified'], ['pending', pr.t.ep + ' pending'], ['rejected', pr.t.er + ' rejected']]
      : [['verified', pr.t.salesOk + ' verified'], ['pending', (pr.t.sales - pr.t.salesOk) + ' in refund window']];
  return `<article class="pc ${big ? 'pc-big' : ''}">
    <div class="pc-h">${mech(c.mechanic)}<b>${esc(c.name)}</b></div>
    <div class="pc-ring">${CH.ring(Math.min(pr.metric, target), target, {size: big ? 148 : 112, stroke: big ? 12 : 10})}<div class="pc-num"><b>${F.n(pr.metric)}</b><small>of ${F.n(target)}</small></div></div>
    <p class="pc-msg">${pr.next ? `<b>${F.n(pr.remaining)} more ${unitOf(c, pr.remaining)}</b> to unlock<br><span>${esc(pr.next.label)}</span>` : `<b>Every reward unlocked</b><br><span>Thank you for spreading the word</span>`}</p>
    <div class="pc-st">${counts.map(([k, l]) => status(k, l)).join('')}</div>
    ${ladder(c, pr.metric)}
    <div class="pc-a">${a('p/campaign/' + cid, 'Details', 'btn b-soft')}${btn('p-share', icon('share', 15) + ' Share', 'b-brand', cid)}</div>
  </article>`;
}

/* ---------------- home ---------------- */
route('p/home', () => {
  const g = guard(); if (g) return g;
  const camps = MY_CAMPS();
  const scored = camps.map(id => ({id, pr: DEMO.progress(MYP(), id)})).filter(x => x.pr.next).sort((x, y) => x.pr.remaining / x.pr.next.at - y.pr.remaining / y.pr.next.at);
  const focus = scored[0];
  const rw = myRewards(), ready = rw.filter(w => pStatus(w) === 'ready');
  const lb = MY_CAMPS().includes('launch') ? DEMO.rankIn(MYP(), 'launch') : {rank: 0, of: 0};
  const body = `
    <section class="p-hello"><h1>Hi ${esc(activeIdentity().first)}</h1>
      ${focus ? `<p>You are <b>${F.n(focus.pr.remaining)} ${unitOf(focus.pr.c, focus.pr.remaining)}</b> away from <b>${esc(focus.pr.next.label)}</b>.</p>` : '<p>All your rewards are unlocked.</p>'}
      ${ready.length ? `<a class="p-ready" href="#/p/rewards">${icon('gift', 18)}<span><b>${ready.length} reward${ready.length > 1 ? 's' : ''} ready to use</b><small>${esc(ready.map(w => w.label).join(' · '))}</small></span>${icon('right', 16)}</a>` : ''}
    </section>
    <div class="pc-rail" role="list">${camps.map(id => campCard(id)).join('')}</div>
    <section class="p-card"><div class="p-ch"><h2>${icon('trophy', 17)} Leaderboard</h2>${toggle('p-optin', S.participant.optIn, 'Show me')}</div>
      ${!lb.rank ? '<p class="muted sm">You are not on a leaderboard yet. Join a campaign with one to appear here.</p>' : S.participant.optIn ? `<p class="p-lb"><b>#${lb.rank}</b> of ${lb.of} in Launch Week Spread<br><small>${lbGap()}</small></p>${a('p/leaderboard', 'See the top 10 ' + icon('right', 14), 'lnk')}` : '<p class="muted sm">You are hidden. Your progress and rewards are unaffected.</p>'}
    </section>
    <section class="p-card"><div class="p-ch"><h2>${icon('clock', 17)} Latest activity</h2>${a('p/activity', 'All activity', 'lnk')}</div>${feed().slice(0, 4).map(feedRow).join('')}</section>
    ${simPanel()}
    ${howItCounts()}
    ${ptabs('p/home')}`;
  return {title: 'Your rewards', html: participantShell(body), after: celebrateCheck};
});
function lbGap() {
  // how many more to pass the next person in Launch Week Spread
  const ci = DEMO.ci.launch, scores = new Map();
  for (const r of DEMO.REC) if (r.c === ci) scores.set(r.p, (scores.get(r.p) || 0) + r.qual);
  const me = scores.get(MYP()) || 0, above = [...scores.values()].filter(v => v > me).sort((x, y) => x - y)[0];
  return above != null ? `${above - me + 1} more qualified visitor${above - me + 1 === 1 ? '' : 's'} moves you up a place` : 'You are in first place';
}

/* ---------------- campaign detail ---------------- */
route('p/campaign/:id', id => {
  const g = guard(); if (g) return g;
  if (!MY_CAMPS().includes(id)) return null;
  const pr = DEMO.progress(MYP(), id), c = pr.c;   // c carries this person's enrolled terms
  const rules = {
    traffic: ['A visit counts when a real person opens your link and stays at least 8 seconds.', 'Each person counts once every 30 days.', 'Link previews (iMessage, Slack, Discord), bots and your own visits never count.'],
    email: ['A signup counts once your friend confirms their email. No purchase needed.', 'Each email counts once, across all referrers.', 'Disposable addresses and your own email never count.'],
    sales: ['A sale counts after the 14-day refund window closes.', 'Your own purchases never count.', 'Rewards are store credit or free time, not cash.'],
    points: ['1 point per qualified visitor, 10 per verified signup, 30 per sale.'],
  }[c.mechanic];
  const items = feed().filter(f => f.c === id);
  const body = `
    <div class="pc-solo">${campCard(id, {big: true})}</div>
    <section class="p-card"><h2>${icon('gift', 17)} Rewards in this campaign</h2>
      <div class="p-tiers">${c.tiers.map(t => { const on = pr.metric >= t.at; return `<div class="p-tier ${on ? 'on' : ''}"><span class="pt-at">${on ? icon('check', 14) : F.n(t.at)}</span><div class="grow"><b>${esc(t.label)}</b><small>${on ? 'Unlocked' : F.n(t.at - pr.metric) + ' more ' + unitOf(c, t.at - pr.metric)}</small></div>${on ? a('p/rewards', 'View', 'btn b-soft b-sm') : `<span class="pt-lock">${icon('lock', 14)}</span>`}</div>`; }).join('')}</div>
    </section>
    <section class="p-card"><h2>${icon('info', 17)} What counts</h2><ul class="p-rules">${rules.map(r => `<li>${icon('check', 14)}${esc(r)}</li>`).join('')}</ul></section>
    <section class="p-card"><h2>${icon('clock', 17)} Your activity here</h2>${items.length ? items.map(feedRow).join('') : '<p class="muted sm">Nothing yet. Share your link to get started.</p>'}</section>
    ${ptabs('')}`;
  return {title: c.name, html: participantShell(body, {back: 'p/home', title: c.name})};
});

/* ---------------- rewards & redemption ---------------- */
route('p/rewards', () => {
  const g = guard(); if (g) return g;
  const rw = myRewards().slice().sort((x, y) => (pStatus(x) === 'ready' ? -1 : 0) - (pStatus(y) === 'ready' ? -1 : 0));
  const locked = MY_CAMPS().flatMap(id => { const pr = DEMO.progress(MYP(), id); return pr.c.tiers.filter(t => t.at > pr.metric).map(t => ({c: pr.c, t, left: t.at - pr.metric})); });
  const body = `
    <section class="p-hello"><h1>Your rewards</h1><p>Use them whenever you like. Nothing is charged without your explicit confirmation.</p></section>
    ${rw.map(w => rewardCard(w)).join('') || '<p class="muted">No rewards yet.</p>'}
    <section class="p-card"><h2>${icon('lock', 17)} Still to unlock</h2>
      ${locked.map(x => `<div class="p-tier"><span class="pt-at">${F.n(x.t.at)}</span><div class="grow"><b>${esc(x.t.label)}</b><small>${esc(x.c.name)} · ${F.n(x.left)} more ${unitOf(x.c, x.left)}</small></div></div>`).join('') || '<p class="muted sm">Everything is unlocked.</p>'}</section>
    ${ptabs('p/rewards')}`;
  return {title: 'Rewards', html: participantShell(body)};
});
function rewardCard(w) {
  const c = DEMO.CAMPAIGNS[w.c], st = pStatus(w), pr = DEMO.progress(MYP(), c.id);
  const higher = c.tiers.find((t, ti) => ti > w.tier && t.at > c.tiers[w.tier].at && pr.metric < t.at);
  const code = rewardCode(w), red = ENT().redemptions[w.id];
  const revealed = S.participant.claimed[w.id] === 'revealed';
  const ckHref = c.id === 'unlock' ? 'checkout/addon?reward=' + encodeURIComponent(w.id) : 'page/cutroom?coupon=' + encodeURIComponent(code);
  let action = '';
  if (st === 'ready' && /coupon/i.test(w.kind)) action = revealed
    ? `<div class="code"><b>${esc(code)}</b>${btn('copy', icon('copy', 14) + ' Copy', 'b-soft b-sm', code)}</div>${a(ckHref, 'Use at checkout ' + icon('right', 14), 'btn b-brand full')}`
    : btn('p-reveal', icon('ticket', 15) + ' Show my code', 'b-brand full', w.id);
  else if (st === 'ready') action = btn('p-claim', icon('gift', 15) + ' Claim ' + esc(w.label.replace(/ free$/, '')), 'b-brand full', w.id);
  return `<article class="rcard rc-${st}">
    <div class="rc-h"><span class="rc-ic">${icon(/coupon/i.test(w.kind) ? 'ticket' : /credit/i.test(w.kind) ? 'dollar' : 'gift', 20)}</span><div class="grow"><b>${esc(w.label)}</b><small>${esc(c.name)} · unlocked ${DEMO.dayLabel(w.day)}</small></div>${status(st === 'ready' ? 'rewarded' : st === 'review' ? 'pending' : st === 'rejected' ? 'rejected' : 'redeemed', st === 'ready' ? 'Ready' : st === 'review' ? 'Being reviewed' : st === 'rejected' ? 'Not approved' : 'Redeemed')}</div>
    ${st === 'ready' && higher ? `<div class="rc-choice">${icon('info', 15)}<p><b>Use it now or keep going.</b> ${F.n(higher.at - pr.metric)} more ${unitOf(c, higher.at - pr.metric)} unlocks <b>${esc(higher.label)}</b>. Using this reward ends progress toward that one.</p></div>` : ''}
    ${st === 'redeemed' ? `<p class="muted sm">${red ? a('thanks/' + red.orderId, 'Redeemed on order ' + esc(red.orderId) + ' · ' + usdC(-red.discountCents) + ' off') : esc(w.note || 'Claimed · delivered to your account as a $0 order')}</p>` : ''}
    ${st === 'review' ? '<p class="muted sm">High-value rewards are checked by the seller before delivery. Usually within 2 business days.</p>' : ''}
    ${action}
  </article>`;
}

/* ---------------- share kit ---------------- */
route('p/share(?:/(\\w+))?', id => {
  const g = guard(); if (g) return g;
  const camps = MY_CAMPS(), cid = id && camps.includes(id) ? id : (camps.includes(S.participant.shareC) ? S.participant.shareC : camps[0]);   // only campaigns this person joined
  const pr0 = DEMO.progress(MYP(), cid), c = pr0.c, url = LINK(cid);
  const msgs = [
    ['Personal', `I’ve been using Cutroom to turn long recordings into clips. Worth a look: ${url}`],
    ['Short', `This saved me hours of editing: ${url}`],
    ['For a group', `For anyone here who records podcasts or streams: Cutroom cuts them into vertical clips with captions. ${url}`],
  ];
  const disclose = ' (I may get a reward if you check it out.)';
  const body = `
    <section class="p-hello"><h1>Share</h1><p>Your link is public and safe to post. It cannot open your dashboard.</p></section>
    <div class="seg seg-txt p-seg">${camps.map(k => `<button type="button" data-act="p-sharec" data-v="${k}" aria-pressed="${k === cid}">${esc(DEMO.progress(MYP(), k).c.name)}</button>`).join('')}</div>
    <section class="p-card share-main">
      <label class="fld"><span>Your link · ${esc(c.name)}</span><div class="linkf"><input readonly value="${esc(url)}" aria-label="Your referral link">${btn('copy', icon('copy', 15) + ' Copy', 'b-brand', url)}</div></label>
      <div class="share-btns">
        ${btn('p-native', icon('share', 17) + '<span>Share…</span>', 'b-soft', url)}
        ${[['dm', 'Message', 'msg'], ['email', 'Email', 'mail'], ['social', 'Post', 'globe'], ['qr', 'QR code', 'qr']].map(([s, l, ic]) => btn('p-chan', icon(ic, 17) + `<span>${l}</span>`, 'b-soft', s)).join('')}
      </div>
      <p class="fine">${icon('target', 13)} Each button adds a source tag (<code>?s=dm</code>) so you can see what works. Direct messages convert best for most people.</p>
    </section>
    <section class="p-card terms-card"><h2>${icon('gift', 17)} Reward terms for ${esc(c.name)}</h2><ul class="p-rules">${c.tiers.map(t => `<li>${icon('check', 14)}<span><b>${F.n(t.at)} ${esc(unitOf(c, t.at))}</b> · ${esc(t.label)}</span></li>`).join('')}</ul><p class="fine">Terms version ${esc(enrollmentOf(S.persona, cid)?.versionNo ?? 1)}, fixed when you joined.</p></section>
    <section class="p-card"><h2>${icon('msg', 17)} Ready-to-send messages</h2>
      ${msgs.map(([t, m]) => `<div class="tmpl"><small>${t}</small><p>${esc(m)}<em>${esc(disclose)}</em></p>${btn('copy', icon('copy', 14) + ' Copy', 'b-soft b-sm', m + disclose)}</div>`).join('')}
      <p class="fine">The disclosure is part of each message on purpose. Please keep it when you share.</p></section>
    ${ptabs('p/share')}`;
  return {title: 'Share', html: participantShell(body)};
});
function fakeQR(seed = 7) {
  const N = 25, cells = [];
  let s = seed;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const finder = (x, y) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let on;
    if (finder(x, y)) { const fx = x >= N - 7 ? x - (N - 7) : x, fy = y >= N - 7 ? y - (N - 7) : y; on = fx === 0 || fy === 0 || fx === 6 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4); }
    else on = r() > .52;
    if (on) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
  }
  return `<svg viewBox="-2 -2 ${N + 4} ${N + 4}" width="200" height="200" role="img" aria-label="Illustrative QR code"><rect x="-2" y="-2" width="${N + 4}" height="${N + 4}" fill="#fff"/><g fill="#1c1b20">${cells.join('')}</g></svg>`;
}

/* ---------------- activity ---------------- */
route('p/activity', () => {
  const g = guard(); if (g) return g;
  const fl = S.participant.feedFilter || 'all';
  const items = feed().filter(f => fl === 'all' || f.status === fl);
  const body = `
    <section class="p-hello"><h1>Activity</h1><p>Every visit, signup and sale your link produced, and whether it counted.</p></section>
    <div class="chips p-chips">${[['all', 'All'], ['pending', 'Pending'], ['verified', 'Verified'], ['rejected', 'Rejected'], ['rewarded', 'Rewarded']].map(([k, l]) => `<button type="button" class="chip" data-act="p-feedf" data-v="${k}" aria-pressed="${fl === k}">${l}</button>`).join('')}</div>
    <section class="p-card">${items.map(feedRow).join('') || '<p class="muted sm">Nothing with this status.</p>'}</section>
    <section class="p-card legend-card"><h2>What the statuses mean</h2>
      <div class="st-legend">${status('pending')}<span>Waiting on something: your friend confirming their email, or a sale’s refund window.</span></div>
      <div class="st-legend">${status('verified')}<span>Counted toward your rewards.</span></div>
      <div class="st-legend">${status('rejected')}<span>Did not count, with the reason shown. Nothing you need to do.</span></div>
      <div class="st-legend">${status('rewarded')}<span>A reward you unlocked.</span></div></section>
    ${ptabs('p/activity')}`;
  return {title: 'Activity', html: participantShell(body)};
});
function feed() { return [...(S.participant.feed || []), ...(activeIdentity().demo ? DEMO.MAYA_FEED : [])]; }
function feedRow(f) {
  const c = campaign(f.c), ic = {visit: 'eye', email: 'mail', sale: 'dollar', reward: 'gift'}[f.kind];
  return `<div class="fr fr-${f.status}"><span class="fr-ic">${icon(ic, 16)}</span><div class="grow"><b>${esc(f.who)}</b><small>${esc(c.name)}${f.via ? ' · via ' + esc(f.via) : ''} · ${esc(f.t)}</small><small class="fr-note">${esc(f.note)}</small></div>${status(f.status)}</div>`;
}

/* ---------------- leaderboard (participant view) ---------------- */
route('p/leaderboard', () => {
  const ci = DEMO.ci.launch, scores = new Map();
  for (const r of DEMO.REC) if (r.c === ci) scores.set(r.p, (scores.get(r.p) || 0) + r.qual);
  const list = [...scores.entries()].sort((x, y) => y[1] - x[1]);
  const meAt = list.findIndex(([p]) => p === MYP());
  const show = list.slice(0, 10);
  const row = ([p, v], i) => { const P = person(p), me = p === MYP(); const visible = me ? S.participant.optIn : P.public; return `<div class="pub-r ${me ? 'me' : ''}"><span class="pr-n">${i + 1}</span>${visible ? avatar(P, 30) : '<span class="av anon" style="--s:30px">?</span>'}<b>${me ? 'You' + (S.participant.optIn ? '' : ' (hidden from others)') : visible ? esc(P.display) : 'Anonymous participant'}</b><span class="grow"></span><span class="pr-v">${F.n(v)}</span></div>`; };
  const body = `<section class="p-hello"><h1>Launch Week Spread</h1><p>Ranked by qualified visitors. Raw clicks never count.</p></section>
    <section class="p-card pub-lb">${show.map(row).join('')}${meAt >= 10 ? `<div class="pub-gap">···</div>${row(list[meAt], meAt)}` : ''}</section>${ptabs('')}`;
  return {title: 'Leaderboard', html: participantShell(body, {back: 'p/home', title: 'Leaderboard'})};
});

/* ---------------- secure return ---------------- */
function accessView() {
  const st = S.participant.access || 'start';
  if (st === 'sent') return `<section class="access">
      <div class="acc-ic">${icon('mail', 28)}</div><h1>Check your inbox</h1>
      <p>We sent a one-time sign-in link to <b>${esc(activeIdentity().email)}</b>. It works once and expires in 15 minutes.</p>
      <div class="inbox" aria-label="Simulated inbox">${cap('mock', 'Simulated inbox')}
        <div class="mail"><small>From: Kite Studio Rewards · just now</small><b>Your sign-in link</b><p>Tap to open your rewards dashboard. If you did not ask for this, ignore it.</p>${btn('p-magic', 'Open my dashboard', 'b-brand')}</div></div>
      ${btn('p-acc', 'Use a different email', 'b-soft', 'start')}</section>`;
  if (st === 'passkey') return `<section class="access"><div class="acc-ic">${icon('key', 28)}</div><h1>Confirm it’s you</h1><p>Your device would ask for Face ID, Touch ID, Windows Hello or your screen lock.</p>
      ${btn('p-passkey-ok', icon('check', 15) + ' Simulate successful passkey', 'b-brand full')}${btn('p-acc', 'Cancel', 'b-soft full', 'start')}</section>`;
  return `<section class="access">
    <div class="acc-ic">${icon('lock', 28)}</div><h1>Welcome back</h1>
    <p>Sign in to see your progress and rewards. No password needed.</p>
    <form data-on="p-email" class="acc-form"><label class="fld"><span>Email you used at checkout or signup</span><input type="email" name="email" value="${esc(activeIdentity().rawEmail)}" autocomplete="email" required></label>
      <button class="btn b-brand full">${icon('mail', 15)} Email me a sign-in link</button></form>
    ${S.participant.passkey ? btn('p-acc', icon('key', 15) + ' Sign in with passkey', 'b-soft full', 'passkey') : ''}
    <label class="acc-rem">${toggle('p-remember', S.participant.remember, 'Remember this device for 30 days')}</label>
    <div class="acc-why"><b>${icon('shield', 14)} How access stays safe</b>
      <ul><li>Your share link is public and can never open this dashboard.</li><li>Sign-in links work once and expire in 15 minutes.</li><li>Your receipt and confirmation page also link here, signed for your email.</li><li>Add a passkey for one-tap return on this device.</li></ul></div>
  </section>`;
}
route('p/access', () => ({title: 'Sign in', html: participantShell(S.participant.signedIn && !CURRENT.q.get('demo') ? `<section class="access"><div class="acc-ic ok">${icon('check', 28)}</div><h1>You’re signed in</h1><p>This device is ${S.participant.remember ? 'remembered for 30 days' : 'signed in for this session only'}.</p>${a('p/home', 'Go to my dashboard', 'btn b-brand full')}${btn('p-signout', 'Sign out to try the return flow', 'b-soft full')}</section>` : accessView(), {title: 'Kite Studio Rewards'})}));
route('p/settings', () => {
  const g = guard(); if (g) return g;
  const body = `<section class="p-hello"><h1>Account</h1><p>${esc(activeIdentity().email)}</p></section>
    <section class="p-card"><h2>${icon('trophy', 17)} Leaderboards</h2>${toggle('p-optin', S.participant.optIn, 'Show me on leaderboards')}<p class="muted sm">Shown as “${esc(S.participant.displayName)}”. Others never see your email or raw clicks.</p></section>
    <section class="p-card"><h2>${icon('key', 17)} Sign-in</h2>
      <div class="p-tier"><span class="pt-at">${icon('mail', 14)}</span><div class="grow"><b>Email sign-in link</b><small>Always available</small></div></div>
      <div class="p-tier"><span class="pt-at">${icon('key', 14)}</span><div class="grow"><b>Passkey</b><small>${S.participant.passkey ? 'Added on this device' : 'One-tap return on this device'}</small></div>${btn('p-passkey', S.participant.passkey ? 'Remove' : 'Add passkey', 'b-soft b-sm')}</div>
      <div class="p-tier"><span class="pt-at">${icon('phone', 14)}</span><div class="grow"><b>This device</b><small>${S.participant.remember ? 'Remembered until Jan 15' : 'Session only'}</small></div>${btn('p-signout', 'Sign out', 'b-soft b-sm')}</div></section>
    <section class="p-card"><h2>${icon('mail', 17)} Updates</h2>${toggle('p-x', true, 'Email me when a reward unlocks')}${toggle('p-x', false, 'Weekly progress summary')}</section>
    <section class="p-card"><h2>${icon('download', 17)} Your data</h2><p class="muted sm">Download your activity, or leave a campaign. Leaving keeps rewards you already unlocked.</p>${btn('p-x', 'Download my activity', 'b-soft b-sm')}</section>
    ${ptabs('')}`;
  return {title: 'Account', html: participantShell(body, {back: 'p/home', title: 'Account'})};
});

/* ---------------- prototype-only simulation controls ---------------- */
function simPanel() {
  return `<details class="sim-panel"><summary>${icon('sliders', 15)} Prototype controls ${cap('mock')}</summary>
    <p class="muted sm">Add fictional activity. The seller dashboards update too.</p>
    <div class="sim-btns">
      ${btn('sim', icon('eye', 14) + ' Friend visits (qualified)', 'b-soft b-sm', 'visit')}
      ${btn('sim', icon('bolt', 14) + ' Link-preview bot', 'b-soft b-sm', 'bot')}
      ${btn('sim', icon('mail', 14) + ' Friend signs up', 'b-soft b-sm', 'signup')}
      ${btn('sim', icon('check', 14) + ' Friend confirms email', 'b-soft b-sm', 'confirm')}
      ${btn('sim', icon('dollar', 14) + ' Friend buys', 'b-soft b-sm', 'sale')}
      ${btn('sim', icon('bolt', 14) + ' +8 qualified visitors', 'b-soft b-sm', 'burst')}
    </div></details>`;
}
function howItCounts() {
  return `<details class="p-card how"><summary><h2>${icon('info', 17)} How counting works</h2></summary>
    <ul class="p-rules"><li>${icon('eye', 14)}<span><b>Qualified visitor</b>: a real person who opens your link and stays a few seconds. Bots, link previews, repeat visits and your own clicks are filtered.</span></li>
    <li>${icon('mail', 14)}<span><b>Verified signup</b>: your friend confirms their email. Pending until they do.</span></li>
    <li>${icon('dollar', 14)}<span><b>Sale</b>: counts after the refund window. Your own purchases never count.</span></li>
    <li>${icon('shield', 14)}<span>Unusual bursts are reviewed by the seller before they count.</span></li></ul></details>`;
}
let feedSeq = 0;
function addExtra(cid, rec, feedItem) {
  const base = {p: MYP(), d: DEMO.DAYS - 1, s: 0, raw: 0, uniq: 0, qual: 0, rb: 0, rr: 0, ro: 0, rs: 0, ev: 0, ep: 0, er: 0, sales: 0, rev: 0};
  S.extra.push({...base, ...rec, c: DEMO.ci[cid]});
  if (feedItem) { S.participant.feed = S.participant.feed || []; S.participant.feed.unshift({t: 'Just now', c: cid, ...feedItem, id: ++feedSeq}); }
}
function unlockedKeys() { return new Set(DEMO.REWARDS.filter(w => w.p === MYP()).map(w => w.c + ':' + w.tier)); }
Object.assign(ACT, {
  sim: el => {
    const k = el.dataset.v, before = unlockedKeys();
    const need = {visit: 'launch', burst: 'launch', bot: 'launch', signup: 'unlock', confirm: 'unlock', sale: 'ambassador'}[k];
    if (need && !MY_CAMPS().includes(need)) { toast('You have not joined that campaign, so this activity would not count'); return; }
    const city = ['Lisbon', 'Austin', 'Leeds', 'Osaka', 'Accra'][S.extra.length % 5];
    if (k === 'visit') addExtra('launch', {raw: 1, uniq: 1, qual: 1}, {kind: 'visit', who: 'Visitor · ' + city, via: 'Direct message', status: 'verified', note: 'Qualified visitor'});
    if (k === 'burst') addExtra('launch', {raw: 9, uniq: 9, qual: 8, rb: 1}, {kind: 'visit', who: '8 visitors from a group chat', via: 'Community', status: 'verified', note: '8 qualified · 1 link preview filtered'});
    if (k === 'bot') addExtra('launch', {raw: 1, rb: 1}, {kind: 'visit', who: 'Link preview (Slack)', via: 'Community', status: 'rejected', note: 'Automatic link previews are not visitors'});
    if (k === 'signup') addExtra('unlock', {raw: 1, uniq: 1, qual: 1, ep: 1}, {kind: 'email', who: ['s', 'p', 'h', 'b'][S.extra.length % 4] + '•••@gmail.com', via: 'Direct message', status: 'pending', note: 'Confirmation email sent to your friend'});
    if (k === 'confirm') {
      if (DEMO.progress(MYP(), 'unlock').t.ep < 1) { toast('No pending signups to confirm · simulate a signup first'); return; }
      addExtra('unlock', {ep: -1, ev: 1}, {kind: 'email', who: 'A pending signup', via: '', status: 'verified', note: 'Your friend confirmed their email'});
    }
    if (k === 'sale') addExtra('ambassador', {raw: 1, uniq: 1, qual: 1, sales: 1, rev: 39}, {kind: 'sale', who: 'A friend bought Cutroom', via: 'Email', status: 'pending', note: 'Counts after the 14-day refund window'});
    syncExtra(); save();
    const fresh = [...unlockedKeys()].filter(x => !before.has(x));
    S.celebrate = fresh.length ? fresh[0] : null; save();
    render();
    if (!fresh.length) toast('Added fictional activity · seller views updated');
  },
  'p-share': el => { S.participant.shareC = el.dataset.v; save(); go('p/share/' + el.dataset.v); },
  'p-sharec': el => { S.participant.shareC = el.dataset.v; save(); go('p/share/' + el.dataset.v); },
  'p-native': async el => {
    if (navigator.share) { try { await navigator.share({title: 'Cutroom', url: el.dataset.v}); } catch { /* cancelled */ } }
    else toast('System share sheet not available here · use Copy');
  },
  'p-chan': el => {
    if (el.dataset.v === 'qr') { openModal('Your QR code', `<div class="qr-wrap">${fakeQR(11)}<p class="muted sm">Illustrative pattern only. A production QR would encode your link with <code>?s=qr</code>.</p></div>`, {cls: 'light'}); return; }
    toast({dm: 'Would open your messaging app with the message prefilled', email: 'Would open your email app with the message prefilled', social: 'Would open a post composer with your link'}[el.dataset.v] + ' (prototype)');
  },
  'p-feedf': el => { S.participant.feedFilter = el.dataset.v; save(); render(); },
  'p-optin': () => { S.participant.optIn = !S.participant.optIn; save(); render(); },
  'p-reveal': el => { S.participant.claimed[el.dataset.v] = 'revealed'; save(); render(); },
  'p-claim': el => {
    const w = DEMO.REWARDS.find(x => x.id === el.dataset.v);
    openModal('Claim ' + esc(w.label) + '?', `<p>We will add it to your account as a <b>$0 order</b>. No payment details are needed and nothing is charged.</p><p class="muted sm">Claiming ends progress toward any higher reward in this campaign.</p>`, {cls: 'light', foot: btn('close-modal', 'Not yet', 'b-soft') + btn('p-claim-ok', 'Claim reward', 'b-brand', w.id)});
  },
  'p-claim-ok': el => { S.fulfilled[el.dataset.v] = 'redeemed'; save(); closeModal(); render(); toast('Claimed (simulated) · delivered as a $0 order'); },
  'p-acc': el => { S.participant.access = el.dataset.v; save(); render(); },
  'p-magic': () => { S.participant.signedIn = true; S.participant.access = 'start'; save(); go('p/home'); toast('Signed in with a one-time link (simulated)'); },
  'p-passkey-ok': () => { S.participant.signedIn = true; S.participant.access = 'start'; save(); go('p/home'); toast('Signed in with passkey (simulated)'); },
  'p-passkey': () => { S.participant.passkey = !S.participant.passkey; save(); render(); toast(S.participant.passkey ? 'Passkey added (simulated)' : 'Passkey removed'); },
  'p-signout': () => { S.participant.signedIn = false; S.participant.access = 'start'; save(); go('p/access'); },
  'p-remember': () => { S.participant.remember = !S.participant.remember; save(); render(); },
  'p-x': () => toast('Saved (prototype)'),
});
ON.submit['p-email'] = () => { S.participant.access = 'sent'; save(); render(); };
function celebrateCheck() {
  if (!S.celebrate) return;
  const [ci, tier] = S.celebrate.split(':').map(Number), c = DEMO.CAMPAIGNS[ci], t = c.tiers[tier];
  S.celebrate = null; save();
  openModal('Reward unlocked', `<div class="celebrate">${matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : '<div class="confetti" aria-hidden="true">' + Array.from({length: 24}, (_, i) => `<i style="--x:${(i * 41) % 100}%;--d:${(i % 6) * .08}s;--c:${['#8f7ff0', '#f4b19c', '#00a888', '#d28e05'][i % 4]}"></i>`).join('') + '</div>'}
    <div class="acc-ic ok">${icon('gift', 30)}</div><h3>${esc(t.label)}</h3><p>You reached ${F.n(t.at)} ${esc(c.unitShort)} in ${esc(c.name)}.</p></div>`, {cls: 'light', foot: btn('close-modal', 'Keep sharing', 'b-soft') + a('p/rewards', 'See my reward', 'btn b-brand')});
}
$('#modal')?.addEventListener('click', e => { if (e.target.closest('a[href^="#/"]')) closeModal(); });
