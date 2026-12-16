const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const CATALOG=[{id:'cutroom',price:39,plan:{cents:1500}},{id:'wave',price:24}];
const buy=(s,opts={})=>E.checkout(s,CATALOG,{key:'first',buyer:'Alex',provider:'Stripe',items:['cutroom','wave'],...opts});

test('receipt uses only predefined addresses and marketing is opt-in',()=>{
  const s=E.fresh(),o=buy(s);
  assert.deepEqual(E.deliveryPreview(o),{address:'test@example.invalid',dailyDeal:false,available:true});
  assert.deepEqual(o.delivery,{inbox:0,dailyDeal:false});
  assert.equal(o.payment.cents,6300);
  assert.equal(s.leads.length,0);
  assert.equal(s.partners.length,0);
  assert.equal(JSON.stringify(s).includes('@'),false);
});
test('order replay preserves consent and refund closes the delivery preview',()=>{
  const s=E.fresh(),o=buy(s,{inbox:1,dailyDeal:true,monthly:true,coupon:'FIRST20'});
  assert.deepEqual(E.deliveryPreview(buy(s)),{address:'work@example.invalid',dailyDeal:true,available:true});
  assert.equal(s.orders.length,1);
  assert.equal(o.payment.cents,3600);
  E.upgrade(s,o.id,'PayPal');
  assert.equal(E.deliveryPreview(o).available,true);
  E.refund(s,o.id);
  assert.deepEqual(E.deliveryPreview(o),{address:'work@example.invalid',dailyDeal:true,available:false});
  assert.equal(E.deliveryPreview(buy(s,{key:'second'})).dailyDeal,false);
  assert.equal(s.leads.length,0);
});
test('unknown inbox or ambiguous choice fails before checkout; old orders receive no invented consent',()=>{
  const s=E.fresh();
  for(const inbox of [-1,2,0.2,'0','bad@example.invalid',null,{}]){
    assert.throws(()=>buy(s,{inbox}),/demo inbox/);
  }
  for(const dailyDeal of [1,'true',null,[]])assert.throws(()=>buy(s,{dailyDeal}),/demo inbox/);
  assert.deepEqual(s.orders,[]);
  assert.equal(E.deliveryPreview({delivery:{inbox:1}}),null);
  const old=buy(s);
  delete old.delivery;
  const saved=E.hydrate(JSON.parse(JSON.stringify(s)));
  assert.equal(E.deliveryPreview(buy(saved,{dailyDeal:true})),null);
  assert.equal(saved.orders.length,1);
});
