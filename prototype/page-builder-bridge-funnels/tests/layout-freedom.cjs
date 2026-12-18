'use strict';
/* node tests/layout-freedom.cjs [--screenshots screenshots/layout-freedom] */
const fs = require('node:fs');
const path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, ok, size, open, reload, send} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const check = async (name, expr) => { const result = await ev(expr); ok(name, !!result, result); };
  const click = selector => ev(`document.querySelector(${q(selector)}).click()`);
  const act = (name, value) => click(`[data-act="${name}"]${value == null ? '' : `[data-v="${value}"]`}`);
  const change = (key, value) => ev(`(() => {
    const field = document.querySelector('[data-on="st-arrangement"][data-k="${key}"]');
    if (field.type === 'checkbox') field.checked = ${q(value)}; else field.value = ${q(value)};
    field.dispatchEvent(new Event('change', {bubbles: true}));
  })()`);
  const shot = async name => {
    if (!output) return;
    await ev('document.fonts.ready.then(() => true)');
    const png = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(output, name), Buffer.from(png.result.data, 'base64'));
  };
  const art = 'https://layout-assets.example.test/cutroom.svg';
  const intercepted = new Set();
  h.on('Fetch.requestPaused', ({requestId, request}) => {
    intercepted.add(request.url);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" rx="32" fill="#262157"/><rect x="120" y="110" width="400" height="180" rx="20" fill="#725de4"/><text x="320" y="222" fill="white" text-anchor="middle" font-family="sans-serif" font-size="50">CUTROOM</text></svg>';
    send('Fetch.fulfillRequest', {requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'image/svg+xml'}], body: Buffer.from(svg).toString('base64')});
  });
  await send('Fetch.enable', {patterns: [{urlPattern: 'https://layout-assets.example.test/*'}]});
  try {
    await size(1440, 900);
    await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    await ev(`window.fixture = (() => {
      const doc = pageDefault(), hero = doc.sections[0]; doc.sections = [hero]; doc.mobile.stickyBar = false;
      hero.data.art = 'none'; hero.data.align = 'center';
      return {doc, hero};
    })();
    window.paint = (doc = fixture.doc, edit = false, bridge = null) => {
      document.querySelector('#app').innerHTML = '<main class="hosted">' + renderPage(doc, {edit, bridge}) + '</main>';
    };
    window.rect = el => el.getBoundingClientRect();
    window.mid = el => rect(el).left + rect(el).width / 2;
    window.near = (a,b) => Math.abs(a-b) <= 1;
    window.shown = el => el.getClientRects().length > 0;
    window.cols = (row = 0) => [...document.querySelectorAll('.sp-layout-row')][row].querySelectorAll('.sp-layout-col');
    paint(); window.originalText = rect(document.querySelector('.sp-hero-t')).left;`);
    await check('Legacy centered headline uses its actual available width', `near(mid($('.sp-hero-g')), mid($('.sp-hero-t'))) && !fixture.hero.els`);
    await ev(`fixture.pic = insertExtraElement(fixture.hero,'sales','picture',{style:'hosted',src:'',alt:'Image description'},'eyebrow',true); paint();`);
    await check('Cleared picture retains fallback text without offsetting the legacy headline', `near(originalText, rect($('.sp-hero-t')).left) && $('.media-image-note').textContent === 'Image description'`);
    await ev(`paint(fixture.doc, true)`);
    await check('Empty picture editor note does not create a side column', `near(originalText, rect($('.sp-hero-t')).left)`);
    await ev(`const photo = fixture.hero.data.elements[fixture.pic.id]; photo.style = 'product';
      fixture.hero.data.align = 'left'; fixture.pic.show = {d:false,m:true}; paint();`);
    await check('Device-hidden legacy picture leaves exactly one desktop track', `getComputedStyle($('.sp-hero-g')).gridTemplateColumns.split(' ').length === 1`);

    await ev(`fixture.pic.show = {d:true,m:true}; addLayoutRow(fixture.hero,'sales','full');
      fixture.hero.arrangement.rows[0].columns[0].align = 'center';
      removeSectionElement(fixture.hero,'sales',fixture.pic.id);
      fixture.hero.data.headline = 'Turn one recording into a week of clips.';
      paint();`);
    await check('Single-column layout centers the CTA geometrically', `cols().length === 1 && near(mid($('.sp-layout-col')), mid($('.sp-layout .sp-btn')))`);
    await shot('01-centered-headline.png');
    await ev(`window.split = fixture.hero.arrangement; changeRowPreset(split,split.rows[0],'wide');
      fixture.pic = insertExtraElement(fixture.hero,'sales','picture',{style:'hosted',src:${q(art)},alt:'Cutroom product illustration',imageSize:'medium',imageAlign:'left'});
      split.places[fixture.pic.id] = split.rows[0].columns[1].id;
      split.rows[0].columns[1].align = 'right'; split.rows[0].columns[1].vertical = 'bottom'; paint();`);
    await check('60/40 split uses the requested geometric proportions', `near(rect(cols()[0]).width / 1.5,rect(cols()[1]).width)`);
    await check('Picture is right aligned and bottom aligned independently of text', `near(rect($('.media-image')).right,rect(cols()[1]).right) && near(rect($('.media-image')).bottom,rect(cols()[0]).bottom)`);
    await check('Hosted artwork uses the existing lazy no-referrer renderer', `$('.media-image img').referrerPolicy === 'no-referrer' && $('.media-image img').loading === 'lazy'`);
    await ev(`$('.media-image img').decode().catch(()=>{})`);
    await check('Hosted image decoded successfully', `$('.media-image img').naturalWidth === 640`);
    await shot('02-text-and-picture.png');
    await ev(`split.rows[0].columns[0].weight = 7; split.rows[0].columns[1].weight = 3; paint();`);
    await check('Individual widths make an adjustable 70/30 split', `near(rect(cols()[0]).width * 3 / 7,rect(cols()[1]).width)`);
    await ev(`fixture.pic.show = {d:true,m:false}; paint();`);
    await size(390, 900, true);
    await check('Phone-hidden picture takes up no column, gap or horizontal space', `!shown(cols()[1]) && near(rect(cols()[0]).width,rect($('.sp-layout-row-body')).width) && document.documentElement.scrollWidth === 390`);
    await ev(`fixture.pic.show.m = true; split.rows[0].phoneOrder = 'picture'; split.rows[0].phone = {gap: 28}; paint();`);
    await check('Picture-first phone stacking has the selected vertical gap', `near(rect(cols()[0]).top-rect(cols()[1]).bottom,28)`);
    await shot('08-phone-stacking.png');
    await ev(`split.rows[0].phoneOrder = 'text'; paint();`);
    await check('Text-first reverses the phone stack', `near(rect(cols()[1]).top-rect(cols()[0]).bottom,28)`);
    await size(820, 900);
    await check('Tablet retains the split without overflow', `near(rect(cols()[0]).top,rect(cols()[1]).top) && rect(cols()[0]).right < rect(cols()[1]).left && document.documentElement.scrollWidth === 820`);
    await size(1440, 900);
    await ev(`changeRowPreset(split,split.rows[0],'thirds');
      fixture.bullet = insertExtraElement(fixture.hero,'sales','bullets',{items:['Publish clips faster', 'Keep your captions in view', 'Finish in your browser']});
      split.places[fixture.bullet.id] = split.rows[0].columns[2].id; split.rows[0].columns[2].align = 'center'; paint();`);
    await check('Three columns are equal and fit the wide screen', `near(rect(cols()[0]).width,rect(cols()[1]).width) && near(rect(cols()[1]).width,rect(cols()[2]).width) && document.documentElement.scrollWidth === 1440`);
    await check('Centered bullets retain left-aligned text', `near(mid($('.sp-bul')),mid(cols()[2])) && ['left','start'].includes(getComputedStyle($('.sp-bul li')).textAlign)`);
    await shot('03-three-columns.png');
    await ev(`changeRowPreset(split,split.rows[0],'wideReverse'); paint();`);
    await check('Reverse 60/40 preset moves the wider share to the right', `near(rect(cols()[0]).width * 1.5,rect(cols()[1]).width)`);
    await ev(`changeRowPreset(split,split.rows[0],'splitReverse'); paint();`);
    await check('Reverse 70/30 works with the same element assignments', `near(rect(cols()[0]).width * 7 / 3,rect(cols()[1]).width) && columnIdFor(split,fixture.pic.id) === split.rows[0].columns[1].id`);
    await ev(`addLayoutRow(fixture.hero,'sales','full'); split.places[fixture.bullet.id] = split.rows[1].columns[0].id;
      split.rows[1].columns[0].align = 'center'; split.gap=30; paint();`);
    await check('Full-width row can sit below a split row with an independent gap', `near(rect(cols(1)[0]).width,rect($('.sp-layout')).width) && near(rect($('.sp-layout-row:last-child')).top-rect($('.sp-layout-row:first-child')).bottom,30)`);
    await shot('04-multiple-rows.png');
    await ev(`changeLayoutRows(fixture.hero,1,'up'); paint();`);
    await check('Row reorder moves the whole row and keeps element placement and IDs', `cols()[0].contains($('.sp-bul')) && split.places[fixture.bullet.id] === split.rows[0].columns[0].id`);
    await ev(`changeLayoutRows(fixture.hero,0,'down');
      changeRowPreset(split,split.rows[0],'wide'); split.rows[0].columns[1].vertical='middle';
      split.card={mode:'center',bg:'#181938',pad:24,radius:20,border:3,borderColor:'#7057ab',space:12};
      split.rows[0].divider=2;split.rows[0].dividerColor='#a394ff';
      split.rows[1].columns[0].card={mode:'full',bg:'#f5eaff',pad:18};paint();`);
    await check('Centered section card uses configured padding, border, spacing and radius', `(() => {const c=$('.sp-layout-body'), s=getComputedStyle(c);
      return near(mid(c),mid($('.sp-layout'))) && near(rect(c).width,760) && s.paddingTop==='24px' && s.borderTopWidth==='3px' && s.borderRadius==='20px' && s.marginTop==='12px' && s.borderTopColor==='rgb(112, 87, 171)';})()`);
    await check('Dark section and light column cards keep separate paint and readable tones', `getComputedStyle($('.sp-layout-body')).color==='rgb(244, 243, 248)' &&
      getComputedStyle($('.sp-layout-col-body.sp-layout-card')).color==='rgb(25, 24, 30)' &&
      getComputedStyle($('.sp-layout-col-body.sp-layout-card')).paddingTop === '18px'`);
    await check('Divider uses the chosen thickness and color', `getComputedStyle(cols()[1],'::before').borderInlineStartWidth === '2px' && getComputedStyle(cols()[1],'::before').borderInlineStartColor === 'rgb(163, 148, 255)'`);
    await shot('05-card-and-divider.png');
    await ev(`removeSectionElement(fixture.hero,'sales',fixture.pic.id); paint();`);
    await check('Removing an image expands its sibling and leaves no divider gap', `!shown(cols()[1]) && near(rect(cols()[0]).width,rect($('.sp-layout-row-body')).width)`);
    await shot('06-after-image-removal.png');
    await ev(`split.rows[0].columns[1].keep=true; paint();`);
    await check('An explicitly retained empty column still occupies its share', `shown(cols()[1]) && rect(cols()[1]).width > 50`);
    await ev(`changeLayoutRows(fixture.hero,1,'remove'); paint();`);
    await check('Removing a row preserves and rehomes its elements', `split.rows.length === 1 && cols()[0].contains($('.sp-bul')) && validRows(fixture.hero,'sales')`);
    await size(390,900,true);
    await check('Centered cards and retained columns remain within the phone viewport', `rect($('.sp-layout-body')).right <= 390 && document.documentElement.scrollWidth === 390`);
    await check('Moving a styled element across compatible sections preserves its identity and its card', `(() => {
      const source=clone(fixture.hero), target={id:'story',type:'text',show:{d:true,m:true},data:{heading:'Story',body:'Details'}};
      const id=fixture.bullet.id; source.arrangement.items={[id]:{align:'right',card:{mode:'center',bg:'#efefef'}}};
      const moved=transferSectionElement(source,target,'sales',id);
      return moved.id===id && validRows(source,'sales') && validRows(target,'sales') &&
        target.arrangement.items[id].card.bg==='#efefef' && target.data.elements[id].items.length===3;
    })()`);
    await size(1440,900);

    await open('seller/studio');
    await ev(`selectSection('hero'); window.unedited = JSON.stringify(PAGE());
      window.originalRevision = JSON.stringify(publishedRev(curPage()));`);
    await act('st-itab','layout');
    await check('Opening Layout does not materialize the preset or change the draft', `JSON.stringify(PAGE()) === unedited && !SEL().arrangement`);
    await h.clickOn('[data-act="st-row-add"][data-v="wide"]');
    await check('Selecting a preset materializes legacy elements with their original IDs', `SEL().els.some(n=>n.id==='headline') && validRows(SEL(),'sales') && SEL().arrangement.rows.length===1`);
    await check('Headline preset puts the picture in the second column', `columnIdFor(SEL().arrangement,'art')===SEL().arrangement.rows[0].columns[1].id`);
    await act('st-row-add','full');
    await change('root.rows.0.columns.0.align','center');
    await change('root.rows.0.columns.0.weight',5);
    await change('root.rows.0.preset','split');
    await change('root.rows.0.gap',32);
    await change('root.card.mode','full');
    await check('Inspector edits save row ratios, gaps and card mode', `SEL().arrangement.rows[0].columns[0].weight===7 && SEL().arrangement.rows[0].gap===32 && SEL().arrangement.card.mode==='full'`);
    await ev(`const panels = $$('details'); panels.find(d=>d.dataset.layout?.endsWith(':root.card')).open = true;`);
    await click('[data-k="arrangement:root.card.bg"]');
    await check('Card background opens the existing universal picker', `!!$('#st-pop .cp-hex')`);
    await ev(`const input = $('#st-pop .cp-hex'); input.focus(); input.select();`);
    await h.type('#253451');
    await click('#st-pop [data-act="cp-done"]'); await h.sleep(200);
    await check('Picker persists the chosen color on the card', `SEL().arrangement.card.bg==='#253451' && getComputedStyle($('.sp-layout-body')).backgroundColor==='rgb(37, 52, 81)'`);
    await act('st-draft-undo');
    await check('Undo reverses the whole color edit', `!SEL().arrangement.card.bg`);
    await act('st-draft-redo');
    await check('Redo reapplies the color', `SEL().arrangement.card.bg==='#253451'`);
    await act('st-outline-element','hero:headline');
    await ev(`window.targetColumn = SEL().arrangement.rows[1].columns[0].id;`);
    await change('place.headline', await ev('targetColumn'));
    await change('item.headline.align', 'right');
    await change('item.headline.card.mode','center');
    await check('Moving the headline preserves selection, original ID and text', `selectedElement().id==='headline' && columnIdFor(SEL().arrangement,'headline')===targetColumn && rtPlain(SEL().data.headline).includes('week of clips')`);
    await act('st-element-duplicate');
    await check('Duplicate retains placement and gets independent appearance and authored content', `(() => {
      const s=SEL(), id=selectedElement().id, a=s.arrangement;
      return id!=='headline' && columnIdFor(a,id)===targetColumn && a.items[id].align==='right' &&
        a.items[id].card!==a.items.headline.card && rtPlain(extraContent(s,id).text)===rtPlain(s.data.headline);
    })()`);
    await change('item.' + await ev('selectedElement().id') + '.align','center');
    await check('Editing copy alignment leaves its source intact', `SEL().arrangement.items.headline.align==='right'`);
    await act('st-draft-undo');
    await check('Undo restores layout appearance and element selection', `SEL().arrangement.items[selectedElement().id].align==='right'`);
    await act('st-draft-redo');
    await act('st-save-draft');
    await ev(`window.savedLayout=JSON.stringify(SEL().arrangement); sessionStorage.setItem('layout-test',savedLayout);`);
    await check('Save Draft leaves the live revision unchanged', `JSON.stringify(publishedRev(curPage())) === originalRevision`);
    await reload();
    await ev(`selectSection('hero')`);
    await check('Save Draft persists rows, appearances and placements through reload', `JSON.stringify(SEL().arrangement)===sessionStorage.getItem('layout-test') && validRows(SEL(),'sales')`);
    await check('Seller checkout path and listing headline survive layout edits', `!!$('.sp-layout [data-k="cta"]') &&
      !PAGE().sections.find(s=>s.type==='checkout').arrangement && listingContent(product('cutroom')).lead === rtPlain(publishedRev(curPage()).doc.sections[0].data.headline)`);
    await check('Seller layout publishes with pricing and guarantee rules intact', `(() => {
      const pg=curPage(), before=publishedRev(pg), r=publishPage(pg,studioActor()); if (!r.ok) throw new Error(r.issues.map(i=>i.id).join(',')); save();
      const after=publishedRev(pg);
      return before!==after && !before.doc.sections[0].arrangement && after.doc.sections[0].arrangement &&
        JSON.stringify(revisionTerms(before,'cutroom'))===JSON.stringify(revisionTerms(after,'cutroom')) && Object.isFrozen(after.doc.sections[0].arrangement);
    })()`);
    await open('page/cutroom');
    await check('Published seller CTA goes to the real checkout and retains visible guarantee copy', `$('.sp-layout .sp-btn').getAttribute('href')==='#checkout' && !!document.getElementById('checkout') && $('.sp-guarantee').textContent.includes('30')`);

    await ev(`window.bridgeTest = createBridgePage('cutroom','review',affiliateActor());`);
    const bridgeId = await ev('bridgeTest.id');
    await open('a/studio/' + bridgeId);
    await ev(`window.affHero = PAGE().sections.find(s=>s.type==='hero'); selectSection(affHero.id);`);
    await act('st-itab','layout');
    await act('st-row-add','equal');
    await ev(`affHero.data.headline='A quicker way to make shareable clips'; affHero.data.sub='Cutroom helps turn a recording into clips you can share.';
      affHero.data.cta='See Cutroom'; affHero.data.eyebrow='Product review'; affHero.data.art='product';
      const picture = elementById(affHero,'bridge','art') || insertExtraElement(affHero,'bridge','picture',{style:'product',alt:'Cutroom'});
      affHero.arrangement.places[picture.id]=affHero.arrangement.rows[0].columns[1].id;
      PAGE().sections=[affHero]; saveStudio(); studioRefresh();`);
    await check('Affiliate layout uses shared Studio and reserves the vendor route', `!!$('.sp-layout') && !pageChecks(PAGE(),curPage()).some(i=>i.id==='element-layout')`);
    await change('root.rows.0.columns.0.phone.hidden',true);
    await check('Phone-hidden affiliate column does not count as a visible product destination', `authoredDestination(affHero,'bridge','d')==='button' && !authoredDestination(affHero,'bridge','m') && !publishPage(curPage(),studioActor()).ok`);
    await change('root.rows.0.columns.0.phone.hidden',false);
    await act('st-outline-element', await ev('affHero.id + ":cta"'));
    await act('st-layout-visibility','m');
    await check('Element visibility controls also protect the phone destination check', `!authoredDestination(affHero,'bridge','m') && selectedElement().show.m === false`);
    await act('st-layout-visibility','m');
    await check('Affiliate owner can publish the valid layout and seller cannot publish it', `!publishPage(curPage(),SELLER_ACTOR).ok && publishPage(curPage(),studioActor()).ok`);
    await ev(`window.publishedBridgePath = bridgePath(curPage()); saveStudio();`);
    await open(await ev('publishedBridgePath'));
    await check('Affiliate public route renders the same rows and protected disclosure', `!!$('.sp-layout') && !!$('.af-disclosure') && $('.sp-layout .sp-btn').getAttribute('href').includes('/r/')`);
    await shot('07-affiliate-layout.png');
    await click('.sp-layout .sp-btn'); await h.sleep(250);
    await check('Bridge CTA records attribution and resolves to the vendor sales page', `location.hash==='#/page/cutroom' && affiliateSession.touches.cutroom.bridgePageId===${q(bridgeId)}`);

    await check('Invalid rows, nested rows, bad styles, duplicate columns and unknown elements cannot publish', `(() => {
      const doc=clone(pageById('pg_cutroom').draft), hero=doc.sections[0];
      const invalid = [
        a=>a.rows[0].columns[0].rows=[],
        a=>a.rows[0].columns[0].weight=0,
        a=>a.rows[0].columns[1].id=a.rows[0].columns[0].id,
        a=>a.places.unknown=a.rows[0].columns[0].id,
        a=>a.card.bg='red;background:url(x)',
        a=>a.rows=[null], a=>a.rows[0].columns=[null],
      ];
      return invalid.every(edit=>{const broken=clone(doc); edit(broken.sections[0].arrangement); return pageChecks(broken).some(i=>i.id==='element-layout') && !!renderPage(broken);});
    })()`);
    await check('Checkout cannot take a row or render a malformed layout', `(() => {
      const doc=clone(pageById('pg_cutroom').draft), s=doc.sections.find(v=>v.type==='checkout');
      if(addLayoutRow(s,'sales','full'))return false;
      s.arrangement=clone(doc.sections[0].arrangement);return pageChecks(doc).some(i=>i.id==='element-layout') && renderPage(doc).includes('id="checkout"');
    })()`);
  } catch (error) { ok('Layout suite completed', false, error.stack); }
  await h.finish({intercepted});
})().catch(error => { console.error(error); process.exit(2); });
