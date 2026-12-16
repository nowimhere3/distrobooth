// A simulation, not a payment backend. No live credentials or network access.
const Commerce = (() => {
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)),
    byte => byte.toString(16).padStart(2,'0')).join('');
  const fresh = () => ({partners:[], votes:[],saved:[], orders:[], links:[], events:[], cart:[], drafts:[]});
  const methods = ['Stripe', 'PayPal'];
  const gateways = Object.fromEntries(methods.map(name => [name, {
    capture(amount) {
      if (!Number.isSafeInteger(amount) || amount < 0) throw Error('Invalid demo amount');
      return {provider:name, cents:amount, transaction:id(), mode:'simulated'};
    }
  }]));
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
    s.links.push(out);
    note(s, type==='reward'?'Reward link created':'Partner link created',product+' / '+out.code.slice(0,6));
    return out;
  };
  function visit(s,code,product){
    const l=link(s,code,product);
    if(!l) return false;
    note(s, 'Link opened',product+' / '+code.slice(0,6)+' · no credit on visit');
    return true;
  }
  // The same demo user can buy again. Only the first captured purchase per
  // user/product is eligible. Refunds remove credit, not the audit history.
  function checkout(s, catalog, {key, buyer, items, provider, via, source='market'}) {
    const prior=s.orders.find(o=>o.key===key);
    if(prior) return prior;
    const products=items.map(p=>catalog.find(x=>x.id===p));
    if(!key || !buyer || !products.length || products.some(p=>!p) ||
       new Set(items).size!==items.length || !methods.includes(provider)) throw Error('Invalid checkout');
    const payment=gateways[provider].capture(products.reduce((n,p)=>n+100*p.price,0));
    const l=s.links.find(x=>x.code===via && items.includes(x.product) && link(s,via,x.product));
    let why=via&&!l?'Unrecognized or inactive link':null;
    if(l?.type==='reward'){
      if(live(s,l.order).buyer===buyer) why='Self-referral';
      else if(s.orders.some(o=>o.buyer===buyer && o.items.includes(l.product))) why='Repeat customer';
    }
    const commissions=[];
    if(l?.type==='partner'){
      const affiliate=s.partners.find(a=>a.alias===l.affiliate);
      if(!affiliate) why='Inactive affiliate';
      else if([affiliate.alias,affiliate.sponsor].includes(buyer)) why='Self-referral';
      else if(s.orders.some(o=>o.buyer===buyer && o.items.includes(l.product))) why='Repeat customer';
      else {
        // Only the linked product, not the whole basket, subsequent upgrades or signups.
        const base=products.find(p=>p.id===l.product).price*100;
        const add=(alias,tier,rate)=>commissions.push({alias,tier,rate,cents:Math.round(base*rate/100)});
        add(affiliate.alias,1,rates.direct);
        if(affiliate.sponsor) add(affiliate.sponsor,2,rates.sponsor);
      }
    }
    const order={commissions,key,id:id(),buyer,items:items.slice(),payment,source:l?l.type:source,
      via:l?.code,reason:why,at:Date.now()};
    s.orders.unshift(order);
    note(s,'Order captured',order.id.slice(0,6)+' · '+buyer+' · '+(why||order.source));
    for(const c of commissions) note(s,'T'+c.tier+' commission simulated',c.alias+' · '+order.id.slice(0,6)+' · $'+(c.cents/100).toFixed(2));
    if(l?.type==='reward'&&!why) note(s,'Referral verified',buyer+' → '+l.order.slice(0,6));
    return order;
  }
  function progress(s,order) {
    const code=s.links.find(l=>l.order===order.id)?.code;
    const qualified=code&&!order.refunded?s.orders.filter(o=>o.via===code&&!o.reason&&!o.refunded):[];
    const count=new Set(qualified.map(o=>o.buyer)).size;
    const price=count>=goal.free?0:count>=goal.half?goal.price/2:goal.price;
    return {count,price,code};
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
    o.refunded=true;
    for(const c of o.commissions) note(s,'T'+c.tier+' commission reversed',c.alias+' · '+orderId.slice(0,6));
    note(s,'Order reversed',orderId.slice(0,6)+' · includes any upgrade');
    if(o.via && !o.reason) {
      const ref=s.links.find(l=>l.code===o.via);
      if(ref?.type==='reward'){
        const parent=live(s,ref.order);
        if(parent?.upgrade && progress(s,parent).price>parent.upgrade.cents){
          parent.review=true;
          note(s,'Reward needs review',parent.id.slice(0,6)+' · no automatic rebill');
        }
      }
    }
  }
  return {id,fresh,methods,aliases,enroll,rates,goal,live,link,addLink,visit,checkout,progress,upgrade,refund,note};
})();
if(typeof module!=='undefined') module.exports=Commerce;
