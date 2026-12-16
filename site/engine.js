// A simulation, not a payment backend. No live credentials or network access.
const Commerce = (() => {
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)),
    byte => byte.toString(16).padStart(2,'0')).join('');
  const fresh = () => ({feeRate:500,feeCaptures:[],feeReturns:[],leads:[], campaignEvents:[], referralModes:{}, demoVisits:[], launches:{}, partners:[], votes:[],saved:[], orders:[], links:[], events:[], cart:[], drafts:[]});
  const hydrate = data => ({...fresh(), ...(data||{})});
  const methods = ['Stripe', 'PayPal'];
  const gateways = Object.fromEntries(methods.map(name => [name, {
    capture(amount) {
      if (!Number.isSafeInteger(amount) || amount < 0) throw Error('Invalid demo amount');
      return {provider:name, cents:amount, transaction:id(), mode:'simulated'};
    }
  }]));
  const FIRST='FIRST20';
  const goal = {half:5, free:10, price:2000};
  const note = (s, event, detail) => s.events.unshift({event,detail,time:Date.now()});
  const live = (s, orderId) => s.orders.find(o=>o.id===orderId && !o.refunded);
  const link = (s, code, product) => s.links.find(l=>l.code===code && l.product===product &&
    (!l.order || live(s,l.order)));
  const isEmailReward=l=>l?.type==='reward' && l.qualifier==='lead';
  const mode=(s,product)=>s.referralModes[product]==='hybrid'?'hybrid':'email';
  const aliases=['Sam','Jo','Rae','Kim','Alex'];
  const rates={direct:20,sponsor:5};
  function enroll(s,alias,invite='',consent=false){
    if(!aliases.includes(alias)||s.partners.some(a=>a.alias===alias)) throw Error('Choose a new demo alias');
    const parent=s.partners.find(a=>a.invite===invite);
    if(invite&&(!parent||!consent)) throw Error('Sponsor not verified or not authorized');
    // Immutable sponsor relationship. A sponsor must already exist, so cycles are impossible.
    const a={alias,invite:id(),sponsor:parent?.alias};
    s.partners.push(a);
    note(s,'Affiliate enrolled',alias+' · no commission for signup');
    return a;
  }
  const addLink = (s, type, product, orderId, affiliate) => {
    if(type==='partner' && !s.partners.some(a=>a.alias===affiliate)) throw Error('Enroll a demo affiliate first');
    if(!['partner','reward'].includes(type)) throw Error('Invalid link type');
    if(type==='reward' && !live(s,orderId)?.items.includes(product)) throw Error('No eligible purchase');
    const old=s.links.find(l=>l.type===type && l.product===product && l.order===orderId && l.affiliate===affiliate &&
      (type!=='reward'||isEmailReward(l)));
    if(old) return old;
    const out={type,product,affiliate,order:orderId,code:id()};
    if(type==='reward'){
      out.qualifier='lead';
      out.mode=mode(s,product);
      campaignEvent(s,product,'Referral link created',out.mode==='hybrid'?
        'Hybrid demo: verified email signup points plus capped, identified visitor points':'Counts verified unique email signups only',out.code);
    }
    s.links.push(out);
    note(s, type==='reward'?'Reward link created':'Partner link created',product+' / '+out.code.slice(0,6));
    return out;
  };
  function visit(s,code,product,buyer=''){
    const l=link(s,code,product);
    if(!l){
      campaignEvent(s,product,'Link not accepted','Unknown, inactive or wrong product',code);
      return false;
    }
    if(l.type==='reward'){
      const reason=!isEmailReward(l)?'Retired purchase-based link; new email link required':
        l.mode!=='hybrid'?'Visit tracked for analytics only':
        !aliases.includes(buyer)&&!/^Friend [a-f0-9]{8}$/.test(buyer)?'Unidentified visit · analytics only':
        buyer===live(s,l.order).buyer?'Self-visit · no points':
        s.leads.some(x=>x.product===product&&x.buyer===buyer&&x.status==='qualified'&&link(s,x.code,product))?'Already verified · no extra visit point':
        s.demoVisits.some(x=>x.product===product&&x.buyer===buyer&&link(s,x.code,product))?'Duplicate visitor · no extra point':'New identified demo visitor';
      if(reason==='New identified demo visitor') s.demoVisits.push({product,code,buyer,time:Date.now()});
      campaignEvent(s,product,'Link opened',reason,code);
    }
    note(s, 'Link opened',product+' / '+code.slice(0,6)+' · no credit on visit');
    return true;
  }
  const campaignEvent=(s,product,event,reason,code='')=>
    s.campaignEvents.unshift({product,event,reason,code,time:Date.now()});
  function leadReason(s,l,buyer,except){
    if(!isEmailReward(l)) return l?.type==='reward'?'Retired purchase-based link; use the new email signup link':'Inactive or incorrect signup link';
    if(live(s,l.order).buyer===buyer) return 'Self-referral';
    if(s.leads.some(x=>x.id!==except && x.product===l.product && x.buyer===buyer && ['pending','qualified'].includes(x.status))) return 'Duplicate signup';
    return null;
  }
  function signup(s,{code,product,buyer}){
    if(!buyer) throw Error('Missing demo identity');
    const l=link(s,code,product), reason=leadReason(s,l,buyer);
    const entry={id:id(),product,code,buyer,reason,status:reason?'blocked':'pending',at:Date.now()};
    s.leads.unshift(entry);
    campaignEvent(s,product,reason?'Signup blocked':'Verification pending',buyer+' · '+(reason||'No credit until verified'),code);
    return entry;
  }
  function verify(s,leadId,passed=true){
    const x=s.leads.find(l=>l.id===leadId);
    if(!x || x.status!=='pending') return x;
    const l=link(s,x.code,x.product);
    x.reason=passed?leadReason(s,l,x.buyer,x.id):'Verification failed';
    x.status=x.reason?'blocked':'qualified';
    x.verifiedAt=Date.now();
    campaignEvent(s,x.product,x.status==='blocked'?'Signup blocked':'Signup verified',x.buyer+' · '+(x.reason||'Qualified unique lead'),x.code);
    return x;
  }
  function leadRows(s,product){
    const orders=s.orders.filter(o=>o.campaign?.product===product ||
      (!o.reason?.startsWith('Retired purchase-based link') &&
        s.links.some(l=>l.order && l.code===o.via && l.product===product && !isEmailReward(l))));
    return [
      ...s.leads.filter(x=>x.product===product).map(x=>{
        if(x.status!=='blocked'&&!link(s,x.code,product)) return {...x,status:'blocked',reason:'Earning order reversed',kind:'lead'};
        return {...x,kind:'lead'};
      }),
      ...orders.map(o=>({id:o.id,buyer:o.buyer,kind:'legacy',at:o.at,code:o.via,status:'archived',
        reason:o.reason||(o.refunded?'Order refunded':!link(s,o.via,product)?'Earning order reversed':null)})),
    ].sort((a,b)=>b.at-a.at);
  }
  // Rounded half up, in whole cents. BigInt keeps the intermediate product exact.
  const scale=(amount,n,d)=>Number((BigInt(amount)*BigInt(n)*2n+BigInt(d))/(2n*BigInt(d)));
  function setFeeRate(s,bps){
    if(!Number.isSafeInteger(bps)||bps<0||bps>2500) throw Error('Use a rate from 0.00% to 25.00%');
    s.feeRate=bps;
    note(s,'Demo platform fee rate changed',(bps/100).toFixed(2)+'% · future captures only');
  }
  function recordCapture(s,order,payment,kind,at=Date.now()){
    const old=s.feeCaptures.find(x=>x.id===payment.transaction);
    if(old) return old;
    const row={id:payment.transaction,orderId:order.id,kind,provider:payment.provider,
      currency:'USD',cents:payment.cents,rateBps:s.feeRate,feeCents:scale(payment.cents,s.feeRate,10000),at};
    s.feeCaptures.unshift(row);
    payment.platformFeeTracked=true;
    return row;
  }
  function captureBalance(s,capture) {
    const returns=s.feeReturns.filter(x=>x.captureId===capture.id);
    const returned=returns.reduce((n,x)=>n+x.cents,0);
    const feeReturned=returns.reduce((n,x)=>n+x.feeCents,0);
    return {...capture,returns,returned,feeReturned,
      net:capture.cents-returned,feeNet:capture.feeCents-feeReturned,
      sellerNet:capture.cents-returned-capture.feeCents+feeReturned};
  }
  function recordReturn(s,capture,{key,cents,now}){
    const old=s.feeReturns.find(x=>x.id===key);
    if(old){
      if(old.captureId!==capture.id||old.cents!==cents) throw Error('Refund key was reused with different details');
      return old;
    }
    const d=captureBalance(s,capture);
    if(!Number.isSafeInteger(cents)||cents<=0||cents>d.net) throw Error('Refund exceeds the remaining captured amount');
    const total=d.returned+cents;
    // Recompute the amount due across all refunds, not each partial in isolation.
    const feeCents=scale(capture.feeCents,total,capture.cents)-d.feeReturned;
    const row={id:key,captureId:capture.id,cents,feeCents,at:now};
    s.feeReturns.unshift(row);
    note(s,'Demo payment refund',capture.id.slice(0,6)+' · '+(cents/100).toFixed(2)+' USD');
    return row;
  }
  function partialRefund(s,captureId,{key,cents,now=Date.now()}){
    const capture=s.feeCaptures.find(x=>x.id===captureId);
    if(!capture||typeof key!=='string'||!key||key.startsWith('full:')) throw Error('Invalid refund request');
    const old=s.feeReturns.find(x=>x.id===key);
    if(old) return recordReturn(s,capture,{key,cents,now});
    const o=s.orders.find(x=>x.id===capture.orderId);
    if(!o||o.refunded) throw Error('No active original order');
    if(capture.kind==='checkout'&&o.commissions.length) throw Error('Use full order refund to reverse affiliate commission');
    if(cents>=captureBalance(s,capture).net) throw Error(capture.kind==='renewal'?
      'Full renewal refunds are not modeled; partial refunds must leave a positive balance':
      'Partial refund must leave a positive balance; use the full order refund instead');
    return recordReturn(s,capture,{key,cents,now});
  }
  function refundCharge(s,payment,now){
    const capture=s.feeCaptures.find(x=>x.id===payment?.transaction);
    if(!capture) return;
    const remaining=captureBalance(s,capture).net;
    if(remaining>0) recordReturn(s,capture,{key:'full:'+capture.id,cents:remaining,now});
  }
  function orderCharges(o){
    return [{payment:o.payment,kind:'checkout'},...(o.upgrade?[{payment:o.upgrade,kind:'upgrade'}]:[]),
      ...(o.subscription?.renewals||[]).map(payment=>({payment,kind:'renewal'}))];
  }
  function orderNet(s,o,{renewals=false}={}){
    return orderCharges(o).filter(x=>renewals||x.kind!=='renewal').reduce((sum,x)=>{
      const capture=s.feeCaptures.find(c=>c.id===x.payment.transaction);
      return sum+(capture?captureBalance(s,capture).net:o.refunded&&x.kind!=='renewal'?0:x.payment.cents);
    },0);
  }
  function feeLedger(s){
    const rows=s.feeCaptures.map(c=>captureBalance(s,c));
    const expected=s.orders.flatMap(o=>orderCharges(o).map(x=>({...x,orderId:o.id,refunded:!!o.refunded&&x.kind!=='renewal'})));
    const totals={cents:0,returned:0,feeCents:0,feeReturned:0,feeNet:0,net:0,sellerNet:0};
    const missing=expected.filter(x=>!s.feeCaptures.some(c=>c.id===x.payment.transaction));
    const unmatched=missing.filter(x=>!x.payment.platformFeeTracked).length;
    let discrepancies=missing.length-unmatched;
    for(const c of rows){
      for(const k of Object.keys(totals)) totals[k]+=c[k];
      const e=expected.find(x=>x.payment.transaction===c.id);
      if(!e||e.orderId!==c.orderId||e.kind!==c.kind||e.payment.provider!==c.provider||
        e.payment.cents!==c.cents||c.net<0||c.feeNet<0||c.sellerNet<0||
        c.feeCents!==scale(c.cents,c.rateBps,10000)||
        c.feeReturned!==(c.cents?scale(c.feeCents,c.returned,c.cents):0)||
        e.refunded&&c.net!==0) discrepancies++;
    }
    discrepancies+=s.feeReturns.filter(x=>!s.feeCaptures.some(c=>c.id===x.captureId)).length;
    discrepancies+=rows.length-new Set(rows.map(x=>x.id)).size;
    discrepancies+=s.feeReturns.length-new Set(s.feeReturns.map(x=>x.id)).size;
    return {rows,totals,unmatched,discrepancies};
  }
  function quote(s,products,{monthly=false,coupon='',now=Date.now()}={}){
    const item=products.find(p=>p.plan),code=coupon.trim().toUpperCase();
    const installment=monthly?item?.plan?.cents||0:0;
    const subtotal=products.reduce((sum,p)=>sum+(item===p&&monthly?installment:100*p.price),0);
    let reason='';
    if(code==='EXPIRED20'||(code===FIRST&&s.launches[item?.id]!=null&&now>=s.launches[item.id])) reason='Coupon expired';
    else if(code!==FIRST&&code) reason='Coupon not recognized';
    else if(code&&!item) reason='Coupon only applies to Cutroom';
    const discount=code===FIRST&&!reason?Math.round((monthly?installment:item.price*100)*.2):0;
    return {subtotal,discount,installment,code,reason,total:subtotal-discount,plan:monthly&&item?item.id:null};
  }
  function nextMonth(at,anchor){
    const d=new Date(at),day=anchor||d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth()+1);
    const max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
    d.setUTCDate(Math.min(day,max));
    return d.getTime();
  }
  function cancel(s,orderId,now=Date.now()){
    const o=live(s,orderId);
    if(!o?.subscription) throw Error('No active demo subscription');
    if(!o.subscription.cancelledAt){
      o.subscription.cancelledAt=now;
      note(s,'Subscription canceled',orderId.slice(0,6)+' · no future renewals');
    }
    return o.subscription;
  }
  function renew(s,orderId,now){
    const o=live(s,orderId), sub=o?.subscription;
    if(!sub || sub.cancelledAt) throw Error('Subscription not active');
    if(!Number.isFinite(now)|| now<sub.nextAt) throw Error('Billing date not reached');
    const capture=gateways[o.payment.provider].capture(sub.cents);
    const billingAt=sub.nextAt;
    recordCapture(s,o,capture,'renewal',billingAt);
    sub.renewals.unshift({...capture,at:billingAt});
    sub.nextAt=nextMonth(billingAt,new Date(o.at).getUTCDate());
    note(s,'Subscription renewal simulated',orderId.slice(0,6)+' · no coupon or referral credit on renewals');
    return capture;
  }
  // Purchases may earn affiliate commission, but never Viral Upsell reward credit.
  function checkout(s, catalog, {key, buyer, items, provider, via, source='market', monthly=false, coupon='', now=Date.now()}) {
    const prior=s.orders.find(o=>o.key===key);
    if(prior) return prior;
    const products=items.map(p=>catalog.find(x=>x.id===p));
    if(!key || !buyer || !products.length || products.some(p=>!p) ||
       new Set(items).size!==items.length || !methods.includes(provider)) throw Error('Invalid checkout');
    const pricing=quote(s,products,{monthly,coupon,now});
    if(pricing.reason) throw Error(pricing.reason+' · remove or replace it');
    if(monthly&&!pricing.plan) throw Error('No monthly plan in cart');
    const payment=gateways[provider].capture(pricing.total);
    const l=s.links.find(x=>x.code===via && items.includes(x.product) && link(s,via,x.product));
    let why=via&&!l?'Unrecognized or inactive link':null;
    if(l?.type==='reward') why=isEmailReward(l)?
      'Only a verified email signup earns Viral Upsell credit; no purchase is needed':
      'Retired purchase-based link; use the new email signup link';
    const commissions=[];
    if(l?.type==='partner'){
      const affiliate=s.partners.find(a=>a.alias===l.affiliate);
      if(!affiliate) why='Inactive affiliate';
      else if([affiliate.alias,affiliate.sponsor].includes(buyer)) why='Self-referral';
      else if(s.orders.some(o=>o.buyer===buyer && o.items.includes(l.product))) why='Repeat customer';
      else {
        // Only the linked product, not the whole basket, subsequent upgrades or signups.
        const sku=products.find(p=>p.id===l.product);
        const base=(pricing.plan===sku.id?pricing.installment:sku.price*100) -
          (sku.plan?pricing.discount:0);
        const add=(alias,tier,rate)=>commissions.push({alias,tier,rate,cents:Math.round(base*rate/100)});
        add(affiliate.alias,1,rates.direct);
        if(affiliate.sponsor) add(affiliate.sponsor,2,rates.sponsor);
      }
    }
    const order={commissions,pricing,key,id:id(),buyer,items:items.slice(),payment,source:l?l.type:source,
      via:l?.code,reason:why,at:now};
    if(pricing.plan) order.subscription={product:pricing.plan,nextAt:nextMonth(now),cents:pricing.installment,renewals:[]};
    s.orders.unshift(order);
    recordCapture(s,order,payment,'checkout',now);
    note(s,'Order captured',order.id.slice(0,6)+' · '+buyer+' · '+(why||order.source));
    for(const c of commissions) note(s,'T'+c.tier+' commission simulated',c.alias+' · '+order.id.slice(0,6)+' · $'+(c.cents/100).toFixed(2));
    return order;
  }
  const rewardPrice=count=>count>=goal.free?0:count>=goal.half?goal.price/2:goal.price;
  function legacyCount(s,order){
    const codes=s.links.filter(l=>l.order===order.id&&!isEmailReward(l)).map(l=>l.code);
    return new Set(s.orders.filter(o=>codes.includes(o.via) && !o.reason && !o.refunded).map(o=>o.buyer)).size;
  }
  function progress(s,order) {
    const active=s.links.find(l=>l.order===order.id&&isEmailReward(l)), code=active?.code;
    const hybrid=active?active.mode==='hybrid':mode(s,order.items[0])==='hybrid';
    const old=s.links.some(l=>l.order===order.id&&!isEmailReward(l));
    const qualified=code&&!order.refunded?s.leads.filter(x=>x.code===code && x.status==='qualified'):[];
    const count=new Set(qualified.map(x=>x.buyer)).size;
    const visitors=code&&hybrid&&!order.refunded?s.demoVisits.filter(x=>x.code===code&&
      !s.leads.some(y=>y.product===x.product&&y.buyer===x.buyer&&y.status==='qualified'&&link(s,y.code,y.product))):[];
    const visitPoints=Math.min(10,new Set(visitors.map(x=>x.buyer)).size),points=10*count+visitPoints;
    const price=hybrid?(count>=goal.free?0:count>0&&points>=50?goal.price/2:goal.price):rewardPrice(count);
    return {count,price,code,hybrid,points,visitPoints,legacy:old,archived:old?legacyCount(s,order):0};
  }
  function upgrade(s,orderId,provider) {
    const o=live(s,orderId);
    if(!o||!methods.includes(provider)) throw Error('No eligible order');
    if(o.upgrade) return o.upgrade;
    const {price}=progress(s,o);
    o.upgrade={...gateways[provider].capture(price),rewardBasis:'verified_email'};
    recordCapture(s,o,o.upgrade,'upgrade');
    note(s,price?'Upgrade purchased':'Upgrade unlocked',o.id.slice(0,6)+' · '+(price/100).toFixed(2));
    return o.upgrade;
  }
  function refund(s,orderId) {
    const o=live(s,orderId);
    if(!o) return;
    if(o.subscription) cancel(s,orderId);
    const now=Date.now();
    refundCharge(s,o.payment,now);
    refundCharge(s,o.upgrade,now);
    o.refunded=true;
    for(const l of s.links.filter(l=>l.order===orderId)) campaignEvent(s,l.product,'Link revoked','Earning order refunded',l.code);
    for(const c of o.commissions) note(s,'T'+c.tier+' commission reversed',c.alias+' · '+orderId.slice(0,6));
    note(s,'Order reversed',orderId.slice(0,6)+' · includes any upgrade');
    if(o.via && !o.reason) {
      const ref=s.links.find(l=>l.code===o.via);
      if(ref?.type==='reward'){
        campaignEvent(s,ref.product,'Archived purchase reversed','Historical record only; no email signup credit',ref.code);
        const parent=live(s,ref.order);
        if(parent?.upgrade && !parent.upgrade.rewardBasis && rewardPrice(legacyCount(s,parent))>parent.upgrade.cents){
          parent.review=true;
          note(s,'Reward needs review',parent.id.slice(0,6)+' · no automatic rebill');
        }
      }
    }
  }
  return {id,fresh,hydrate,quote,setFeeRate,partialRefund,feeLedger,orderNet,cancel,renew,isEmailReward,mode,signup,verify,leadRows,campaignEvent,methods,aliases,enroll,rates,goal,live,link,addLink,visit,checkout,progress,upgrade,refund,note};
})();
if(typeof module!=='undefined') module.exports=Commerce;
