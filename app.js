'use strict';
const $ = id=>document.getElementById(id);
const E=Commerce, product=id=>CATALOG.find(p=>p.id===id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash=c=>'$'+(c/100).toFixed(2).replace('.00','');
const STORE='marketplace.lab.v2';
let state=E.fresh(), temporary=false, filter='All', query='', sort='Top', selected='cutroom';
let buyer='Alex', via='', method='Stripe', source='market', key=E.id(), pending='';
let view='market', current='', toastTimer;
try {
  state=JSON.parse(localStorage.getItem(STORE))||state;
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
  return `<section class="hero"><div class="intro"><div class="eyebrow"><span class="spark">✦</span> Launch of the day</div>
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
const productLine=p=>`<div class="line">${badge(p,true)}<div class="grow"><h3>${p.name}</h3><small>by ${p.maker}</small></div><strong>$${p.price}</strong></div>`;
function detail(p){
  const inCart=state.cart.includes(p.id);
  return before('market','Discover')+`<div class="split"><section>
  <div class="line">${badge(p)}<div class="grow"><small>${p.category} · by ${p.maker}</small><h1>${p.name}</h1></div>${bookmark(p)}${vote(p)}</div>
  <p class="lead">${p.line}</p>
  ${p===CATALOG[0]?cover():`<div class="featureArt" style="--ink:${p.color}">${badge(p)}<b>${p.name}</b></div>`}
  <h3>What you get</h3><p>${p.about}</p><h3>Requirements</h3><p>${p.needs}</p></section>
  <aside class="box"><span class="eyebrow">One-time license</span><h2>$${p.price} <small>USD</small></h2>
    <p>One user · Demo listing only. No actual software is delivered.</p>
    ${btn('add',icon('cart')+(inCart?' View cart':' Add to cart'),'primary full',p.id)}
    ${btn('buy','Try checkout '+icon('right'),'light full',p.id)}
    ${attribution(p.id)}
    <hr><small>Interested in promoting this product?</small>
    ${btn('partner',icon('link',16)+' Get a partner link','text',p.id)}<div id="generated"></div>
  </aside></div>`;
}


function attribution(id){
  if(!via) return `<p class="notice">Source: ${source==='direct'?'Seller link':'Marketplace'}. Referral credit applies only to an eligible demo purchase.</p>`;
  const l=E.link(state,via,id);
  return `<div class="notice">${l?(l.type==='reward'?'Referral by '+esc(E.live(state,l.order).buyer)+'. A first purchase may count toward their upgrade.':'Referred by '+esc(l.affiliate)+'. They may earn 20%'+(state.partners.find(a=>a.alias===l.affiliate)?.sponsor?' and their sponsor 5%':'')+' on the linked item.')+'<br>Tracked item: '+product(id).name+' · '+esc(l.code.slice(0,6)):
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
  const total=items.reduce((sum,p)=>sum+p.price,0);
  const tracked=state.links.find(l=>l.code===via);
  const target=items.find(p=>tracked?.product===p.id)||items[0];
  return before(confirm?'cart':'market',confirm?'View cart':'Discover')+`<div class="split">
  <section><div class="eyebrow">Sandbox · Step ${confirm?2:1} of 2</div>
    <h1>${confirm?'Test checkout':'Your cart'}</h1>
    ${items.map(p=>`<div class="cartLine">${productLine(p)}${confirm?'':btn('remove',icon('x',16),'iconBtn',p.id,'aria-label="Remove '+p.name+'"')}</div>`).join('')}
    ${confirm?`<label class="field">Demo buyer<select id="buyer">${[...new Set([buyer,...names])].map(n=>`<option ${n===buyer?'selected':''}>${esc(n)}</option>`).join('')}</select></label>${payment()}`:''}
    ${attribution(target.id)}
  </section>
  <aside class="box"><h2>Order summary</h2><div class="line"><span class="grow">Digital licenses</span>${items.length}</div>
    <hr><div class="line"><strong class="grow">Total · USD</strong><h2>$${total}</h2></div>
    ${confirm?btn('pay',`Simulate $${total} purchase `+icon('right'),'primary full',key):link('checkout','Checkout '+icon('right'),'btn primary full')}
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
  ${payment()}${btn('upgrade','Simulate $20 upgrade','primary full',o.id)}
  ${link('reward/'+o.id,'Not now · See referral option','btn light full')}
  ${link('receipt/'+o.id,'Skip everything and view receipt','btn text full')}
  </div></div>`;
}
function linkBox(url, label){
  return `<label class="field">${label}<span class="linkField"><input readonly value="${esc(url)}" aria-label="${label}">${btn('copy',icon('copy',17)+' Copy','dark',url)}</span></label>
    <small>Test in this browser. Nothing is sent automatically. Another device cannot verify local demo tokens.</small>`;
}
function reward(o){
  const p=product(o.items[0]),{code,count,price}=E.progress(state,o);
  const url='p/'+p.id+'?via='+code;
  const threshold=count<5?5:10;
  return `<div class="narrow">${orderTitle(o)}
    <div class="box offer">
      <div class="eyebrow">${icon('gift',18)} Viral upsell · Optional</div>
      <h1>Earn your ${p.upgrade.toLowerCase()}.</h1>
      <p>${p.perks} Your original order is complete either way.</p>
      <div class="milestones">
        <div class="line"><strong class="grow">${count} qualified ${count===1?'purchase':'purchases'}</strong><b>${price===0?'Free':cash(price)} now</b></div>
        <progress max="10" value="${Math.min(10,count)}" aria-label="Qualified purchases"></progress>
        <div class="line"><small class="grow">0 · $20</small><small>5 · Half price</small><small class="grow right">10 · Free</small></div>
      </div>
      <p class="tiny">Only a distinct friend's first non-refunded demo purchase of ${p.name} counts. Visits, repeat customers and self-referrals do not. Mention your reward when sharing.</p>
      ${!code?btn('join','Create my referral link '+icon('link'),'primary full',o.id):`
       ${linkBox(absolute(url),'Your referral link')}
       <div class="sim"><strong>Try the other side</strong><p class="tiny">Step through a visit and purchase, or jump to the next milestone with synthetic buyers.</p>
         ${btn('friend','Visit as a friend '+icon('right'),'light full',o.id)}
         ${count<10?btn('milestone',`Simulate ${threshold-count} qualifying sale${threshold-count===1?'':'s'} → ${threshold===5?'50% off':'free'}`,'light full',o.id):''}</div>
       ${price<E.goal.price?`${price?payment():''}${btn('upgrade',price?'Simulate $10 upgrade':'Claim free upgrade','primary full',o.id)}`:''}`}
      ${link('receipt/'+o.id,code?'View receipt':'No thanks · View receipt','btn text full')}</div>
    </div>`;
}
function receipt(o){
  const p=product(o.items[0]);
  const sponsor=state.links.find(l=>l.code===o.via)?.order;
  const valid=o.via&&!o.reason&&o.source==='reward'&&E.live(state,sponsor);
  const next=E.progress(state,o).code?'reward':'offer';
  return `<div class="narrow">${before('orders','All orders')}<div class="box"><h1>Receipt</h1>
    ${o.refunded?'<p>Refunded · demo only</p>':orderTitle(o)}
    ${o.items.map(id=>productLine(product(id))).join('')}
    ${o.upgrade?`<div class="line"><span class="grow">${p.upgrade}</span><b>${cash(o.upgrade.cents)}</b></div>`:''}
    <hr><div class="line"><b class="grow">Total · USD</b><h2>${cash(o.refunded?0:o.payment.cents+(o.upgrade?.cents||0))}</h2></div>
    <p class="notice">${o.refunded?'Reversed. This order no longer earns referral credit.':o.reason?esc(o.reason)+' · no referral credit.':valid?'Qualified referral · reward progress updated.':'Source: '+esc(o.source)+' · simulated order only.'}</p>
    ${sponsor&&E.live(state,sponsor)?link('reward/'+sponsor,'View referrer progress '+icon('right'),'btn dark full'):''}
    ${!o.upgrade&&!o.refunded?link(next+'/'+o.id,'View optional upgrade','btn light full'):''}
    ${link('market','Discover more','btn text full')}</div></div>`;
}
function orders(seller=false) {
  return state.orders.length?state.orders.map(o=>`<div class="orderLine">
  <div class="grow">${link('receipt/'+o.id,'#'+o.id.slice(0,6)+' · '+product(o.items[0]).name+(o.items.length>1?' + '+(o.items.length-1):''),'bold')}
  <small>${esc(o.buyer)} · ${esc(o.source)}${o.via?' / '+esc(o.via.slice(0,6)):''}${o.reason?' · '+esc(o.reason):''}${o.review?' · Reward review':''}</small></div>
  <strong>${o.refunded?'Reversed':cash(o.payment.cents+(o.upgrade?.cents||0))}</strong>
  ${seller&&!o.refunded?btn('refund','Refund','text',o.id):link('receipt/'+o.id,'View →','text')}</div>`).join(''):empty('No orders yet','Run a test checkout to see orders here.',btn('demo','Try checkout'));
}
function seller(){
  const p=product(selected),live=state.orders.filter(o=>!o.refunded);

  return `<div class="line wrapline"><h1 class="grow">Seller lab</h1>${btn('demo','Try checkout '+icon('right'))}</div>
    <p>All sellers and buyers are simulated in this browser. No payments, emails or real submissions.</p>
    <div class="stats">${[['Orders',live.length],['Test sales',cash(live.reduce((n,o)=>n+o.payment.cents+(o.upgrade?.cents||0),0))],['Partner orders',live.filter(o=>o.source==='partner').length],['Qualified referrals',live.filter(o=>o.source==='reward'&&!o.reason&&state.links.some(l=>l.code===o.via&&E.live(state,l.order))).length]].map(([l,v])=>`<div class="box"><small>${l}</small><h2>${v}</h2></div>`).join('')}</div>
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
    <section class="box"><h2>Order ledger</h2><small>Refunding a test order also removes its referral credit.</small>${orders(true)}</section>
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
  if(top){$('content').focus({preventScroll:true});window.scrollTo(0,0);}
}
function begin(id,origin='market'){
  state.cart=[id];buyer='Alex';via='';key=E.id();source=origin;
  save();go('checkout');
}
function route(){
  const [path,params]=location.hash.slice(2).split('?');
  const [page,id]=path.split('/');
  view=page||'market';
  current=id||'';
  if(view==='buy'&&product(current)){begin(current,'direct');return;}
  const token=new URLSearchParams(params).get('via');
  if(view==='p'&&product(current)&&token){
    via=token;source='market';buyer=pending||'Alex';pending='';
    E.visit(state,via,current);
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
      case 'add':
      case 'buy':
        if(!state.cart.includes(v)) state.cart.push(v);
        save();go(action==='buy'?'checkout':'cart');return;
      case 'remove':
        state.cart=state.cart.filter(id=>id!==v);
        if(state.links.some(l=>l.code===via&&l.product===v)) via='';
        break;
      case 'unlink':via='';source='market';
        if(view==='p') {go('p/'+current);return;}
        break;
      case 'pay':{
        if(v!==key||!state.cart.length) return;
        const result=E.checkout(state,CATALOG,{key,buyer,items:state.cart,provider:method,via,source});
        key=E.id();buyer='Alex';via='';source='market';state.cart=[];
        save();go((result.source==='reward'?'receipt/':'offer/')+result.id);return;
      }
      case 'upgrade':
        E.upgrade(state,v,method);save();go('receipt/'+v);return;
      case 'join':
        E.addLink(state,'reward',o.items[0],v);break;
      case 'partner':go('partners/'+v);return;
      case 'sales':E.addLink(state,'partner',(product(current)||product(selected)).id,undefined,v);break;
      case 'copy':
        try{await navigator.clipboard.writeText(v);toast('Link copied');}
        catch{const field=b.parentNode.querySelector('input');field.focus();field.select();toast('Select Copy to copy the link');}
        return;
      case 'friend':
        pending='Friend '+(state.orders.length+1);
        go('p/'+o.items[0]+'?via='+E.progress(state,o).code);return;
      case 'milestone':{
        const {count,code}=E.progress(state,o);
        const target=count<E.goal.half?E.goal.half:E.goal.free;
        for(let i=count;i<target;i++){
          E.visit(state,code,o.items[0]);
          E.checkout(state,CATALOG,{key:E.id(),buyer:'Guest '+(state.orders.length+1),
            items:[o.items[0]],provider:method,via:code});
        }
        toast(target===E.goal.free?'Free upgrade unlocked':'Half price unlocked');
        break;
      }
      case 'refund':E.refund(state,v);toast('Demo order reversed');break;
      case 'reset':
        if(b.dataset.confirm!=='yes'){
          b.dataset.confirm='yes';b.textContent='Confirm: erase demo orders, links, votes and drafts';return;
        }
        state=E.fresh();filter='All';query='';via='';source='market';sort='Top';
        buyer='Alex';key=E.id();selected='cutroom';method='Stripe';pending='';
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
  if(t.id==='promote') go('partners/'+t.value);
  if(t.id==='sort'){sort=t.value;$('results').innerHTML=rows();}
  if(t.id==='buyer') buyer=t.value;
  if(t.name==='provider') method=t.value;
  if(t.id==='sku'){selected=t.value;render();}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='enroll'){
    e.preventDefault();
    const form=new FormData(e.target);
    const invite=new URLSearchParams(location.hash.split('?')[1]).get('invite')||'';
    const p=product(current)||product(selected);
    try{
      const a=E.enroll(state,form.get('alias'),invite,form.has('agree'));
      E.addLink(state,'partner',p.id,undefined,a.alias);
      save();go('partners/'+p.id);
      toast(a.alias+' enrolled · sales link created');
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
    state=JSON.parse(e.newValue);
    render();
  }
});
route();


function commissionLog(){
  const rows=state.orders.flatMap(o=>o.commissions.map(c=>({o,c})));
  return `<section class="box"><h2>Commission ledger</h2>
   <p class="tiny">First qualifying sale of the linked item only. No commission on visits, enrollment, self-purchases or upgrades. Refunds reverse both tiers. No payouts.</p>
   ${rows.map(({o,c})=>`<div class="orderLine"><div class="grow"><b>${esc(c.alias)} · Tier ${c.tier}</b><small>Order #${o.id.slice(0,6)} · ${c.rate}% · ${o.refunded?'Reversed':'Simulated'}</small></div><b>${o.refunded?'<s>'+cash(c.cents)+'</s>':cash(c.cents)}</b></div>`).join('')||'<small>No commissions yet.</small>'}
  </section>`;
}
function partners(){
  const p=product(current)||product(selected);
  const invite=new URLSearchParams(location.hash.split('?')[1]).get('invite')||'';
  const sponsor=state.partners.find(a=>a.invite===invite);
  const available=E.aliases.filter(alias=>!state.partners.some(a=>a.alias===alias));
  const sales=state.orders.filter(o=>!o.refunded).flatMap(o=>o.commissions);
  return `<div class="narrow"><h1>Affiliates</h1>
    <p>Try promoting ${p.name}. A first-time sale through your link earns a simulated ${E.rates.direct}%. Your optional sponsor gets ${E.rates.sponsor}% on that item. No fees, real payouts or earnings for signing anyone up.</p>
    ${invite&&!sponsor?empty('Invite unavailable','Use a link from this browser.',link('partners/'+p.id,'Join without a sponsor','btn light')):
       available.length?`<section class="box"><h2>${sponsor?'Invitation from '+esc(sponsor.alias):'Join the demo'}</h2>
       <form id="enroll"><label class="field">Fictional affiliate<select name="alias">${available.map(a=>'<option>'+a+'</option>').join('')}</select></label>
       ${sponsor?`<label class="agree"><input type="checkbox" name="agree" required> I accept ${esc(sponsor.alias)} as my sponsor. They may receive 5% of my qualifying sales.</label>`:''}
       <button class="btn primary full">Sign up as an affiliate</button>
       ${sponsor?link('partners/'+p.id,'Join independently instead','btn text'):''}</form></section>`:
       '<p class="notice">All sample affiliates are enrolled. Reset the demo in Seller lab to start over.</p>'}
    <label class="field">Promoted product<select id="promote">${CATALOG.map(x=>`<option value="${x.id}" ${p===x?'selected':''}>${x.name}</option>`).join('')}</select></label>
    ${[...state.partners].reverse().map(a=>{
      const l=state.links.find(x=>x.affiliate===a.alias&&x.product===p.id);
      const salesPath=l?'p/'+p.id+'?via='+l.code:'';
      const invitePath='partners/'+p.id+'?invite='+a.invite;
      const revenue=t=>cash(sales.filter(c=>c.alias===a.alias&&c.tier===t).reduce((sum,c)=>sum+c.cents,0));
      return `<section class="box">
       <div class="line"><h2 class="grow">${esc(a.alias)}</h2><small>${a.sponsor?'Sponsor: '+esc(a.sponsor):'Independent'}</small></div>
       <p class="notice">All demo products · Direct ${revenue(1)} · Tier 2 ${revenue(2)}</p>
       ${l?linkBox(absolute(salesPath),p.name+' · Sales link')+link(salesPath,'Test buyer checkout →','btn light full'):btn('sales','Generate sales link for '+p.name,'dark full',a.alias)}
       <hr>${linkBox(absolute(invitePath),'Optional tier 2 · Affiliate invite')}
       ${link(invitePath,'Test invite as a new affiliate →','btn text')}
       <small>Disclose any referral incentive before sharing.</small>
      </section>`;
    }).join('')}
    ${commissionLog()}</div>`;
}
