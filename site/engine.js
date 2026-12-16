// A simulation, not a payment backend. No live credentials or network access.
const Commerce = (() => {
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)),
    byte => byte.toString(16).padStart(2,'0')).join('');
  const fresh = () => ({leads:[], campaignEvents:[], campaignRules:{}, launches:{}, partners:[], votes:[],saved:[], orders:[], links:[], events:[], cart:[], drafts:[]});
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
    const old=s.links.find(l=>l.type===type && l.product===product && l.order===orderId && l.affiliate===affiliate);
    if(old) return old;
    const out={type,product,affiliate,order:orderId,code:id()};
    if(type==='reward'){
      out.qualifier=qualifier(s,product);
      campaignEvent(s,product,'Referral link created','Campaign uses '+(out.qualifier==='lead'?'verified demo signups':'completed demo purchases'),out.code);
    }
    s.links.push(out);
    note(s, type==='reward'?'Reward link created':'Partner link created',product+' / '+out.code.slice(0,6));
    return out;
  };
  function visit(s,code,product){
    const l=link(s,code,product);
    if(!l){
      campaignEvent(s,product,'Link not accepted','Unknown, inactive or wrong product',code);
      return false;
    }
    if(l.type==='reward') campaignEvent(s,product,'Link opened','Visit only; no lead or reward credit',code);
    note(s, 'Link opened',product+' / '+code.slice(0,6)+' · no credit on visit');
    return true;
  }
  function qualifier(s,product){
    return s.campaignRules[product] || (product==='sprout'?'lead':'sale');
  }
  const campaignEvent=(s,product,event,reason,code='')=>
    s.campaignEvents.unshift({product,event,reason,code,time:Date.now()});
  function leadReason(s,l,buyer,except){
    if(!l || l.type!=='reward' || l.qualifier!=='lead') return 'Inactive or incorrect signup link';
    if(live(s,l.order).buyer===buyer) return 'Self-referral';
    if(s.leads.some(x=>x.id!==except && x.product===l.product && x.buyer===buyer && ['pending','qualified'].includes(x.status))) return 'Duplicate signup';
    if(s.orders.some(o=>o.buyer===buyer && o.items.includes(l.product))) return 'Existing customer';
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
      s.links.some(l=>l.order && l.code===o.via && l.product===product && (l.qualifier||'sale')==='sale'));
    return [
      ...s.leads.filter(x=>x.product===product).map(x=>{
        if(x.status!=='blocked'&&!link(s,x.code,product)) return {...x,status:'blocked',reason:'Earning order reversed',kind:'lead'};
        return {...x,kind:'lead'};
      }),
      ...orders.map(o=>({id:o.id,buyer:o.buyer,kind:'sale',at:o.at,code:o.via,status:o.reason||o.refunded||!link(s,o.via,product)?'blocked':'qualified',
        reason:o.reason||(o.refunded?'Order refunded':!link(s,o.via,product)?'Earning order reversed':null)})),
    ].sort((a,b)=>b.at-a.at);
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
    sub.renewals.unshift({...capture,at:sub.nextAt});
    sub.nextAt=nextMonth(sub.nextAt,new Date(o.at).getUTCDate());
    note(s,'Subscription renewal simulated',orderId.slice(0,6)+' · no coupon or referral credit on renewals');
    return capture;
  }
  // The same demo user can buy again. Only the first captured purchase per
  // user/product is eligible. Refunds remove credit, not the audit history.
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
    const saleReferral=l?.type==='reward' && (l.qualifier||'sale')==='sale';
    if(l?.type==='reward'&&!saleReferral) why='Campaign requires a verified signup, not a purchase';
    if(saleReferral){
      if(live(s,l.order).buyer===buyer) why='Self-referral';
      else if(s.orders.some(o=>o.buyer===buyer && o.items.includes(l.product))) why='Repeat customer';
      else if(s.leads.some(x=>x.product===l.product && x.buyer===buyer && x.status==='qualified' &&
        link(s,x.code,x.product))) why='Already credited as a signup';
    }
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
    if(saleReferral) order.campaign={product:l.product};
    if(pricing.plan) order.subscription={product:pricing.plan,nextAt:nextMonth(now),cents:pricing.installment,renewals:[]};
    s.orders.unshift(order);
    note(s,'Order captured',order.id.slice(0,6)+' · '+buyer+' · '+(why||order.source));
    for(const c of commissions) note(s,'T'+c.tier+' commission simulated',c.alias+' · '+order.id.slice(0,6)+' · $'+(c.cents/100).toFixed(2));
    if(saleReferral){
      campaignEvent(s,l.product,why?'Purchase blocked for credit':'Purchase verified',
        buyer+' · '+(why||'Qualified unique purchase'),l.code);
      if(!why) note(s,'Referral verified',buyer+' → '+l.order.slice(0,6));
    }
    return order;
  }
  function progress(s,order) {
    const link=s.links.find(l=>l.order===order.id);
    const code=link?.code, kind=link?(link.qualifier||'sale'):qualifier(s,order.items[0]);
    const qualified=code&&!order.refunded?
      kind==='lead'?s.leads.filter(x=>x.code===code && x.status==='qualified'):
        s.orders.filter(o=>o.via===code&&!o.reason&&!o.refunded):[];
    const count=new Set(qualified.map(x=>x.buyer)).size;
    const price=count>=goal.free?0:count>=goal.half?goal.price/2:goal.price;
    return {count,price,code,kind};
  }
  function upgrade(s,orderId,provider) {
    const o=live(s,orderId);
    if(!o||!methods.includes(provider)) throw Error('No eligible order');
    if(o.upgrade) return o.upgrade;
    const {price}=progress(s,o);
    o.upgrade=gateways[provider].capture(price);
    note(s,price?'Upgrade purchased':'Upgrade unlocked',o.id.slice(0,6)+' · '+(price/100).toFixed(2));
    return o.upgrade;
  }
  function refund(s,orderId) {
    const o=live(s,orderId);
    if(!o) return;
    if(o.subscription) cancel(s,orderId);
    o.refunded=true;
    const ownerLink=s.links.find(l=>l.order===orderId);
    if(ownerLink) campaignEvent(s,ownerLink.product,'Link revoked','Earning order refunded',ownerLink.code);
    for(const c of o.commissions) note(s,'T'+c.tier+' commission reversed',c.alias+' · '+orderId.slice(0,6));
    note(s,'Order reversed',orderId.slice(0,6)+' · includes any upgrade');
    if(o.via && !o.reason) {
      const ref=s.links.find(l=>l.code===o.via);
      if(ref?.type==='reward'){
        campaignEvent(s,ref.product,'Purchase reversed','Refund withdrew reward credit',ref.code);
        const parent=live(s,ref.order);
        if(parent?.upgrade && progress(s,parent).price>parent.upgrade.cents){
          parent.review=true;
          note(s,'Reward needs review',parent.id.slice(0,6)+' · no automatic rebill');
        }
      }
    }
  }
  return {id,fresh,hydrate,quote,cancel,renew,qualifier,signup,verify,leadRows,campaignEvent,methods,aliases,enroll,rates,goal,live,link,addLink,visit,checkout,progress,upgrade,refund,note};
})();
if(typeof module!=='undefined') module.exports=Commerce;
