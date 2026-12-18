'use strict';
/* node tests/simple-studio.cjs [--screenshots screenshots/simple-studio] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch(), {ev, ok, open, reload, size, send} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const asset = 'https://studio-images.example.test/field-notes.svg';
  const intercepted = new Set();
  h.on('Fetch.requestPaused', event => {
    intercepted.add(event.request.url);
    const sample = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><rect width="640" height="420" rx="28" fill="#1e2535"/><rect x="93" y="64" width="454" height="292" rx="18" fill="#eae1ff"/><path d="M144 285 230 195l72 68 74-104 132 126" fill="none" stroke="#7459cc" stroke-width="15"/><circle cx="451" cy="125" r="27" fill="#ef986b"/></svg>';
    send('Fetch.fulfillRequest', {requestId:event.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/svg+xml'}],body:Buffer.from(sample).toString('base64')});
  });
  await send('Fetch.enable', {patterns:[{urlPattern:'https://studio-images.example.test/*'}]});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const check = async (label, expr) => ok(label, await ev(expr));
  const click = selector => ev(`$(${q(selector)}).click()`);
  const act = (name, v) => click(`[data-act="${name}"]${v == null ? '' : `[data-v="${v}"]`}`);
  const edit = async (selector, words) => { await h.clickOn(selector); await h.key('a', h.CTRL); await h.type(words); };
  const fill = (selector, value) => ev(`$(${q(selector)}).value=${q(value)}`);
  const change = (selector, value) => ev(`(() => { const e=$(${q(selector)}); e.value=${q(value)}; e.dispatchEvent(new Event('change',{bubbles:true})); })()`);
  const shot = async name => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show'); document.fonts.ready.then(()=>true)`);
    await h.sleep(180);
    const png = await send('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(output,name),Buffer.from(png.result.data,'base64'));
  };
  const hero = '.st-vp .sp-hero [data-k="headline"]', bullet = '.st-vp .sp-bullets [data-k="items.0"]';
  const mode = async value => { await h.clickOn(`[data-act=st-mode][data-v=${value}]`); };
  const imageForm = async () => {
    await fill('#simple-media-form [name=url]',asset); await fill('#simple-media-form [name=alt]','Chart illustrating a project timeline');
    await click('[form=simple-media-form]');
  };
  try {
    await size(1440,960);
    await open('seller/studio');
    await check('Fresh editor opens in Simple with outline, formatting and a closed inspector', `simpleStudio() && !!$('.st-list') &&
      !!$('.fmt-bar') && !$('.st-right').getClientRects().length && !$('.sp-tools').getClientRects().length`);
    await check('Simple mode leaves previously published Cutroom content intact', `sameDoc(PAGE(),publishedRev(curPage()).doc) && !!$('.st-vp .sp-video')`);
    await act('st-simple-more'); await click('#st-pop [data-act=st-new-page]');
    await check('Simple new-page flow asks only for the eligible product', `!!$('#np-prod') && !$('.np-tpls')`);
    await act('st-new-ok');
    const id = await ev('curPage().id');
    await check('New starter uses only Headline, Video, What you get and checkout', `PAGE().sections.map(s=>s.type).join() === 'hero,video,bullets,checkout' &&
      PAGE().sections[0].els.map(n=>n.id).join() === 'headline,sub' && !PAGE().mobile.stickyBar && !$('.st-vp img,.st-vp iframe,.st-vp .sp-trust,.st-vp .sp-eyebrow')`);
    await check('Starter sets centered content, left-aligned bullets and checkout defaults', `(() => {
      const mid=el=>{const r=el.getBoundingClientRect();return r.left+r.width/2;};
      const list=$('.st-vp .sp-bul'), section=$('.st-vp .sp-bullets');
      return Math.abs(mid(list)-mid(section))<1 && getComputedStyle(list).textAlign==='left' &&
        getComputedStyle($(${q(hero)})).textAlign==='center' && !!$('.st-vp .ck-stack') && !!$('.st-vp [data-fk=customerName]:not([required])');
    })()`);
    await check('Guarantee uses the existing checkout summary only when enabled', `(() => {
      const p=product('cutroom'), doc=minimalSalesDoc(p), src=renderPage(doc);
      return !src.includes('sp-guarantee') && src.includes('ck-guarantee') && !src.includes('sp-lead');
    })()`);
    await shot('01-simple-default.png');
    await edit(hero,'Keep every project note in one place');
    await h.key('a',h.CTRL);
    await h.key('b',h.CTRL);
    await check('Type and format directly in the headline', `rtPlain(PAGE().sections[0].data.headline)==='Keep every project note in one place' &&
      ($( ${q(hero)} ).innerHTML.includes('<strong>') || $( ${q(hero)} ).innerHTML.includes('<b>')) && !$('.st-right').getClientRects().length`);
    await shot('02-edit-headline.png');
    await ev(`window.modeRoundTrip = {html:$('.st-vp'), text:getSelection().toString(),
      doc:JSON.stringify(PAGE()), sel:JSON.stringify(selectionState()), steps:getDraftHistory(curPage()).undo.length, device:S.studio.device}`);
    await mode('advanced');
    await check('Advanced opens the shared inspector and retains editing capabilities', `!simpleStudio() && !!$('.st-right').getClientRects().length && !!$('.st-tabs')`);
    await mode('simple');
    await check('Mode switch preserves canvas, selection, caret, history, device and draft bytes', `modeRoundTrip.html===$('.st-vp') &&
      modeRoundTrip.text===getSelection().toString() && modeRoundTrip.doc===JSON.stringify(PAGE()) &&
      modeRoundTrip.sel===JSON.stringify(selectionState()) && modeRoundTrip.steps===getDraftHistory(curPage()).undo.length &&
      S.studio.device===modeRoundTrip.device && document.activeElement===$(${q(hero)})`);
    await ev(`selectSection(PAGE().sections[2].id,{scroll:true})`); await h.sleep(160);
    await edit(bullet,'Capture notes without leaving the project');
    await h.key('Enter'); await h.type('Find decisions and next steps later');
    await check('Enter adds a second editable bullet without opening settings', `PAGE().sections[2].data.items.map(rtPlain).slice(0,2).join('|')==='Capture notes without leaving the project|Find decisions and next steps later' && PAGE().sections[2].data.items.length===4 &&
      !$('.st-right').getClientRects().length`);
    await shot('03-edit-bullets.png');
    await act('st-save-draft');
    await check('Save persists the copy without publishing', `curPage().published===null && JSON.parse(localStorage.getItem(STORE_KEY)).pages.byId[${q(id)}].draft.sections[2].data.items.length===4`);
    await click('.st-top a[href*="preview=1"]'); await h.sleep(210);
    await check('Draft preview renders the edited headline without an empty supporting paragraph', `!!$('.pv-bar') && $('.sp h1').textContent==='Keep every project note in one place' && !$('.sp-hero .sp-lead')`);
    await act('pv-back'); await h.sleep(200);
    await check('Unwritten placeholder benefits block publishing', `!publishPage(curPage()).ok && !curPage().published`);
    await ev(`PAGE().sections[2].data.items.length=2; saveStudio(); render()`); await h.sleep(120);
    await act('st-publish'); await click('#modal [data-act=close-modal]');
    await check('Minimal draft can publish without opening settings', `curPage().published===1 && !!publishedRev(curPage()).doc.sections[3] && Object.isFrozen(publishedRev(curPage()).doc)`);
    await ev(`selectSection(PAGE().sections[0].id,{scroll:true}); window.beforeLayout=JSON.stringify(PAGE());`);
    await act('st-simple-settings');
    await check('Simple opens compact section settings without row controls', `$('.st-right').getClientRects().length && !!$('[data-on=st-simple-columns]') && !$('[data-act=st-row-add]')`);
    await change('[data-on=st-simple-columns]','2');
    await check('Two columns creates one equal row and does not create a picture', `SEL().arrangement.rows.length===1 && simpleColumns(SEL(),'sales')===2 && !SEL().els.some(n=>n.t==='picture') && !$('.st-vp .sp-layout-col:last-child').getClientRects().length`);
    await act('st-draft-undo');
    await check('One undo restores the original section layout and content', `JSON.stringify(PAGE())===beforeLayout`);
    await act('st-draft-redo');
    await change('[data-on=st-simple-style][data-k=pad]','l');
    await change('[data-on=st-simple-style][data-k=pad]','m');
    await check('Simple spacing uses the existing section style and draft history', `styleOf(SEL()).pad==='m' && getDraftHistory(curPage()).undo.length>0`);
    await act('st-simple-add-menu','right');
    await check('Video appears as a new section choice and image as a column choice', `$('#st-pop').textContent.includes('Video · New section below') && !!$('#st-pop [data-v="right:image"]')`);
    await click('#st-pop [data-v="right:image"]');
    const beforeImage = await ev('JSON.stringify(PAGE())');
    await ev(`new Promise(resolve => {
      $('#modal').addEventListener('close', () => resolve(true), {once:true});
      $('#modal [data-act=close-modal]').click();
    })`);
    await check('Cancelling hosted media leaves the draft untouched', `JSON.stringify(PAGE())===${q(beforeImage)}`);
    await act('st-simple-add-menu','right'); await click('#st-pop [data-v="right:image"]');
    await fill('#simple-media-form [name=url]','http://studio-images.example.test/invalid'); await fill('#simple-media-form [name=alt]','Chart');
    await click('[form=simple-media-form]');
    await check('Image insertion validates HTTPS before editing the draft', `$('#modal').open && $('[data-simple-media-error]').textContent.includes('HTTPS') && JSON.stringify(PAGE())===${q(beforeImage)}`);
    await fill('#simple-media-form [name=url]',asset);
    await shot('04-add-image.png');
    await imageForm();
    await check('Hosted image lands in the selected right column', `selectedElement().t==='picture' &&
      columnIdFor(SEL().arrangement,selectedElement().id)===SEL().arrangement.rows[0].columns[1].id && !!$('.st-vp .sp-layout-col:nth-child(2) .media-image img')`);
    await act('st-simple-settings');  // collapse the inspector for the document view
    await shot('05-two-columns.png');
    await act('st-dev','mobile');
    await check('Phone canvas stacks text before image within 390 px', `(() => {const [l,r]=$$('.st-vp .sp-layout-col');
      return $('.st-vp').offsetWidth===390 && r.offsetTop>=l.offsetTop && l.getBoundingClientRect().bottom<=r.getBoundingClientRect().top &&
      $('.st-vp').scrollWidth===390;})()`);
    await shot('06-phone-preview.png');
    await click('.st-top a[href*="preview=1"]'); await h.sleep(300);
    await check('Phone draft preview uses the same 390 px document and hosted image', `(() => {
      const f=$('#preview-frame'), doc=f?.contentDocument, app=doc?.querySelector('.sp');
      return app && f.contentWindow.innerWidth===390 && doc.documentElement.scrollWidth===390 && !!app.querySelector('.sp-layout-col img') &&
        !app.querySelector('.sp-lead, [contenteditable]');
    })()`);
    await act('pv-back'); await h.sleep(180);
    await act('st-dev','desktop');
    await ev(`selectSection(PAGE().sections[0].id,{element:'headline'})`);
    await act('st-simple-element-menu'); await click('#st-pop [data-act=st-simple-graphic]');
    await fill('#simple-media-form [name=url]',asset); await click('[form=simple-media-form]');
    await check('Headline graphic keeps the words in its accessible heading and listing source', `(() => {
      const t=document.createElement('template');t.innerHTML=renderPage(PAGE());
      return t.content.querySelector('h1.sp-gh .sp-vh')?.textContent==='Keep every project note in one place' &&
        mainHeadline(PAGE())==='Keep every project note in one place' && t.content.querySelector('h1 img').alt==='';
    })()`);
    await act('st-simple-use-text');
    await act('st-simple-add-menu','left'); await click('#st-pop [data-v="left:video"]');
    await fill('#simple-media-form [name=url]','https://vimeo.com/1234567'); await click('[form=simple-media-form]');
    await check('Video is inserted independently below the split, with existing test controls', `PAGE().sections[1].type==='video' && !PAGE().sections[1].arrangement && !parseVideo(PAGE().sections[1].data.url).error && !!$('.st-vp .sp-video')`);
    await ev(`selectSection(PAGE().sections[0].id); window.colOrder=SEL().arrangement.rows[0].columns.flatMap(col=>SEL().els.filter(n=>columnIdFor(SEL().arrangement,n.id)===col.id).map(n=>n.id)).join();`);
    if (!await ev(`$('.studio').classList.contains('st-settings-open')`)) await act('st-simple-settings');
    await change('[data-on=st-simple-columns]','1');
    await check('One column keeps both columns’ content in reading order', `simpleColumns(SEL(),'sales')===1 && SEL().els.map(n=>n.id).join()===colOrder &&
      publishedRev(curPage()).doc.sections.every(s=>!s.arrangement)`);
    await mode('advanced');
    await ev(`addLayoutRow(SEL(),'sales','thirds'); saveStudio(); studioRefresh(); S.studio.itab='layout'; refreshPanels({left:false});`);
    const complex = await ev('JSON.stringify(PAGE())');
    await shot('07-advanced.png');
    await reload();
    await check('Advanced choice survives reload in the same tab only', `!simpleStudio() && sessionStorage.getItem(STUDIO_MODE_KEY)==='advanced' && !localStorage.getItem(STUDIO_MODE_KEY)`);
    await mode('simple');
    await act('st-simple-settings');
    await check('Complex layout remains intact and offers an Advanced handoff', `simpleColumns(SEL(),'sales')==='custom' && !!$('[data-act=st-simple-advanced-layout]') && !$('[data-on=st-simple-columns]')`);
    await act('st-simple-advanced-layout');
    await check('Advanced handoff opens existing layout controls without normalizing content', `!simpleStudio() && !!$('[data-act=st-row-add]') && SEL().arrangement.rows.length===2 && JSON.stringify(PAGE())===${q(complex)}`);
    await mode('simple');
    await ev(`window.bridgeFixture=createBridgePage('cutroom','review',affiliateActor()); save();`);
    const bridge = await ev('bridgeFixture.id');
    await open('a/studio/' + bridge);
    await ev(`window.bridgeBefore=JSON.stringify(curPage());`);
    await mode('advanced'); await mode('simple');
    await check('Affiliate round trip preserves ownership, destination and all page data', `JSON.stringify(curPage())===bridgeBefore &&
      curPage().productId==='cutroom' && curPage().owner.id===affiliateActor().id && !$('.st-vp .sp-checkout')`);
    await act('st-publish');
    await check('Hidden validation issues still block affiliate publication and offer an Advanced route', `!curPage().published && $('#modal').open && !!$('[data-act=st-fix-advanced]')`);
    await act('st-fix-advanced');
    await check('Validation handoff retains the same affiliate draft', `!simpleStudio() && JSON.stringify(curPage())===bridgeBefore`);
    await mode('simple');
    await size(390,850,true); await h.sleep(180);
    await check('Narrow editor keeps Preview and Publish accessible with the outline collapsed', `!$('.st-left').getClientRects().length &&
      $('.st-top [data-act=st-publish]').getBoundingClientRect().right<=390 && $('.st-top a[href*="preview=1"]').getBoundingClientRect().right<=390 &&
      document.documentElement.scrollWidth===390`);
    await act('st-simple-outline');
    await check('Mobile outline can be opened without switching editor modes', `$('.st-left').getClientRects().length && simpleStudio()`);
  } catch (error) {
    ok('Simple Studio suite completed', false, error.stack);
  }
  await h.finish({intercepted});
})().catch(error=>{console.error(error);process.exit(2)});
