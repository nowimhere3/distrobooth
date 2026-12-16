const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const items=[{id:'cutroom',price:39,plan:{cents:1500}},{id:'wave',price:24}];
const now=Date.UTC(2028,0,31,23,59,58);
const base={buyer:'Alex',items:items.map(x=>x.id),provider:'Stripe',now,monthly:true,coupon:'FIRST20'};
function terms(s,at=now){
  const q=E.quote(s,items,{...base,now:at});
  return E.monthlyTerms(s,items,q,at);
}
test('monthly requires current disclosure; idempotent replay cannot duplicate the purchase',()=>{
  const s=E.fresh(),key=E.id();
  const buy=(extra={})=>E.checkout(s,items,{...base,key,...extra});
  assert.throws(()=>buy(),/acknowledge/);
  const agreed=terms(s);
  assert.equal(agreed.nextDay,'2028-02-29');
  assert.throws(()=>buy({acknowledgedTerms:agreed.token,coupon:''}),/acknowledge/);
  assert.throws(()=>buy({acknowledgedTerms:agreed.token,items:['cutroom']}),/acknowledge/);
  assert.throws(()=>buy({acknowledgedTerms:agreed.token,now:now+2500}),/acknowledge/);
  assert.equal(s.orders.length,0);
  const o=buy({acknowledgedTerms:agreed.token});
  assert.equal(o.payment.cents,3600);
  assert.equal(o.subscription.nextAt,Date.UTC(2028,1,29,23,59,58));
  assert.equal(E.renew(s,o.id,o.subscription.nextAt).cents,1500);
  assert.equal(o.subscription.nextAt,Date.UTC(2028,2,31,23,59,58));
  assert.equal(buy(),o);
  assert.equal(s.orders.length,1);
});
test('cutoff changes reset terms even when price stays the same; exact cutoff rejects billing',()=>{
  const s=E.fresh(),original=terms(s);
  s.launches.cutroom=now+600;
  const buy=(acknowledgedTerms,at)=>E.checkout(s,items,{...base,key:E.id(),acknowledgedTerms,now:at});
  assert.throws(()=>buy(original.token,now),/acknowledge/);
  const current=terms(s);
  assert.equal(current.cutoff,now+600);
  assert.equal(terms(s,current.cutoff),null);
  assert.throws(()=>buy(current.token,current.cutoff),/expired/);
  assert.equal(buy(current.token,current.cutoff-1).payment.cents,3600);
});
test('one-time checkout does not need monthly acknowledgement',()=>{
  const s=E.fresh(),o=E.checkout(s,items,{...base,key:E.id(),monthly:false});
  assert.equal(o.payment.cents,5520);
  assert.equal(o.subscription,undefined);
  assert.equal(E.monthlyTerms(s,items,o.pricing,now),null);
});
