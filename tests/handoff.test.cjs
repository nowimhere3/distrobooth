const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const catalog=[{id:'x',price:25,upgrade:'Starter'},{id:'y',price:35,upgrade:'Professional'}];
const order=(s,extra={})=>E.checkout(s,catalog,{buyer:'Alex',key:'demo',provider:'Stripe',items:['x','y'],now:1000,...extra});

test('seller preview is opt-in, scoped to first item and issued once on an eligible capture',()=>{
  const s=E.hydrate({orders:[]});
  assert.equal(order(s).handoff,undefined);
  s.sellerPreviews.y=true;
  assert.equal(order(s,{key:'second'}).handoff,undefined);
  s.sellerPreviews.x=true;
  assert.equal(order(s,{key:'reward',source:'reward'}).handoff,undefined);
  const o=order(s,{key:'new'}), ref=o.handoff.ref;
  assert.match(ref,/^[0-9a-f]{32}$/);
  assert.equal(order(s,{key:'new'}).handoff.ref,ref);
  assert.deepEqual(E.sellerOffer(s,catalog,ref,1000),{item:catalog[0],price:2000,until:901000});
  assert.equal(E.sellerOffer(s,catalog,ref,901000),null);
  assert.throws(()=>E.returnFromSeller(s,catalog,ref,'reward',901000),/unavailable/);
  assert.equal(o.payment.cents,6000);
  assert.equal(o.upgrade,undefined);
});
test('missing, mismatched, replayed and refunded references never advance to a payment',()=>{
  const s=E.fresh();s.sellerPreviews.x=true;
  const o=order(s), ref=o.handoff.ref;
  for(const candidate of [undefined,'',ref+'?price=0',E.id()+E.id()]){
    assert.equal(E.sellerOffer(s,catalog,candidate,2000),null);
  }
  assert.equal(E.sellerOffer(s,[{...catalog[0],upgrade:'Changed'}],ref,2000),null);
  for(const patch of [{order:'other'},{sku:'y',upgrade:'Professional'},{transaction:'other'},{until:902000}]){
    const clone=structuredClone(s);
    Object.assign(clone.orders[0].handoff,patch);
    assert.equal(E.sellerOffer(clone,catalog,ref,2000),null);
  }
  assert.throws(()=>E.returnFromSeller(s,catalog,ref,'https://example.invalid',2000),/unavailable/);
  assert.equal(o.handoff.used,false);
  E.refund(s,o.id);
  assert.equal(E.sellerOffer(s,catalog,ref,2000),null);
  assert.throws(()=>E.returnFromSeller(s,catalog,ref,'offer',2000),/unavailable/);
});
test('all seller choices lead only to a local review; upgrade capture remains idempotent',()=>{
  for(const choice of ['offer','reward','receipt']){
    const s=E.fresh();s.sellerPreviews.x=true;
    const o=order(s),ref=o.handoff.ref;
    s.sellerPreviews.x=false;
    assert.equal(E.returnFromSeller(s,catalog,ref,choice,2000),choice+'/'+o.id);
    assert.equal(o.upgrade,undefined);
    assert.equal(s.links.length,0);
    assert.equal(E.sellerOffer(s,catalog,ref,2001),null);
    assert.throws(()=>E.returnFromSeller(s,catalog,ref,choice,2002),/unavailable/);
    if(choice==='offer'){
      const a=E.upgrade(s,o.id,'Stripe');
      assert.equal(a.cents,2000);
      assert.equal(E.upgrade(s,o.id,'PayPal'),a);
    }
  }
});
