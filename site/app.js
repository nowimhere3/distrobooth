'use strict';
const $ = id=>document.getElementById(id);
const E=Commerce, product=id=>CATALOG.find(p=>p.id===id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash=c=>'$'+(c/100).toFixed(2).replace('.00','');
const STORE='marketplace.lab.v2';
let state=E.fresh(), temporary=false, filter='All', query='', sort='Top', selected='cutroom';
let buyer='Alex', via='', method='Stripe', source='market', key=E.id(), pending='';
let monthly=false, coupon='', report='generated', demoVisitor='';
const shortDate=t=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(t);
const inputDate=t=>{const d=new Date(t);return new Date(t-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
let view='market', current='', toastTimer;
try {
  state=E.hydrate(JSON.parse(localStorage.getItem(STORE)));
  if(!Array.isArray(state.orders)) state=E.fresh();
} catch { temporary=true; }
function save() {
  try {localStorage.setItem(STORE, JSON.stringify(state));}
  catch {temporary=true;}
}
const paths={
  cart:'M2 3h3l3 12h11l3-9H6M10 20a1 1 0 1 0-2 0 1 1 0 0 0 2 0M20 20a1 1 0 1 0-2 0 1 1 0 0 0 2 0',
  right:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6-6-6 6 6 6',
  find:'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0m-2 5 6 6',
  save:'M5 4q0-2 2-2h10q2 0 2 2v18l-7-5-7 5z', up:'M6 15l6-6 6 6',
  check:'M4 12l5 5L20 6', x:'M6 6l12 12M18 6 6 18',
  copy:'M8 8h13v13H8zM3 16V3h13', link:'M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3',
  shop:'M4 10v11h16V10M2 10l3-7h14l3 7q-2 5-5 0-2 5-5 0-3 5-5 0-3 5-5 0zm8 11v-6h4v6',
  test:'M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  gift:'M4 11v10h16V11M2 7h20v4H2zM12 7v14M12 7Q2 7 6 3q4-3 6 4 3-7 6-4 4 4-6 4',
  user:'M16 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0M4 21q0-7 8-7t8 7',
};
const icon=(name,size=19,filled=false)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const logo=()=>`<a class="logo" href="#/market"><svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><rect width="34" height="34" rx="10" fill="var(--accent)"/><path d="M7 24L16 8h6l-9 16Zm9 0 5-9 6 9Z" fill="#fff"/></svg>${esc(BRAND.name)}</a>`;
const marks=[
  '<path d="M8 11h9l-6 18H3zm15 0h9l-6 18h-9z" transform="translate(2 0)" fill="white" stroke="none"/>',
  '<path d="M5 17v6m6-11v16m6-22v28m6-22v16m6-18v20m6-15v10"/>',
  '<circle cx="20" cy="20" r="5" fill="white"/><ellipse transform="rotate(-45 20 20)" cx="20" cy="20" rx="18" ry="9"/>',
  '<path d="m6 13 14-7 14 7-14 7zm0 7 14 7 14-7M6 27l14 7 14-7"/>',
  '<path d="M19 8 6 20l13 12v-8q11 0 15 7-1-16-15-16z" fill="white"/>',
  '<path d="M20 34V19M20 23Q5 25 6 12q14 0 14 11Zm0-4Q19 5 34 6q1 13-14 13"/>',
  '<rect x="9" y="5" width="22" height="30" rx="4"/><path d="M15 13h10m-10 7h10m-10 7h5"/>',
  '<path d="m6 25 8-8 9 9 11-11M6 15l8-8 9 9 5-5"/>'
];
const badge=(p,sm=false)=>`<span class="badge ${sm?'small':''}" style="background:${p.color}"><svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${marks[CATALOG.indexOf(p)]||marks[0]}</svg></span>`;
const go=(to)=>{if(location.hash==='#/'+to)render();else location.hash='/'+to;};
const absolute=path=>location.href.split('#')[0].split('?')[0]+'#/'+path;
const btn=(action,label,css='primary',value='',attr='')=>`<button class="btn ${css}" data-do="${action}" data-value="${esc(value)}" ${attr}>${label}</button>`;
const link=(to,label,cls='')=>`<a href="#/${esc(to)}" class="${cls}">${label}</a>`;
const before=(to,label)=>link(to,icon('back',16)+' '+label,'back');
function toast(s){
  $('toast').textContent=s;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000);
}
function renderChrome(){
  $('nav').innerHTML=`<div class="wrap bar">${logo()}
    <nav>${link('market','Discover',view==='market'?'active':'')}
      ${link('seller','Seller lab',view==='seller'?'active':'')}
      ${link('partners','Affiliates',view==='partners'?'active':'')}
      ${link('orders','Orders',view==='orders'?'active':'')}</nav>
    <div class="end"><span class="test">${icon('test',15)} Demo</span>
    ${link('cart',icon('cart')+' Cart <b>'+state.cart.length+'</b>','cartBtn')}</div></div>`;
  $('footer').innerHTML=`<div class="wrap foot"><span>© ${esc(BRAND.name)} · ${esc(BRAND.headline)}</span><span>Demo only · Fictional listings and votes · USD · No charges</span></div>`;
  document.documentElement.style.setProperty('--accent',BRAND.accent);
  document.title=`${({market:'Discover',partners:'Affiliates',seller:'Seller lab',orders:'Orders',cart:'Cart',checkout:'Checkout',reward:'Earn an upgrade',offer:'Optional upgrade',receipt:'Receipt'})[view]||product(current)?.name||'Preview'} · ${BRAND.name}`;
}
function cover(){
  return `<div class="cover" aria-hidden="true"><div class="editor"><div class="edBar"><i></i><i></i><i></i><span>Cutroom / Sunset reel</span><b>Export</b></div>
    <svg viewBox="0 0 500 204" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#9053be"/><stop offset=".48" stop-color="#ff7861"/><stop offset="1" stop-color="#ffb071"/></linearGradient><linearGradient id="sea" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffaf80"/><stop offset="1" stop-color="#914a9b"/></linearGradient></defs>
    <rect width="500" height="204" fill="url(#dusk)"/>
    <circle cx="314" cy="90" r="53" fill="#ffea9e"/>
    <path d="M0 84L50 95 124 66 168 90 200 80 247 108 270 102 356 118 436 63 500 83V132H0Z" fill="#cc557d"/>
    <path d="M0 76L28 90 80 84 135 110 183 99 243 116 325 123 412 99 450 84 500 95V143H0Z" fill="#703a91"/>
    <path d="M0 122H500V204H0Z" fill="url(#sea)"/>
    <path d="M255 124h110l-54 4 75 2-115 3 54 3-78 5 99 1-44 4 64 3-107 4 73 3-67 5h74" fill="#ffdb96" opacity=".75"/>
    <path d="M0 43Q45 74 62 74T126 110T220 135L147 145 166 151 84 156 0 178ZM500 50L444 95 421 99 380 127 405 128 356 137 500 144Z" fill="#372362"/>
    <path d="M0 75 60 120 144 142 115 160 197 182 240 205H0ZM500 128 380 155 403 162 305 204H500Z" fill="#1e1b3e"/>
    ${[4,13,29,38,50,70,97,388,403,429,440,461,475,491].map((x,i)=>`<path transform="translate(${x} ${x<150?140+x*.22:180-(x-380)*.25}) scale(${.52+(i*7%11)/15})" d="M0 10V-80M0-80-12-40-6-43-20-15-9-20-28 5H28L8-20 20-15 6-43 12-40Z" fill="#1e1b3e" stroke="#1e1b3e"/>`).join('')}
    <path d="M194 50q9-1 11 6 3-8 12-9m-42-12q7 0 9 5 2-6 9-6" fill="none" stroke="#392459" stroke-width="2.5"/>
    <g fill="white" font-family="system-ui,sans-serif" font-size="10"><text x="18" y="189">00:12 / 00:32</text><path d="M455 179v12m5-12v12" stroke="#fff" stroke-width="3"/></g></svg>
    <div class="tracks"><div class="clips"></div><div class="audio">${Array.from({length:90},(_,i)=>`<i style="height:${10+Math.abs(80*Math.sin(i*.8)*Math.cos(i*.19))}%"></i>`).join('')}</div></div>
  </div></div>`;
}
const voteCount=p=>p.votes+Number(state.votes.includes(p.id));
const vote=p=>btn('vote',icon('up',16)+'<span>'+voteCount(p)+'</span>','vote',p.id,`aria-label="Upvote ${p.name}" aria-pressed="${state.votes.includes(p.id)}"`);
const bookmark=p=>btn('save',icon('save',19,state.saved.includes(p.id)),'iconBtn',p.id,`aria-label="Save ${p.name}" aria-pressed="${state.saved.includes(p.id)}"`);
function market(){
  const f=CATALOG[0];
  return `<section class="viralHero">
    <div class="viralIntro"><div class="eyebrow">${icon('gift',18)} The Viral Upsell</div>
    <h1>Give customers a reason to share.</h1>
    <p>After checkout, customers can refer people they know. Their friends sign up and verify their email, with no purchase required. Five verified signups unlock 50% off the upgrade. Ten make it free.</p>
    <div class="actions">${btn('preview-viral','Try the Viral Upsell '+icon('right'),'primary','sprout')}
    ${btn('report-for','See seller tracking','light','sprout')}</div>
    <small>Sandbox preview · Starts from a sample completed order.</small></div>
    <div class="viralDiagram" aria-label="Purchase, share, verify and unlock">
      <div class="diagramLabel"><span></span> REWARD CAMPAIGN · DEMO</div>
      <div><i>01</i><span><b>Purchase complete</b><small>No change to the original sale</small></span>${icon('check',17)}</div>
      <div><i>02</i><span><b>Refer for a discount</b><small>One referral link, shared personally</small></span>${icon('link',16)}</div>
      <div><i>03</i><span><b>Friends verify their email</b><small>No purchase required · duplicate signups blocked</small></span>${icon('shop',17)}</div>
      <div class="unlock"><i>04</i><span><b>5 verified signups: 50% off. 10: free.</b><small>A one-time upgrade, not a subscription discount</small></span>${icon('gift',17)}</div>
    </div></section>
    <section class="hero featuredLaunch"><div class="intro"><div class="eyebrow"><span class="spark">✦</span> Launch of the day</div>
    <h1>${badge(f)}${f.name}</h1><p>${f.line}</p>
    <div class="actions">${link('p/'+f.id,'Explore product '+icon('right',18),'btn dark')}
    ${btn('demo',icon('cart',18)+' Try checkout','light')}</div></div>${cover()}</section>
    <section class="discover"><div class="listHead"><h2>Discover launches</h2>
      <label class="search">${icon('find',18)}<input id="query" value="${esc(query)}" placeholder="Search products" type="search" aria-label="Search products"></label>
    </div><div class="tools"><div class="chips" id="categories">${['All','Content','Growth','Productivity','Sales','Saved'].map(c=>btn('filter',c,'chip',c,`aria-pressed="${filter===c}"`)).join('')}</div><select id="sort" aria-label="Sort products">${['Top','Newest','Lowest price'].map(x=>`<option ${sort===x?'selected':''}>${x}</option>`).join('')}</select></div><div id="results">${rows()}</div></section>`;
}
function rows(){
  const list=CATALOG.filter(p=>(filter==='All'||p.category===filter||filter==='Saved'&&state.saved.includes(p.id)) && [p.name,p.category,p.line,p.maker,p.about].join(' ').toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>sort==='Top'?voteCount(b)-voteCount(a):sort==='Newest'?b.fresh-a.fresh:a.price-b.price);
  return list.map(p=>`<article class="row">
    ${link('p/'+p.id,badge(p)+`<div class="desc"><h3>${p.name} <span class="price">$${p.price}</span></h3><p>${p.line}</p><small>${p.category} · by ${p.maker}</small></div>`,'rowLink')}
    ${bookmark(p)}${vote(p)}</article>`).join('')||empty(filter==='Saved'&&!query?'No saved products yet':'No matches','Try a different category or search.',btn('clear','View all launches','light'));
}
const empty=(title,message,action)=>`<div class="box empty"><h2>${title}</h2><p>${message}</p>${action}</div>`;
const productLine=(p,isMonthly=false)=>`<div class="line">${badge(p,true)}<div class="grow"><h3>${p.name}</h3><small>by ${p.maker}</small></div><strong>${isMonthly?cash(p.plan.cents)+'/month':'$'+p.price}</strong></div>`;
function launchTimer(id){
  const end=state.launches[id];
  if(!end) return '';
  return `<p class="timer" data-launch="${end}"><span></span><small>Set by the seller · ${esc(shortDate(end))} (local time)</small></p>`;
}
function tick(){
  document.querySelectorAll('[data-launch]').forEach(el=>{
    const ms=Number(el.dataset.launch)-Date.now();
    const t=Math.max(0,Math.floor(ms/1000));
    const parts=[Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60];
    el.firstElementChild.textContent=ms<=0?'Launch offer ended':
      'Launch offer ends in '+(t>=86400?Math.floor(t/86400)+'d ':'')+parts.map(n=>String(n).padStart(2,'0')).join(':');
  });
}
function signupCard(p,l){
  return `<hr><div class="eyebrow">Sandbox · Referred signup</div><h3>Sign up with email · Demo</h3>
    <p class="tiny">No purchase required. Choose a fictional identity to simulate an email signup. No address is collected and no email is sent.</p>
    <form id="signup"><label class="field">Demo identity<select name="alias">${[...new Set([buyer,...names,E.live(state,l.order).buyer])].map(n=>'<option>'+esc(n)+'</option>').join('')}</select></label>
    <button class="btn primary full">Submit demo signup</button></form>
    ${l.mode==='hybrid'&&demoVisitor?btn('revisit','Simulate repeat visit as same friend','text'):''}`;
}
function verifyPage(x){
  const l=state.links.find(l=>l.code===x.code), sponsor=l&&E.live(state,l.order);
  const status=x.status==='qualified'&&!sponsor?'blocked':x.status;
  return `<div class="narrow"><div class="box">
  <div class="eyebrow">Sandbox · No email sent</div><h1>${status==='pending'?'Verification pending':status==='qualified'?'Qualified signup':'Signup blocked'}</h1>
  <p><strong>${esc(x.buyer)}</strong> · ${product(x.product).name} · ${status==='pending'?'Not counted yet':status==='qualified'?'One verified email signup credited':esc(x.reason||'Earning order reversed')}</p>
  ${status==='pending'?btn('verify','Simulate verified email','primary full',x.id)+btn('deny','Simulate failed verification','light full',x.id):''}
  ${sponsor?link('reward/'+sponsor.id,'View referrer progress '+icon('right'),'btn dark full'):''}
  ${btn('report-for','See campaign report','text full',x.product)}
  </div></div>`;
}
function detail(p){
  const inCart=state.cart.includes(p.id);
  const l=E.link(state,via,p.id), leadMode=E.isEmailReward(l);
  return before('market','Discover')+`<div class="split"><section>
  <div class="line">${badge(p)}<div class="grow"><small>${p.category} · by ${p.maker}</small><h1>${p.name}</h1></div>${bookmark(p)}${vote(p)}</div>
  <p class="lead">${p.line}</p>
  ${p===CATALOG[0]?cover():`<div class="featureArt" style="--ink:${p.color}">${badge(p)}<b>${p.name}</b></div>`}
  <h3>What you get</h3><p>${p.about}</p><h3>Requirements</h3><p>${p.needs}</p></section>
  <aside class="box"><span class="eyebrow">One-time license</span><h2>$${p.price} <small>USD</small></h2>
    <p>One user · Demo listing only. No actual software is delivered.</p>
    ${p.plan?`<p><strong>${cash(p.plan.cents)}/month</strong> also available. Choose at checkout.</p>`+' '+launchTimer(p.id):''}
    ${leadMode?signupCard(p,l):''}
    ${btn('add',icon('cart')+(inCart?' View cart':' Add to cart'),'primary full',p.id)}
    ${btn('buy','Try checkout '+icon('right'),'light full',p.id)}
    ${!via&&E.firstQuote(firstOffers,CATALOG,p.id).enabled?link('first/'+p.id,'Refer for a discount · Demo','btn dark full'):''}
    ${attribution(p.id)}
    <hr><small>Interested in promoting this product?</small>
    ${btn('partner',icon('link',16)+' Open affiliate program','text')}
  </aside></div>`;
}


function attribution(id){
  if(!via) return `<p class="notice">Source: ${source==='direct'?'Seller link':'Marketplace'}. Affiliate commission requires a qualifying purchase. Viral Upsell rewards come from verified email signups.</p>`;
  const l=E.link(state,via,id);
  return `<div class="notice">${l?(l.type==='reward'?E.isEmailReward(l)?'Referral by '+esc(E.live(state,l.order).buyer)+'. A verified email signup can count toward their upgrade. No purchase is needed.':'This purchase-based referral link is retired. Ask your referrer for an updated email signup link.':'Referred by '+esc(l.affiliate)+'. They may earn 20%'+(state.partners.find(a=>a.alias===l.affiliate)?.sponsor?' and their sponsor 5%':'')+' on the linked item.')+'<br>Tracked item: '+product(id).name+' · '+esc(l.code.slice(0,6)):
    'This link is inactive or belongs to another browser. You can still check out without referral credit.'}
    ${btn('unlink','Remove link','text')}</div>`;
}
const names=['Alex','Sam','Jo','Rae','Kim'];
function payment(){
  return `<fieldset><legend>Simulated payment</legend><div class="methods">${E.methods.map(m=>`<label><input type="radio" name="provider" value="${m}" ${method===m?'checked':''}>${m}</label>`).join('')}</div></fieldset>`;
}
function cart(confirm){
  if(!state.cart.length) return empty('Your cart is empty','Pick a launch, or try a complete demo with Cutroom.',btn('demo','Try checkout')+link('market','Discover products','btn light'));
  const items=state.cart.map(product);
  const plan=items.find(p=>p.plan);
  const q=E.quote(state,items,{monthly,coupon});
  const total=cash(q.total);
  const tracked=state.links.find(l=>l.code===via);
  const target=items.find(p=>tracked?.product===p.id)||items[0];
  return before(confirm?'cart':'market',confirm?'View cart':'Discover')+`<div class="split">
  <section><div class="eyebrow">Sandbox · Step ${confirm?2:1} of 2</div>
    <h1>${confirm?'Test checkout':'Your cart'}</h1>
    ${items.map(p=>`<div class="cartLine">${productLine(p,monthly&&p===plan)}${confirm?'':btn('remove',icon('x',16),'iconBtn',p.id,'aria-label="Remove '+p.name+'"')}</div>`).join('')}
    ${confirm?`<label class="field">Demo buyer<select id="buyer">${[...new Set([buyer,...names])].map(n=>`<option ${n===buyer?'selected':''}>${esc(n)}</option>`).join('')}</select></label>${payment()}`:''}
    ${confirm&&plan?`<fieldset><legend>${plan.name} billing</legend><div class="methods"><label><input type="radio" name="billing" value="once" ${!monthly?'checked':''}>One-time · $${plan.price}</label>
      <label><input type="radio" name="billing" value="month" ${monthly?'checked':''}>Monthly · ${cash(plan.plan.cents)}</label></div></fieldset>
      <form id="couponForm" class="coupon">
        <label class="field">Coupon code<input name="coupon" value="${esc(coupon)}" maxlength="20" autocomplete="off" placeholder="Try FIRST20"></label>
        <button class="btn light">Apply coupon</button></form>
      ${q.reason?`<p class="notice" role="status">${esc(q.reason)} · clear or try FIRST20.</p>`:q.discount?`<p class="tiny" role="status">FIRST20 applied · 20% off ${monthly?'the first month only':'Cutroom'}.</p>`:''}${coupon?btn('clear-coupon','Remove coupon','text'):''}
      ${launchTimer(plan.id)}`:''}
    ${attribution(target.id)}
  </section>
  <aside class="box"><h2>Order summary</h2><div class="line"><span class="grow">Digital licenses</span>${items.length}</div>
    ${q.discount?`<div class="line"><span class="grow">Subtotal</span>${cash(q.subtotal)}</div><div class="line"><span class="grow">FIRST20</span>−${cash(q.discount)}</div>`:''}
    <hr><div class="line"><strong class="grow">${monthly?'Due today':'Total'} · USD</strong><h2>${total}</h2></div>
    ${monthly&&plan?`<p class="notice">${cash(plan.plan.cents)} per subsequent month, until canceled. No coupon or affiliate credit on renewals. The optional studio pack is a separate one-time add-on.</p>`:''}
    ${confirm?btn('pay',`Simulate ${total} purchase `+icon('right'),'primary full',key,q.reason?'disabled':''):link('checkout','Checkout '+icon('right'),'btn primary full')}
    <small>No card needed. No charge or delivery. The optional upgrade comes after this purchase.</small>
  </aside></div>`;
}
const orderTitle=o=>`<span class="ok">${icon('check',16)} Purchase complete · Demo</span><p>${esc(o.buyer)} · Order #${o.id.slice(0,6)} · ${cash(o.payment.cents)} via ${o.payment.provider}</p>`;
function offer(o){
  const p=product(o.items[0]);
  return `<div class="narrow">${orderTitle(o)}<div class="box offer">
  <div class="line">${badge(p,true)}<div><div class="eyebrow">Optional upgrade</div><h2>${p.name} · ${p.upgrade}</h2></div></div>
  <p class="lead">${p.perks}</p>
  <div class="line"><h2 class="grow">${cash(E.goal.price)} USD</h2><small>One-time add-on</small></div>
  <div class="milestones referralOffer"><b>Let referrals pay for your add-on.</b>
  <p>${E.progress(state,o).hybrid?'50 points and at least one verified email signup = 50% off. 10 verified signups = free.':'5 verified email signups = 50% off. 10 = free.'} Your friends don't need to buy anything.</p>
  ${link('reward/'+o.id,'Refer for a discount '+icon('right'),'btn primary full')}
  ${E.progress(state,o).hybrid?'<small>This demo also adds capped points for identified visitors. Email verification remains required.</small>':''}</div>
  ${payment()}${btn('upgrade','Buy add-on · $20 (simulated)','light full',o.id)}
  ${link('receipt/'+o.id,'Skip everything and view receipt','btn text full')}
  </div></div>`;
}
function linkBox(url, label){
  return `<label class="field">${label}<span class="linkField"><input readonly value="${esc(url)}" aria-label="${label}">${btn('copy',icon('copy',17)+' Copy','dark',url)}</span></label>
    <small>Test in this browser. Nothing is sent automatically. Another device cannot verify local demo tokens.</small>`;
}
function reward(o){
  const p=product(o.items[0]),{code,count,price,legacy,archived,hybrid,points,visitPoints}=E.progress(state,o);
  const unit=count===1?'signup':'signups';
  const url='p/'+p.id+'?via='+code;
  const threshold=count<5?5:10;
  return `<div class="narrow">${orderTitle(o)}
    <div class="box offer">
      <div class="eyebrow">${icon('gift',18)} Viral upsell · ${hybrid?'Hybrid demo':'Optional'}</div>
      <h1>Earn your ${p.upgrade.toLowerCase()}.</h1>
      <p>${p.perks} Your original order is complete either way. The reward is for this one-time add-on only${o.subscription?', not your subscription':''}.</p>
      <div class="milestones">
        <div class="line"><strong class="grow">${count} verified email ${unit}</strong><b>${price===0?'Free':cash(price)} now</b></div>
        <progress max="10" value="${Math.min(10,count)}" aria-label="Verified email signups"></progress>
        <div class="line"><small class="grow">0 · $20</small><small>${hybrid?'50 pts':'5 emails'} · Half price</small><small class="grow right">10 emails · Free</small></div>
      </div>
      ${hybrid?`<p class="notice"><b>${points} point${points===1?'':'s'}</b> · ${visitPoints}/10 from eligible unique demo visitors. A verified email is worth 10 points and replaces any visit point for that friend.</p>
       <p class="tiny">50 points and at least 1 verified email for half price. Free requires 10 verified emails. Anonymous views, repeats, pending signups and purchases alone earn no signup credit. Mention your reward when sharing.</p>`:
       `<p class="tiny">Only new, verified email signups for ${p.name} count. Views, clicks, pending or duplicate signups, self-referrals and purchases alone don't count. Mention your reward when sharing.</p>`}
      ${legacy?`<p class="notice">Older purchase-based link retired. ${archived} historical purchase referral${archived===1?' is':'s are'} still in the ledger, not counted as verified email signups. Already claimed upgrades stay unchanged.</p>`:''}
      ${!code?btn('join',legacy?'Create updated email signup link':'Create my email signup link','primary full',o.id):`
       ${linkBox(absolute(url),'Your referral link')}
       <div class="sim"><strong>Try the other side</strong><p class="tiny">Try the friend’s email signup and verification, or jump to the next milestone using fictional identities.</p>
         ${btn('friend','Visit as a friend '+icon('right'),'light full',o.id)}
         ${count<10?btn('milestone',`Simulate ${threshold-count} more verified signup${threshold-count===1?'':'s'} → ${threshold===5?'50% off':'free'}`,'light full',o.id):''}</div>
       ${price<E.goal.price?`${price?payment():''}${btn('upgrade',price?'Simulate $10 upgrade':'Claim free upgrade','primary full',o.id)}`:''}`}
      ${link('receipt/'+o.id,code?'View receipt':'No thanks · View receipt','btn text full')}</div>
    </div>`;
}
function subscriptions(o){
  const sub=o.subscription;
  if(!sub) return '';
  const canceled=sub.cancelledAt||o.refunded;
  return `<section class="box"><h2>Demo subscription</h2>
    <p>${product(sub.product).name} · ${cash(sub.cents)}/month · ${canceled?'Canceled · no future renewals':'Active'}</p>
    ${!canceled?`<p class="tiny">Next billing date: ${esc(shortDate(sub.nextAt))}. This is a simulation only; nothing will run automatically.</p>
      ${btn('renew','Simulate next monthly renewal','light full',o.id)}
      ${btn('cancel-plan','Cancel demo subscription','text full',o.id)}`:''}
    ${sub.renewals.map(r=>`<div class="line"><span class="grow">${esc(shortDate(r.at))} · Renewal</span><b>${cash(r.cents)}</b></div>`).join('')}
    <p class="tiny">No coupon, affiliate commission or referral credit on renewals. A first-order refund does not reverse later renewal history.</p>
    </section>`;
}
function receipt(o){
  const p=product(o.items[0]);
  const sponsor=state.links.find(l=>l.code===o.via)?.order;
  const valid=o.via&&!o.reason&&o.source==='reward'&&E.live(state,sponsor);
  const next=E.progress(state,o).code?'reward':'offer';
  return `<div class="narrow">${before('orders','All orders')}<div class="box"><h1>Receipt</h1>
    ${o.refunded?'<p>Refunded · demo only</p>':orderTitle(o)}
    ${o.items.map(id=>productLine(product(id),o.subscription?.product===id)).join('')}
    ${o.pricing?.discount?`<div class="line"><span class="grow">${o.pricing.code}${o.subscription?' · first month only':''}</span><b>−${cash(o.pricing.discount)}</b></div>`:''}
    ${o.upgrade?`<div class="line"><span class="grow">${p.upgrade}</span><b>${cash(o.upgrade.cents)}</b></div>`:''}
    <hr><div class="line"><b class="grow">Total · USD</b><h2>${cash(o.refunded?0:o.payment.cents+(o.upgrade?.cents||0))}</h2></div>
    <p class="notice">${o.refunded?'Reversed. This order no longer earns referral credit.':o.reason?esc(o.reason)+' · no referral credit.':valid?'Archived purchase attribution · not counted as a verified email signup.':'Source: '+esc(o.source)+' · simulated order only.'}</p>
    ${sponsor&&E.live(state,sponsor)?link('reward/'+sponsor,'View referrer progress '+icon('right'),'btn dark full'):''}
    ${!o.upgrade&&!o.refunded?link(next+'/'+o.id,'View optional upgrade','btn light full'):''}
    ${link('market','Discover more','btn text full')}</div>${subscriptions(o)}</div>`;
}
function orders(seller=false) {
  return state.orders.length?state.orders.map(o=>`<div class="orderLine">
  <div class="grow">${link('receipt/'+o.id,'#'+o.id.slice(0,6)+' · '+product(o.items[0]).name+(o.items.length>1?' + '+(o.items.length-1):''),'bold')}
  <small>${esc(o.buyer)} · ${esc(o.source)}${o.via?' / '+esc(o.via.slice(0,6)):''}${o.reason?' · '+esc(o.reason):''}${o.review?' · Reward review':''}</small></div>
  <strong>${o.refunded?'Reversed':cash(o.payment.cents+(o.upgrade?.cents||0))}</strong>
  ${seller&&!o.refunded?btn('refund','Refund','text',o.id):link('receipt/'+o.id,'View →','text')}</div>`).join(''):empty('No orders yet','Run a test checkout to see orders here.',btn('demo','Try checkout'));
}
function campaign(p){
  const rows=E.leadRows(state,p.id), generated=rows.filter(x=>['qualified','pending'].includes(x.status));
  const counted=generated.filter(x=>x.status==='qualified').length;
  const rejected=rows.filter(x=>x.status==='blocked'), archived=rows.filter(x=>x.status==='archived');
  const blocked=rejected.length, subset=report==='blocked'?rejected:report==='archived'?archived:generated;
  const activities=state.campaignEvents.filter(x=>x.product===p.id);
  return `<section id="campaign-report" class="box campaignBoard">
    <div class="line wrapline"><div class="grow"><div class="eyebrow">Viral upsell</div><h2>${p.name} · Campaign report</h2></div>
      ${btn('preview-viral','Test this campaign '+icon('right'),'dark',p.id)}</div>
    <div class="line wrapline">
      <label class="field grow">Campaign product<select id="campaignSku">${CATALOG.map(x=>`<option value="${x.id}" ${p===x?'selected':''}>${x.name}</option>`).join('')}</select></label>
      <label class="field grow">Referral mode for new links<select id="referralMode">
        <option value="email" ${E.mode(state,p.id)==='email'?'selected':''}>Verified emails only (default)</option>
        <option value="hybrid" ${E.mode(state,p.id)==='hybrid'?'selected':''}>Hybrid demo: email + visit points</option>
      </select></label>
    </div>
    <p class="tiny">${E.mode(state,p.id)==='hybrid'?'Example points: 10 per verified email signup, 1 per identified unique demo visitor (cap 10). 50 points and at least 1 verified email for half price; 10 verified emails for free.':'5 verified email signups unlock half price. 10 unlock the one-time upgrade for free. Views are analytics only.'} Purchases alone never count. Existing links retain their original mode.</p>
    <div class="chips" role="group" aria-label="Lead report">
      ${[['generated','Leads Generated · '+generated.length],['blocked','Leads Blocked · '+blocked],['timeline','Campaign Timeline · '+activities.length],...(archived.length?[['archived','Legacy purchase records · '+archived.length]]:[])].map(([k,t])=>btn('report',t,'chip',k,`aria-pressed="${report===k}"`)).join('')}
    </div>
    ${report==='generated'?`<p><b>${counted} qualified</b> · ${generated.length-counted} pending verification. Visits do not count.</p>`:
      report==='blocked'?'<p>Signups denied credit. Nothing is charged or sent.</p>':
      report==='archived'?'<p>Retained historical records. Purchases cannot add to verified signup totals.</p>':'<p>Most recent activity first. Visits are tracked separately and do not count.</p>'}
    ${report==='timeline'?
      (activities.length?activities.slice(0,80).map(x=>`<div class="event"><small>${esc(shortDate(x.time))}</small><b>${esc(x.event)}</b><span>${esc(x.reason)}${x.code?' · '+esc(x.code.slice(0,6)):''}</span></div>`).join(''):'<small>No campaign activity yet.</small>'):
      (subset.length?subset.slice(0,80).map(x=>`<div class="orderLine">
        <div class="grow"><b>${esc(x.buyer)}</b><small>${x.kind==='legacy'?'Archived purchase':'Email signup'} · ${esc(shortDate(x.at))}${x.code?' · link '+esc(x.code.slice(0,6)):''}</small></div>
        <div><b class="lead-status ${x.status}">${x.status==='qualified'?'Qualified':x.status==='pending'?'Pending':x.status==='archived'?'Archived':'Blocked'}</b>
        ${x.reason?`<small>${esc(x.reason)}</small>`:x.status==='pending'?link('verify/'+x.id,'Test verification →','text'):''}</div></div>`).join(''):'<small>No '+(report==='blocked'?'blocked attempts':'generated leads')+' for this campaign yet.</small>')}
    </section>`;
}
function launchForm(){
  const cutoff=state.launches.cutroom;
  return `<section class="box">
    <div class="eyebrow">Campaign pricing</div><h2>Cutroom launch offer</h2>
    <p>FIRST20 takes 20% off the one-time purchase or the first month only. EXPIRED20 is a test of an expired code. The timer is shared by listing and checkout previews in this browser.</p>
    <form id="launchForm"><label class="field">Coupon cutoff · local time<input name="launch" type="datetime-local" required value="${cutoff?esc(inputDate(cutoff)):''}"></label>
      <button class="btn dark">Save cutoff</button></form>
    <div class="actions timerActions">${btn('launch-quick','Set cutoff 10 minutes from now','light')}${btn('launch-end','Expire offer now','light')}</div>
    ${launchTimer('cutroom')}
    ${cutoff?btn('launch-clear','Remove cutoff (coupon active)','text'):''}
    </section>`;
}
// Separate key and state machine: no real attribution, checkout, orders or lead records.
const firstStore='marketplace.first-reward.v1';
let firstOffers={}, firstReview='', firstTemporary=false;
function readFirst(){
  if(firstTemporary) return;
  try{
    const book=JSON.parse(localStorage.getItem(firstStore)||'{}');
    if(!book||typeof book!=='object'||Array.isArray(book)) throw Error();
    for(const p of CATALOG) E.firstQuote(book,CATALOG,p.id);
    firstOffers=book;
  }catch{firstTemporary=true;}
}
readFirst();
function firstSettings(p){
  const q=E.firstQuote(firstOffers,CATALOG,p.id);
  return `<section class="box firstSettings">
    ${firstTemporary?'<p class="notice">First-purchase preview is temporary. Reset local demo to retry storage.</p>':''}
    <div class="eyebrow">Before checkout · ${q.enabled?'On':'Off'}</div>
    <h2>${esc(p.name)} · First-purchase reward</h2>
    <p>Let a buyer lower the price of the product itself. Two verified email signups earn 50% off. Four earn a free license. Switch products using Campaign product above.</p>
    <div class="line wrapline">
      ${q.enabled?link('first/'+p.id,'Try first purchase '+icon('right',16),'btn primary'):''}
      ${btn(q.enabled?'first-disable':'first-enable',q.enabled?'Disable reward':'Enable first-purchase reward',q.enabled?'light':'dark',q.stamp)}
    </div>
    <small>Rehearsal only. No effect on active carts, referral links or the Viral Upsell report.</small>
  </section>`;
}
function firstPage(p){
  const q=E.firstQuote(firstOffers,CATALOG,p.id);
  if(!q.enabled) return empty('First-purchase reward is off','Turn it on for '+esc(p.name)+' in Seller lab.',link('seller','Open seller lab','btn light'));
  const {verified:n,pending,base,cents,stamp,receipt}=q;
  const reviewing=firstReview===stamp;
  const total=receipt?receipt.cents:cents;
  const saving=(receipt?receipt.base:base)-total;
  const amount=total?cash(total):'Free';
  const next=n<2?2-n:4-n;
  return `<div class="narrow firstPage">
    ${before('seller','Seller lab')}
    ${firstTemporary?'<p class="notice">First-purchase preview is temporary. Keep this page open.</p>':''}
    <div class="eyebrow">First purchase · Rehearsal</div>
    <h1>${receipt?'Rehearsal complete':reviewing?'Review your total':'Refer for a discount'}</h1>
    <section class="box">
      <div class="line">${badge(p,true)}<div class="grow"><strong>${esc(p.name)}</strong><small>One-time license · USD</small></div>
        <b>${cash(receipt?receipt.base:base)}</b></div>
      ${receipt||reviewing?`
        <div class="line"><span class="grow">Reward · ${receipt?receipt.verified:n} verified</span><b>${saving?'−':''}${cash(saving)}</b></div>
        <hr><div class="line"><strong class="grow">Demo total</strong><h2>${amount}</h2></div>
        ${receipt?`
          <p class="notice">Confirmed in this rehearsal only. No order, payment, delivery or commission was created.</p>
          ${btn('first-restart','Start a new rehearsal','light full',stamp)}`:`
          <p>Confirming ends this round at the current price. Later signups won’t change it. ${total?'No money moves.':'No payment method required.'}</p>
          ${btn('first-confirm',total?'Confirm demo · '+amount:'Confirm free demo','primary full',stamp)}
          ${btn('first-back','Go back','light full',stamp)}`}`
      :`
        <div class="milestones">
          <div class="line"><b class="grow">${n} of 4 verified</b><strong>${pending?'1 pending':''}</strong></div>
          <progress value="${n}" max="4" aria-label="Verified email signups"></progress>
          <div class="line"><span class="grow ${n>=2?'earned':''}">2 · Half price</span><span class="${n===4?'earned':''}">4 · Free</span></div>
        </div>
        <div class="line" role="status"><span class="grow">Your price now<small>You save ${cash(saving)}</small></span><h2>${amount}</h2></div>
        ${btn('first-review',total?'Review now · '+amount:'Review free license','primary full',stamp)}
        ${next?`<p>Or come back after ${next} more verified email signup${next===1?'':'s'} for ${n<2?'50% off':'a free license'}. No charge is pending.</p>
          <div class="sim"><strong>Test a referral</strong>
          <p>Only verified signups count. Visits and pending signups earn nothing. No real addresses or invitations.</p>
          ${pending?btn('first-verify','Verify demo signup '+(n+1),'dark full',stamp):btn('first-signup','Simulate signup '+(n+1),'dark full',stamp)}</div>
          ${firstTemporary?'':link('seller','Leave and resume in this browser','btn light full')}`:'<p>All four verified. No payment method needed.</p>'}
      `}
      <small>Single product only. No subscriptions, coupons, affiliates, order bumps or post-purchase rewards.</small>
    </section></div>`;
}
function firstClick(action,stamp){
  const sku=view==='seller'?selected:current;
  readFirst();
  const q=E.firstQuote(firstOffers,CATALOG,sku);
  if(q.stamp!==stamp || (action==='confirm'&&firstReview!==stamp)){
    firstReview='';render(true);toast('Offer changed. Review your total again.');return;
  }
  if(action==='review'||action==='back'){
    firstReview=action==='review'?stamp:'';
  }else{
    E.firstAction(firstOffers,CATALOG,sku,action,stamp);
    firstReview='';
    if(!firstTemporary) try{localStorage.setItem(firstStore,JSON.stringify(firstOffers));}catch{firstTemporary=true;}
  }
  render(view==='first'&&!['signup','verify'].includes(action));
  if(['signup','verify'].includes(action)){
    document.querySelector('[data-do="first-verify"],[data-do="first-signup"]')?.focus();
    if(q.verified===3&&action==='verify') document.querySelector('[data-do="first-review"]')?.focus();
  }
  if(view==='seller') document.querySelector('.firstSettings .btn')?.focus();
}

function seller(){
  const p=product(selected),live=state.orders.filter(o=>!o.refunded);

  return `<div class="line wrapline"><h1 class="grow">Seller lab</h1>${btn('demo','Try checkout '+icon('right'))}</div>
    <p>All sellers and buyers are simulated in this browser. No payments, emails or real submissions.</p>
    <div class="stats">${[['Orders',live.length],['Test sales',cash(state.orders.reduce((n,o)=>n+(o.refunded?0:o.payment.cents+(o.upgrade?.cents||0))+(o.subscription?.renewals||[]).reduce((m,r)=>m+r.cents,0),0))],['Partner orders',live.filter(o=>o.source==='partner').length],['Qualified referrals',CATALOG.flatMap(x=>E.leadRows(state,x.id)).filter(x=>x.status==='qualified').length]].map(([l,v])=>`<div class="box"><small>${l}</small><h2>${v}</h2></div>`).join('')}</div>
    ${campaign(p)}
    ${firstSettings(p)}
    <div class="sellerGrid">
    <section class="box"><h2>Sell anywhere</h2>
    <label class="field">Demo product<select id="sku">${CATALOG.map(x=>`<option value="${x.id}" ${x.id===selected?'selected':''}>${x.name}</option>`).join('')}</select></label>
    ${linkBox(absolute('buy/'+p.id),'Direct checkout for a sales page')}
    ${link('buy/'+p.id,'Try direct checkout →','btn text')}
    ${btn('partner','Affiliate signup & JV links','light full',p.id)}
    <p class="tiny">Partner attribution is separate from post-purchase referrals. No commission is paid.</p></section>
    <section class="box"><h2>Submit a launch</h2><p class="tiny">Rehearse a seller submission. Drafts never leave this browser and do not enter public discovery.</p>
    <form id="draft"><label class="field">Product name<input name="name" required maxlength="42" pattern=".*\\S.*" placeholder="Sample product"></label>
    <label class="field">Who does it help, and how?<textarea name="line" required maxlength="140" placeholder="One short benefit"></textarea></label>
    <label class="field">One-time price · USD<input name="price" type="number" required min="1" max="9999" value="29"></label>
    <button class="btn light full">Submit for demo review</button></form>
    ${state.drafts.map(d=>`<div class="notice"><b>${esc(d.name)} · $${esc(d.price)}</b><br>${esc(d.line)}<br>Pending review · local only</div>`).join('')}</section></div>
    ${launchForm()}
    <section class="box"><h2>Order ledger</h2><small>Refunding the original buyer order deactivates its reward link. Affiliate commission reversals appear below.</small>${orders(true)}</section>
    ${commissionLog()}
    <section class="box"><h2>Event log</h2>${state.events.slice(0,60).map(e=>`<div class="event"><small>${new Date(e.time).toLocaleTimeString()}</small><b>${esc(e.event)}</b><span>${esc(e.detail)}</span></div>`).join('')||'<p>No activity yet.</p>'}</section>
    ${btn('reset','Reset local demo','text')}`;
}


function render(top=false){
  renderChrome();
  let body='';
  const o=state.orders.find(x=>x.id===current);
  if(view==='market') body=market();
  if(view==='seller') body=seller();
  if(view==='first'&&product(current)) body=firstPage(product(current));
  if(view==='verify'){
    const entry=state.leads.find(l=>l.id===current);
    if(entry) body=verifyPage(entry);
  }
  if(view==='partners') body=partners();
  if(view==='orders') body='<div class="narrow"><h1>Orders</h1>'+orders()+'</div>';
  if(view==='cart'||view==='checkout') body=cart(view==='checkout');
  if(view==='p'&&product(current)) body=detail(product(current));
  if(o && ['offer','receipt','reward'].includes(view)){
    body=o.refunded||o.upgrade||view==='receipt'?receipt(o):
      view==='reward'||E.progress(state,o).code?reward(o):offer(o);
  }
  if(!body) body=empty('Not available here','Demo orders only exist in the browser that made them.',link('market','Explore launches','btn dark'));
  $('content').innerHTML='<div class="wrap">'+(temporary?'<p class="notice">Storage unavailable. This preview is temporary.</p>':'')+body+'</div>';
  tick();
  if(top){$('content').focus({preventScroll:true});window.scrollTo(0,0);}
}
function begin(id,origin='market'){
  state.cart=[id];buyer='Alex';via='';key=E.id();source=origin;monthly=false;coupon='';
  save();go('checkout');
}
function route(){
  firstReview='';readFirst();
  const [path,params]=location.hash.slice(2).split('?');
  const [page,id]=path.split('/');
  view=page||'market';
  current=id||'';
  if(view==='first'&&product(current)) selected=current;
  if(view==='buy'&&product(current)){begin(current,'direct');return;}
  const token=new URLSearchParams(params).get('via');
  if(view==='p'&&product(current)&&token){
    via=token;source='market';demoVisitor=pending;
    buyer=pending||'Alex';pending='';
    E.visit(state,via,current,demoVisitor);
    save();
  }
  render(true);
}
function toggle(list,id){
  if(list.includes(id)) list.splice(list.indexOf(id),1);
  else list.push(id);
}
document.addEventListener('click',async e=>{
  if(e.target.closest('.skip')){e.preventDefault();$('content').focus();return;}
  const b=e.target.closest('[data-do]');
  if(!b) return;
  const {do:action,value:v}=b.dataset;
  const o=state.orders.find(x=>x.id===v);
  try{
    if(action.startsWith('first-')){firstClick(action.slice(6),v);return;}
    switch(action){
      case 'vote':
      case 'save':
        toggle(action==='vote'?state.votes:state.saved,v);
        save();render();
        document.querySelector(`[data-do="${action}"][data-value="${v}"]`)?.focus({preventScroll:true});
        return;
      case 'filter':filter=v;render();return;
      case 'clear':filter='All';query='';render();return;
      case 'demo':begin('cutroom');return;
      case 'preview-viral':{
        const buyer='Preview buyer '+E.id().slice(0,6);
        const demo=E.checkout(state,CATALOG,{key:E.id(),buyer,items:[v],provider:method,source:'sandbox'});
        save();go('reward/'+demo.id);return;
      }
      case 'report':{
        report=v;render();
        document.querySelector(`[data-do="report"][data-value="${v}"]`)?.focus({preventScroll:true});
        return;
      }
      case 'report-for':selected=v;report='generated';go('seller');return;
      case 'verify':
      case 'deny':E.verify(state,v,action==='verify');break;
      case 'launch-quick':state.launches.cutroom=Date.now()+600000;toast('Coupon cutoff saved');break;
      case 'launch-end':state.launches.cutroom=Date.now();toast('Launch offer expired');break;
      case 'launch-clear':delete state.launches.cutroom;toast('Cutoff removed · coupon active');break;
      case 'renew':E.renew(state,v,o.subscription.nextAt);toast('Simulated a full-price monthly renewal');break;
      case 'cancel-plan':E.cancel(state,v);toast('Demo subscription canceled');break;
      case 'clear-coupon':coupon='';break;
      case 'revisit':
        E.visit(state,via,current,demoVisitor);toast('Repeat visit recorded · no extra points');break;
      case 'add':
      case 'buy':
        if(!state.cart.includes(v)) state.cart.push(v);
        save();go(action==='buy'?'checkout':'cart');return;
      case 'remove':
        state.cart=state.cart.filter(id=>id!==v);
        if(state.links.some(l=>l.code===via&&l.product===v)) via='';
        if(product(v)?.plan){monthly=false;coupon='';}
        break;
      case 'unlink':via='';source='market';
        if(view==='p') {go('p/'+current);return;}
        break;
      case 'pay':{
        if(v!==key||!state.cart.length) return;
        const result=E.checkout(state,CATALOG,{key,buyer,items:state.cart,provider:method,via,source,monthly,coupon});
        key=E.id();buyer='Alex';via='';source='market';state.cart=[];monthly=false;coupon='';
        save();go((result.source==='reward'?'receipt/':'offer/')+result.id);return;
      }
      case 'upgrade':
        E.upgrade(state,v,method);save();go('receipt/'+v);return;
      case 'join':
        E.addLink(state,'reward',o.items[0],v);break;
      case 'partner':go('partners');return;
      case 'copy':
        try{await navigator.clipboard.writeText(v);toast('Link copied');}
        catch{const field=b.parentNode.querySelector('input');field.focus();field.select();toast('Select Copy to copy the link');}
        return;
      case 'friend':
        pending='Friend '+E.id().slice(0,8);
        go('p/'+o.items[0]+'?via='+E.progress(state,o).code);return;
      case 'milestone':{
        const {count,code}=E.progress(state,o);
        const target=count<E.goal.half?E.goal.half:E.goal.free;
        for(let i=count;i<target;i++){
          E.visit(state,code,o.items[0]);
          const guest='Guest '+E.id().slice(0,8);
          E.verify(state,E.signup(state,{buyer:guest,product:o.items[0],code}).id);
        }
        toast(target===E.goal.free?'Free upgrade unlocked':'Half price unlocked');
        break;
      }
      case 'refund':E.refund(state,v);toast('Demo order reversed');break;
      case 'reset':
        if(b.dataset.confirm!=='yes'){
          b.dataset.confirm='yes';b.textContent='Confirm: erase demo orders, links, votes, drafts and rehearsals';return;
        }
        firstOffers={};firstReview='';
        try{localStorage.removeItem(firstStore);firstTemporary=false;}catch{firstTemporary=true;}
        state=E.fresh();filter='All';query='';via='';source='market';sort='Top';
        buyer='Alex';key=E.id();selected='cutroom';method='Stripe';pending='';monthly=false;coupon='';report='generated';
        save();render(true);toast('Demo reset');return;
      default:return;
    }
    save();render();
    if(['join','milestone'].includes(action)){
      const target=document.querySelector(action==='join'?'.linkField':'.milestones');
      target?.scrollIntoView({block:'center'});
    }
  }catch(error){toast(error.message);}
});
document.addEventListener('input',e=>{
  if(e.target.id==='query'){query=e.target.value;$('results').innerHTML=rows();}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='sort'){sort=t.value;$('results').innerHTML=rows();}
  if(t.id==='buyer') buyer=t.value;
  if(t.name==='provider') method=t.value;
  if(t.id==='sku'||t.id==='campaignSku'){selected=t.value;report='generated';render();}
  if(t.name==='billing'){monthly=t.value==='month';render();document.querySelector('[name=billing]:checked')?.focus();}
  if(t.id==='referralMode'){
    state.referralModes[selected]=t.value;
    E.campaignEvent(state,selected,'Referral mode updated',t.value==='hybrid'?'Hybrid demo for new links':'Verified email only for new links');
    save();render();toast('Updated for new links');
  }

});
document.addEventListener('submit',e=>{
  if(e.target.id==='couponForm'){
    e.preventDefault();
    coupon=String(new FormData(e.target).get('coupon')||'').trim().toUpperCase();
    render();$('couponForm').querySelector('input')?.focus();
    return;
  }
  if(e.target.id==='launchForm'){
    e.preventDefault();
    const date=new Date(new FormData(e.target).get('launch')).getTime();
    if(!Number.isFinite(date)){toast('Choose a valid date and time');return;}
    state.launches.cutroom=date;
    save();render();toast('Coupon cutoff saved');return;
  }
  if(e.target.id==='signup'){
    e.preventDefault();
    const alias=new FormData(e.target).get('alias');
    // Only permit the predefined demo aliases or the synthetic visitor selected by the simulator.
    if(![...names,buyer,E.live(state,E.link(state,via,current)?.order)?.buyer].includes(alias)) return;
    const entry=E.signup(state,{buyer:alias,product:current,code:via});
    save();go('verify/'+entry.id);return;
  }
  if(e.target.id==='enroll'){
    e.preventDefault();
    const form=new FormData(e.target);
    const invite=new URLSearchParams(location.hash.split('?')[1]).get('invite')||'';
    try{
      const a=E.enroll(state,form.get('alias'),invite,form.has('agree'));
      save();go('partners');
      toast(a.alias+' joined the '+BRAND.name+' affiliate program');
    }catch(error){toast(error.message);}
    return;
  }
  if(e.target.id==='offerLink'){
    e.preventDefault();
    const params=new URLSearchParams(location.hash.split('?')[1]);
    const sku=product(new FormData(e.target).get('listing'));
    if(!sku) return;
    try{
      E.addLink(state,'partner',sku.id,undefined,params.get('affiliate'));
      save();go('partners');
      toast('Sales link ready for '+sku.name);
    }catch(error){toast(error.message);}
    return;
  }
  if(e.target.id!=='draft') return;
  e.preventDefault();
  const row=Object.fromEntries(new FormData(e.target));
  if(!row.name.trim()||!row.line.trim()){toast('Add a name and a benefit');return;}
  state.drafts.unshift(row);save();render();toast('Draft saved for demo review');
});
window.addEventListener('hashchange',route);
window.addEventListener('storage',e=>{
  if(e.key===STORE&&e.newValue){
    state=E.hydrate(JSON.parse(e.newValue));
    render();
  }
});
route();
setInterval(tick,1000);


function commissionLog(){
  const rows=state.orders.flatMap(o=>o.commissions.map(c=>({o,c})));
  return `<section class="box"><h2>Commission ledger</h2>
   <p class="tiny">First qualifying sale of the linked item only. No commission on visits, enrollment, self-purchases or upgrades. Refunds reverse both tiers. No payouts.</p>
   ${rows.map(({o,c})=>`<div class="orderLine"><div class="grow"><b>${esc(c.alias)} · Tier ${c.tier}</b><small>Order #${o.id.slice(0,6)} · ${c.rate}% · ${o.refunded?'Reversed':'Simulated'}</small></div><b>${o.refunded?'<s>'+cash(c.cents)+'</s>':cash(c.cents)}</b></div>`).join('')||'<small>No commissions yet.</small>'}
  </section>`;
}
function joinAffiliate(invite=''){
  const sponsor=state.partners.find(a=>a.invite===invite);
  const available=E.aliases.filter(alias=>!state.partners.some(a=>a.alias===alias));
  return `<div class="narrow affiliateJoin">
    ${state.partners.length?before('partners','Affiliate dashboard'):''}
    <div class="eyebrow">Marketplace affiliate program · Demo</div><h1>Join once. Promote any eligible listing.</h1>
    <p>Sign up for ${esc(BRAND.name)}, not for an individual product. After enrollment, open your affiliate dashboard to choose what to promote.</p>
    ${invite&&!sponsor?empty('Invite unavailable','This affiliate invite only works in the browser that made it.',link('partners/join','Join without a sponsor','btn light')):
      available.length?`<section class="box">
      <h2>${sponsor?'Invitation from '+esc(sponsor.alias):'Join the demo'}</h2>
      <p class="tiny">Earn a simulated ${E.rates.direct}% on qualifying first sales. An optional sponsor may earn ${E.rates.sponsor}%. No fees, real payouts or rewards for enrolling anyone.</p>
      <form id="enroll"><label class="field">Fictional affiliate<select name="alias">${available.map(a=>'<option>'+esc(a)+'</option>').join('')}</select></label>
      ${sponsor?`<label class="agree"><input type="checkbox" name="agree" required> I accept ${esc(sponsor.alias)} as my sponsor for this affiliate account. They may receive ${E.rates.sponsor}% on my qualifying sales.</label>`:''}
      <button class="btn primary full">Sign up as an affiliate</button>
      ${sponsor?link('partners/join','Join independently instead','btn text'):''}</form></section>`:
      '<p class="notice">All fictional affiliates are enrolled. Reset the demo in Seller lab to start over.</p>'}
  </div>`;
}
function affiliateOffers(alias){
  const a=state.partners.find(x=>x.alias===alias);
  if(!a) return empty('Affiliate not available','Enroll in the demo first.',link('partners','Open affiliates','btn light'));
  const linked=new Set(state.links.filter(l=>l.type==='partner'&&l.affiliate===a.alias).map(l=>l.product));
  const open=CATALOG.filter(p=>!linked.has(p.id));
  return `<div class="narrow">
    ${before('partners','Affiliate dashboard')}
    <div class="eyebrow">Affiliate offers · ${esc(a.alias)}</div><h1>Create a product link</h1>
    <p>Choose one eligible listing for this share link. It stays under your existing affiliate account. You're not signing up again.</p>
    ${open.length?`<section class="box">
    <form id="offerLink">
    <label class="field">Choose a listing<select name="listing">${open.map(p=>`<option value="${p.id}">${esc(p.name)} · ${esc(p.category)}</option>`).join('')}</select></label>
    <button class="btn primary full">Generate sales link</button></form>
    </section>`:empty('All listings linked','Every demo listing is already available to share from your dashboard.',link('partners','Return to dashboard','btn light'))}
  </div>`;
}
function partners(){
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const invite=params.get('invite')||'';
  // Legacy per-product invite URLs still enroll globally; product is intentionally ignored.
  if(invite||current==='join'||!state.partners.length) return joinAffiliate(invite);
  if(current==='offers') return affiliateOffers(params.get('affiliate'));
  const sales=state.orders.filter(o=>!o.refunded).flatMap(o=>o.commissions);
  return `<div class="narrow">
    <div class="eyebrow">Marketplace affiliate program · Demo</div><h1>Affiliate dashboard</h1>
    <p>Join once. Promote any eligible listing. Your sales links and optional sponsor all belong to the same marketplace affiliate account.</p>
    ${link('partners/join','Join as another demo affiliate','btn light')}
    ${[...state.partners].reverse().map(a=>{
      const links=state.links.filter(l=>l.type==='partner'&&l.affiliate===a.alias && product(l.product));
      const invitePath='partners/join?invite='+a.invite;
      const revenue=t=>cash(sales.filter(c=>c.alias===a.alias&&c.tier===t).reduce((sum,c)=>sum+c.cents,0));
      return `<section class="box" aria-label="${esc(a.alias)} affiliate account">
       <div class="line"><h2 class="grow">${esc(a.alias)}</h2><small>${a.sponsor?'Sponsor: '+esc(a.sponsor):'Independent'}</small></div>
       <p class="notice">All demo products · Direct ${revenue(1)} · Tier 2 ${revenue(2)}</p>
       <h3 class="affiliateLinksTitle">Product links · ${links.length}</h3>
       ${links.length?links.map(l=>{
         const path='p/'+l.product+'?via='+l.code;
         return `<div class="affiliateOffer">${linkBox(absolute(path),product(l.product).name+' · Sales link')}
           ${link(path,'Test buyer checkout →','btn text')}</div>`;
       }).join(''):'<p class="tiny">No product link yet. Choose what to promote whenever you’re ready.</p>'}
       ${link('partners/offers?affiliate='+encodeURIComponent(a.alias),'Create a product link '+icon('right',17),'btn dark full')}
       <details class="affiliateInvite"><summary>Invite an affiliate · Optional tier 2</summary>
         <p class="tiny">This invitation is for the marketplace program, independent of product links. Only an eligible first sale can earn a commission.</p>
         ${linkBox(absolute(invitePath),'Global affiliate invite')}
         ${link(invitePath,'Test invite as a new affiliate →','btn text')}
         <small>Disclose any referral incentive before sharing.</small>
       </details>
      </section>`;
    }).join('')}
    ${commissionLog()}</div>`;
}
