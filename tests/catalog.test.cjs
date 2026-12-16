const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const {matches,choose}=require('../site/catalog.js');
const catalog=Array.from(vm.runInNewContext(fs.readFileSync(require.resolve('../site/config.js'),'utf8')+'\nCATALOG'));
const ids=options=>matches(catalog,options).map(x=>x.id);
test('search includes setup, maker and optional features in any order',()=>{
  assert.deepEqual(ids({query:'  Studio  BROWSER captions   '}),['cutroom']);
  assert.deepEqual(ids({query:'mp3 MASTERING'}),['wave']);
  assert.deepEqual(ids({query:'<img>'}),[]);
  assert.equal(ids({query:' '}).length,catalog.length);
});
test('category, saved list and billing intersect without mixing monthly fees into one-time budget',()=>{
  assert.deepEqual(ids({filter:'Saved',saved:['wave','cutroom'],plan:'monthly'}),['cutroom']);
  assert.deepEqual(ids({filter:'Content',plan:'budget'}),['wave']);
  assert.deepEqual(ids({filter:'Growth',plan:'monthly'}),[]);
  assert.deepEqual(ids({filter:'Saved'}),[]);
  assert.deepEqual(ids({filter:'Sales',query:'PDF'}),['scope']);
});
test('pair selection is independent of filters, capped, reversible and input preserving',()=>{
  const first=choose(catalog,[],'wave');
  const both=choose(catalog,first,'cutroom');
  assert.deepEqual(choose(catalog,both,'stack'),both);
  assert.deepEqual(choose(catalog,both,'wave'),['cutroom']);
  assert.deepEqual(first,['wave']);
  assert.deepEqual(choose(catalog,['missing','wave','wave'],'bad'),['wave']);
});
