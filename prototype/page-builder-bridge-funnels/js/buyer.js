'use strict';
/* Buyer journey: improved marketplace and listing, viral checkout and
   post-purchase order bump recovery, plus the seller's recovery settings.
   Payments are simulated. A paid order bump is never pre-selected. */

const recoveryDefault = () => ({
  enabled: true, auto: true,   // reward / activity / thresholds live in the campaign version (versions.js)
  destination: 'page', placement: 'inline', style: 'card',
  headline: 'Want the Studio Pack for free?',
  sub: 'Share Cutroom with friends. When they confirm their email, you unlock the Studio Pack. The exact steps are shown below. Nobody has to buy anything.',
  showPrice: true, fulfill: 'auto', couponDays: 60, approveOver: 100, lateBuy: 'close',
  bumpHeadline: 'Yes, add the Studio Pack', bumpText: '12 caption styles, title animations and export presets.', bumpPrice: 20,
});
const R = () => {
  const r = S.recovery || (S.recovery = recoveryDefault());
  for (const k of ['reward', 'activity', 'half', 'free', 'halfPct']) delete r[k];   // duplicated terms from older saved state
  if (r.sub === 'Share Cutroom with friends. When they confirm their email, you unlock the Studio Pack: half price at 5, free at 10. Nobody has to buy anything.') r.sub = 'Share Cutroom with friends. When they confirm their email, you unlock the Studio Pack. The exact steps are shown below. Nobody has to buy anything.';
  return r;
};
const viewedOrder = () => { const m = /^thanks\/([^/]+)/.exec(CURRENT.path); return m ? orderById(decodeURIComponent(m[1])) : (CURRENT.path === 'thanks' ? latestOrder() : null); };
const ACTIVITY = {email: ['verified email signups', 'friends confirm their email'], traffic: ['qualified visitors', 'friends visit'], sales: ['referred sales', 'friends buy'], points: ['points', 'you earn points']};
const REWARD_OPT = {bump: 'The declined order bump (Studio Pack)', coupon: 'A coupon for the declined bump', other: 'A different product (Caption Styles pack)', credit: 'Store credit'};

function art(p, big = false) {
  if (p.id === 'cutroom') return cutroomArt();
  return `<div class="p-art" style="--c:${p.color}"><span>${esc(p.name[0])}</span>${big ? `<b>${esc(p.name)}</b>` : ''}</div>`;
}
function cutroomArt() {
  return `<div class="cr-art" aria-hidden="true"><div class="cr-win"><div class="cr-bar"><i></i><i></i><i></i><span>Cutroom / Sunset reel</span><b>Export</b></div>
    <svg viewBox="0 0 500 220" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="crd" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#7b4fc4"/><stop offset=".5" stop-color="#ff7a63"/><stop offset="1" stop-color="#ffb274"/></linearGradient></defs>
    <rect width="500" height="220" fill="url(#crd)"/><circle cx="320" cy="98" r="52" fill="#ffe7a0"/>
    <path d="M0 96 60 104 130 78 190 100 250 88 330 118 420 76 500 92V150H0Z" fill="#c9557f"/><path d="M0 120 70 112 140 132 220 118 300 136 400 116 500 128V220H0Z" fill="#5e3487"/>
    <path d="M0 160 90 150 190 172 300 158 400 176 500 162V220H0Z" fill="#2c1f4d"/>
    <rect x="16" y="16" width="86" height="150" rx="10" fill="#0006" stroke="#fff8" stroke-width="2"/><text x="59" y="150" fill="#fff" font-size="11" text-anchor="middle" font-family="system-ui">9:16 clip</text></svg>
    <div class="cr-tracks"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i></div></div></div>`;
}

/* =========================== MARKETPLACE =========================== */
route('shop', () => {
  const m = S.shop || (S.shop = {cat: 'All', mode: 'shop', q: ''});
  const cats = ['All', 'Content', 'Growth', 'Productivity', 'Sales', 'Share rewards'];
  const list = DEMO.CATALOG.filter(p => (m.cat === 'All' || p.category === m.cat || (m.cat === 'Share rewards' && p.viral)) && (p.name + p.line + p.maker).toLowerCase().includes(m.q.toLowerCase())).sort((x, y) => y.votes - x.votes);
  const f = DEMO.CATALOG[0];
  const html = `<div class="mk dark">
    <header class="mk-h"><div class="mk-in"><a class="mk-logo" href="#/shop">${logoMark(30)}<b>DistroBooth</b></a>
      <label class="search">${icon('find', 16)}<input type="search" placeholder="Search launches" value="${esc(m.q)}" data-on="shop-q" aria-label="Search launches"></label>
      <div class="seg seg-txt" role="group" aria-label="Mode"><button type="button" data-act="shop-mode" data-v="shop" aria-pressed="${m.mode === 'shop'}">Shopping</button><button type="button" data-act="shop-mode" data-v="promote" aria-pressed="${m.mode === 'promote'}">Promoting</button></div>
      ${a('seller/setup', 'Sell on DistroBooth', 'btn b-ghost b-sm')}</div></header>
    <main class="mk-in">
      <section class="mk-hero"><div class="mk-hero-t"><div class="eyebrow">${icon('star', 14)} Launch of the day ${cap('exists', 'Exists')}</div>
        <h1>${esc(f.name)}</h1><p>${esc(f.line)}</p>
        <div class="viral-pill">${icon('gift', 15)} Buy it, then share it: earn the Studio Pack free ${cap('extends')}</div>
        <div class="row-a">${a('shop/cutroom', 'View listing ' + icon('right', 15), 'btn b-primary')}${a('page/cutroom', 'Full sales page', 'btn b-ghost')}</div></div>
        <div class="mk-hero-art">${cutroomArt()}</div></section>
      <div class="mk-body">
        <section class="mk-list">
          <div class="mk-tools"><h2>Discover launches</h2><div class="chips">${cats.map(c => `<button type="button" class="chip" data-act="shop-cat" data-v="${c}" aria-pressed="${m.cat === c}">${c === 'Share rewards' ? icon('gift', 13) + ' ' : ''}${c}</button>`).join('')}</div></div>
          ${list.map(p => `<article class="mk-row">
            <a class="mk-rl" href="#/shop/${p.id}"><span class="badge" style="background:${p.color}">${esc(p.name[0])}</span>
              <div class="grow"><h3>${esc(p.name)} <span class="price">$${p.price}${p.plan ? ' · or $' + p.plan + '/mo' : ''}</span></h3><p>${esc(p.line)}</p>
              <div class="mk-tags"><small>${esc(p.category)} · by ${esc(p.maker)}</small>${p.viral ? `<span class="tag tag-viral">${icon('gift', 12)} ${esc(p.viral)}</span>` : ''}${p.hosted ? `<span class="tag">${icon('page', 12)} Hosted page</span>` : ''}${m.mode === 'promote' ? `<span class="tag tag-aff">${icon('users', 12)} 20% affiliate commission</span>` : ''}</div></div></a>
            ${m.mode === 'promote' ? btn('shop-aff', 'Get link', 'b-ghost b-sm', p.id) : `<button type="button" class="vote" data-act="shop-vote" data-v="${p.id}" aria-pressed="${!!S.votes?.[p.id]}" aria-label="Upvote ${esc(p.name)}">${icon('up', 15)}<span>${p.votes + (S.votes?.[p.id] ? 1 : 0)}</span></button>`}
          </article>`).join('') || '<p class="empty-msg">No launches match.</p>'}
        </section>
        <aside class="mk-side">
          <div class="card"><div class="eyebrow">${icon('gift', 14)} Share-to-earn</div><h3>Earn add-ons by sharing what you bought</h3><p class="sm muted">Some launches reward buyers when friends visit, sign up or buy. No purchase is ever needed from friends.</p>${a('p/home', 'Your rewards dashboard ' + icon('right', 14), 'lnk')}</div>
          <div class="card"><div class="eyebrow">${icon('users', 14)} Affiliates</div><h3>Promote any listing</h3><p class="sm muted">Join once. 20% on qualifying first sales, optional 5% sponsor. ${cap('exists', 'Exists')}</p>${btn('shop-mode', 'Switch to promoting', 'b-ghost b-sm', 'promote')}</div>
          <div class="card"><div class="eyebrow">${icon('page', 14)} For makers</div><h3>Listing plus a hosted sales page</h3><p class="sm muted">Your listing and long-form page share content and checkout.</p>${a('seller/studio', 'Open studio', 'lnk')}</div>
        </aside>
      </div>
    </main></div>`;
  return {title: 'Marketplace', html};
});
ON.input['shop-q'] = el => { S.shop.q = el.value; save(); clearTimeout(window.__sq); window.__sq = setTimeout(() => { render(); const i = $('[data-on="shop-q"]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 200); };
Object.assign(ACT, {
  'shop-cat': el => { S.shop.cat = el.dataset.v; save(); render(); },
  'shop-mode': el => { S.shop.mode = el.dataset.v; save(); render(); },
  'shop-vote': el => { S.votes = S.votes || {}; S.votes[el.dataset.v] = !S.votes[el.dataset.v]; save(); render(); },
  'shop-aff': el => { if (product(el.dataset.v)) go('a/promote/' + el.dataset.v); },
});

/* =========================== LISTING =========================== */
route('shop/:id', id => {
  const p = product(id); if (!p) return null;
  const lc = listingContent(p), bullets = lc.bullets, quotes = lc.quotes;   // published revision only; defaults when sync is off
  const terms = liveTerms(p.id);
  const html = `<div class="mk dark listing">
    <header class="mk-h"><div class="mk-in"><a class="mk-logo" href="#/shop">${logoMark(30)}<b>DistroBooth</b></a><span class="grow"></span>${a('shop', icon('back', 15) + ' Discover', 'btn b-ghost b-sm')}</div></header>
    <main class="mk-in">
      <div class="ls-top"><span class="badge big" style="background:${p.color}">${esc(p.name[0])}</span><div class="grow"><small class="muted">${esc(p.category)} · by ${esc(p.maker)}</small><h1>${esc(p.name)}</h1><p class="lead">${esc(lc.lead)}</p></div>
        <button type="button" class="vote" data-act="shop-vote" data-v="${p.id}" aria-pressed="${!!S.votes?.[p.id]}">${icon('up', 15)}<span>${p.votes + (S.votes?.[p.id] ? 1 : 0)}</span></button></div>
      <div class="ls-grid">
        <div class="ls-main">
          ${art(p, true)}
          <section><h2>What you get</h2><ul class="ls-bul">${bullets.map(b => `<li>${icon('check', 15)}<span>${esc(b)}</span></li>`).join('')}</ul></section>
          ${quotes.length ? `<section><h2>What creators say</h2><div class="ls-q">${quotes.map(q => `<blockquote>“${esc(q.quote)}”<cite>${esc(q.name)} · ${esc(q.role)}</cite></blockquote>`).join('')}</div></section>` : ''}
          <section><h2>Requirements</h2><p class="muted">Desktop browser · local video files · no paid API needed</p></section>
          ${lc.fullPage ? `<a class="ls-full" href="#/page/${esc(lc.fullPage)}">${icon('page', 18)}<span><b>Read the full sales page</b><small>Demo video, comparisons${terms.enabled ? ', FAQ and guarantee' : ' and FAQ'}</small></span>${icon('right', 16)}</a>` : ''}
        </div>
        <aside class="ls-side"><div class="card ls-buy">
          <div class="eyebrow">One-time license</div><div class="ls-price">$${p.price} <small>USD</small></div>${p.plan ? `<p class="sm muted">or $${p.plan}/month · choose at checkout</p>` : ''}
          <a class="btn b-primary full" href="#ls-checkout" data-act="scroll" data-v="ls-checkout">${icon('cart', 16)} Buy now</a>
          ${p.viral ? `<div class="ls-viral">${icon('gift', 16)}<p><b>Share and earn.</b> After you buy, you can unlock the ${esc(p.upgrade)} by referring friends. Optional.</p></div>` : ''}
          <p class="fine">Checkout is below the details, in the page. Not locked to this sidebar. ${cap('extends', 'was a fixed sidebar')}</p>
        </div></aside>
      </div>
      <section id="ls-checkout" class="ls-checkout">${checkoutBlock(p, {theme: 'dark', heading: 'Get ' + p.name, compact: false})}</section>
      ${terms.enabled ? `<section class="ls-guar">${icon('shield', 22)}<div><b>${esc(guaranteeTitle(terms))}</b><p class="muted sm">${esc(terms.wording || `If ${p.name} does not save you time, email the maker for a full refund. Refunds also reverse any referral credit.`)}</p></div></section>` : ''}
    </main>
    <div class="buybar">${badgeMini(p)}<div class="grow"><b>${esc(p.name)}</b>${barPrice(p)}</div><a class="btn b-primary" href="#ls-checkout" data-act="scroll" data-v="ls-checkout">Buy now</a></div>
  </div>`;
  return {title: p.name, html};
});
const badgeMini = p => `<span class="badge sm" style="background:${p.color}">${esc(p.name[0])}</span>`;
ACT.scroll = el => { const t = document.getElementById(el.dataset.v); t?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}); t?.querySelector('input,button')?.focus({preventScroll: true}); };

/* =========================== CHECKOUT (shared by listing + hosted page) =========================== */
const customerNameMode = value => ['optional', 'required'].includes(value) ? value : 'off';
function checkoutGuarantee(terms, p) {
  if (terms?.enabled !== true) return '';
  const g = cleanTerms(terms);
  return `<aside class="ck-guarantee">${icon('shield', 15)}<div><b>${esc(guaranteeTitle(g))}</b><p>${esc(guaranteeBody(g, p))}</p></div></aside>`;
}
function checkoutBlock(p, {theme = 'light', heading = 'Complete your order', layout = 'stack', bumpOn = true, editorId, nameMode = 'off', guarantee = liveTerms(p.id)} = {}) {
  const ck = session(p), o = offerOf(p), q = quote(p), r = R(), pid = `data-pid="${p.id}"`;
  nameMode = customerNameMode(nameMode);
  const opts = esc(JSON.stringify({theme, heading, layout, bumpOn, editorId, nameMode, guarantee}));
  return `<div class="ck ck-${theme} ck-${layout}" data-ck="${p.id}" data-opts="${opts}">
    <div class="ck-form">
      ${edText({edit: !!editorId}, {id: editorId}, 'heading', heading, 'h2', 'ck-h', 'Checkout heading')}
      ${o.plans.month ? `<fieldset class="ck-plans"><legend>Choose a plan</legend>
        <label class="ck-plan"><input type="radio" name="ck-plan-${p.id}" value="once" data-fk="plan-once" ${pid} data-on="ck-plan" ${ck.plan !== 'month' ? 'checked' : ''}><span><b>One-time license</b><small>Pay once, keep it</small></span><em>${usdC(o.plans.once.cents)}</em></label>
        <label class="ck-plan"><input type="radio" name="ck-plan-${p.id}" value="month" data-fk="plan-month" ${pid} data-on="ck-plan" ${ck.plan === 'month' ? 'checked' : ''}><span><b>Monthly</b><small>Cancel anytime</small></span><em>${usdC(o.plans.month.cents)}/mo</em></label></fieldset>` : ''}
      <div class="ck-express">${btn('ck-express', 'Pay with wallet', 'b-dark', 'wallet')}${btn('ck-express', 'PayPal', 'b-paypal', 'paypal')}<small>or pay with card</small></div>
      ${nameMode !== 'off' ? `<label class="fld"><span>Full name (${nameMode})</span><input type="text" value="${esc(ck.customerName || '')}" data-fk="customerName" ${pid} data-on="ck-name" autocomplete="name" maxlength="160" ${nameMode === 'required' ? 'required' : ''}></label>` : ''}
      <label class="fld"><span>Email for your license</span><input type="email" value="${esc(ck.email)}" data-fk="email" ${pid} data-on="ck-email" autocomplete="email" aria-label="Email" required></label>
      <div class="fld-row"><label class="fld grow"><span>Card</span><input value="4242 4242 4242 4242" inputmode="numeric" aria-label="Card number (demo)" readonly></label><label class="fld w-s"><span>Expiry</span><input value="12 / 29" readonly aria-label="Expiry (demo)"></label></div>
      ${bumpOn && o.bump ? `<label class="bump ${ck.bump ? 'on' : ''}"><input type="checkbox" data-fk="bump" ${pid} data-on="ck-bump" ${ck.bump ? 'checked' : ''}><span class="bump-b"><b>${esc(r.bumpHeadline)} · +${usdC(o.bump.cents)}</b><small>${esc(r.bumpText)} One-time charge, added to today’s total only if you tick this box.</small></span></label>` : ''}
      <form class="ck-coupon" data-on="ck-coupon" ${pid}><label class="fld grow"><span>Coupon or reward code</span><input name="code" value="${esc(ck.couponDraft ?? ck.coupon)}" data-fk="coupon" ${pid} data-on="ck-coupon-draft" placeholder="Try FIRST20"></label><button class="btn b-soft">Apply</button></form>
      ${q.note ? `<p class="ck-note ${q.off ? 'ok' : 'bad'}">${icon(q.off ? 'check' : 'info', 14)} ${esc(q.note)}</p>` : ''}
    </div>
    <div class="ck-sum">
      ${q.lines.map(l => `<div class="ck-line"><span>${esc(l.label)}</span><b>${usdC(l.cents)}</b></div>`).join('')}
      ${q.off ? `<div class="ck-line ok"><span>Discount</span><b>${usdC(-q.off)}</b></div>` : ''}
      <div class="ck-line tot"><span>Total today</span><b>${usdC(q.total)}</b></div>
      ${q.plan === 'month' ? `<p class="sm muted">Then ${usdC(o.plans.month.cents)}/month until you cancel.</p>` : ''}
      <button type="button" class="btn b-buy full" data-act="ck-pay" data-v="${p.id}" ${q.ok ? '' : 'disabled'}>${icon('lock', 15)} Pay ${usdC(q.total)} (simulated)</button>
      <p class="fine">${icon('shield', 12)} Demo checkout: no card is charged and nothing is delivered. ${cap('mock')}</p>
      ${checkoutGuarantee(guarantee, p)}
    </div></div>`;
}
/* Session changes never re-render the view: the checkout block(s) for THIS product are
   swapped in place, buyer input is stored on the session, and focus/caret are restored. */
const sessOf = el => session(product(el.dataset.pid));
ON.input['ck-email'] = el => { sessOf(el).email = el.value; save(); };
ON.input['ck-name'] = el => { sessOf(el).customerName = el.value.slice(0, 160); el.removeAttribute('aria-invalid'); save(); };
ON.input['ck-coupon-draft'] = el => { sessOf(el).couponDraft = el.value; save(); };
ON.change['ck-plan'] = el => { sessOf(el).plan = el.value; save(); refreshCheckout(el.dataset.pid); };
ON.change['ck-bump'] = el => { sessOf(el).bump = el.checked; save(); refreshCheckout(el.dataset.pid); };
ON.submit['ck-coupon'] = f => { const s = sessOf(f); s.coupon = String(new FormData(f).get('code') || '').trim(); s.couponDraft = null; save(); refreshCheckout(f.dataset.pid); };
const barPrice = p => `<small data-bar-price="${p.id}">${priceLine(p)}</small>`;
function refreshCheckout(pid) {
  const p = product(pid), act = document.activeElement, fk = act?.dataset?.fk;
  const host = act?.closest?.('[data-ck]'), hostId = host?.parentElement?.id || host?.id, selS = act?.selectionStart, selE = act?.selectionEnd;
  $$(`[data-ck="${pid}"]`).forEach(el => {
    const t = document.createElement('div'); t.innerHTML = checkoutBlock(p, JSON.parse(el.dataset.opts));
    const n = t.firstElementChild; if (el.id) n.id = el.id; el.replaceWith(n);
  });
  $$(`[data-bar-price="${pid}"]`).forEach(el => { el.textContent = priceLine(p) + (el.dataset.suffix || ''); });
  scheduleBuybar();
  if (fk) {
    const root = (hostId && document.getElementById(hostId)) || document;
    const n = root.querySelector(`[data-fk="${fk}"]`) || document.querySelector(`[data-ck="${pid}"] [data-fk="${fk}"]`);
    if (n) { n.focus({preventScroll: true}); if (selS != null && n.setSelectionRange) try { n.setSelectionRange(selS, selE); } catch { /* not selectable */ } }
  }
}
Object.assign(ACT, {
  'ck-express': el => toast((el.dataset.v === 'paypal' ? 'PayPal' : 'Wallet') + ' sheet would open here (simulated) · use the Pay button to continue'),
  'ck-pay': el => {
    if (S.studioPreview || el.closest('.st-vp, .st-canvas')) { toast('Preview only · publish the page to test checkout'); return; }
    const p = product(el.dataset.v), s = session(p);
    const block = el.closest('[data-ck]'), opts = JSON.parse(block.dataset.opts);
    if (!/^\S+@\S+\.\S+$/.test(s.email || '')) { toast('Enter a valid email so we know where to send your license'); block.querySelector('[data-fk="email"]')?.focus(); return; }
    if (!quote(p).ok) return;
    const name = customerNameMode(opts.nameMode) === 'off' ? '' : String(s.customerName || '').trim();
    if (opts.nameMode === 'required' && !name) {
      const input = block.querySelector('[data-fk="customerName"]');
      input?.setAttribute('aria-invalid', 'true'); input?.focus(); toast('Enter your full name to continue'); return;
    }
    const order = placeOrder(p, {customerName: name, guarantee: opts.guarantee});
    save(); go('thanks/' + order.id);
  },
});

/* =========================== POST-PURCHASE: ORDER BUMP RECOVERY =========================== */
function receiptView(order) {
  if (!order) return {title: 'Order not found', html: `<div class="thanks light" style="--brand:#5c49cb">
    <header class="th-h"><span class="pt-logo" style="background:#5c49cb">K</span><b>Kite Studio</b><span class="grow"></span><small>Secure checkout by DistroBooth · demo</small></header>
    <main class="th-in"><section class="th-receipt"><div class="acc-ic">${icon('info', 28)}</div>
      <h1>We can’t find that order</h1>
      <p>No order with that number exists in this browser. Receipts only show real (simulated) orders, so nothing is shown here.</p>
      <div class="row-a">${a('shop', 'Browse the marketplace', 'btn b-brand')}${a('page/cutroom', 'Make a test purchase', 'btn b-soft')}</div>
    </section></main></div>`};
  const post = postOf(order.id), p = product(order.productId), r = R();
  const bumpable = !!offerOf(p).bump;
  const isReward = order.kind === 'reward-addon';
  const eligible = !isReward && bumpable && !order.hasBump && !post.bought && r.enabled && r.auto;
  const last = {...order, ...post};
  const html = `<div class="thanks light" style="--brand:#5c49cb">
    <header class="th-h"><span class="pt-logo" style="background:#5c49cb">K</span><b>Kite Studio</b><span class="grow"></span><small>Secure checkout by DistroBooth · demo</small></header>
    <main class="th-in">
      <section class="th-receipt"><div class="acc-ic ok">${icon('check', 28)}</div>
        <h1>${isReward ? esc(order.productName) + ' added' : 'You’re in. ' + esc(order.productName) + ' is yours.'}</h1>
        <p>Order ${esc(order.id)} · ${usdC(order.totalCents)} · Visa •• 4242 <span class="muted">(simulated)</span></p>
        <div class="th-items">${order.lines.map(l => `<div>${icon('check', 15)} ${esc(l.key === 'base' ? order.productName + ' ' + (order.plan === 'month' ? 'monthly' : 'one-time license') : l.label)} · ${usdC(l.cents)}</div>`).join('')}${order.discountCents ? `<div>${icon('check', 15)} Discount · ${usdC(-order.discountCents)}</div>` : ''}${post.bought ? `<div>${icon('check', 15)} ${esc(p.upgrade)} add-on · purchased separately · ${usdC(order.bumpOfferCents)}</div>` : ''}</div>
        <div class="row-a">${btn('th-access', icon('download', 15) + ' Open ' + esc(order.productName), 'b-brand')}<span class="muted sm">License and download link sent to ${esc(order.email)} (simulated)</span></div>
        ${checkoutGuarantee(order.guarantee, {...p, name: order.productName, maker: order.productMaker || p.maker})}
        <p class="fine">Your purchase is complete and nothing below changes it. ${cap('exists', 'receipt-first exists today')}</p>
      </section>
      ${eligible ? recoveryCard(last, r, false) : ''}
      ${isReward ? `<p class="sm muted center">Paid with reward ${esc(order.reward.code)} (simulated). Your progress in Studio Pack Unlock has ended.</p>` : ''}
      ${!isReward && bumpable && !r.enabled && !order.hasBump ? `<p class="muted sm center">Recovery offer is turned off in seller settings.</p>` : ''}
      ${order.hasBump ? `<section class="th-card soft">${icon('gift', 18)}<div><b>The ${esc(order.bumpName)} is in your account.</b><p class="muted sm">Want to earn something for sharing anyway? The Launch Week Spread is open to everyone.</p>${a('p/home', 'See open campaigns', 'lnk')}</div></section>` : ''}
      <p class="th-foot muted sm">${icon('info', 13)} Prototype: this page shows how a buyer who declined the order bump can earn it. Change it in ${a('seller/recovery', 'Checkout & recovery settings')}.</p>
    </main></div>`;
  return {title: 'Order confirmed', html};
}
route('thanks/:id', id => receiptView(orderById(id)));
route('thanks', () => receiptView(latestOrder()));
function recoveryCard(last, r0, preview, terms) {
  // Every term shown comes from a campaign version: the buyer's enrollment, the draft (seller preview), or what is published now.
  const en = !preview && last.enrollmentId ? enrollmentById(last.enrollmentId) : null;
  const r = {...r0, ...recoveryTerms(en ? en.terms : (terms || publishedTerms('unlock')))};
  const ident = en ? identityList().find(i => i.id === en.participantId) : null, myLink = 'https://kite.distrobooth.example/r/' + (ident?.slug || 'you') + '-un';
  const act = ACTIVITY[r.activity], price = r.bumpPrice;
  const rewardName = {bump: 'Studio Pack', coupon: 'Studio Pack coupon', other: 'Caption Styles pack', credit: '$20 store credit'}[r.reward];
  const half = `${r.halfPct}% off`, free = r.reward === 'credit' ? '$20 credit' : 'free';
  if (!preview && last.declined) return `<section class="th-card soft">${icon('info', 18)}<div><b>No problem.</b><p class="muted sm">You can still join later from your receipt email.</p>${btn('th-undo', 'Show the offer again', 'b-soft b-sm')}</div></section>`;
  if (!preview && last.joined) return `<section class="th-card joined">
      <div class="eyebrow">${icon('check', 14)} You joined · free</div><h2>Your link is ready</h2>
      <div class="linkf"><input readonly value="${esc(myLink)}" aria-label="Your referral link">${btn('copy', icon('copy', 15) + ' Copy', 'b-brand', myLink)}</div>
      <div class="th-progress">${CH.ring(0, r.half, {size: 84, stroke: 8})}<div><b>0 of ${r.half}</b> ${esc(act[0])}<small>${r.half} for ${half} · ${r.free} for ${free} · terms v${en ? en.versionNo : ''}</small></div></div>
      <p class="sm">${icon('mail', 14)} We emailed you a private dashboard link. No password needed. ${cap('mock')}</p>
      <div class="row-a">${btn('p-open', icon('share', 15) + ' Share kit', 'b-brand', ident?.id, 'data-to="share"')}${btn('p-open', 'Open my dashboard ' + icon('right', 14), 'b-soft', ident?.id, 'data-to="home"')}</div>
      <p class="fine">When you share, mention you may get a reward. We add that line to the ready-made messages.</p></section>`;
  return `<section class="th-card recover ${r.style === 'banner' ? 'banner' : ''}">
    <div class="rc-top"><span class="rc-gift">${icon('gift', 24)}</span><div><div class="eyebrow">Optional · free to join</div><h2>${esc(r.headline)}</h2></div></div>
    <p>${esc(r.sub)}</p>
    <div class="rc-ladder"><div class="rcl"><span>0</span><small>${r.showPrice ? '$' + price + ' today' : 'Today'}</small></div><div class="rcl-bar"></div><div class="rcl"><span>${r.half}</span><small>${esc(half)}</small></div><div class="rcl-bar"></div><div class="rcl hi"><span>${r.free}</span><small>${esc(rewardName)} ${esc(free)}</small></div></div>
    <p class="sm muted">${esc(act[0][0].toUpperCase() + act[0].slice(1))} count. Joining is free and never adds a charge.</p>
    <div class="rc-actions">
      ${btn(preview ? 'noop' : 'th-join', icon('share', 15) + ' Get my free share link', 'b-brand')}
      ${btn(preview ? 'noop' : 'th-buy', 'Or buy it now · $' + price, 'b-soft', '')}
      ${btn(preview ? 'noop' : 'th-no', 'No thanks', 'b-text')}
    </div>
  </section>`;
}
Object.assign(ACT, {
  noop: () => toast('Preview only'),
  'th-access': () => toast('Download would start here (simulated)'),
  'th-join': () => {
    const o = viewedOrder(); if (!o) return;
    const {en, ident} = enrollBuyer(o), ps = postOf(o.id);   // the buyer's own identity, tied to this order, under the terms published right now
    ps.joined = true; ps.enrollmentId = en.id; switchPersona(ident.id); syncExtra(); save(); render(); toast('Joined · free, no charge');
  },
  'th-no': () => { const o = viewedOrder(); if (!o) return; postOf(o.id).declined = true; save(); render(); },
  'th-undo': () => { const o = viewedOrder(); if (!o) return; postOf(o.id).declined = false; save(); render(); },
  'th-buy': () => openModal('Buy the Studio Pack?', `<p>This is a <b>separate purchase</b> of <b>$${R().bumpPrice}.00</b>, charged to Visa •• 4242 only after you confirm.</p><p class="muted sm">Your Cutroom order is already complete and will not change.</p>`,
    {cls: 'light', foot: btn('close-modal', 'Cancel', 'b-soft') + btn('th-buy-ok', 'Confirm $' + R().bumpPrice + ' purchase (simulated)', 'b-brand')}),
  'th-buy-ok': () => { const o = viewedOrder(); if (o) postOf(o.id).bought = true; save(); closeModal(); render(); toast('Studio Pack purchased (simulated) · separate order'); },
});

/* =========================== SELLER: CHECKOUT & RECOVERY SETTINGS =========================== */
route('seller/recovery', () => {
  const dt = draftTerms('unlock'), r = {...R(), ...recoveryTerms(dt)};   // thresholds are edited on the campaign DRAFT
  const pr = DEMO.agg({range: 'all', campaign: 'unlock'});
  const opt = (k, v, l) => `<option value="${v}" ${String(r[k]) === String(v) ? 'selected' : ''}>${l}</option>`;
  const html = sellerShell('seller/recovery', 'Checkout & recovery', `
    <div class="rec">
      <div class="rec-main">
        <section class="card"><div class="card-h"><h2>${icon('plus', 17)} Order bump at checkout</h2>${cap('new')}</div>
          <div class="rules">
            <label class="fld"><span>Bump product</span><select disabled><option>Studio Pack · $${r.bumpPrice} one-time</option></select></label>
            <label class="fld"><span>Checkbox label</span><input value="${esc(r.bumpHeadline)}" data-on="rc-text" data-k="bumpHeadline" maxlength="60"></label>
            <label class="fld wide"><span>Description</span><input value="${esc(r.bumpText)}" data-on="rc-text" data-k="bumpText" maxlength="120"></label>
          </div>
          <div class="locked">${icon('lock', 16)}<div><b>Default state: unticked. This cannot be changed.</b><small>The price is always shown next to the checkbox, and the add-on is charged only if the buyer ticks it. Paid bumps are never pre-selected.</small></div></div>
        </section>
        <section class="card"><div class="card-h"><h2>${icon('gift', 17)} Recovery offer when the bump is declined</h2>${cap('extends', 'Extends the Viral Upsell')}</div>
          ${termsBar()}
          <div class="checks">${toggle('rc-flag', r.enabled, 'Offer a referral path to the declined bump', 'enabled')}${toggle('rc-flag', r.auto, 'Show automatically when the buyer is eligible', 'auto')}</div>
          <div class="rules ${r.enabled ? '' : 'dim-all'}">
            <label class="fld"><span>Reward</span><select data-on="rc-sel" data-k="reward">${Object.entries(REWARD_OPT).map(([v, l]) => opt('reward', v, l)).join('')}</select></label>
            <label class="fld"><span>Qualifying activity</span><select data-on="rc-sel" data-k="activity">${[['email', 'Verified email signups (default)'], ['traffic', 'Qualified visitors'], ['sales', 'Referred sales'], ['points', 'Points']].map(([v, l]) => opt('activity', v, l)).join('')}</select></label>
            <label class="fld"><span>Partial reward at</span><div class="unit"><input type="number" min="1" max="999" value="${r.half}" data-on="rc-num" data-k="half"><i>${esc(ACTIVITY[r.activity][0])}</i></div></label>
            <label class="fld"><span>Partial reward</span><div class="unit"><input type="number" min="5" max="95" step="5" value="${r.halfPct}" data-on="rc-num" data-k="halfPct"><i>% off</i></div></label>
            <label class="fld"><span>Full reward at</span><div class="unit"><input type="number" min="2" max="9999" value="${r.free}" data-on="rc-num" data-k="free"><i>${esc(ACTIVITY[r.activity][0])}</i></div></label>
            <label class="fld"><span>Share links go to</span><select data-on="rc-sel" data-k="destination">${[['page', 'Original hosted sales page'], ['listing', 'Marketplace listing'], ['signup', 'Email signup page (no purchase)'], ['custom', 'Another eligible page (must be tagged)']].map(([v, l]) => opt('destination', v, l)).join('')}</select></label>
          </div>
          ${r.activity === 'traffic' && r.destination === 'custom' ? `<p class="note warn">${icon('alert', 15)} Qualified visitors can only be measured on hosted pages or pages with a verified tag.</p>` : ''}
        </section>
        <section class="card"><div class="card-h"><h2>${icon('layers', 17)} Placement & presentation</h2></div>
          <div class="rules">
            <label class="fld"><span>Where it appears</span><select data-on="rc-sel" data-k="placement">${[['inline', 'Thank-you page, below the receipt'], ['step', 'Thank-you page, as its own step'], ['email', 'Receipt email only'], ['both', 'Thank-you page and receipt email']].map(([v, l]) => opt('placement', v, l)).join('')}</select></label>
            <label class="fld"><span>Style</span><select data-on="rc-sel" data-k="style">${opt('style', 'card', 'Card')}${opt('style', 'banner', 'Banner')}</select></label>
            <label class="fld wide"><span>Headline</span><input value="${esc(r.headline)}" data-on="rc-text" data-k="headline" maxlength="70"></label>
            <label class="fld wide"><span>Explanation</span><textarea rows="3" data-on="rc-text" data-k="sub" maxlength="240">${esc(r.sub)}</textarea></label>
          </div>
          <div class="checks">${toggle('rc-flag', r.showPrice, 'Show the add-on’s normal price', 'showPrice')}</div>
        </section>
        <section class="card"><div class="card-h"><h2>${icon('ticket', 17)} Fulfillment & safeguards</h2></div>
          <div class="rules">
            <label class="fld"><span>When the reward unlocks</span><select data-on="rc-sel" data-k="fulfill">${[['auto', 'Deliver automatically as a $0 order'], ['coupon', 'Issue a single-use coupon'], ['manual', 'Hold for my approval']].map(([v, l]) => opt('fulfill', v, l)).join('')}</select></label>
            ${r.fulfill === 'coupon' ? `<label class="fld"><span>Coupon expires after</span><div class="unit"><input type="number" min="7" max="365" value="${r.couponDays}" data-on="rc-num" data-k="couponDays"><i>days</i></div></label>` : ''}
            <label class="fld"><span>If they buy the bump later</span><select data-on="rc-sel" data-k="lateBuy">${[['close', 'Close the offer · keep partial coupon'], ['credit', 'Convert progress to store credit']].map(([v, l]) => opt('lateBuy', v, l)).join('')}</select></label>
          </div>
          <ul class="bul sm"><li>One recovery offer per buyer per product. Duplicate and self-referrals never count ${cap('exists', 'Exists')}</li><li>Refunding the original order revokes the link and pending progress ${cap('exists', 'Exists')}</li><li>Affiliate commission on the original sale is unaffected by joining</li></ul>
        </section>
      </div>
      <aside class="rec-side"><div class="b-sticky">
        <div class="eyebrow">Preview · buyer’s thank-you page${termsState('unlock') === 'changes' ? ' · with draft terms' : ''}</div>
        <div class="prev-light light">${r.enabled ? recoveryCard({}, r, true, dt) : '<p class="muted sm center">Offer off · buyers see only their receipt.</p>'}</div>
        <section class="card guard"><b>${icon('shield', 15)} Consent guardrails</b>
          <ul><li>Joining the referral campaign is separate from any purchase.</li><li>“Buy it now” opens its own confirmation with the price.</li><li>No pre-ticked paid boxes, no countdown pressure.</li><li>Share messages carry a reward disclosure.</li></ul></section>
        <section class="card"><b>${icon('trend', 15)} Studio Pack Unlock · lifetime</b>${cap('mock', 'Demo data')}
          <div class="kv"><div><small>Participants</small><b>${DEMO.PEOPLE.filter(p => p.joined.unlock != null).length}</b></div><div><small>Verified emails</small><b>${F.n(pr.total.ev)}</b></div><div><small>Referred sales</small><b>${F.n(pr.total.sales)}</b></div></div></section>
      </div></aside>
    </div>`, {sub: 'Order bump plus a referral path when it is declined', actions: `${a('page/cutroom', icon('eye', 15) + ' Test as buyer', 'btn b-ghost')}${btn('rc-reset', 'Restore defaults', 'b-ghost')}`});
  return {title: 'Checkout & recovery', html};
});
ON.input['rc-text'] = el => { R()[el.dataset.k] = el.value; save(); const pv = $('.prev-light'); if (pv && R().enabled) pv.innerHTML = recoveryCard({}, R(), true, draftTerms('unlock')); };
ON.change['rc-sel'] = el => { const k = el.dataset.k; if (TERM_KEYS.includes(k)) setTermField(k, el.value); else R()[k] = el.value; save(); render(); };
ON.change['rc-num'] = el => {
  const k = el.dataset.k, v = Math.max(1, Math.round(Number(el.value) || 1));
  if (TERM_KEYS.includes(k)) {
    setTermField(k, v);
    const t = recoveryTerms(draftTerms('unlock'));
    if (t.free <= t.half) { setTermField(k === 'half' ? 'free' : 'half', k === 'half' ? t.half + 1 : Math.max(1, t.free - 1)); toast('The full reward needs a higher threshold than the partial one'); }
  } else R()[k] = v;
  save(); render();
};
function termsBar() {
  const rec = campRec('unlock'), st = termsState('unlock'), byV = {};
  DEMO.PEOPLE.forEach((p, i) => { if (i < PEOPLE_BASE && p.joined.unlock != null) byV[1] = (byV[1] || 0) + 1; });
  S.enroll.filter(e => e.campaignId === 'unlock').forEach(e => { byV[e.versionNo] = (byV[e.versionNo] || 0) + 1; });
  return `<div class="terms-bar"><div>${status(st === 'published' ? 'live' : 'scheduled', st === 'published' ? 'Terms v' + rec.published + ' published' : 'Unpublished term changes')}
    <small>${st === 'changes' ? 'Buyers still see v' + rec.published + ' until you publish. ' : 'New enrollments use v' + rec.published + '. '}Existing participants keep the terms they joined under (${Object.entries(byV).map(([v, n]) => n + ' on v' + v).join(', ')}).</small></div>
    <div class="row-a">${btn('terms-publish', 'Publish terms', 'b-primary b-sm', '', st === 'published' ? 'disabled' : '')}${btn('terms-discard', 'Discard changes', 'b-ghost b-sm', '', st === 'published' ? 'disabled' : '')}</div></div>`;
}
Object.assign(ACT, {
  'rc-flag': el => { const r = R(); r[el.dataset.v] = !r[el.dataset.v]; save(); render(); },
  'rc-reset': () => { S.recovery = recoveryDefault(); discardTermDraft('unlock'); save(); render(); toast('Defaults restored · unpublished term changes discarded'); },
  'terms-publish': () => {
    const r = publishTerms('unlock');
    if (!r.ok) { toast(r.issues[0]); return; }
    projectCampaigns(); syncExtra(); save(); render();
    toast(r.unchanged ? 'No term changes to publish' : 'Terms v' + r.no + ' published · new enrollments use them, existing participants keep theirs');
  },
  'terms-discard': () => { discardTermDraft('unlock'); save(); render(); toast('Draft terms reset to the published version'); },
});
