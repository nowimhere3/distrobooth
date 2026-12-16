const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const products=[{id:'cutroom',price:39,plan:{cents:1500}},{id:'wave',price:24}];
function basket(){
  const s=E.fresh();s.cart=['cutroom','wave'];E.resetRecovery(s,true);return s;
}
test('parking stores just IDs and supported options, not prices or contact data',()=>{
  const s=basket();
  E.park(s,products,{coupon:'first20',monthly:true,buyer:'Alex',provider:'Stripe'});
  assert.deepEqual(s.recovery.slot,{items:['cutroom','wave'],first:true,monthly:true});
  assert.deepEqual(s.cart,[]);
  assert.throws(()=>E.park(s,products));
  const copy=E.hydrate(JSON.parse(JSON.stringify(s)));
  assert.throws(()=>E.resume(copy,[products[0]]));
  const options=E.resume(copy,products);
  assert.throws(()=>E.resume(copy,products));
  const changed=[products[0],{id:'wave',price:36}];
  assert.equal(E.quote(copy,changed,options).total,4800);
  copy.launches.cutroom=10;
  assert.equal(E.quote(copy,changed,{...options,now:10}).reason,'Coupon expired');
  assert.equal(copy.orders.length,0);
});
test('does not overwrite a cart, park linked sessions, save invalid coupons, or silently park legacy baskets',()=>{
  const s=basket();
  for(const options of [{via:'tracking'},{source:'direct'},{coupon:'EXPIRED20'},{coupon:'arbitrary'}]){
    assert.throws(()=>E.park(s,products,options));
  }
  assert.throws(()=>E.park(E.hydrate({cart:['wave']}),products));
  E.park(s,products);
  assert.throws(()=>E.resume(s,products,{via:'x'}));
  s.cart=['wave'];
  assert.throws(()=>E.resume(s,products));
  assert.equal(s.recovery.parked,1);
  assert.equal(s.recovery.resumed,0);
});
test('counts successful explicit resumes once, not previews, retries, refunds, edited baskets or unrelated purchases',()=>{
  const s=basket();
  const pay=(opts={})=>E.checkout(s,products,{key:E.id(),items:s.cart,buyer:'Alex',provider:'Stripe',...opts});
  E.park(s,products);E.resume(s,products);
  pay({source:'sandbox'});
  pay({items:['wave']});
  assert.throws(()=>pay({coupon:'EXPIRED20'}));
  assert.equal(s.recovery.converted,0);
  const o=pay();
  assert.equal(pay({key:o.key}),o);
  E.refund(s,o.id);
  assert.equal(s.recovery.converted,1);
  E.park(s,products);E.resume(s,products);
  E.resetRecovery(s,true);
  pay();
  assert.equal(s.recovery.converted,1);
  assert.equal(s.recovery.resumed,2);
});
