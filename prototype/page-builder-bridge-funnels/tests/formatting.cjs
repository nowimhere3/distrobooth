'use strict';
/* node tests/formatting.cjs [--screenshots <directory>] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, open, size, reload, clickOn, type, sleep, send, ok} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const check = async (name, expr) => ok(name, !!(await ev(expr)));
  const click = selector => ev(`$(${q(selector)}).click()`);
  const command = (act, value) => click(`[data-act=${act}]${value ? `[data-v="${value}"]` : ''}`);
  const edit = (id, key) => `.st-vp [data-ed="${id}"][data-k="${key}"]`;
  const select = (id, key, start = 0, end) => ev(`(() => {
    const ed = $$(${q(edit(id, key))}).find(el => el.getClientRects().length);
    const host = ed.closest('[data-sid]'); selectSection(host.dataset.sid, {element: ed.closest('[data-element]')?.dataset.element || null});
    ed.focus({preventScroll:true});
    const block = ed.querySelector('[data-b]') || ed;
    rteRestore(ed,{b:0,o:${start}},{b:0,o:${end ?? 'block.textContent.length'}});
    rteToolbar();
  })()`);
  const shot = async (name, full = false) => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show'); document.fonts.ready.then(() => true)`);
    await sleep(120);
    const {result} = await send('Page.captureScreenshot', {format:'png',captureBeyondViewport:full});
    fs.writeFileSync(path.join(output, name), Buffer.from(result.data, 'base64'));
  };
  const publish = () => ev(`publishPage(curPage(), studioActor()).ok`);

  try {
    await send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await size(1280, 900);
    await open('seller/studio');
    const seed = await ev('JSON.stringify(PAGE())');
    const live = await ev('JSON.stringify(publishedRev(curPage()))');
    await select('hero','headline',0,4);
    await check('Headline is the public section, inspector and outline label', `SECTIONS.hero.label==='Headline' && $('.st-element-crumb').textContent.includes('Headline') && $('.st-li[data-sid=hero] b').textContent==='Headline'`);
    await check('Line toolbar names its target and excludes links and lists', `$('.fb-hint').textContent.includes('Main headline') && !$('[data-act=fb-mark]').disabled && $$('[data-act=fb-link],[data-act=fb-list],[data-act=fb-style]').every(el=>el.disabled)`);
    ok('Focusing text keeps legacy draft byte-identical', await ev('JSON.stringify(PAGE())') === seed);
    for (const mark of ['b','i','u','hl']) await command('fb-mark',mark);
    await check('Partial selection applies bold, italic, underline and highlight to just those characters', `(() => {
      const rs=secById('hero').data.headline.blocks[0].runs;
      return rs.length===2 && rs[0].text==='Turn' && ['b','i','u','hl'].every(k=>rs[0][k]===1 && !rs[1][k]);
    })()`);
    await command('fb-color');
    await command('fb-color-set','brand');
    await check('Existing color control safely stores the live brand token', `secById('hero').data.headline.blocks[0].runs[0].color==='brand'`);
    await select('hero','headline',0,0);
    await command('fb-size'); await command('fb-size-set','60');
    await check('Collapsed Line selection applies the 60px size across the field', `secById('hero').data.headline.blocks[0].runs.every(r=>r.size===60)`);
    await command('fb-size'); await command('fb-size-set','72');
    await command('fb-align','right');
    await check('72px and right alignment persist without materializing element layouts', `(() => {
      const s=secById('hero'), b=s.data.headline.blocks[0];
      return b.align==='right' && b.runs.every(r=>r.size===72) && !Object.hasOwn(s,'els');
    })()`);
    await command('fb-align','center');
    await check('Center alignment changes the canvas element', `getComputedStyle($('.st-vp h1')).textAlign==='center'`);
    await command('fb-align','left');
    await check('Explicit left alignment can override inherited alignment', `$('.st-vp h1').dataset.rtAlign==='left'`);
    await command('st-draft-undo');
    await check('Page undo rolls back a single formatting operation', `$('.st-vp h1').dataset.rtAlign==='center'`);
    await command('st-draft-redo');
    await check('Page redo reapplies formatting', `$('.st-vp h1').dataset.rtAlign==='left'`);
    await ev(`(() => {const el=$('.st-right textarea[data-k=headline]'); el.value+=' Today.'; el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await check('Plain headline textarea keeps other text styled and outline uses plain words', `(() => {
      const v=secById('hero').data.headline;
      return v.blocks[0].runs[0].hl===1 && rtPlain(v).endsWith(' Today.') && $('.st-li[data-sid=hero] small').textContent===rtPlain(v);
    })()`);
    await select('hero','headline',0,4);
    await ev(`window.keep={el:document.activeElement,y:$('.st-scroll').scrollTop=28,undo:getDraftHistory(curPage()).undo.length,redo:getDraftHistory(curPage()).redo.length}`);
    await clickOn('[data-act=st-save-draft]');
    await check('Save draft confirms actual localStorage persistence and keeps focus, range, scroll and history', `(() => {
      const pg=curPage(), saved=JSON.parse(localStorage.getItem(STORE_KEY)).pages.byId[pg.id], h=getDraftHistory(pg);
      return $('[data-draft-status]').textContent==='All changes saved' && sameDoc(saved.draft,pg.draft) &&
        document.activeElement===keep.el && getSelection().toString()==='Turn' && $('.st-scroll').scrollTop===keep.y &&
        h.undo.length===keep.undo && h.redo.length===keep.redo;
    })()`);
    ok('Explicit Save draft never changes the published revision', await ev('JSON.stringify(publishedRev(curPage()))') === live);
    await ev(`window.setItem=Storage.prototype.setItem; Storage.prototype.setItem=function(){throw new DOMException('Test denial','QuotaExceededError')};$('#toast').classList.remove('show')`);
    await command('st-save-draft');
    await check('Failed storage shows an error and no successful toast', `$('[data-draft-status]').textContent==='Unable to save' && !$('#toast').classList.contains('show')`);
    await ev('Storage.prototype.setItem=window.setItem');
    await command('st-save-draft');
    await reload();
    await check('Formatted headline reloads from disk and remains separate from the live page', `$('.st-vp h1 mark').textContent==='Turn' && !rtLineAlign(publishedRev(curPage()).doc.sections[0].data.headline)`);
    await select('hero','headline',0,0);
    await shot('01-seller-studio-desktop.png');

    await select('hero','price');
    await command('fb-mark','u');
    await check('Promotional price can be formatted independently inside an existing button', `(() => {
      const d=secById('hero').data;
      return d.cta==='Get Cutroom' && d.price.blocks[0].runs[0].u===1 && rtPlain(d.price)==='$39' && !('els' in secById('hero'));
    })()`);
    await select('hero','cta'); await command('fb-mark','b');
    await check('Formatted button label retains its promotional price and semantic target', `(() => {
      const html=renderPage(PAGE()), d=new DOMParser().parseFromString(html,'text/html'), a=d.querySelector('.sp-hero .sp-btn');
      return a.textContent==='Get Cutroom · $39' && a.querySelector('strong').textContent==='Get Cutroom' && a.dataset.act==='goto-checkout';
    })()`);

    await ev(`(() => {
      const p=product('cutroom'), doc=PAGE();
      for (const kind of ['image','cta']) doc.sections.push(sec(kind,SECTIONS[kind].defaults(p)));
      saveStudio(); render();
    })()`);
    const ids = await ev(`Object.fromEntries(PAGE().sections.map(s=>[s.type,s.id]))`);
    const fields = [
      ['hero','eyebrow'], ['hero','sub'], ['hero','trust'], ['problem','heading'], ['problem','body'],
      ['bullets','items.0'], ['benefits','items.0.t'], ['benefits','items.0.b'], ['quotes','items.0.quote'],
      ['quotes','items.0.name'], ['quotes','items.0.role'], ['video','caption'], [ids.image,'caption'],
      ['checkout','heading'], ['guarantee','heading'], ['guarantee','body'], ['faq','items.0.q'],
      ['faq','items.0.a'], [ids.cta,'button'],
    ];
    for (const [id,k] of fields) {
      await select(id,k);
      await command('fb-mark','hl');
      await check('Canvas formatting persists in ' + id + ' / ' + k, `getPath(secById(${q(id)}).data,${q(k)}).blocks[0].runs.some(r=>r.hl)`);
    }
    await check('Applying formatting leaves checkout quote and calculated controls intact', `quote(product('cutroom')).total===3900 && $('.ck-pay, [data-act=ck-pay]').textContent.includes('$39') && !$('.ck-sum [contenteditable]') && !$('.ck-plans [contenteditable]')`);
    await select('faq','items.0.a',0,8);
    await check('FAQ answers and benefit descriptions use the Body profile', `document.activeElement.getAttribute('aria-multiline')==='true' && !$('[data-act=fb-list]').disabled && !$('[data-act=fb-link]').disabled`);
    await ev(`document.activeElement.style.textAlign='center'`);
    await command('fb-align','left');
    await check('Body text can explicitly align left inside centered content', `secById('faq').data.items[0].a.blocks[0].align==='left' && getComputedStyle(document.activeElement.querySelector('p')).textAlign==='left'`);
    await ev(`document.activeElement.style.removeProperty('text-align')`);
    await command('fb-link'); await command('fb-link-ck');
    await command('fb-clear');
    await check('Clear formatting preserves an authored semantic link', `rtLinks(secById('faq').data.items[0].a).includes('@checkout') && !secById('faq').data.items[0].a.blocks[0].runs[0].hl`);
    await select('hero','trust',0,0);
    await command('fb-clear');
    await check('Clear formatting returns an unstyled Line field to a plain string', `secById('hero').data.trust===DEFAULT_TRUST_LINE`);
    await check('Formatted text is safe to extract and hostile rich data is harmless', `(() => {
      const v={rt:1,blocks:[null,{t:'script',align:'position:fixed',runs:[null,{text:'<img src=x onerror=x()>',link:'javascript:x()',color:'url(https://invalid.test)',font:'constructor',size:999}]}]};
      return rtPlain(v).trim()==='<img src=x onerror=x()>' && !/<img|javascript:|position:fixed|https:/.test(rtLineHTML(v)+rtHTML(v));
    })()`);
    await check('Formatted bracketed template notes still block publishing', `(() => {
      const doc=clone(PAGE());doc.sections[0].data.headline=rt(P({text:'[Write this]',hl:1}));
      return pageChecks(doc).some(i=>i.id==='template-notes');
    })()`);
    await select('hero','eyebrow');
    await ev(`(() => {
      const dt=new DataTransfer();
      dt.setData('text/plain','Text <script>\\nNext line');
      dt.setData('text/html','<script>window.executed=true</script><img src=x>');
      document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
    })()`);
    await check('Line paste keeps literal text on one line and never inserts foreign markup', `rtPlain(secById('hero').data.eyebrow)==='Text <script> Next line' && !$('.st-vp .sp-eyebrow script,.st-vp .sp-eyebrow img') && !window.executed`);
    ok('Seller can publish the styled draft', await publish());
    await check('Listing and product brief use formatted text as plain words', `listingContent(product('cutroom')).lead.endsWith(' Today.') && listingContent(product('cutroom')).quotes[0].quote.startsWith('I used') && !productBrief().includes('[object Object]')`);
    await open('page/cutroom');
    await check('Published desktop carries formatted fields and the original checkout', `$('.sp h1 mark').textContent==='Turn' && $('.sp-qa summary mark') && $('.sp-ben p mark') && $('.sp-checkout .ck-h mark') && $('.ck-line.tot').innerText.includes('$39')`);
    await shot('02-published-seller-desktop.png',true);
    await size(390,844,true);
    await open('page/cutroom');
    const phone = await ev(`({width:innerWidth, scroll:document.documentElement.scrollWidth,
      font:parseFloat(getComputedStyle($('.sp h1 mark span')).fontSize),
      inline:$('.sp h1 mark span').style.fontSize, container:getComputedStyle($('.sp')).containerType,
      containerWidth:$('.sp').getBoundingClientRect().width})`);
    ok('Published phone wraps large headlines without horizontal overflow', phone.width===390 && phone.scroll===390 && phone.font<72, JSON.stringify(phone));
    await shot('03-published-seller-phone.png',true);

    await size(1280,900);
    await ev(`(() => {
      const pg=createBridgePage('wave','bonus',affiliateActor());
      pg.draft.sections[0].data.sub='An independent introduction.';
      pg.draft.sections.find(s=>s.type==='bonus').data.body='My guide explains how I use Waveform.';
      pg.draft.sections.find(s=>s.type==='bonus').data.heading='My Waveform guide';
      window.bridgeId=pg.id; go(affiliateEditorPath(pg)); save();
    })()`);
    await sleep(220);
    const bridge = await ev('({id:curPage().id,path:bridgePath(curPage()),head:PAGE().sections[0].id,bonus:PAGE().sections.find(s=>s.type==="bonus").id})');
    await select(bridge.head,'headline'); await command('fb-mark','hl');
    await select(bridge.bonus,'body'); await command('fb-mark','i');
    await command('st-save-draft');
    await check('Affiliate Save draft confirms persistence without publishing', `$('[data-draft-status]').textContent==='All changes saved' && !publishedRev(curPage()) && PAGE().sections.every(s=>!('els' in s))`);
    await reload();
    await check('Affiliate ownership and formatted bonus survive reload', `canEditPage(affiliateActor(),curPage()) && !canEditPage(SELLER_ACTOR,curPage()) && !!$('.sp-bonus .rt em')`);
    await select(bridge.head,'sub',0,14); await command('fb-link'); await command('fb-link-ck');
    await select(bridge.head,'cta'); await command('fb-mark','u');
    ok('Affiliate can publish the styled recommendation', await publish());
    await open('a/home');
    await check('Affiliate page cards show plain formatted headline text', `$('.af-page h3').textContent===product('wave').name`);
    await open(bridge.path);
    await check('Affiliate CTA and rich product link use the same protected route and keep disclosure', `$('.sp-hero .sp-btn').getAttribute('href')===$('.sp .rt-ck').getAttribute('href') && $('.sp .rt-ck').getAttribute('href').startsWith('#/r/alex/wave/') && !!$('.af-disclosure-footer')`);
    await size(390,844,true);
    await check('Published affiliate phone shows formatted headline and bonus without overflow', `document.documentElement.scrollWidth===390 && !!$('.sp h1 mark') && !!$('.sp-bonus .rt em')`);
    await shot('04-published-affiliate-phone.png',true);
  } catch (error) {
    ok('suite reaches all checks', false, error.stack);
  }
  await h.finish();
})();
