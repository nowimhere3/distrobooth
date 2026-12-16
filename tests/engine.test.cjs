const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const catalog=[{id:'one',price:39},{id:'two',price:10}];
function setup(){
  const s=E.fresh();
  function pay(buyer,via,extra={}){
    return E.checkout(s,catalog,{key:E.id(),items:['one'],provider:'Stripe',buyer,via,...extra});
  }
  return {s,pay};
}
test('cart validates the request, uses catalog prices and deduplicates key',()=>{
  const {s,pay}=setup();
  for(const extra of [{items:[]},{items:['nope']},{items:['one','one']},{provider:'cash'}]){
    assert.throws(()=>pay('Alex','',extra));
  }
  const order=pay('Alex','',{items:['one','two'],provider:'PayPal'});
  assert.equal(order.payment.cents,4900);
  assert.equal(order.payment.mode,'simulated');
  assert.equal(pay('Alex','',{key:order.key}),order);
  assert.equal(s.orders.length,1);
  assert.equal(s.links.length,0);
});
test('customer links opt in, do not credit visits, mismatched products, self or repeats',()=>{
  const {s,pay}=setup(),o=pay('Alex');
  const {code}=E.addLink(s,'reward','one',o.id);
  assert.equal(E.addLink(s,'reward','one',o.id).code,code);
  assert.throws(()=>E.addLink(s,'reward','two',o.id));
  E.visit(s,code,'one');
  assert.equal(E.progress(s,o).count,0);
  const sign=(buyer,product='one')=>E.signup(s,{buyer,product,code});
  assert.match(pay('Jo',code).reason,/verified email signup/);
  assert.equal(E.progress(s,o).count,0);
  assert.equal(sign('Alex').reason,'Self-referral');
  assert.match(sign('Jo','two').reason,/incorrect/);
  assert.ok(pay('Sam','unknown').reason);
  const pending=sign('Jo');
  assert.equal(pending.status,'pending');
  assert.equal(E.progress(s,o).count,0);
  assert.equal(E.verify(s,pending.id).status,'qualified');
  assert.equal(sign('Jo').reason,'Duplicate signup');
  assert.equal(E.progress(s,o).count,1);
  E.refund(s,o.id);
  assert.equal(E.progress(s,o).count,0);
  assert.ok(pay('Kim',code).reason);
  assert.throws(()=>E.upgrade(s,o.id,'Stripe'));
});
for(const [count,price] of [[0,2000],[4,2000],[5,1000],[9,1000],[10,0]]){
  test('upgrade after '+count+' verified email signups costs '+price+' cents',()=>{
    const {s,pay}=setup(),o=pay('Alex');
    const {code}=E.addLink(s,'reward','one',o.id);
    for(let i=0;i<count;i++) E.verify(s,E.signup(s,{buyer:'Friend '+i,product:'one',code}).id);
    assert.equal(s.orders.length,1);
    const up=E.upgrade(s,o.id,'Stripe');
    assert.equal(up.cents,price);
    assert.equal(E.upgrade(s,o.id,'PayPal'),up);
    assert.equal(o.payment.cents,3900);
  });
}
test('sponsor requires consent; immutable enrollment prevents circular sponsorship',()=>{
  const {s}=setup();
  const a=E.enroll(s,'Sam');
  assert.throws(()=>E.enroll(s,'Sam',a.invite,true));
  assert.throws(()=>E.enroll(s,'Jo','not-valid',true));
  assert.throws(()=>E.enroll(s,'Jo',a.invite));
  const b=E.enroll(s,'Jo',a.invite,true);
  assert.throws(()=>E.enroll(s,'Sam',b.invite,true));
  assert.equal(s.orders.length,0);
});
test('partner links pay direct and one sponsor only on a new eligible item, never a signup or upgrade',()=>{
  const {s,pay}=setup();
  const a=E.enroll(s,'Sam'), b=E.enroll(s,'Jo',a.invite,true);
  const c=E.enroll(s,'Kim',b.invite,true);
  const {code}=E.addLink(s,'partner','one',undefined,c.alias);
  assert.equal(pay('Kim',code).commissions.length,0);
  assert.equal(pay('Jo',code).commissions.length,0);
  const o=pay('Alex',code,{items:['two','one']});
  E.upgrade(s,o.id,'Stripe');
  assert.deepEqual(o.commissions.map(x=>[x.alias,x.tier,x.cents]),[['Kim',1,780],['Jo',2,195]]);
  assert.equal(pay('Alex',code).commissions.length,0);
  assert.equal(E.progress(s,o).count,0);
  E.refund(s,o.id);
  E.refund(s,o.id);
  assert.equal(s.events.filter(e=>e.event.includes('commission reversed')).length,2);
  assert.equal(E.live(s,o.id),undefined);
});
test('independent affiliate earns only the direct share',()=>{
  const {s,pay}=setup();
  const a=E.enroll(s,'Sam');
  const {code}=E.addLink(s,'partner','one',undefined,a.alias);
  assert.deepEqual(pay('Alex',code).commissions.map(x=>x.cents),[780]);
});
