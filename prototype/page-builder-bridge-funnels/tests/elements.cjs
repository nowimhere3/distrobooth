'use strict';
/* node tests/elements.cjs [--screenshots <directory>] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, ok, open, size, sleep, send} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const check = async (name, expr) => ok(name, !!(await ev(expr)));
  const click = selector => ev(`document.querySelector(${q(selector)}).click()`);
  const select = id => click(`.st-vp .sp-s.sel [data-element="${id}"]`);
  const change = (selector, value) => ev(`(() => {const el=$( ${q(selector)} );el.value=${q(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const pulse = (selector, value) => ev(`(() => {const el=$( ${q(selector)} );el.value=${q(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const screenshot = async file => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show')`);
    await sleep(230);
    const {result} = await send('Page.captureScreenshot', {format:'png'});
    fs.writeFileSync(path.join(output, file), Buffer.from(result.data, 'base64'));
  };
  const undo = () => click('[data-act=st-draft-undo]');
  const redo = () => click('[data-act=st-draft-redo]');
  const publish = async () => {
    await click('.st-top [data-act=st-publish]');
    const headline = await ev(`$('#modal h2').textContent`);
    await click('#modal [data-act=close-modal]');
    return headline;
  };

  try {
    await send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    // Render the same authored document twice. The second render uses an explicit but unedited v1 preset.
    const samples = await ev(`[
      ...pageList().map(p=>({id:p.id,type:'sales'})),
      ...TEMPLATE_ORDER.map(template=>({template,type:'sales'})),
      ...Object.keys(BRIDGE_TEMPLATES).map(template=>({template,type:'bridge'})),
    ]`);
    const parity = [];
    for (const width of [1280, 390]) {
      await size(width, 900, width === 390);
      for (const {id, template, type} of samples) {
        const config = q({id, template, type});
        await ev(`(() => {
          const {id,template,type}=${config}, p=product('cutroom');
          window.testBridge=type==='bridge'?createBridgePage(p.id,template,affiliateActor()):null;
          window.testDoc=clone(testBridge?.draft||(id?pageById(id).draft:TEMPLATES[template].build(p)));
        })()`);
        const capture = async explicit => {
          await ev(`(() => {
            const draft=clone(testDoc);
            if (${explicit}) for (const s of draft.sections) materializeElements(s,${q(type)});
            $('#app').innerHTML='<main class="hosted">'+renderPage(draft,{bridge:testBridge})+'</main>';
            window.scrollTo(0,0);
          })()`);
          await ev('document.fonts.ready.then(()=>true)');
          const view = await ev(`(() => ({
            width:document.documentElement.scrollWidth,
            text:$('.sp').innerText,
            boxes:$$('.sp-s,.sp-s h1,.sp-s h2,.sp-s .sp-btn,.sp-s .sp-hero-art,.sp-s .sp-fig,.sp-s .sp-bul').filter(el=>el.getClientRects().length)
              .map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height]})
          }))()`);
          const shot = await send('Page.captureScreenshot', {format:'png',captureBeyondViewport:true});
          return {view, png:shot.result.data};
        };
        const legacy = await capture(false), materialized = await capture(true);
        const {boxes:textBoxes} = legacy.view;
        const {boxes:otherBoxes} = materialized.view;
        const same = legacy.view.text === materialized.view.text && legacy.view.width === width && materialized.view.width === width &&
          textBoxes.length === otherBoxes.length && textBoxes.every((r,i)=>r.every((v,j)=>Math.abs(v-otherBoxes[i][j])<=1));
        ok(`Legacy and explicit element geometry/text agree: ${width} ${type} ${id||template}`, same, JSON.stringify([legacy.view,materialized.view]));
        parity.push(legacy.png === materialized.png);
      }
    }
    ok('All 18 unchanged materialized renders match legacy screenshots byte for byte', parity.every(Boolean), parity.map((pass,i)=>pass?'':i).filter(String));

    await h.fresh();
    await size(1280, 900);
    await open('seller/studio');
    const seed = await ev('JSON.stringify(PAGE())');
    await h.clickOn('.st-vp [data-element=headline]');
    await check('Canvas selects a headline and shows its own inspector and outline', `S.studio.el==='headline' && !!$('.element-selected[data-element=headline]') && !!$('.st-element-crumb') && !!$('.st-right textarea[data-k=headline]') && !$('.st-right input[data-k=cta]')`);
    await ev(`$('.st-vp [data-element=headline]').focus()`);
    await h.key('Escape');
    await check('First Escape exits text without clearing element selection', `S.studio.el==='headline' && !document.activeElement.matches('[contenteditable]')`);
    await h.key('Escape');
    await check('Second Escape returns selection to the Hero section', `S.studio.sel==='hero' && !S.studio.el && !$('.element-selected')`);
    ok('Legacy selection and save leave the draft byte-identical', await ev('JSON.stringify(PAGE())') === seed);
    await select('cta');
    await check('The selected button inspector keeps its label separate from the existing price suffix', `$('.st-right [data-k=cta]').value==='Get Cutroom'`);
    await pulse('.st-right [data-k=cta]', 'Visit Cutroom');
    await check('Editing the button label preserves price and leaves the section in legacy form', `SEL().data.cta==='Visit Cutroom · $39' && !Object.hasOwn(SEL(),'els')`);
    await undo();

    await select('price');
    await check('The existing dollar suffix is a selectable promotional price, not a checkout price', `S.studio.el==='price' && $('.st-right').textContent.includes('Checkout uses the product’s price') && !Object.hasOwn(SEL(),'els')`);
    await screenshot('01-select-promotional-price-desktop.png');
    await click('[data-act=st-element-remove]');
    await check('First removal materializes v1, removes only price data and keeps the CTA and unchanged quote', `SEL().elsVersion===1 && SEL().els.some(n=>n.id==='cta') && !SEL().els.some(n=>n.id==='price') && !('price' in SEL().data) && SEL().data.cta==='Get Cutroom' && $('.st-vp .sp-hero .sp-btn').textContent==='Get Cutroom' && quote(product('cutroom')).total===3900`);
    await undo();
    ok('Undo returns exact legacy content and layout, including the original price identity', await ev('JSON.stringify(PAGE())') === seed && await ev(`S.studio.el==='price'`));
    await redo();
    await check('Redo reapplies the exact price removal', `SEL().elsVersion===1 && !SEL().els.some(n=>n.id==='price')`);
    await select('eyebrow');
    await click('[data-act=st-element-remove]');
    await check('Small heading removal leaves the original headline and section intact', `!('eyebrow' in SEL().data) && !$('.st-vp .sp-hero .sp-eyebrow') && !!$('.st-vp .sp-hero h1')`);
    await undo();
    await select('cta');
    await click('[data-act=st-element-remove]');
    await check('Hero CTA removal retains the argument and leaves the protected checkout', `!('cta' in SEL().data) && !$('.st-vp .sp-hero .sp-btn') && !!$('.st-vp .sp-hero .sp-lead') && !!$('.st-vp .sp-checkout')`);
    await select('art');
    await click('[data-act=st-element-remove]');
    await check('Hero picture can be removed on its own', `!('art' in SEL().data) && !$('.st-vp .sp-hero-art') && !!$('.st-vp .sp-hero h1')`);
    await undo();
    await check('Picture undo restores the original identity and media fields', `elementById(SEL(),'sales','art').t==='picture' && SEL().data.art==='product' && !!$('.st-vp .sp-hero-art')`);
    await select('trust');
    await click('[data-act=st-element-remove]');
    await check('Trust line removal leaves the Hero headline and picture', `!$('.st-vp .sp-hero .sp-trust') && !!$('.st-vp .sp-hero h1') && !!$('.st-vp .sp-hero-art')`);
    await select('sub');
    const beforeMove = await ev('JSON.stringify(SEL())');
    await click('[data-act=st-element-move][data-v="-1"]');
    await check('Move up changes element order without replacing stable IDs', `SEL().els.map(n=>n.id).indexOf('sub')<SEL().els.map(n=>n.id).indexOf('headline') && !!($('.st-vp .sp-hero .sp-lead').compareDocumentPosition($('.st-vp .sp-hero h1')) & Node.DOCUMENT_POSITION_FOLLOWING)`);
    await undo();
    ok('Undo restores exact position, data, and metadata', await ev('JSON.stringify(SEL())') === beforeMove);
    await redo();
    await click('[data-act=st-restore-layout]');
    await check('Restore original layout resets order while retaining authored content and removals', `SEL().els.map(n=>n.id).join() === 'eyebrow,headline,sub,art' && !('cta'in SEL().data) && SEL().data.sub===publishedRev(curPage()).doc.sections[0].data.sub`);

    await ev(`selectSection('checkout')`);
    await check('Checkout is an indivisible protected component', `ELEMENTS.checkout.protected && !$('.st-vp .sp-checkout [data-element]') && !$('.st-right [data-act=st-element-remove]') && !materializeElements(SEL(),'sales') && !!$('.st-vp [data-act=ck-pay]')`);
    await ev(`selectSection('hero')`);
    await select('headline');
    await click('.st-top [data-act=st-dev][data-v=mobile]');
    await click('.st-top a[href*="preview=1"]');
    await sleep(430);
    await check('Phone preview renders the new draft without mutating the published revision', `$('#preview-frame').contentWindow.innerWidth===390 && !$('#preview-frame').contentDocument.querySelector('.sp-hero .sp-btn') && publishedRev(pageById('pg_cutroom')).doc.sections[0].data.cta.includes('$39')`);
    await click('[data-act=pv-back]');
    await sleep(170);
    await check('Back to editor retains phone mode and the selected individual element', `S.studio.device==='mobile' && S.studio.sel==='hero' && S.studio.el==='headline' && !!$('.element-selected[data-element=headline]')`);
    await h.reload();
    await check('Reload preserves edited layout and selection while session history starts fresh', `curPage().id==='pg_cutroom' && !SEL().els.some(n=>n.id==='cta') && S.studio.el==='headline' && $('[data-act=st-draft-undo]').disabled`);
    await size(390, 844, true);
    await check('Edited phone canvas remains within the document width', `document.documentElement.scrollWidth<=innerWidth && !!$('.element-selected[data-element=headline]')`);
    await ev(`window.scrollTo(0, scrollY + $('.st-stage').getBoundingClientRect().top - $('.pbar').offsetHeight - 12)`);
    await screenshot('02-edited-hero-phone.png');
    await size(1280, 900);

    const sellerPageId = await ev('curPage().id');
    await change('.st-pgsel', 'pg_wave');
    await check('Changing pages clears element selection and history is isolated', `curPage().id==='pg_wave' && !S.studio.el && $('[data-act=st-draft-undo]').disabled`);
    await change('.st-pgsel', sellerPageId);
    await ev(`(() => {
      const doc=PAGE();
      const cta=doc.sections.find(s=>s.type==='cta');
      if(cta) removeSectionElement(cta,'sales','button');
      doc.sections=doc.sections.filter(s=>s.type!=='checkout');
      save(); render();
    })()`);
    await check('Seller needs no checkout when there are no rendered checkout destinations', `!pageChecks(PAGE(),curPage()).some(i=>i.id==='no-checkout')`);
    ok('Seller publishes without a promotional Hero price, Hero CTA or checkout when no purchase link remains', (await publish()).includes('Page published'));
    await open('page/cutroom');
    await check('Published page uses revision 2 without altering the frozen revision 1', `!$('.sp-hero .sp-btn') && !$('.sp-checkout') && pageById('pg_cutroom').published===2 && pageById('pg_cutroom').revisions[0].doc.sections[0].data.cta.includes('$39')`);
    await screenshot('03-published-sales-page-without-hero-cta.png');

    await open('a/promote/wave');
    await click('[data-act=af-create][data-v=review]');
    await sleep(180);
    const bridge = await ev(`({id:curPage().id,path:bridgePath(curPage())})`);
    await ev(`(() => {
      const d=PAGE();
      d.sections[0].data.sub=rt(P('An independent review.'),P({text:'Go to Waveform',link:'@checkout'}));
      d.sections.find(s=>s.type==='text').data.body='Review Waveform’s vendor details.';
      save(); render();
    })()`);
    await select('cta');
    await click('[data-act=st-element-remove]');
    await check('Affiliate Hero button removal leaves the other protected vendor destination', `!$('.st-vp .sp-hero .sp-btn') && !!$('.st-vp .sp-cta .sp-btn') && !pageChecks(PAGE(),curPage()).some(i=>i.id==='bridge-cta')`);
    await ev(`selectSection(PAGE().sections.find(s=>s.type==='cta').id)`);
    await select('button');
    await click('[data-act=st-element-remove]');
    await check('Affiliate can publish with a visible semantic text link and no authored buttons', `!$('.st-vp .sp-btn') && !pageChecks(PAGE(),curPage()).some(i=>i.id==='bridge-cta')`);
    await check('Validation uses actual phone element visibility rather than section type', `(() => {
      const d=clone(PAGE()), h=d.sections[0]; h.els.find(n=>n.id==='sub').show={d:true,m:false};
      return pageChecks(d,curPage()).some(i=>i.id==='bridge-cta');
    })()`);
    ok('Affiliate owner can publish the link-only bridge', (await publish()).includes('Page published'));
    await open(bridge.path);
    await check('Published bridge retains the protected referral path and footer', `$('.sp .rt-ck').getAttribute('href').startsWith('#/r/alex/wave/') && !!$('.af-disclosure-footer')`);
    await open('a/home');
    await ev(`(() => {const el=$('[data-on=af-persona]'); el.value='sam';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await open('a/studio/' + bridge.id);
    await check('Another affiliate cannot access or publish the edited bridge', `!$('.studio') && !publishPage(pageById(${q(bridge.id)}),affiliateActor()).ok`);
    await open('seller/studio');
    await check('Seller editing tools remain isolated from the bridge document', `curPage().type==='sales' && !canEditPage(SELLER_ACTOR,pageById(${q(bridge.id)}))`);

    await check('Malformed nodes cannot publish or be mistaken for protected checkout elements', `(() => {
      const samples=[
        [{id:'cta',t:'button'},{id:'cta',t:'button'}], [{id:'cta',t:'row',cols:[]}],
        [{id:'cta',t:'checkout'}], [{id:'cta',t:'button',show:{m:'yes',d:true}}],
        [{id:'extra',t:'button'}], [{id:'cta',t:'button',s:{width:500}}],
      ];
      return samples.every(els=>{
        const d=pageDefault();d.sections[0].els=els;
        return pageChecks(d).some(i=>i.id==='element-layout');
      }) && (()=>{const d=pageDefault(),ck=d.sections.find(s=>s.type==='checkout');ck.els=[];return pageChecks(d).some(i=>i.id==='element-layout')})();
    })()`);
    await check('Unknown preset versions block publish', `(() => {const d=pageDefault();materializeElements(d.sections[0],'sales');d.sections[0].elsVersion=999;return pageChecks(d).some(i=>i.id==='element-layout');})()`);
    await check('Removing a Hero CTA independently keeps the existing promotional price', `(() => {
      const d=pageDefault(),s=d.sections[0];removeSectionElement(s,'sales','cta');
      return s.data.price==='$39' && renderPage(d).includes('sp-promo-price">$39') && !s.els.some(n=>n.id==='cta');
    })()`);
    await check('Supported Text, Image, and Bullet list preserve content keys through materialization and ordering', `(() => {
      const samples=[['text','body'],['image','caption'],['bullets','items']];
      return samples.every(([type,id])=>{
        const s=sec(type,SECTIONS[type].defaults(product('cutroom'))), before=JSON.stringify(s.data);
        return moveSectionElement(s,'sales',id,-1) && s.els[0].id===id && JSON.stringify(s.data)===before &&
          removeSectionElement(s,'sales',id) && !s.els.some(n=>n.id===id) && !(id in s.data);
      });
    })()`);
    await h.fresh(); await open('seller/studio');
    await select('headline');
    await pulse('.st-right textarea[data-k=headline]','First part');
    await pulse('.st-right textarea[data-k=headline]','First part plus more');
    await check('Typing in one inspector field groups the edits as one page step', `getDraftHistory(curPage()).undo.length===1 && SEL().data.headline==='First part plus more'`);
    await undo();
    await check('Page undo restores authored text and keeps the selected element', `S.studio.el==='headline' && SEL().data.headline===publishedRev(curPage()).doc.sections[0].data.headline`);
    await ev(`for(let i=0;i<54;i++)editStudioElement('move',i%2===0?-1:1)`);
    await check('Draft history keeps the latest 50 operations and clears redo after a new edit', `getDraftHistory(curPage()).undo.length===50 && getDraftHistory(curPage()).redo.length===0`);
  } catch (error) { h.ok('Complete the element scenarios', false, error.stack); }
  await h.finish();
})().catch(error => { console.error(error); process.exit(2); });
