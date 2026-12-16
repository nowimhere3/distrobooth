const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const catalog=[{id:'cut',price:39,plan:{cents:1500}},{id:'wave',price:24}];
function setup(){
  const book={};
  const quote=(sku='cut')=>E.firstQuote(book,catalog,sku);
  const act=(type,sku='cut',stamp=quote(sku).stamp)=>E.firstAction(book,catalog,sku,type,stamp);
  const qualify=()=>{act('signup');return act('verify');};
  return {book,quote,act,qualify};
}
test('opt-in per listing; no traffic or email strings; only distinct verified steps count',()=>{
  const {book,quote,act,qualify}=setup();
  for(const bad of ['verify','confirm','signup']) assert.throws(()=>act(bad));
  assert.throws(()=>act('enable','missing'));
  assert.deepEqual(book,{});
  act('enable');
  for(const bad of ['verify','visit','join','first20','monthly']) assert.throws(()=>act(bad));
  const pending=act('signup');
  assert.equal(pending.verified,0);
  assert.equal(pending.cents,3900);
  assert.throws(()=>act('signup'));
  act('verify');
  assert.throws(()=>act('verify'));
  assert.equal(qualify().cents,1950);
  assert.equal(qualify().cents,1950);
  assert.equal(qualify().cents,0);
  assert.throws(()=>act('signup'));
  assert.equal(quote('wave').enabled,false);
  assert.equal(act('enable','wave').verified,0);
  assert.equal(quote('wave').cents,2400);
  assert.deepEqual(Object.keys(book.cut).sort(),['enabled','revision','step']);
});
test('receipts are explicit, final, non-transferable and contain no provider or token',()=>{
  for(const n of [0,1,2,3,4]){
    const {quote,act,qualify}=setup();
    act('enable');
    for(let i=0;i<n;i++) qualify();
    if(n<4) act('signup'); // no pending verification discounts
    assert.equal(quote().receipt,undefined);
    const expected=n===4?0:n>=2?1950:3900;
    const receipt=act('confirm').receipt;
    assert.deepEqual(receipt,{base:3900,cents:expected,verified:n});
    for(const bad of ['verify','signup','confirm']) assert.throws(()=>act(bad));
    act('disable');act('enable');
    assert.deepEqual(quote().receipt,receipt);
    assert.equal(act('restart').verified,0);
    assert.equal(quote().receipt,undefined);
  }
});
test('stale prices, old signups, wrong products and changed seller switches reject confirmation',()=>{
  const {book,quote,act,qualify}=setup();
  const initial=act('enable');
  act('enable','wave');
  assert.throws(()=>act('confirm','wave',initial.stamp));
  assert.throws(()=>E.firstAction(book,[{id:'cut',price:40}],'cut','confirm',initial.stamp));
  qualify();
  assert.throws(()=>act('confirm','cut',initial.stamp));
  const old=quote().stamp;
  act('disable');
  assert.throws(()=>act('confirm'));
  act('enable');
  assert.throws(()=>act('confirm','cut',old));
  assert.equal(quote().verified,1);
  assert.equal(quote().receipt,undefined);
});
