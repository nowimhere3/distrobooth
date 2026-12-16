const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const CATALOG=[{id:'sprout',price:35},{id:'cutroom',price:39,plan:{cents:1500}}];
const buy=(s,options={})=>E.checkout(s,CATALOG,{key:E.id(),buyer:'Alex',provider:'Stripe',items:['sprout'],...options});
test('saved orders and legacy referral history survive, but old and new purchases never count',()=>{
  const receipt={id:'o',items:['sprout'],buyer:'Alex',commissions:[],payment:{cents:3500}};
  const captured={id:'historic',via:'prior',source:'reward',items:['sprout'],buyer:'Sam',commissions:[],payment:{cents:3500}};
  const old={orders:[captured,receipt],links:[{code:'prior',order:'o',product:'sprout',type:'reward'}],votes:['cutroom']};
  const s=E.hydrate(JSON.parse(JSON.stringify(old)));
  const current=s.orders.find(x=>x.id==='o');
  assert.deepEqual(s.votes,['cutroom']);assert.deepEqual(s.leads,[]);
  assert.equal(E.progress(s,current).legacy,true);
  assert.equal(E.progress(s,current).archived,1);
  assert.equal(E.progress(s,current).count,0);
  assert.equal(E.progress(s,current).code,undefined);
  assert.match(buy(s,{via:'prior',buyer:'Kim'}).reason,/retired/i);
  assert.equal(E.signup(s,{code:'prior',product:'sprout',buyer:'Jo'}).status,'blocked');
  const l=E.addLink(s,'reward','sprout','o');
  assert.notEqual(l.code,'prior');assert.equal(E.progress(s,current).code,l.code);
  assert.match(buy(s,{via:l.code,buyer:'Sam'}).reason,/verified email signup/);
  assert.equal(E.progress(s,current).count,0);
  assert.equal(E.leadRows(s,'sprout').filter(x=>x.status==='archived').length,1);
});
test('signup campaign records visit, pending, verified, self, repeat and failed verification separately',()=>{
  const s=E.fresh(),o=buy(s), l=E.addLink(s,'reward','sprout',o.id);
  E.visit(s,l.code,'sprout');
  assert.equal(E.leadRows(s,'sprout').length,0);
  const signup=buyer=>E.signup(s,{product:'sprout',code:l.code,buyer});
  const lead=signup('Sam');
  assert.equal(lead.status,'pending');
  assert.equal(E.progress(s,o).count,0);
  assert.equal(signup('Sam').reason,'Duplicate signup');
  assert.equal(signup('Alex').reason,'Self-referral');
  E.verify(s,lead.id,true);
  E.verify(s,lead.id,true); // idempotent
  assert.equal(E.progress(s,o).count,1);
  assert.equal(E.verify(s,signup('Jo').id,false).reason,'Verification failed');
  assert.equal(buy(s,{via:l.code,buyer:'Kim'}).commissions.length,0);
  assert.equal(E.progress(s,o).count,1);
  assert.equal(E.leadRows(s,'sprout').filter(x=>x.status==='blocked').length,3);
  assert.equal(s.campaignEvents.filter(x=>x.event==='Signup verified').length,1);
  E.refund(s,o.id);
  assert.equal(E.progress(s,o).count,0);
  assert.ok(E.leadRows(s,'sprout').every(x=>x.status==='blocked'));
});
test('all new campaigns ignore legacy sale settings and credit unique verified emails across links',()=>{
  const s=E.hydrate({campaignRules:{sprout:'sale',cutroom:'sale'}});
  const a=buy(s),b=buy(s,{buyer:'Rae'}),c=buy(s,{items:['cutroom'],buyer:'Rae'});
  const l=E.addLink(s,'reward','sprout',a.id), l2=E.addLink(s,'reward','sprout',b.id),lc=E.addLink(s,'reward','cutroom',c.id);
  assert.ok([l,l2,lc].every(E.isEmailReward));
  E.verify(s,E.signup(s,{product:'sprout',code:l.code,buyer:'Sam'}).id);
  assert.equal(E.signup(s,{product:'sprout',code:l2.code,buyer:'Sam'}).reason,'Duplicate signup');
  assert.equal(E.progress(s,a).count,1);
  assert.equal(E.progress(s,b).count,0);
  assert.equal(E.progress(s,c).count,0);
});
test('coupon affects first billing only, with correct monthly schedule, repeat renewal rejection and cancellation',()=>{
  const s=E.fresh();
  const now=Date.UTC(2026,0,31,12);
  const q=E.quote(s,[CATALOG[1]],{coupon:'FIRST20',monthly:true,now});
  const acknowledgedTerms=E.monthlyTerms(s,[CATALOG[1]],q,now).token;
  const o=buy(s,{items:['cutroom'],coupon:'FIRST20',monthly:true,now,acknowledgedTerms});
  assert.equal(o.payment.cents,1200);
  assert.equal(o.pricing.discount,300);
  const d=o.subscription.nextAt;
  assert.equal(new Date(d).toISOString(),'2026-02-28T12:00:00.000Z');
  assert.equal(E.renew(s,o.id,d).cents,1500);
  assert.equal(new Date(o.subscription.nextAt).toISOString(),'2026-03-31T12:00:00.000Z');
  assert.throws(()=>E.renew(s,o.id,d),/date not reached/);
  E.cancel(s,o.id,d);
  assert.throws(()=>E.renew(s,o.id,o.subscription.nextAt),/not active/);
  assert.equal(o.subscription.renewals.length,1);
});
test('unknown codes and true cutoff block checkout; affiliate rates use discounted eligible item only',()=>{
  const s=E.fresh(),p=E.enroll(s,'Sam'),a=E.enroll(s,'Jo',p.invite,true);
  const {code}=E.addLink(s,'partner','cutroom',undefined,a.alias);
  const now=Date.UTC(2026,0,1);
  s.launches.cutroom=now;
  const options={items:['cutroom','sprout'],via:code};
  assert.throws(()=>buy(s,{...options,coupon:'INVALID'}),/not recognized/);
  assert.throws(()=>buy(s,{...options,coupon:'EXPIRED20'}),/expired/);
  assert.throws(()=>buy(s,{...options,coupon:'FIRST20',now}),/expired/);
  const o=buy(s,{...options,coupon:'FIRST20',now:now-1});
  assert.equal(o.payment.cents,6620);
  assert.deepEqual(o.commissions.map(x=>x.cents),[624,156]);
});
test('optional hybrid credits identified unique views only, capped at ten; free requires ten verified emails',()=>{
  const s=E.fresh();
  s.referralModes.sprout='hybrid';
  const o=buy(s),l=E.addLink(s,'reward','sprout',o.id);
  assert.equal(l.mode,'hybrid');
  E.visit(s,l.code,'sprout'); // anonymous
  E.visit(s,l.code,'sprout','Alex'); // buyer who owns the referral link
  E.visit(s,l.code,'sprout','Email not accepted'); // unverified identity
  assert.equal(E.progress(s,o).points,0);
  const visit=i=>E.visit(s,l.code,'sprout','Friend '+i.toString(16).padStart(8,'0'));
  for(let i=0;i<20;i++){ visit(i); visit(i); }
  assert.equal(s.demoVisits.length,20);
  assert.equal(E.progress(s,o).visitPoints,10);
  assert.equal(E.progress(s,o).price,2000);
  for(let i=0;i<4;i++) E.verify(s,E.signup(s,{product:'sprout',buyer:'Friend '+i.toString(16).padStart(8,'0'),code:l.code}).id);
  assert.equal(E.progress(s,o).points,50);
  assert.equal(E.progress(s,o).price,1000);
  for(let i=4;i<9;i++) E.verify(s,E.signup(s,{product:'sprout',buyer:'Friend '+i.toString(16).padStart(8,'0'),code:l.code}).id);
  assert.equal(E.progress(s,o).points,100);
  assert.equal(E.progress(s,o).price,1000);
  E.verify(s,E.signup(s,{product:'sprout',buyer:'Friend 00000009',code:l.code}).id);
  assert.equal(E.progress(s,o).price,0);
});
test('hybrid confirmation upgrades the same identity from one point to ten, not eleven',()=>{
  const s=E.fresh();s.referralModes.sprout='hybrid';
  const o=buy(s),l=E.addLink(s,'reward','sprout',o.id);
  E.visit(s,l.code,'sprout','Sam');E.visit(s,l.code,'sprout','Sam');
  assert.deepEqual([E.progress(s,o).points,E.progress(s,o).count],[1,0]);
  const lead=E.signup(s,{product:'sprout',buyer:'Sam',code:l.code});
  assert.deepEqual([E.progress(s,o).points,E.progress(s,o).count],[1,0]);
  E.verify(s,lead.id);
  assert.deepEqual([E.progress(s,o).points,E.progress(s,o).count],[10,1]);
  s.referralModes.sprout='email';
  assert.equal(E.progress(s,o).hybrid,true);
  const other=buy(s,{buyer:'Rae'}),nl=E.addLink(s,'reward','sprout',other.id);
  E.visit(s,nl.code,'sprout','Jo');
  assert.equal(E.progress(s,other).points,0);
  assert.equal(E.progress(s,other).hybrid,false);
});
