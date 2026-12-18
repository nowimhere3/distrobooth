'use strict';
/* Repeatable browser regression for the page-builder-bridge-funnels prototype.
   Zero dependencies: serves the repository over local HTTP and drives headless Chrome/Edge through CDP.
   Usage (from distrobooth-main):  node prototype/page-builder-bridge-funnels/tests/regression.cjs
   Optional: CHROME=<path to chrome or msedge>. Exit code 1 if any check fails.
   Covers Foundation Integrity A (checkout, quote, orders, receipts) and B (page revisions, listing sync, CTA targets). */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const {spawn} = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const CANDIDATES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const CHROME = CANDIDATES.find(p => fs.existsSync(p));
if (!CHROME) { console.error('No Chrome/Edge found. Set CHROME=<path>.'); process.exit(2); }
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml'};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [], errors = [], reqs = [];
const ok = (name, cond, extra = '') => results.push([cond ? 'PASS' : 'FAIL', name, extra]);

(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {'content-type': MIME[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port;
  const BASE = ORIGIN + '/prototype/page-builder-bridge-funnels/index.html';
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pbbf-prof-')), PORT = 9300 + Math.floor(Math.random() * 500);
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, 'about:blank'], {stdio: 'ignore'});
  let tabs; for (let i = 0; i < 60; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.length) break; } catch { /* retry */ } await sleep(200); }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0; const pend = new Map();
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Network.requestWillBeSent') reqs.push(d.params.request.url);
  };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
  const ev = async expr => { const r = await send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true}); if (r.result.exceptionDetails) throw new Error(expr.slice(0, 120) + ' -> ' + JSON.stringify(r.result.exceptionDetails.exception?.description)); return r.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  const size = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile});
  const hashTo = async h => {
    // Existing inspector flows run in Advanced. The dedicated suite covers the Simple default.
    await ev(`${h === 'seller/studio' ? "sessionStorage.setItem(STUDIO_MODE_KEY, 'advanced'); editorMode='advanced';" : ''}location.hash==='#/${h}' ? render() : (location.hash='#/${h}')`);
    await sleep(250);
  };
  const fresh = async () => { await send('Page.navigate', {url: BASE + '#/hub'}); await sleep(500); await ev('localStorage.clear(); location.reload()'); await sleep(600); };
  const reload = async () => { await ev('location.reload()'); await sleep(600); };
  const total = sel => ev(`document.querySelector('${sel} .ck-line.tot b')?.textContent`);
  const click = sel => ev(`document.querySelector(${JSON.stringify(sel)}).click()`).then(() => sleep(200));
  const setVal = (sel, v) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`).then(() => sleep(150));
  const txt = sel => ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`);
  const heroH1 = () => txt('.sp h1');
  const stateLabel = () => ev(`document.querySelector('.st-title .st')?.textContent.trim()`);
  const setDraft = js => ev(`(()=>{const pg=${js.pg || "curPage()"};${js.run};save();})()`);

  await size(1280, 900);
  await fresh();

  /* =============== Foundation Integrity A: checkout, quote, orders, receipts =============== */
  ok('own storage namespace', await ev(`STORE_KEY === 'distrobooth.proto.pbbf.v1' && localStorage.getItem('marketplace.lab.v2') === null`));
  await hashTo('shop/cutroom');
  await click('.ck[data-ck=cutroom] [data-fk=bump]');
  ok('A: cutroom total with bump = $59.00', (await total('.ck[data-ck=cutroom]')) === '$59.00');
  await hashTo('shop/wave');
  ok('A: bump does not leak to Waveform ($24.00, no bump control)', (await total('.ck[data-ck=wave]')) === '$24.00' && await ev(`!document.querySelector('.ck[data-ck=wave] [data-fk=bump]')`));
  await hashTo('shop/cutroom'); await click('.ck[data-ck=cutroom] [data-fk=plan-month]');
  await ev(`(()=>{const f=document.querySelector('.ck[data-ck=cutroom] form.ck-coupon');f.querySelector('input').value='FIRST20';f.requestSubmit();})()`); await sleep(200);
  ok('A: monthly + FIRST20 + bump = $32.00', (await total('.ck[data-ck=cutroom]')) === '$32.00');
  await hashTo('shop/orbit');
  ok('A: coupon/plan do not leak to Orbit ($49.00)', (await total('.ck[data-ck=orbit]')) === '$49.00');
  ok('A: quote values are integer cents', await ev(`(()=>{const q=quote(product('cutroom'));return [q.base,q.bump,q.off,q.total,...q.lines.map(l=>l.cents)].every(Number.isInteger)})()`));
  await fresh(); await hashTo('shop/cutroom');
  await ev(`(()=>{const i=document.querySelector('.ck[data-ck=cutroom] [data-fk=email]');i.focus();i.value='buyer@example.org';i.dispatchEvent(new Event('input',{bubbles:true}));const b=document.querySelector('.ck[data-ck=cutroom] [data-fk=bump]');b.focus();b.click();})()`); await sleep(150);
  ok('A: email kept and focus restored after bump change', await ev(`document.querySelector('.ck[data-ck=cutroom] [data-fk=email]').value==='buyer@example.org' && document.activeElement?.dataset?.fk==='bump'`));
  await click('.ck[data-ck=cutroom] [data-act=ck-pay]'); await sleep(200);
  ok('A: receipt names product, lines and total', /Cutroom is yours/.test(await txt('.th-receipt h1')) && /Studio Pack add-on · \$20\.00/.test(await txt('.th-items')) && /\$59\.00/.test(await txt('.th-receipt')));
  await reload();
  ok('A: receipt persists after reload', /Cutroom is yours/.test(await txt('.th-receipt h1')) && await ev(`Object.isFrozen(ENT().orders[0])`));
  await hashTo('thanks/KS-99999');
  ok('A: unknown order shows not-found', /can’t find that order/.test(await txt('.th-receipt h1')));
  await fresh(); await hashTo('thanks');
  ok('A: no fabricated receipt when no orders', /can’t find that order/.test(await txt('.th-receipt h1')));
  await fresh(); await hashTo('page/cutroom?coupon=FIRST20'); await hashTo('shop/wave');
  ok('A: URL coupon scoped to its own product', (await total('.ck[data-ck=wave]')) === '$24.00');

  /* =============== Foundation Integrity B: page documents and revisions =============== */
  await fresh();
  ok('B: collection seeded with two independent pages', await ev(`PGS().order.length===2 && PGS().byId.pg_cutroom.draft !== PGS().byId.pg_wave.draft`));
  ok('B: Cutroom seeded as published revision 1; Waveform as draft', await ev(`pageState(pageById('pg_cutroom'))==='published' && pageById('pg_cutroom').published===1 && pageState(pageById('pg_wave'))==='draft'`));
  await hashTo('seller/studio');
  ok('B: Studio shows Published state', (await stateLabel()) === 'Published');
  const ORIG = await ev(`pageById('pg_cutroom').revisions[0].doc.sections[0].data.headline`);
  await setVal('textarea[data-k=headline]', 'DRAFT HEADLINE');
  ok('B: Studio shows Unpublished changes after an edit', (await stateLabel()) === 'Unpublished changes');
  await hashTo('page/cutroom');
  ok('B: public page does NOT show the draft edit', (await heroH1()) === ORIG, await heroH1());
  await hashTo('page/cutroom?preview=1');
  ok('B: seller preview shows the draft with a banner', (await heroH1()) === 'DRAFT HEADLINE' && await ev(`!!document.querySelector('.unpub')`));
  await hashTo('shop/cutroom');
  ok('B: listing does NOT show the draft headline', (await txt('.listing .lead')) === ORIG, await txt('.listing .lead'));
  await hashTo('seller/studio'); await click('[data-act=st-publish]');
  ok('B: publishing creates revision 2', await ev(`pageById('pg_cutroom').published===2 && pageById('pg_cutroom').revisions.length===2`));
  await click('#modal [data-act=close-modal]');
  ok('B: Studio shows Published again', (await stateLabel()) === 'Published');
  await hashTo('page/cutroom');
  ok('B: republishing updates the public page', (await heroH1()) === 'DRAFT HEADLINE');
  await reload();
  ok('B: revisions persist after reload and are frozen', await ev(`pageById('pg_cutroom').revisions.length===2 && Object.isFrozen(pageById('pg_cutroom').revisions[0].doc)`));
  await hashTo('seller/studio'); await click('[data-act=st-publish]');
  ok('B: republishing with no changes creates no revision', await ev(`pageById('pg_cutroom').revisions.length===2`));
  await click('[data-act=st-history]');
  ok('B: history lists both revisions with Live badge on 2', await ev(`document.querySelectorAll('#modal .revs li').length===2 && !!document.querySelector('#modal .revs li.live')`));
  await click('#modal [data-act=st-restore][data-v="1"]'); await click('#modal [data-act=st-restore-ok]');
  ok('B: restoring revision 1 creates a draft (not live)', await ev(`pageById('pg_cutroom').draft.sections[0].data.headline===${JSON.stringify(ORIG)} && pageById('pg_cutroom').published===2 && pageState(pageById('pg_cutroom'))==='changes'`));
  await hashTo('page/cutroom');
  ok('B: public page still shows revision 2 after restore', (await heroH1()) === 'DRAFT HEADLINE');

  // independence
  await hashTo('seller/studio');
  await ev(`(()=>{const s=document.querySelector('.st-pgsel');s.value='pg_wave';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(250);
  ok('B: page picker opens Waveform draft', (await stateLabel()) === 'Draft' && /Waveform/.test(await txt('.st-pgsel')));
  await setVal('textarea[data-k=headline]', 'WAVE ONLY');
  ok('B: editing Waveform leaves the Cutroom draft untouched', await ev(`pageById('pg_cutroom').draft.sections[0].data.headline===${JSON.stringify(ORIG)} && pageById('pg_wave').draft.sections[0].data.headline==='WAVE ONLY'`));
  await hashTo('page/wave');
  ok('B: unpublished page is not public', /isn’t published yet/.test(await txt('.th-receipt h1')));
  await hashTo('seller/studio'); await click('[data-act=st-publish]'); await click('#modal [data-act=close-modal]');
  await hashTo('page/wave');
  ok('B: Waveform page public after its own publish; Cutroom unaffected', (await heroH1()) === 'WAVE ONLY' && await ev(`pageById('pg_cutroom').published===2`));
  await hashTo('seller/studio'); await click('[data-act=st-new-page]');
  ok('B: new page flow creates another independent draft', await ev(`(()=>{const n=PGS().order.length;document.querySelector('#np-prod').value='orbit';document.querySelector('[data-act=st-new-ok]').click();return PGS().order.length===n+1&&pageState(curPage())==='draft'&&curPage().draft.product==='orbit'})()`));

  // listing synchronization (Cutroom)
  await fresh();
  const lead0 = await ev(`product('cutroom').line`);
  await hashTo('shop/cutroom');
  ok('B: sync on + published: listing uses published bullets', /Highlights found from speech/.test(await txt('.ls-bul')));
  await ev(`(()=>{const pg=pageById('pg_cutroom');pg.draft.sections.find(s=>s.type==='bullets').data.items=['SECRET DRAFT BULLET'];save();})()`);
  await hashTo('shop/cutroom');
  ok('B: unpublished bullet edit never reaches the listing', !/SECRET DRAFT/.test(await txt('.ls-bul')));
  await ev(`publishPage(pageById('pg_cutroom'));save()`);
  await hashTo('shop/cutroom');
  ok('B: after publish the listing shows the new bullets', /SECRET DRAFT BULLET/.test(await txt('.ls-bul')));
  await ev(`(()=>{pageById('pg_cutroom').draft.listingSync=false;save();})()`);
  await hashTo('shop/cutroom');
  ok('B: sync switch is draft-only until published (listing unchanged)', /SECRET DRAFT BULLET/.test(await txt('.ls-bul')));
  await ev(`publishPage(pageById('pg_cutroom'));save()`);
  await hashTo('shop/cutroom');
  ok('B: sync off + published: listing shows product defaults', !/SECRET DRAFT/.test(await txt('.ls-bul')) && /12 caption styles/.test(await txt('.ls-bul')) && (await txt('.listing .lead')) === lead0);
  ok('B: sync off keeps no testimonials on listing', await ev(`!document.querySelector('.ls-q')`));
  await fresh(); await ev(`(()=>{const pg=pageById('pg_wave');pg.draft.sections.find(s=>s.type==='bullets').data.items=['WAVE DRAFT ONLY'];save();})()`);
  await hashTo('shop/wave');
  ok('B: never-published page projects nothing to its listing', !/WAVE DRAFT ONLY/.test(await txt('.ls-bul')) && await ev(`!document.querySelector('.ls-full')`));

  // semantic CTA targets
  await fresh();
  const ctaSetup = `(()=>{const d=pageById('pg_cutroom').draft;d.mobile.checkoutAfter='problem';d.sections.push({id:'cta1',type:'cta',show:{d:true,m:true},data:{heading:'Ready?',sub:'Go',button:'Buy'}});const r=publishPage(pageById('pg_cutroom'));save();return r.ok})()`;
  ok('B: moved-checkout page with CTAs passes publish checks', await ev(ctaSetup));
  const reach = async (sel, want, label) => { await hashTo('page/cutroom'); await ev(`document.activeElement&&document.activeElement.blur()`); await click(sel); const got = await ev(`document.activeElement?.closest('[data-ckw]')?.id||null`); ok(label, got === want, `${got} vs ${want}`); };
  await reach('.sp-hero .sp-btn', 'checkout', 'B: desktop hero CTA reaches the visible (desktop) checkout');
  await reach('.sp-cta .sp-btn', 'checkout', 'B: desktop CTA section reaches the visible checkout');
  await size(390, 844, true);
  await reach('.sp-hero .sp-btn', 'checkout-m', 'B: mobile hero CTA reaches the moved (mobile) checkout');
  await reach('.sp-cta .sp-btn', 'checkout-m', 'B: mobile CTA section reaches the moved checkout');
  await hashTo('page/cutroom'); await ev(`document.activeElement&&document.activeElement.blur()`);
  await ev(`document.querySelector('.sp-buybar').classList.remove('away')`); await click('.sp-buybar .sp-btn');
  ok('B: mobile sticky bar reaches the moved checkout', (await ev(`document.activeElement?.closest('[data-ckw]')?.id`)) === 'checkout-m');
  await size(1280, 900);
  ok('B: only one checkout is visible per viewport', await ev(`$$('[data-ckw]').filter(w=>w.getClientRects().length>0).length===1`));

  // publish blocking
  await fresh(); await hashTo('seller/studio');
  const revs0 = () => ev(`pageById('pg_cutroom').revisions.length`);
  await ev(`(()=>{const d=curPage().draft;d.sections.find(s=>s.type==='checkout').show.d=false;save();})()`); await hashTo('seller/studio'); await click('[data-act=st-publish]');
  ok('B: checkout hidden on desktop blocks publishing', await ev(`document.getElementById('modal').open && /Can’t publish yet/.test(document.getElementById('modal').textContent) && /hidden on desktop/.test(document.getElementById('modal').textContent)`) && (await revs0()) === 1);
  await click('#modal [data-act=close-modal]');
  await ev(`(()=>{const d=curPage().draft;d.sections.find(s=>s.type==='checkout').show.d=true;d.sections.find(s=>s.type==='checkout').show.m=false;save();})()`);
  ok('B: checkout hidden on mobile (sticky bar on) blocks publishing', await ev(`pageChecks(curPage().draft).some(i=>i.id==='ck-hidden-m')`));
  await ev(`(()=>{const d=curPage().draft;d.mobile.stickyBar=false;d.sections.find(s=>s.type==='hero').show.m=false;save();})()`);
  ok('B: hiding the mobile buttons clears the mobile block', await ev(`pageChecks(curPage().draft).length===0`));
  await ev(`(()=>{const d=curPage().draft;d.sections=d.sections.filter(s=>s.type!=='checkout');save();})()`);
  ok('B: missing checkout blocks publishing when buttons need it', await ev(`pageChecks(curPage().draft).some(i=>i.id==='no-checkout')`));
  ok('B: failed publishes created no revisions', (await revs0()) === 1);

  // viewport CTA runtime guard: no visible checkout -> no crash, message only
  /* =============== Phase 0A recheck at mobile width =============== */
  await size(390, 844, true); await fresh(); await hashTo('shop/cutroom');
  await click('.ck[data-ck=cutroom] [data-fk=plan-month]'); await click('.ck[data-ck=cutroom] [data-fk=bump]');
  const t = await total('.ck[data-ck=cutroom]');
  ok('A: mobile listing bar agrees with checkout quote', (await txt('.buybar [data-bar-price]')).startsWith(t));
  await hashTo('page/cutroom');
  ok('A: mobile sticky bar agrees with the same quote', (await txt('.sp-buybar [data-bar-price]')).startsWith(t));
  ok('no horizontal overflow at 390px', await ev(`document.documentElement.scrollWidth <= innerWidth + 1`));

  /* =============== Foundation Integrity C: campaign versions, identities, enrollments =============== */
  await size(1280, 900); await fresh();
  const buy = async email => { await hashTo('shop/cutroom'); await ev(`session(product('cutroom')).email=${JSON.stringify(email)};save()`); await hashTo('shop/cutroom'); await click('.ck[data-ck=cutroom] [data-act=ck-pay]'); await sleep(150); };
  const ladder = sel => ev(`[...document.querySelectorAll(${JSON.stringify(sel + ' .rcl span')})].map(e=>e.textContent).join(',')`);
  const idOf = e => 'u_' + e.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const mayaBase = await ev(`DEMO.progress(0,'unlock').metric`);
  ok('C: Maya baseline is the seeded demo persona (7 verified signups, tiers 5/10)', mayaBase === 7 && await ev(`DEMO.progress(0,'unlock').c.tiers.map(t=>t.at).join()==='5,10'`) && (await ev(`S.persona`)) === 'maya');
  await buy('alice@example.org');
  ok('C: receipt recovery terms match published campaign v1 (5 and 10)', (await ladder('.th-card.recover')) === '0,5,10', await ladder('.th-card.recover'));
  ok('C: no duplicated thresholds in presentation state', await ev(`!['half','free','halfPct','activity','reward'].some(k=>k in R())`));
  await hashTo('seller/recovery');
  await ev(`(()=>{const e=document.querySelector('[data-k=half]');e.value=3;e.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(200);
  await ev(`(()=>{const e=document.querySelector('[data-k=free]');e.value=6;e.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(200);
  ok('C: seller preview shows the draft terms (3 and 6)', (await ladder('.prev-light')) === '0,3,6', await ladder('.prev-light'));
  ok('C: seller UI marks unpublished term changes', /Unpublished term changes/.test(await txt('.terms-bar')));
  await hashTo('thanks/KS-10481');
  ok('C: buyers still see published v1 terms while a draft exists', (await ladder('.th-card.recover')) === '0,5,10');
  ok('C: Maya and seeded people unaffected by the draft', await ev(`DEMO.progress(0,'unlock').c.tiers.map(t=>t.at).join()==='5,10' && campaign('unlock').tiers[0].at===5`));
  await click('[data-act=th-join]');
  const A = idOf('alice@example.org'), B = idOf('bob@example.org');
  ok('C: joining creates the buyer identity + enrollment tied to the source order', await ev(`(()=>{const e=enrollmentOf(${JSON.stringify(A)},'unlock');return !!e&&e.sourceOrderId==='KS-10481'&&e.versionNo===1&&e.terms.tiers[0].at===5&&S.persona===${JSON.stringify(A)}})()`));
  await click('[data-act=p-open][data-to=home]');
  ok('C: new buyer sees their own dashboard, not Maya’s', (await txt('.p-hello h1')) === 'Hi Alice' && await ev(`location.hash==='#/p/home'`));
  ok('C: new buyer progress starts at zero under the original terms', (await txt('.pc-num b')) === '0' && /of 5/.test(await txt('.pc-num small')) && await ev(`MY_CAMPS().join()==='unlock'`));
  ok('C: dashboard shows only campaigns the buyer joined', await ev(`document.querySelectorAll('.pc-rail .pc').length===1`));
  // publish v2
  await hashTo('seller/recovery'); await click('[data-act=terms-publish]');
  ok('C: publishing creates campaign version 2 (frozen) and the seller UI says so', await ev(`campRec('unlock').published===2 && campRec('unlock').versions.length===2 && Object.isFrozen(campRec('unlock').versions[1].terms)`) && /Terms v2 published/.test(await txt('.terms-bar')));
  ok('C: campaign views use the published version (tiers 3/6, "Terms v2")', await ev(`campaign('unlock').tiers.map(t=>t.at).join()==='3,6'`));
  await hashTo('seller/campaign/unlock');
  ok('C: campaign detail shows the version', /Terms v2/.test(await txt('.camp-meta')));
  await buy('bob@example.org');
  ok('C: a new receipt after publishing shows v2 terms (3 and 6)', (await ladder('.th-card.recover')) === '0,3,6', await ladder('.th-card.recover'));
  await click('[data-act=th-join]');
  ok('C: new enrollment receives the newly published terms', await ev(`(()=>{const e=enrollmentOf(${JSON.stringify(B)},'unlock');return e.versionNo===2&&e.terms.tiers.map(t=>t.at).join()==='3,6'&&e.sourceOrderId==='KS-10482'})()`));
  await click('[data-act=p-open][data-to=home]');
  ok('C: Bob’s dashboard: own identity, zero progress, v2 threshold', (await txt('.p-hello h1')) === 'Hi Bob' && (await txt('.pc-num b')) === '0' && /of 3/.test(await txt('.pc-num small')));
  await ev(`ACT.sim({dataset:{v:'signup'}})`); await ev(`ACT.sim({dataset:{v:'confirm'}})`); await sleep(200);
  ok('C: Bob’s simulated activity counts for Bob only', await ev(`(()=>{const pb=activeIdentity().person;return DEMO.progress(pb,'unlock').metric===1&&DEMO.progress(identityList().find(i=>i.id===${JSON.stringify(A)}).person,'unlock').metric===0&&DEMO.progress(0,'unlock').metric===${mayaBase}})()`));
  await hashTo('p/share');
  ok('C: Bob’s share kit shows his enrolled terms (v2: 3 and 6)', /Terms version 2/.test(await txt('.terms-card')) && /3 verified signups/.test(await txt('.terms-card')) && /6 verified signups/.test(await txt('.terms-card')), await txt('.terms-card'));
  await reload();
  ok('C: reload preserves identity, enrollment and progress', await ev(`S.persona===${JSON.stringify(B)} && MY_CAMPS().join()==='unlock' && enrollmentOf(S.persona,'unlock').versionNo===2 && DEMO.progress(MYP(),'unlock').metric===1`));
  await hashTo('p/home');
  ok('C: reload still shows Bob’s dashboard', (await txt('.p-hello h1')) === 'Hi Bob');
  await ev(`(()=>{const s=document.querySelector('.pt-as select');s.value=${JSON.stringify(A)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(250);
  ok('C: switching to Alice shows Alice’s own data (v1 terms, zero progress, her own share kit)', (await txt('.p-hello h1')) === 'Hi Alice' && /of 5/.test(await txt('.pc-num small')) && (await txt('.pc-num b')) === '0');
  await hashTo('p/share');
  ok('C: Alice’s share kit keeps her original terms (v1: 5 and 10)', /Terms version 1/.test(await txt('.terms-card')) && /5 verified signups/.test(await txt('.terms-card')) && /10 verified signups/.test(await txt('.terms-card')));
  await ev(`(()=>{const s=document.querySelector('.pt-as select');s.value='maya';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(250);
  ok('C: Maya remains selectable and unchanged (7 verified, thresholds 5/10, her rewards)', (await txt('.p-hello h1')) === 'Hi Maya' && await ev(`DEMO.progress(0,'unlock').metric===${mayaBase} && DEMO.progress(0,'unlock').c.tiers.map(t=>t.at).join()==='5,10' && myRewards().length===2`));
  ok('C: per-persona participant state is kept separate', await ev(`Object.keys(S.pstates).sort().join()===${JSON.stringify([A, B].sort().join())} && S.participant.displayName==='Maya O.'`));
  await buy('carol@example.org');
  ok('C: a later receipt for another buyer uses published v2 (3 and 6)', (await ladder('.th-card.recover')) === '0,3,6');
  for (const r of ['seller/leaderboard', 'seller/campaigns', 'seller/campaign/unlock', 'seller/rewards', 'seller/review', 'seller/recovery', 'p/home', 'p/rewards', 'p/activity', 'p/leaderboard', 'p/campaign/unlock']) {
    const before = errors.length; await hashTo(r); const n = await ev(`document.getElementById('app').innerText.length`); ok(`C smoke with buyer identities #/${r}`, n > 40 && errors.length === before, errors.slice(before).join('; '));
  }

  /* =============== Stable reward identity =============== */
  await fresh();
  ok('R: reward ids are stable keys (person, campaign, tier), never positional', await ev(`DEMO.REWARDS.length>50 && DEMO.REWARDS.every(w=>w.id===\`rw_p\${w.p}_\${DEMO.CAMPAIGNS[w.c].id}_t\${w.tier}\`) && new Set(DEMO.REWARDS.map(w=>w.id)).size===DEMO.REWARDS.length`));
  ok('R: Maya’s coupon keeps its story id and status', await ev(`(()=>{const w=DEMO.REWARDS.find(x=>x.id==='rw_p0_unlock_t0');return !!w&&w.code==='MAYA-STUDIO-50'&&rewardStatus(w)==='issued'})()`));
  await ev(`(()=>{const w=DEMO.REWARDS.find(x=>x.p>0&&x.p<PEOPLE_BASE&&rewardStatus(x)!=='redeemed');S.fulfilled[w.id]='redeemed';window.__marked=w.id;save();})()`);
  const snap = await ev(`JSON.stringify(Object.fromEntries(DEMO.REWARDS.map(w=>[w.id,rewardStatus(w)])))`);
  const markedId = await ev(`window.__marked`);
  await buy('rita@example.org'); await click('[data-act=th-join]'); await click('[data-act=p-open][data-to=home]');
  for (let i = 0; i < 5; i++) { await ev(`ACT.sim({dataset:{v:'signup'}})`); await ev(`ACT.sim({dataset:{v:'confirm'}})`); }
  const RID = idOf('rita@example.org');
  const rp = await ev(`activeIdentity().person`);
  ok('R: unlocking a reward adds a new id tied to the buyer’s person, enrollment and tier', await ev(`(()=>{const w=DEMO.REWARDS.filter(x=>x.p===${rp});return w.length===1&&w[0].id==='rw_p${rp}_unlock_t0'&&enrollmentOf(${JSON.stringify(RID)},'unlock').terms.tiers[0].at===5})()`));
  const after = JSON.parse(await ev(`JSON.stringify(Object.fromEntries(DEMO.REWARDS.map(w=>[w.id,rewardStatus(w)])))`)), before = JSON.parse(snap);
  ok('R: every earlier reward kept its id and status after new activity and a new unlock', Object.keys(before).every(k => after[k] === before[k]), Object.keys(before).filter(k => after[k] !== before[k]).join());
  ok('R: the fulfilled mark stayed on the same reward', after[markedId] === 'redeemed' && await ev(`S.fulfilled[${JSON.stringify(markedId)}]==='redeemed'`));
  ok('R: the new reward did not inherit any fulfillment mark', !(`rw_p${rp}_unlock_t0` in await ev(`S.fulfilled`)) && after[`rw_p${rp}_unlock_t0`] !== 'redeemed');
  await ev(`ACT['p-claim-ok']({dataset:{v:'rw_p${rp}_unlock_t0'}})`);
  const after2 = JSON.parse(await ev(`JSON.stringify(Object.fromEntries(DEMO.REWARDS.map(w=>[w.id,rewardStatus(w)])))`));
  ok('R: claiming Rita’s reward changes only Rita’s reward', Object.keys(after).every(k => k === `rw_p${rp}_unlock_t0` ? after2[k] === 'redeemed' : after2[k] === after[k]));
  await ev(`switchPersona('maya')`);
  for (let i = 0; i < 3; i++) { await ev(`ACT.sim({dataset:{v:'signup'}})`); await ev(`ACT.sim({dataset:{v:'confirm'}})`); }
  const after3 = JSON.parse(await ev(`JSON.stringify(Object.fromEntries(DEMO.REWARDS.map(w=>[w.id,rewardStatus(w)])))`));
  ok('R: Maya unlocking her next tier adds rw_p0_unlock_t1 and disturbs nothing else', 'rw_p0_unlock_t1' in after3 && Object.keys(after2).every(k => after3[k] === after2[k]));
  await reload();
  ok('R: statuses and marks survive a reload unchanged', JSON.stringify(JSON.parse(await ev(`JSON.stringify(Object.fromEntries(DEMO.REWARDS.map(w=>[w.id,rewardStatus(w)])))`))) === JSON.stringify(after3));
  ok('R: legacy positional marks are dropped, not misapplied', await ev(`(()=>{S.fulfilled.rw3='redeemed';prepareState();return !('rw3' in S.fulfilled)})()`));

  /* =============== Reward-coupon redemption =============== */
  await fresh();
  const addon = async q => { await hashTo('checkout/addon' + q); };
  const cardTxt = () => txt('.th-card');
  const statusSnap = () => ev(`JSON.stringify(Object.fromEntries(DEMO.REWARDS.map(w=>[w.id,rewardStatus(w)])))`);
  await hashTo('p/rewards'); await ev(`ACT['p-reveal']({dataset:{v:'rw_p0_unlock_t0'}})`);
  ok('D: Maya’s coupon links to checkout by its stable reward id', await ev(`!!document.querySelector('a[href*="checkout/addon?reward=rw_p0_unlock_t0"]')`));
  await addon('?reward=rw_p0_unlock_t0');
  ok('D: checkout quote for Maya’s coupon: $20.00 − $10.00 = $10.00 (integer cents)', /\$20\.00/.test(await cardTxt()) && /−\$10\.00/.test(await cardTxt()) && /Total\$10\.00/.test(await cardTxt()) && /Maya O\./.test(await cardTxt()), await cardTxt());
  await addon('?coupon=MAYA-STUDIO-50');
  ok('D: legacy ?coupon=CODE resolves to the active participant’s own reward', /Total\$10\.00/.test(await cardTxt()));
  await addon('?coupon=NOPE');
  ok('D: unknown code is rejected with no pay button', /can’t be used here/.test(await cardTxt()) && await ev(`!document.querySelector('[data-act=addon-pay]')`));
  await addon('?reward=rw_p0_ambassador_t0');
  ok('D: an already-redeemed reward is rejected', /already been redeemed/.test(await cardTxt()) && await ev(`!document.querySelector('[data-act=addon-pay]')`));
  const otherId = await ev(`DEMO.REWARDS.find(w=>w.p!==0).id`);
  await addon('?reward=' + otherId);
  ok('D: another seeded participant’s reward is rejected for Maya', /belongs to another participant/.test(await cardTxt()) && await ev(`!document.querySelector('[data-act=addon-pay]')`));
  ok('D: direct pay attempt on another participant’s reward is refused', await ev(`(()=>{const n=ENT().orders.length;ACT['addon-pay']({dataset:{v:${JSON.stringify(otherId)}}});return ENT().orders.length===n&&!ENT().redemptions[${JSON.stringify(otherId)}]})()`));
  for (let i = 0; i < 3; i++) { await ev(`ACT.sim({dataset:{v:'signup'}})`); await ev(`ACT.sim({dataset:{v:'confirm'}})`); }
  await addon('?reward=rw_p0_unlock_t1');
  ok('D: a non-coupon reward (free product tier) is not redeemable here', /isn’t a Studio Pack coupon/.test(await cardTxt()) && await ev(`!document.querySelector('[data-act=addon-pay]')`));
  const beforeSnap = await statusSnap();
  await addon('?reward=rw_p0_unlock_t0');
  await click('[data-act=addon-pay]'); await sleep(200);
  const oid = await ev(`location.hash.split('/').pop()`);
  ok('D: paying creates a simulated order and opens its receipt', /^KS-\d+$/.test(oid) && /Studio Pack added/.test(await txt('.th-receipt h1')));
  ok('D: receipt lines, discount and total match the quote', /Studio Pack add-on · \$20\.00/.test(await txt('.th-items')) && /Discount · −\$10\.00/.test(await txt('.th-items')) && /\$10\.00/.test(await txt('.th-receipt p')) && /rw_p0_unlock_t0|MAYA-STUDIO-50/.test(await ev(`JSON.stringify(ENT().orders.at(-1).reward)`)));
  ok('D: order is a frozen integer-cent snapshot tied to the reward', await ev(`(()=>{const o=orderById(${JSON.stringify(oid)});return Object.isFrozen(o)&&o.totalCents===1000&&o.discountCents===1000&&o.lines[0].cents===2000&&o.reward.id==='rw_p0_unlock_t0'&&o.test===true&&o.kind==='reward-addon'})()`));
  ok('D: no recovery offer is shown on a reward receipt', await ev(`!document.querySelector('.recover')`));
  ok('D: redemption persisted against the stable reward id and order', await ev(`ENT().redemptions['rw_p0_unlock_t0'].orderId===${JSON.stringify(oid)} && rewardStatus(DEMO.REWARDS.find(w=>w.id==='rw_p0_unlock_t0'))==='redeemed'`));
  const afterPay = JSON.parse(await statusSnap()), beforeS = JSON.parse(beforeSnap);
  ok('D: only that reward changed status; others untouched', Object.keys(beforeS).every(k => k === 'rw_p0_unlock_t0' ? afterPay[k] === 'redeemed' : afterPay[k] === beforeS[k]));
  await addon('?reward=rw_p0_unlock_t0');
  ok('D: duplicate redemption is blocked and links to the original receipt', /already been redeemed/.test(await cardTxt()) && await ev(`!!document.querySelector('a[href="#/thanks/${oid}"]')`));
  ok('D: a second payment attempt creates no order', await ev(`(()=>{const n=ENT().orders.length;ACT['addon-pay']({dataset:{v:'rw_p0_unlock_t0'}});return ENT().orders.length===n})()`));
  await hashTo('p/rewards');
  ok('D: Maya’s rewards page shows the redemption with its order', new RegExp('Redeemed on order ' + oid).test(await txt('.rcard.rc-redeemed')) || await ev(`[...document.querySelectorAll('.rcard')].some(c=>c.textContent.includes('Redeemed on order ${oid}'))`));
  await reload();
  ok('D: redemption, order and receipt persist after reload', await ev(`ENT().redemptions['rw_p0_unlock_t0'].orderId===${JSON.stringify(oid)} && Object.isFrozen(orderById(${JSON.stringify(oid)}))`));
  await hashTo('thanks/' + oid);
  ok('D: receipt renders from the stored order after reload', /Studio Pack added/.test(await txt('.th-receipt h1')) && /\$10\.00/.test(await txt('.th-receipt')));

  // another participant: frozen terms and isolation
  await buy('dana@example.org'); await click('[data-act=th-join]');
  await ev(`(()=>{setTermField('halfPct',25);const r=publishTerms('unlock');projectCampaigns();syncExtra();save();return r.no})()`);
  for (let i = 0; i < 5; i++) { await ev(`ACT.sim({dataset:{v:'signup'}})`); await ev(`ACT.sim({dataset:{v:'confirm'}})`); }
  const DP = await ev(`activeIdentity().person`), DR = `rw_p${DP}_unlock_t0`;
  await addon('?reward=rw_p0_unlock_t1');
  ok('D: a buyer cannot open Maya’s reward', /belongs to another participant/.test(await cardTxt()));
  await addon('?reward=' + DR);
  ok('D: redemption uses the buyer’s enrolled terms (v1 = 50%), not newer v2 (25%)', /Total\$10\.00/.test(await cardTxt()) && /50% off/.test(await cardTxt()), await cardTxt());
  await click('[data-act=addon-pay]'); await sleep(200);
  const doid = await ev(`location.hash.split('/').pop()`);
  ok('D: the buyer’s order carries their own email, reward and enrollment version', await ev(`(()=>{const o=orderById(${JSON.stringify(doid)});return o.email==='dana@example.org'&&o.reward.id===${JSON.stringify(DR)}&&o.reward.versionNo===1&&o.parentOrderId!==null&&o.totalCents===1000})()`));
  ok('D: redeeming the buyer’s reward leaves Maya’s redemption intact and separate', await ev(`ENT().redemptions['rw_p0_unlock_t0'].orderId===${JSON.stringify(oid)} && ENT().redemptions[${JSON.stringify(DR)}].orderId===${JSON.stringify(doid)} && ENT().redemptions[${JSON.stringify(DR)}].identityId!=='maya'`));
  await ev(`switchPersona('maya')`); await addon('?reward=' + DR);
  ok('D: Maya cannot open or redeem the buyer’s reward', /belongs to another participant/.test(await cardTxt()));

  /* =============== Foundation Integrity E: campaign builder on versioned terms, consistent aggregates =============== */
  await fresh();
  const chg = async (sel, v) => { await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(String(v))};e.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(220); };
  const inject = (person, cid, rec) => ev(`(()=>{S.extra.push({p:${person},c:DEMO.ci[${JSON.stringify(cid)}],d:DEMO.DAYS-1,s:0,raw:0,uniq:0,qual:0,rb:0,rr:0,ro:0,rs:0,ev:0,ep:0,er:0,sales:0,rev:0,...${JSON.stringify(rec)}});syncExtra();save();})()`);
  const personOf = id => ev(`identityList().find(i=>i.id===${JSON.stringify(id)}).person`);
  const lastOrder = () => ev(`ENT().orders[ENT().orders.length-1].id`);
  const publishVia = async () => { await click('[data-act=b-launch]'); await click('[data-act=b-launched]'); await sleep(250); };
  const sumMetric = cid => ev(`DEMO.PEOPLE.filter(p=>p.joined[${JSON.stringify(cid)}]!=null).reduce((s,p)=>s+DEMO.progress(p.idx,${JSON.stringify(cid)}).metric,0)`);
  const aggM = cid => ev(`DEMO.agg({range:'all',campaign:'all'}).byC[DEMO.ci[${JSON.stringify(cid)}]].m`);
  const E_CID = 'c_spring-referral-sprint';
  const baseCount = await ev(`DEMO.CAMPAIGNS.length`);
  ok('E: seeded campaign aggregates equal the sum of participant progress', await ev(`(()=>{const A=DEMO.agg({range:'all',campaign:'all'});return DEMO.CAMPAIGNS.every((c,i)=>A.byC[i].m===DEMO.PEOPLE.filter(p=>p.joined[c.id]!=null).reduce((s,p)=>s+DEMO.progress(p.idx,c.id).metric,0))})()`));

  // --- create, save as a draft, edit, publish
  await hashTo('seller/builder');
  await click('[data-act=b-mech][data-v=traffic]');
  await setVal('input[data-k=name]', 'Spring Referral Sprint');
  await chg('[data-k="tiers.0.at"]', 20); await chg('[data-k="tiers.1.at"]', 50);
  ok('E: an unsaved new campaign is not a campaign (no record, no list entry, no reporting)', await ev(`!Object.values(S.camps).some(r=>r.created) && DEMO.CAMPAIGNS.length===${baseCount} && DEMO.agg({range:'all'}).byC.length===${baseCount}`));
  await click('[data-act=b-save]');
  ok('E: Save draft creates an unpublished campaign draft in the version store', await ev(`(()=>{const r=S.camps[${JSON.stringify(E_CID)}];return !!r&&r.created&&r.published===0&&r.versions.length===0&&r.draft.name==='Spring Referral Sprint'&&r.draft.mechanic==='traffic'&&r.draft.tiers.map(t=>t.at).join()==='20,50'&&r.draft.unit==='qualified visitors'})()`));
  ok('E: an unpublished draft is not in campaigns, reports or filters, and shows as a draft card', await ev(`!campaign(${JSON.stringify(E_CID)}) && DEMO.CAMPAIGNS.length===${baseCount} && !!document.querySelector('a.camp.draft[href="#/seller/builder/${E_CID}"]')`));
  await reload();
  ok('E: the draft survives a reload and the builder reopens it', await ev(`!!S.camps[${JSON.stringify(E_CID)}]`) && (await (async () => { await hashTo('seller/builder/' + E_CID); return (await ev(`document.querySelector('input[data-k=name]').value`)) === 'Spring Referral Sprint' && (await ev(`document.querySelector('[data-k="tiers.0.at"]').value`)) === '20'; })()));
  await chg('[data-k="tiers.0.at"]', 25);
  await publishVia();
  ok('E: publishing creates terms v1 and adds the campaign to the projection', await ev(`(()=>{const r=S.camps[${JSON.stringify(E_CID)}];return r.published===1&&r.versions.length===1&&r.versions[0].terms.tiers[0].at===25&&DEMO.ci[${JSON.stringify(E_CID)}]===${baseCount}&&campaign(${JSON.stringify(E_CID)}).tiers.map(t=>t.at).join()==='25,50'&&campaign(${JSON.stringify(E_CID)}).mechanic==='traffic'&&termsState(${JSON.stringify(E_CID)})==='published'})()`));
  ok('E: the published campaign has a drilldown page and appears in the list', /Spring Referral Sprint/.test(await txt('#app')) && await ev(`location.hash==='#/seller/campaign/${E_CID}'`));
  await reload();
  ok('E: the published campaign persists after reload with its terms', await ev(`campaign(${JSON.stringify(E_CID)})?.tiers[0].at===25 && DEMO.ci[${JSON.stringify(E_CID)}]===${baseCount}`));

  // --- new vs existing enrollments in a created campaign
  await buy('erin@example.org');
  const erinOrder = await lastOrder();
  const E_ER = await ev(`(()=>{const {en,ident}=enrollBuyer(orderById(${JSON.stringify(erinOrder)}),${JSON.stringify(E_CID)});return JSON.stringify({v:en.versionNo,at:en.terms.tiers[0].at,p:ident.person})})()`).then(JSON.parse);
  ok('E: a new enrollment receives the published terms (v1, threshold 25)', E_ER.v === 1 && E_ER.at === 25);
  await inject(E_ER.p, E_CID, {raw: 30, uniq: 30, qual: 30});
  ok('E: Erin unlocks her first reward at 30 visitors under v1', await ev(`DEMO.progress(${E_ER.p},${JSON.stringify(E_CID)}).unlocked.length===1 && DEMO.REWARDS.some(w=>w.id==='rw_p${E_ER.p}_${E_CID}_t0')`));
  await hashTo('seller/builder/' + E_CID); await chg('[data-k="tiers.0.at"]', 40);
  ok('E: draft isolation: a new draft changes neither published terms, enrollments, progress nor rewards', await ev(`campaign(${JSON.stringify(E_CID)}).tiers[0].at===25 && S.camps[${JSON.stringify(E_CID)}].draft.tiers[0].at===40 && termsState(${JSON.stringify(E_CID)})==='changes' && enrollmentOf(identityList().find(i=>i.person===${E_ER.p}).id,${JSON.stringify(E_CID)}).terms.tiers[0].at===25 && DEMO.progress(${E_ER.p},${JSON.stringify(E_CID)}).unlocked.length===1`));
  await hashTo('seller/campaign/' + E_CID);
  ok('E: the drilldown flags unpublished draft changes', /Unpublished changes/.test(await txt('.cfg')));
  await hashTo('seller/builder/' + E_CID); await publishVia();
  ok('E: publishing again creates v2 and keeps v1 immutable', await ev(`(()=>{const r=S.camps[${JSON.stringify(E_CID)}];return r.published===2&&r.versions.length===2&&r.versions[0].terms.tiers[0].at===25&&r.versions[1].terms.tiers[0].at===40&&Object.isFrozen(r.versions[0])&&campaign(${JSON.stringify(E_CID)}).tiers[0].at===40})()`));
  await buy('frank@example.org');
  const frankOrder = await lastOrder();
  const E_FR = await ev(`(()=>{const {en,ident}=enrollBuyer(orderById(${JSON.stringify(frankOrder)}),${JSON.stringify(E_CID)});return JSON.stringify({v:en.versionNo,at:en.terms.tiers[0].at,p:ident.person})})()`).then(JSON.parse);
  ok('E: a participant who joins after v2 receives v2 (threshold 40)', E_FR.v === 2 && E_FR.at === 40);
  await inject(E_FR.p, E_CID, {raw: 30, uniq: 30, qual: 30});
  ok('E: the same 30 visitors unlock for the v1 participant but not for the v2 participant', await ev(`DEMO.progress(${E_ER.p},${JSON.stringify(E_CID)}).unlocked.length===1 && DEMO.progress(${E_FR.p},${JSON.stringify(E_CID)}).unlocked.length===0 && DEMO.progress(${E_FR.p},${JSON.stringify(E_CID)}).remaining===10 && !DEMO.REWARDS.some(w=>w.id==='rw_p${E_FR.p}_${E_CID}_t0') && DEMO.REWARDS.some(w=>w.id==='rw_p${E_ER.p}_${E_CID}_t0')`));
  ok('E: seller aggregate for the campaign equals the participants’ progress (60 = 30 + 30)', (await aggM(E_CID)) === 60 && (await sumMetric(E_CID)) === 60);
  await hashTo('seller/campaigns');
  const cardTier0 = await ev(`document.querySelector('a.camp[href="#/seller/campaign/${E_CID}"] .tier small')?.textContent`);
  ok('E: campaign list counts unlocks per participant terms (1, not 2)', cardTier0 === '1 unlocked', cardTier0);
  ok('E: the list says when participants are on earlier terms', /1 participant is on earlier terms/.test(await txt(`a.camp[href="#/seller/campaign/${E_CID}"]`)));
  await hashTo('seller/campaign/' + E_CID);
  ok('E: drilldown separates terms versions (v2 current, v1) with their own participant counts', await ev(`[...document.querySelectorAll('.vh')].map(h=>h.textContent.trim()).join('|')==='Terms v2 (current) · 1 participant|Terms v1 · 1 participant'`), await ev(`[...document.querySelectorAll('.vh')].map(h=>h.textContent.trim()).join('|')`));
  ok('E: each version’s buckets add up to its participants', await ev(`[...document.querySelectorAll('.vh')].every(h=>{const n=+h.textContent.match(/(\\d+) participant/)[1];const rows=[...h.nextElementSibling.querySelectorAll('table tbody tr')];return rows.reduce((s,r)=>s+(+r.lastElementChild.textContent),0)===n})`));
  ok('E: Erin shows against her v1 ladder, Frank against v2', await ev(`(()=>{const t=document.querySelector('.tbl').textContent;return /terms v1/.test(t)&&/terms v2/.test(t)})()`));
  await reload();
  ok('E: enrollments, progress, rewards and aggregates are identical after reload', await ev(`DEMO.progress(${E_ER.p},${JSON.stringify(E_CID)}).unlocked.length===1 && DEMO.progress(${E_FR.p},${JSON.stringify(E_CID)}).unlocked.length===0 && DEMO.agg({range:'all'}).byC[DEMO.ci[${JSON.stringify(E_CID)}]].m===60 && S.camps[${JSON.stringify(E_CID)}].published===2`));

  // --- editing a seeded campaign through the builder (Studio Pack Unlock)
  await fresh();
  ok('E: the older ?from=<id> builder link opens that campaign’s draft', await (async () => { await hashTo('seller/builder?from=unlock'); return (await ev(`S.builderCid`)) === 'unlock' && (await ev(`document.querySelector('input[data-k=name]').value`)) === 'Studio Pack Unlock'; })());
  ok('E: opening the builder changes nothing: draft equals published', await ev(`termsState('unlock')==='published'`));
  await buy('alice@example.org'); await click('[data-act=th-join]');
  const U_AL = await personOf(idOf('alice@example.org'));
  await hashTo('seller/builder/unlock'); await chg('[data-k="tiers.0.at"]', 4);
  ok('E: the builder and the recovery page edit the SAME campaign draft', await ev(`S.camps.unlock.draft.tiers[0].at===4 && recoveryTerms(draftTerms('unlock')).half===4`));
  await hashTo('seller/recovery');
  ok('E: the recovery preview shows the builder’s draft thresholds (4 and 10), published terms unchanged', (await ladder('.prev-light')) === '0,4,10' && await ev(`campaign('unlock').tiers[0].at===5 && DEMO.progress(0,'unlock').c.tiers[0].at===5`));
  ok('E: reward economics are untouched by editing a threshold (recovery halfPct stays 50)', await ev(`S.camps.unlock.draft.recovery.halfPct===50 && S.camps.unlock.draft.tiers[0].kind==='Coupon' && S.camps.unlock.draft.tiers[1].kind==='Free product'`));
  await hashTo('seller/builder/unlock'); await publishVia();
  ok('E: publishing the builder draft makes Studio Pack Unlock v2 (threshold 4); v1 is kept', await ev(`S.camps.unlock.published===2&&S.camps.unlock.versions[0].terms.tiers[0].at===5&&campaign('unlock').tiers[0].at===4`));
  await buy('bob@example.org'); await click('[data-act=th-join]');
  const U_BO = await personOf(idOf('bob@example.org'));
  ok('E: Maya and Alice keep v1 (5); Bob enrolls under v2 (4)', await ev(`DEMO.progress(0,'unlock').c.tiers[0].at===5 && enrollmentOf(${JSON.stringify(idOf('alice@example.org'))},'unlock').terms.tiers[0].at===5 && enrollmentOf(${JSON.stringify(idOf('bob@example.org'))},'unlock').versionNo===2 && enrollmentOf(${JSON.stringify(idOf('bob@example.org'))},'unlock').terms.tiers[0].at===4`));
  await inject(U_AL, 'unlock', {raw: 4, uniq: 4, qual: 4, ev: 4}); await inject(U_BO, 'unlock', {raw: 4, uniq: 4, qual: 4, ev: 4});
  ok('E: four verified signups unlock Bob’s reward (v2) but not Alice’s (v1), and no history is re-evaluated', await ev(`DEMO.progress(${U_AL},'unlock').unlocked.length===0 && DEMO.progress(${U_AL},'unlock').remaining===1 && DEMO.progress(${U_BO},'unlock').unlocked.length===1 && !DEMO.REWARDS.some(w=>w.id==='rw_p${U_AL}_unlock_t0') && DEMO.REWARDS.some(w=>w.id==='rw_p${U_BO}_unlock_t0') && DEMO.REWARDS.some(w=>w.id==='rw_p0_unlock_t0')`));
  ok('E: seeded unlock aggregate equals participant progress across both versions', (await aggM('unlock')) === (await sumMetric('unlock')));
  await hashTo('seller/campaigns');
  const expUnlocked = await ev(`DEMO.PEOPLE.filter(p=>p.joined.unlock!=null).filter(p=>DEMO.progress(p.idx,'unlock').metric>=enrollmentFor(p.idx,'unlock').terms.tiers[0].at).length`);
  const naiveUnlocked = await ev(`DEMO.PEOPLE.filter(p=>p.joined.unlock!=null).filter(p=>DEMO.progress(p.idx,'unlock').metric>=campaign('unlock').tiers[0].at).length`);
  const shownUnlocked = await ev(`+document.querySelector('a.camp[href="#/seller/campaign/unlock"] .tier small').textContent.match(/\\d+/)[0]`);
  ok('E: the Unlock card counts unlocks against each participant’s own terms, not the newest threshold', shownUnlocked === expUnlocked && naiveUnlocked > expUnlocked, [shownUnlocked, expUnlocked, naiveUnlocked].join());
  await hashTo('seller/campaign/unlock');
  ok('E: Unlock drilldown shows v2 (current) and v1 groups that add up to the enrolled participants', await ev(`(()=>{const hs=[...document.querySelectorAll('.vh')];if(hs.length!==2||!/^Terms v2 \\(current\\)/.test(hs[0].textContent.trim())||!/^Terms v1/.test(hs[1].textContent.trim()))return false;const tot=hs.reduce((s,h)=>s+(+h.textContent.match(/(\\d+) participant/)[1]),0);const rows=hs.every(h=>[...h.nextElementSibling.querySelectorAll('table tbody tr')].reduce((s,r)=>s+(+r.lastElementChild.textContent),0)===+h.textContent.match(/(\\d+) participant/)[1]);return rows&&tot===DEMO.PEOPLE.filter(p=>p.joined.unlock!=null).length})()`));
  await buy('carol@example.org');
  ok('E: a later buyer’s receipt offers the published v2 ladder (4 and 10)', (await ladder('.th-card.recover')) === '0,4,10', await ladder('.th-card.recover'));

  // --- reward eligibility and redemption are unchanged by the new builder and versions
  await ev(`switchPersona('maya')`); await hashTo('checkout/addon?reward=rw_p0_unlock_t0');
  ok('E: Maya’s coupon still quotes $20.00 − $10.00 = $10.00 after v2', /Total\$10\.00/.test(await txt('.th-card')));
  await click('[data-act=addon-pay]'); await sleep(200);
  const mayaOrder = await ev(`location.hash.split('/').pop()`);
  ok('E: Maya redeems; order frozen with her enrollment version (1)', await ev(`(()=>{const o=orderById(${JSON.stringify(mayaOrder)});return o.kind==='reward-addon'&&o.totalCents===1000&&o.reward.versionNo===1&&ENT().redemptions['rw_p0_unlock_t0'].orderId===o.id})()`));
  await ev(`switchPersona(${JSON.stringify(idOf('bob@example.org'))})`); await hashTo('checkout/addon?reward=rw_p' + U_BO + '_unlock_t0');
  ok('E: Bob’s v2-threshold reward redeems under the unchanged 50% economics ($10.00)', /Total\$10\.00/.test(await txt('.th-card')));
  await click('[data-act=addon-pay]'); await sleep(200);
  await hashTo('checkout/addon?reward=rw_p' + U_BO + '_unlock_t0');
  ok('E: a second redemption is still blocked', /already been redeemed/.test(await txt('.th-card')) && await ev(`!document.querySelector('[data-act=addon-pay]')`));
  await ev(`switchPersona(${JSON.stringify(idOf('alice@example.org'))})`); await hashTo('checkout/addon?reward=rw_p0_unlock_t0');
  ok('E: Alice cannot redeem Maya’s reward, and has no reward of her own yet', /belongs to another participant/.test(await txt('.th-card')));
  await hashTo('checkout/addon?reward=rw_p' + U_AL + '_unlock_t0');
  ok('E: Alice’s not-yet-unlocked reward id does not exist', /can’t be used here/.test(await txt('.th-card')));
  await reload();
  ok('E: redemptions and campaign versions persist after reload', await ev(`Object.keys(ENT().redemptions).length===2 && S.camps.unlock.published===2 && S.camps.unlock.versions.length===2`));

  // --- legacy saved builder drafts are carried into the version store
  await ev(`(()=>{S.drafts=[{...builderDefault('sales'),name:'Legacy saved draft'}];syncExtra();save();})()`);
  ok('E: older saved builder drafts become campaign drafts and the old store is retired', await ev(`!('drafts' in S) && Object.values(S.camps).some(r=>r.created&&!r.published&&r.draft.name==='Legacy saved draft'&&r.draft.mechanic==='sales'&&r.draft.refundDays===14)`));
  ok('E: seeded campaigns still project their original names and terms', await ev(`DEMO.CAMPAIGNS.slice(0,4).map(c=>c.name).join('|')==='Studio Pack Unlock|Launch Week Spread|Creator Ambassadors|Fall Points Race'`));

  /* =============== smoke =============== */
  const routes = ['hub', 'shop', 'shop/cutroom', 'shop/wave', 'page/cutroom', 'page/wave', 'thanks', 'seller/command', 'seller/studio', 'seller/recovery', 'seller/tracking', 'seller/leaderboard', 'p/home', 'checkout/addon?coupon=MAYA-STUDIO-50', 'seller/campaigns', 'seller/campaign/unlock', 'seller/builder', 'seller/builder/unlock'];
  for (const [w, h, m] of [[1280, 900, false], [390, 844, true]]) {
    await size(w, h, m);
    for (const r of routes) { const before = errors.length; await hashTo(r); const n = await ev(`document.getElementById('app').innerText.length`); ok(`smoke ${w}px #/${r}`, n > 40 && errors.length === before, errors.slice(before).join('; ')); }
  }
  ok('zero uncaught exceptions', errors.length === 0, errors.join(' | '));
  ok('no requests outside the local test server', reqs.every(u => u.startsWith(ORIGIN) || /^(data|about):/.test(u)), reqs.filter(u => !u.startsWith(ORIGIN) && !/^(data|about):/.test(u)).join(','));

  console.log(results.map(r => `${r[0]}  ${r[1]}${r[0] === 'FAIL' && r[2] ? '  [' + r[2] + ']' : ''}`).join('\n'));
  console.log(`\n${results.filter(r => r[0] === 'PASS').length}/${results.length} passed`);
  ws.close(); ch.kill(); server.close();
  process.exit(results.some(r => r[0] === 'FAIL') ? 1 : 0);
})().catch(e => { console.error('DRIVER ERROR', e); process.exit(2); });
