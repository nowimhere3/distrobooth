const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/engine.js');
const catalog = [{id:'sprout',price:35}, {id:'wave',price:24}];
const buy = (s,buyer,product='sprout',extra={}) =>
  E.checkout(s,catalog,{key:E.id(),buyer,provider:'Stripe',items:[product],...extra});
const lead = (s,l,buyer) => E.signup(s,{code:l.code,product:l.product,buyer});

test('empty and unsubscribed products have no invented counts or denominators', () => {
  const s=E.fresh();
  assert.deepEqual(E.referralHealth(s,'sprout'),{
    opens:0, identified:null, links:[], accepted:0, pending:0, verified:0, blocked:0, reasons:[], next:undefined
  });
  E.campaignEvent(s,'sprout','Referral mode updated','Hybrid demo for new links');
  E.visit(s,'irrelevant-code','sprout');
  assert.equal(E.referralHealth(s,'sprout').opens,0);
});

test('link opens, distinct accepted signups and current verification are separate and read-only', () => {
  const s=E.fresh(), order=buy(s,'Alex'), email=E.addLink(s,'reward','sprout',order.id);
  s.referralModes.sprout='hybrid';
  const other=buy(s,'Rae'), hybrid=E.addLink(s,'reward','sprout',other.id);
  const wave=E.addLink(s,'reward','wave',buy(s,'Rae','wave').id);
  const aff=E.enroll(s,'Kim'), affiliate=E.addLink(s,'partner','sprout',undefined,aff.alias);
  [email,email,hybrid,affiliate,wave].forEach(l=>E.visit(s,l.code,l.product));
  for(let i=0;i<12;i++) E.visit(s,hybrid.code,'sprout','Friend '+i.toString(16).padStart(8,'0'));
  E.visit(s,hybrid.code,'sprout','Friend 00000000');
  E.visit(s,'invalid','sprout');
  buy(s,'Rae','sprout',{via:email.code});
  const first=E.verify(s,lead(s,email,'Sam').id);
  const second=lead(s,hybrid,'Jo');
  lead(s,hybrid,'Sam'); // duplicate from other link
  lead(s,email,'Alex'); // self
  E.verify(s,lead(s,hybrid,'Kim').id,false);
  E.verify(s,lead(s,wave,'Jo').id);
  E.verify(s,first.id); // idempotent
  const before=JSON.stringify(s), health=E.referralHealth(s,'sprout');
  const {opens,identified,links,accepted,pending,verified,blocked,reasons,next}=health;
  assert.deepEqual({opens,identified,accepted,pending,verified,blocked,next}, {
    opens:16,identified:12,accepted:2,pending:1,verified:1,blocked:3,next:second.id
  });
  assert.equal(E.progress(s,other).visitPoints,10); // identified count is not reward points
  assert.deepEqual(links,[
    {code:email.code,active:true,hybrid:false},{code:hybrid.code,active:true,hybrid:true}
  ]);
  assert.deepEqual(reasons.map(x=>x.reason),['Duplicate signup','Self-referral','Verification failed']);
  const hEmail=E.referralHealth(s,'sprout',email.code), hHybrid=E.referralHealth(s,'sprout',hybrid.code);
  assert.deepEqual([hEmail.opens,hEmail.accepted,hEmail.identified,hEmail.blocked],[2,1,null,1]);
  assert.deepEqual([hHybrid.opens,hHybrid.accepted,hHybrid.pending,hHybrid.blocked],[14,1,1,2]);
  assert.equal(E.referralHealth(s,'sprout',wave.code).opens,0);
  assert.equal(E.referralHealth(s,'sprout',wave.code).accepted,0);
  assert.equal(E.referralHealth(s,'sprout',affiliate.code).opens,0);
  assert.equal(E.referralHealth(s,'wave').verified,1);
  assert.equal(JSON.stringify(s),before);
  assert.ok(!JSON.stringify(health).includes('"Sam"')); // aggregate contains no buyer names or fictional email addresses
});

test('reversed orders revoke accepted credit without erasing recorded opens or legacy rows', () => {
  const s=E.fresh(),o=buy(s,'Alex');
  s.links.push({order:o.id,product:'sprout',code:'legacy',type:'reward'});
  E.visit(s,'legacy','sprout');
  // An earlier purchase-referral record is not a lead.
  s.orders.push({id:'old',via:'legacy',buyer:'Sam',items:['sprout'],at:1});
  const l=E.addLink(s,'reward','sprout',o.id);
  E.visit(s,l.code,'sprout');
  E.verify(s,lead(s,l,'Sam').id);
  lead(s,l,'Jo');
  E.refund(s,o.id);
  E.visit(s,l.code,'sprout'); // rejected, not an accepted "open"
  const h=E.referralHealth(s,'sprout');
  assert.deepEqual([h.opens,h.accepted,h.pending,h.verified,h.blocked,h.next],[1,0,0,0,2,undefined]);
  assert.deepEqual(h.links,[{code:l.code,active:false,hybrid:false}]);
  assert.deepEqual(h.reasons,[{reason:'Earning order reversed',count:2}]);
  assert.equal(E.leadRows(s,'sprout').filter(x=>x.status==='archived').length,1);
});
