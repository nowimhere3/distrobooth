'use strict';
/* Tracking & attribution (hosted vs external) and seller onboarding.
   All domains use the reserved .example TLD. Nothing is installed or scanned. */

const SIG = {ok: ['check', 'Reliable'], part: ['alert', 'Partial'], no: ['x', 'Not available']};
const sig = (k, note) => `<span class="sig sig-${k}">${icon(SIG[k][0], 13)}<b>${SIG[k][1]}</b>${note ? `<small>${esc(note)}</small>` : ''}</span>`;

route('seller/tracking', () => {
  const tab = S.trackTab || 'paths';
  const tabs = [['paths', 'Two paths'], ['install', 'External setup'], ['rules', 'Attribution rules'], ['limits', 'Privacy & limits']];
  const test = S.trackTest || 0;
  let body = '';
  if (tab === 'paths') body = `
    <div class="grid-2">
      <section class="card path"><div class="path-h"><span class="path-ic">${icon('page', 20)}</span><div><div class="eyebrow">Path A</div><h2>Hosted on DistroBooth</h2><small>kite.distrobooth.example/cutroom</small></div>${status('live', 'Native')}</div>
        <p>The page, checkout and tracking share one first-party domain. Every signal is measured natively, with nothing to install.</p>
        <ul class="ticks">${['Share clicks, unique and qualified visitors', 'Email signups with double opt-in', 'Checkout, order bump and recovery offers', 'Affiliate and participant attribution on the same order'].map(t => `<li>${icon('check', 14)}${t}</li>`).join('')}</ul>
        ${a('seller/studio', 'Open the page studio ' + icon('right', 14), 'btn b-ghost b-sm')}</section>
      <section class="card path"><div class="path-h"><span class="path-ic">${icon('globe', 20)}</span><div><div class="eyebrow">Path B</div><h2>Your own page</h2><small>kitestudio.co/cutroom</small></div>${status('pending', '3 of 5 checks')}</div>
        <p>Keep your existing page. A one-line tag, decorated checkout links and an optional webhook carry attribution across domains.</p>
        <ul class="ticks">${[['ok', 'Tag detected on kitestudio.co'], ['ok', 'Share links land with a referral token'], ['ok', 'Checkout buttons go to DistroBooth checkout'], ['part', 'Email form not connected'], ['no', 'Own-checkout webhook not configured (optional)']].map(([k, t]) => `<li class="t-${k}">${icon(SIG[k][0], 14)}${t}</li>`).join('')}</ul>
        ${btn('trk-tab', 'Finish setup ' + icon('right', 14), 'b-ghost b-sm', 'install')}</section>
    </div>
    <section class="card flush"><div class="card-h pad"><h2>${icon('target', 17)} What each path can measure</h2>${cap('new')}</div>
      <div class="tbl-scroll"><table class="tbl sigs"><thead><tr><th>Signal</th><th>Hosted page</th><th>External + tag</th><th>External, links only</th></tr></thead><tbody>
        <tr><td><b>Share-link click</b><small>Logged by a server redirect before the page loads</small></td><td>${sig('ok')}</td><td>${sig('ok')}</td><td>${sig('ok')}</td></tr>
        <tr><td><b>Unique visitor</b><small>Same browser seen again within the window</small></td><td>${sig('ok', 'first-party cookie')}</td><td>${sig('part', 'Safari may cap tag cookies at 7 days')}</td><td>${sig('no')}</td></tr>
        <tr><td><b>Qualified visitor</b><small>Engaged, not a bot, not the participant</small></td><td>${sig('ok')}</td><td>${sig('ok', 'tag measures engagement')}</td><td>${sig('no', 'clicks only')}</td></tr>
        <tr><td><b>Email referral</b><small>Signup confirmed by the friend</small></td><td>${sig('ok', 'native form')}</td><td>${sig('part', 'embed our form or send a form event')}</td><td>${sig('no')}</td></tr>
        <tr><td><b>Checkout conversion</b><small>Paid order confirmed by the payment provider</small></td><td>${sig('ok')}</td><td>${sig('ok', 'token carried in the checkout link')}</td><td>${sig('part', 'only via a DistroBooth checkout link')}</td></tr>
        <tr><td><b>Affiliate attribution</b><small>Existing 20% + optional 5% sponsor rules</small></td><td>${sig('ok')}</td><td>${sig('ok')}</td><td>${sig('part', 'token must survive to checkout')}</td></tr>
        <tr><td><b>Cross-device journeys</b><small>Click on phone, buy on laptop</small></td><td>${sig('part', 'linked only by email at signup or checkout')}</td><td>${sig('part', 'same')}</td><td>${sig('no')}</td></tr>
      </tbody></table></div></section>
    <section class="card"><div class="card-h"><h2>${icon('link', 17)} How a referral travels</h2></div>
      <ol class="hops">${[
        ['share', 'Participant shares', 'go.kitestudio.co/r/maya (or kite.distrobooth.example/r/maya)'],
        ['refresh', 'Server redirect', 'Logs the click server-side, filters known bots, adds ?ref=token'],
        ['globe', 'Landing page', 'Hosted page or your page with the tag stores a first-party cookie'],
        ['cart', 'Checkout', 'The token rides in the checkout URL, never a third-party cookie'],
        ['shield', 'Verification', 'Provider webhook confirms payment; email confirmation confirms a signup'],
        ['gift', 'Credit', 'Participant progress and affiliate commission are written to separate ledgers'],
      ].map(([ic, t, d]) => `<li>${icon(ic, 17)}<b>${t}</b><small>${esc(d)}</small></li>`).join('')}</ol>
      <p class="fine">Today the demo carries a session-only <code>?via=</code> code and a direct checkout link (<code>#/buy/&lt;id&gt;</code>) for external pages ${cap('exists', 'Exists')}. Server redirects, the tag and webhooks are proposals ${cap('new')}.</p></section>`;
  if (tab === 'install') body = `
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2>${icon('code', 17)} 1 · Add the tag</h2></div>
        <p class="sm">Paste once before <code>&lt;/head&gt;</code> on every page that sells. Illustrative only: this endpoint does not exist.</p>
        <pre class="code"><code>&lt;script async src="https://cdn.distrobooth.example/v1/tag.js"
        data-site="kite_8f2a"&gt;&lt;/script&gt;</code></pre>
        ${btn('copy', icon('copy', 14) + ' Copy snippet', 'b-ghost b-sm', '<script async src="https://cdn.distrobooth.example/v1/tag.js" data-site="kite_8f2a"></script>')}
        <div class="plats">${['WordPress plugin', 'Webflow', 'Shopify', 'Squarespace', 'Kajabi', 'Any site'].map(p => `<button type="button" class="chip" data-act="trk-plat" data-v="${p}">${p}</button>`).join('')}</div>
        <p class="fine">Optional: point <code>go.kitestudio.co</code> at DistroBooth so share links use your own domain. Not a way around browser privacy limits.</p></section>
      <section class="card"><div class="card-h"><h2>${icon('check', 17)} 2 · Verify the connection</h2>${cap('mock')}</div>
        <div class="checklist">${[
          ['Tag loads on kitestudio.co/cutroom', 1], ['Test click lands with a referral token', 2], ['Checkout buttons carry the token', 3],
          ['Test signup reaches DistroBooth', 4, 'Connect your form or embed ours'], ['Test purchase is confirmed by webhook', 5, 'Only needed if you keep your own checkout'],
        ].map(([t, n, hint]) => { const st = test >= n ? (n >= 4 && test < 9 ? 'part' : 'ok') : 'wait';
          return `<div class="ck ck-${st}">${icon(st === 'ok' ? 'check' : st === 'part' ? 'alert' : 'clock', 15)}<span class="grow">${t}${st === 'part' && hint ? `<small>${hint}</small>` : ''}</span></div>`; }).join('')}</div>
        <div class="row-a">${btn('trk-test', icon('play', 14) + (test ? ' Run again' : ' Run test referral'), 'b-primary b-sm')}${test >= 5 && test < 9 ? btn('trk-fix', 'Connect form + webhook (simulated)', 'b-ghost b-sm') : ''}</div>
        <p class="fine">The test uses a sandbox participant and a sandbox order that never appear in reports.</p></section>
    </div>
    <section class="card"><div class="card-h"><h2>${icon('cart', 17)} 3 · Choose a checkout for your page</h2></div>
      <div class="opts3">
        <div class="opt on"><b>DistroBooth checkout link</b><small>Recommended. Native order bump, recovery offer and attribution. Your buttons point to <code>kite.distrobooth.example/buy/cutroom</code>.</small>${cap('extends', 'today: direct checkout link')}</div>
        <div class="opt"><b>Embedded checkout</b><small>A checkout block inside your page (iframe). Same features. Some page builders restrict embeds.</small>${cap('new')}</div>
        <div class="opt"><b>Keep your own checkout</b><small>Send a signed order webhook so referred sales can be verified. No order bump recovery.</small>${cap('new')}</div>
      </div></section>`;
  if (tab === 'rules') body = `
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2>${icon('user', 17)} Participant rewards</h2></div>
        <div class="cfg one"><div><small>Window</small><b>30 days from the click</b></div><div><small>When two participants touch the same friend</small><b>Last participant touch wins</b></div><div><small>Duplicate signup</small><b>First verified signup wins ${cap('exists', 'Exists')}</b></div><div><small>Self-referral</small><b>Never credited ${cap('exists', 'Exists')}</b></div></div></section>
      <section class="card"><div class="card-h"><h2>${icon('users', 17)} Affiliate commission</h2>${cap('exists', 'Rates and reversal exist')}</div>
        <div class="cfg one"><div><small>Rates</small><b>20% direct · optional 5% sponsor · first eligible purchase by a new buyer</b></div><div><small>Two affiliate clicks</small><b>Last affiliate click within 30 days, saved on the order</b></div><div><small>Refunds</small><b>Reverse both tiers</b></div></div></section>
    </div>
    <section class="card"><div class="card-h"><h2>${icon('link', 17)} Preserve affiliate attribution through viral shares</h2>${cap('new')}</div>
      <div class="lineage"><div class="ln-flow">
        <span class="ln-n">${icon('users', 15)}<b>Jo</b><small>affiliate</small></span>${icon('right', 16)}
        <span class="ln-n">${icon('cart', 15)}<b>Alex buys</b><small>Jo earns 20%</small></span>${icon('right', 16)}
        <span class="ln-n">${icon('share', 15)}<b>Alex shares</b><small>participant link</small></span>${icon('right', 16)}
        <span class="ln-n hi">${icon('dollar', 15)}<b>Kim buys</b><small>${S.lineage ? 'Jo earns 20% · Alex gets credit' : 'Alex gets credit only'}</small></span></div>
        ${toggle('trk-lineage', S.lineage, 'Carry the original affiliate forward on participant links for 30 days')}
        <p class="fine">If Kim clicks another affiliate’s link before buying, that affiliate wins. Lineage never adds a third tier and never pays for enrollment. Before enabling it, get the compensation model reviewed. ${S.lineage ? 'Kim’s receipt would disclose both relationships.' : ''}</p></div></section>
    <section class="card flush"><div class="card-h pad"><h2>${icon('alert', 17)} Conflicts and how this design resolves them</h2></div>
      <div class="tbl-scroll"><table class="tbl"><thead><tr><th>Situation</th><th>Participant reward</th><th>Affiliate commission</th><th></th></tr></thead><tbody>
        ${[
          ['Friend clicks a participant link, then an affiliate link, then buys', 'Visit/email credit stays. Sale credit only if stacking is on', 'Affiliate earns (last click)', 'new'],
          ['Friend clicks two participants’ links', 'Last participant touch; the other sees “credited elsewhere” without details', '—', 'new'],
          ['Participant is also an affiliate and refers a buyer', 'Participant picks one per sale: commission or reward, never both', 'Paid if chosen', 'new'],
          ['Participant buys through their own link', 'No credit', 'No commission', 'exists'],
          ['Same friend signs up through two links', 'First verified signup only', '—', 'exists'],
          ['Referred sale is refunded', 'Pending credit reversed; redeemed rewards flagged, never rebilled', 'Reversed', 'exists'],
          ['Buyer joins bump recovery, then buys the bump anyway', 'Campaign closes; progress becomes store credit (open decision)', '—', 'new'],
        ].map(([s, p, aff, k]) => `<tr><td>${esc(s)}</td><td>${esc(p)}</td><td>${esc(aff)}</td><td>${cap(k)}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  if (tab === 'limits') body = `
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2>${icon('eye', 17)} Browser privacy limits</h2></div>
        <ul class="bul">
          <li><b>Safari caps cookies set by scripts at 7 days</b>, and at 24 hours in some link-decoration cases. Long windows on external pages will undercount.</li>
          <li><b>Third-party cookies are blocked</b> by default in Safari and Firefox, and users can block them anywhere. This design never relies on them.</li>
          <li><b>Content blockers may block the tag</b>. Server-side click logging still works, but engagement and qualified visits will not be measured.</li>
          <li><b>Query parameters can be stripped</b> by some privacy features, apps and link shorteners. Unrecognized parameters are usually kept, but not always.</li>
          <li><b>Link previews</b> in messengers fetch pages automatically. They are filtered as bots, not counted as people.</li>
          <li><b>Cross-device journeys</b> are only connected when the same email appears at signup or checkout.</li>
        </ul></section>
      <section class="card"><div class="card-h"><h2>${icon('target', 17)} Expect an unattributed share</h2>${cap('mock', 'Illustrative numbers')}</div>
        <p class="sm muted">Example: external page, last 30 days</p>
        ${CH.segbar([{name: 'Attributed to a participant', value: 71, color: '#338ced'}, {name: 'Unattributed visit', value: 18, color: '#e76624'}, {name: 'Excluded: bots & previews', value: 11, color: '#00a888'}], {fmt: v => v + '%', label: 'Attribution coverage'})}
        <p class="fine">Unattributed traffic is shown as its own bucket and is never assigned to a participant by guesswork. Rewards are only granted for verified events: a confirmed email, a provider-confirmed payment, or a qualified visit measured on a page we can see.</p>
        <div class="nba"><div class="nba-i">${icon('shield', 18)}<p><b>Verification requirements in production</b>: server-side identities, signed provider webhooks, a durable ledger, per-seller isolation and offer snapshots. The current static demo cannot prove any of these. ${cap('exists', 'documented in README')}</p></div></div></section>
    </div>`;
  const html = sellerShell('seller/tracking', 'Tracking & attribution', `
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${tab === k}" data-act="trk-tab" data-v="${k}">${l}</button>`).join('')}</div>
    ${body}`, {sub: 'Hosted pages are native. External pages use a tag, tokens in links and webhooks.', actions: cap('new')});
  return {title: 'Tracking & attribution', html};
});
Object.assign(ACT, {
  'trk-tab': el => { S.trackTab = el.dataset.v; save(); render(); },
  'trk-plat': el => toast(el.dataset.v + ' guide would open here (prototype)'),
  'trk-lineage': () => { S.lineage = !S.lineage; save(); render(); },
  'trk-test': () => {
    S.trackTest = 0; save(); render();
    let n = 0; const step = () => { n++; S.trackTest = n; save(); render(); if (n < 5) setTimeout(step, 450); else toast('Test finished · 2 optional connections remain'); };
    setTimeout(step, 350);
  },
  'trk-fix': () => { S.trackTest = 9; save(); render(); toast('Form and webhook connected (simulated)'); },
});

/* =========================== ONBOARDING =========================== */
const COMPONENTS = [
  ['product', 'Product & delivery', 'store', [['have', 'I deliver it myself'], ['db', 'Deliver through DistroBooth']]],
  ['page', 'Sales page', 'page', [['have', 'Keep my page'], ['db', 'Create a hosted page'], ['skip', 'Listing only']]],
  ['checkout', 'Checkout', 'cart', [['have', 'Keep Stripe link'], ['db', 'DistroBooth checkout']]],
  ['bump', 'Order bump', 'plus', [['db', 'Add one'], ['skip', 'Not now']]],
  ['email', 'Email capture', 'mail', [['have', 'Keep Mailchimp'], ['db', 'Use DistroBooth form']]],
  ['viral', 'Viral campaign', 'share', [['db', 'Start one'], ['skip', 'Not now']]],
  ['affiliates', 'Affiliates', 'users', [['db', 'Join marketplace program'], ['skip', 'Not now']]],
  ['listing', 'Marketplace listing', 'trophy', [['db', 'List it'], ['skip', 'Not now']]],
];
const setupDefault = () => ({url: 'https://kitestudio.co/cutroom', scan: 0, pick: {product: 'have', page: 'have', checkout: 'db', bump: 'db', email: 'have', viral: 'db', affiliates: 'skip', listing: 'db'}, done: {}});
route('seller/setup', () => {
  const s = S.setup || (S.setup = setupDefault());
  const found = [
    ['ok', 'Product page with headline, video and FAQ'], ['ok', 'Stripe Payment Link · $39'], ['ok', 'Mailchimp signup form'],
    ['no', 'No referral or viral tracking'], ['no', 'No order bump at checkout'], ['part', 'Affiliate links: none detected'],
  ];
  const steps = planSteps(s.pick);
  const doneN = steps.filter(x => s.done[x[0]]).length;
  const html = sellerShell('seller/setup', 'Getting started', `
    <section class="card setup-hero"><div class="grow"><div class="eyebrow">${icon('spark', 14)} Use what works. Add only what is missing.</div>
      <h2>Where do you sell today?</h2><p class="muted">Paste your current sales page. DistroBooth checks what is already there so you do not rebuild anything.</p>
      <form class="scan" data-on="setup-scan"><label class="search wide">${icon('globe', 16)}<input value="${esc(s.url)}" name="url" aria-label="Your sales page URL"></label><button class="btn b-primary">${s.scan === 1 ? 'Scanning…' : 'Scan my page'}</button></form>
      <p class="fine">${cap('mock')} Prototype: no page is fetched. Results below are example detections.</p></div>
      <div class="setup-prog">${CH.ring(doneN, steps.length, {size: 96, stroke: 9, color: 'var(--signal)', track: '#ffffff1a'})}<div><b>${doneN} of ${steps.length}</b><small>setup steps</small></div></div>
    </section>
    ${s.scan === 2 ? `<section class="card"><div class="card-h"><h2>${icon('find', 17)} Found on kitestudio.co/cutroom</h2></div><div class="found">${found.map(([k, t]) => `<span class="t-${k}">${icon(SIG[k][0], 14)}${t}</span>`).join('')}</div></section>` : ''}
    <div class="grid-2 setup-grid">
      <section class="card"><div class="card-h"><h2>${icon('layers', 17)} Your components</h2></div>
        ${COMPONENTS.map(([k, name, ic, opts]) => `<div class="comp"><span class="comp-ic">${icon(ic, 17)}</span><b class="grow">${name}</b><div class="seg seg-txt sm">${opts.map(([v, l]) => `<button type="button" data-act="setup-pick" data-k="${k}" data-v="${v}" aria-pressed="${s.pick[k] === v}">${l}</button>`).join('')}</div></div>`).join('')}
      </section>
      <section class="card"><div class="card-h"><h2>${icon('check', 17)} Your plan</h2><span class="muted">about ${steps.reduce((t, x) => t + x[3], 0)} minutes</span></div>
        <ol class="plan">${steps.map(([k, t, to, min, why]) => `<li class="${s.done[k] ? 'done' : ''}"><button type="button" class="pl-ck" data-act="setup-done" data-v="${k}" aria-pressed="${!!s.done[k]}" aria-label="Mark ${esc(t)} done">${icon('check', 13)}</button><div class="grow"><b>${t}</b><small>${why} · ~${min} min</small></div>${a(to, 'Open', 'btn b-ghost b-sm')}</li>`).join('')}</ol>
        <p class="fine">Kept as-is: ${COMPONENTS.filter(([k]) => s.pick[k] === 'have').map(([, n]) => n).join(', ') || 'nothing'}.</p>
      </section>
    </div>
    <section class="card"><div class="card-h"><h2>${icon('bolt', 17)} Connections</h2>${cap('new', 'Future · not built')}</div>
      <div class="conns">${[['Stripe', 'Payments · connect account'], ['PayPal', 'Payments · connect account'], ['Mailchimp', 'Email list sync'], ['Webhooks', 'Order and reward events'], ['Sideline Coach', 'Ecosystem slot reserved for later']].map(([n, d]) => `<div class="conn"><b>${n}</b><small>${d}</small><span class="muted sm">Not connected</span></div>`).join('')}</div>
      <p class="fine">Stable IDs for listing, offer, campaign, participant, affiliate and order keep future integrations, including Sideline Coach, additive rather than a rebuild.</p></section>`,
  {sub: 'Onboarding that detects what you have', actions: cap('new')});
  return {title: 'Getting started', html};
});
function planSteps(p) {
  const out = [];
  if (p.page === 'have') out.push(['tag', 'Install the tracking tag on your page', 'seller/tracking', 3, 'Keeps your page; enables qualified-visitor tracking']);
  if (p.page === 'db') out.push(['page', 'Create your hosted sales page', 'seller/studio', 8, 'Import from your current page, then edit sections']);
  if (p.checkout === 'db') out.push(['checkout', 'Connect payments and point buttons at DistroBooth checkout', 'seller/tracking', 4, 'Required for order bumps and recovery']);
  if (p.bump === 'db') out.push(['bump', 'Add the Studio Pack as an order bump', 'seller/recovery', 2, 'Always unticked by default']);
  if (p.viral === 'db') out.push(['viral', 'Turn on declined-bump recovery', 'seller/recovery', 2, 'Template: 5 verified signups = 50% off, 10 = free']);
  if (p.email === 'have') out.push(['form', 'Connect your Mailchimp form', 'seller/tracking', 3, 'So email referrals can be verified']);
  if (p.listing === 'db') out.push(['listing', 'Publish your marketplace listing', 'shop/cutroom', 2, 'Generated from your page content']);
  if (p.affiliates === 'db') out.push(['aff', 'Open your product to marketplace affiliates', 'seller/tracking', 1, 'Uses the existing 20% / 5% program']);
  return out;
}
ON.submit['setup-scan'] = f => {
  S.setup.url = new FormData(f).get('url'); S.setup.scan = 1; save(); render();
  setTimeout(() => { S.setup.scan = 2; save(); render(); toast('Scan simulated · 6 findings'); }, 1100);
};
Object.assign(ACT, {
  'setup-pick': el => { S.setup.pick[el.dataset.k] = el.dataset.v; save(); render(); },
  'setup-done': el => { const k = el.dataset.v; S.setup.done[k] = !S.setup.done[k]; save(); render(); },
});
