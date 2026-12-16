const test=require('node:test'), assert=require('node:assert/strict');
const E=require('../site/engine.js');
const custom={threshold:2,percent:35,free:4};
function start(s){
  const o=E.checkout(s,[{id:'sprout',price:35}],{key:E.id(),buyer:'Alex',items:['sprout'],provider:'Stripe'});
  const l=E.addLink(s,'reward','sprout',o.id);
  return {o,l};
}
function verify(s,l,n){
  for(let i=0;i<n;i++) E.verify(s,E.signup(s,{code:l.code,product:'sprout',buyer:E.id()}).id);
}
test('strict bounds, distinct milestones and isolated listings',()=>{
  const s=E.fresh();
  for(const bad of [{threshold:0},{threshold:1.5},{free:2},{free:1},{free:101},{percent:'35'},{percent:0},{percent:100},{percent:NaN}])
    assert.throws(()=>E.saveLadder(s,'sprout',{...custom,...bad}));
  assert.deepEqual(s.rewardRules,{});
  E.saveLadder(s,'sprout',custom);
  assert.deepEqual(E.ladder(s,'cutroom'),{threshold:5,percent:50,free:10});
});
test('old links default to 5/50/10 and new links retain saved rules across edits and reloads',()=>{
  const s=E.fresh(), prior=start(s);
  delete prior.l.rule;
  E.saveLadder(s,'sprout',custom);
  const {o,l}=start(s);
  E.saveLadder(s,'sprout',{threshold:1,percent:99,free:2});
  const t=E.hydrate(JSON.parse(JSON.stringify(s)));
  verify(t,prior.l,2);verify(t,l,2);
  assert.equal(E.progress(t,prior.o).price,2000);
  assert.equal(E.progress(t,o).price,1300);
  assert.equal(E.upgrade(t,o.id,'PayPal').cents,1300);
  assert.equal(E.upgrade(t,o.id,'Stripe').cents,1300);
  const newer=start(t);
  verify(t,newer.l,1);assert.equal(E.progress(t,newer.o).price,20);
  verify(t,newer.l,1);assert.equal(E.upgrade(t,newer.o.id,'Stripe').cents,0);
});
test('hybrid: visitor cap, at least one verified, free only on verified count',()=>{
  const s=E.fresh();s.referralModes.sprout='hybrid';E.saveLadder(s,'sprout',custom);
  const {o,l}=start(s);
  for(let i=0;i<11;i++) E.visit(s,l.code,'sprout','Friend '+i.toString(16).padStart(8,'0'));
  assert.equal(E.progress(s,o).price,2000);assert.equal(E.progress(s,o).next,1);
  verify(s,l,1);assert.equal(E.progress(s,o).price,1300);assert.equal(E.progress(s,o).next,4);
  verify(s,l,2);assert.equal(E.progress(s,o).price,1300);
  verify(s,l,1);assert.equal(E.progress(s,o).price,0);
  E.refund(s,o.id);assert.throws(()=>E.upgrade(s,o.id,'Stripe'));
});
