const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../site/engine.js');
const valid={name:'Quiet Edit',line:'Cut pauses from podcast recordings.',price:'29'};
test('save incomplete, submit complete, request actionable changes, preserve feedback across saves',()=>{
  const s=E.fresh(),id=E.id();
  const act=(action,rev,input)=>E.launchAction(s,action,id,rev,input);
  act('save',0,{...valid,line:''});
  assert.throws(()=>act('submit',1,{...valid,line:'short'}));
  act('submit',1,valid);
  assert.throws(()=>act('submit',1,valid));
  assert.throws(()=>act('save',2,valid));
  assert.throws(()=>act('changes',2,{field:'invented'}));
  act('changes',2,{field:'line'});
  assert.throws(()=>act('approve',2));
  act('save',3,valid);
  assert.throws(()=>act('submit',4,{...valid,line:valid.line.toUpperCase()}));
  act('submit',4,{...valid,line:'Help podcasters remove awkward gaps from interviews.'});
  assert.equal(act('approve',5).phase,'approved');
  assert.throws(()=>act('approve',5));
  assert.throws(()=>act('save',6,valid));
  assert.equal(s.drafts.length,1);
  assert.equal(s.orders.length,0);
});
test('legacy submissions keep text, stable identity, and must meet readiness before approval',()=>{
  const s=E.hydrate({drafts:[{...valid,line:'Short'},valid]});
  const [old,ready]=E.launchRows(s);
  E.launchAction(s,'submit',E.id(),0,valid);
  assert.equal(E.launchRows(s)[1].launchId,old.launchId);
  assert.throws(()=>E.launchAction(s,'approve',old.launchId,0));
  assert.equal(E.launchAction(s,'approve',ready.launchId,0).line,valid.line);
  assert.equal(s.drafts[1].line,'Short');
});
test('no invalid values, stale revision, missing id or extra fields',()=>{
  const s=E.fresh(),id=E.id();
  for(const patch of [{name:'x'.repeat(43)},{line:'x'.repeat(141)},{name:' '},{price:'0'},{price:'1.5'},{price:'1e3'},{price:'10000'}]){
    assert.throws(()=>E.launchAction(s,'submit',id,0,{...valid,...patch}));
  }
  assert.throws(()=>E.launchAction(s,'submit',id,2,valid));
  assert.throws(()=>E.launchAction(s,'submit','',0,valid));
  const row=E.launchAction(s,'submit',id,0,{...valid,unexpected:'text'});
  assert(!('unexpected' in row));
  assert.throws(()=>E.launchAction(s,'submit',id,0,valid));
  assert.equal(s.drafts.length,1);
});
