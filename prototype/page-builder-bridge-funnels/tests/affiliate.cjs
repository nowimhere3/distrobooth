'use strict';
/* node tests/affiliate.cjs [--screenshots <directory>] */
const fs = require('node:fs');
const path = require('node:path');
const {launch} = require('./harness.cjs');

(async () => {
  const h = await launch();
  const {ev, ok, open, size, sleep, clickOn, send} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const shot = async filename => {
    if (!output) return;
    await ev("$('#toast').classList.remove('show')");
    const img = await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false});
    fs.writeFileSync(path.join(output, filename), Buffer.from(img.result.data, 'base64'));
  };
  const check = async (name, js) => ok(name, await ev(js));
  const activate = selector => ev(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const changePersona = async id => {
    await ev(`(() => {
      const persona = $('[data-on=af-persona]');
      persona.value = ${JSON.stringify(id)};
      persona.dispatchEvent(new Event('change', {bubbles:true}));
    })()`);
  };
  const makeDraft = async (pid, template) => {
    await open('a/promote/' + pid);
    await clickOn(`[data-act=af-create][data-v=${template}]`);
    await sleep(180);
    return ev(`curPage().id`);
  };
  const publish = async () => {
    await activate('.st-top [data-act=st-publish]');
    await sleep(100);
  };
  const pay = async (email, coupon = '') => {
    await ev(`(() => {
      const field = $('[data-fk=email]');
      field.value = ${JSON.stringify(email)};
      field.dispatchEvent(new Event('input', {bubbles:true}));
      if (${JSON.stringify(coupon)}) {
        const form = $('.ck-coupon');
        form.elements.code.value = ${JSON.stringify(coupon)};
        form.requestSubmit();
      }
      $('[data-act=ck-pay]').click();
    })()`);
    await sleep(180);
  };

  try {
    await size(1440, 900);
    await h.fresh();
    await check('Legacy sales pages load without an affiliate migration or seeded bridge pages', `PGS().order.length===2 && pageBySlug('cutroom').published===1`);
    const baseline = `JSON.stringify([pagesFor(SELLER_ACTOR), DEMO.CATALOG, DEMO.CATALOG.map(listingContent), CMP(), R()])`;
    const before = await ev(baseline);
    await open('shop');
    await clickOn('[data-act=shop-mode][data-v=promote]');
    await clickOn('[data-act=shop-aff][data-v=cutroom]');
    await sleep(180);
    await check('Marketplace promotion opens the affiliate product page with both link choices', `location.hash==='#/a/promote/cutroom' && $('[aria-label="Direct affiliate link"]').value.endsWith('#/r/alex/cutroom') && $$('[data-act=af-create]').length===3`);
    await check('Copy button receives the same direct link shown to the affiliate', `$('[aria-label="Direct affiliate link"]').value === $('[data-act=copy]').dataset.v`);
    await ev(`Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{writeText:async text=>{window.copiedLink=text}}})`);
    await clickOn('[data-act=copy]');
    await check('Clicking Copy writes the selected direct link to the clipboard interface', `window.copiedLink===$('[aria-label="Direct affiliate link"]').value`);
    await ev(`delete navigator.clipboard`);

    const review = await makeDraft('cutroom', 'review');
    const path = await ev(`bridgePath(curPage())`);
    await check('Creation opens the existing Studio on an owned, product-bound bridge draft', `curPage().type==='bridge' && curPage().owner.id==='alex' && curPage().productId==='cutroom' && curPage().revisions.length===0 && !!$('.st-canvas .fmt-bar')`);
    await check('Studio has the fixed disclosure and hides checkout and listing controls', `$('.st-vp .af-disclosure').compareDocumentPosition($('.st-vp .sp-btn')) & Node.DOCUMENT_POSITION_FOLLOWING && !$('.st-vp .af-disclosure [contenteditable]') && !$('[data-act=st-insert-ck],[data-act=st-panel][data-v=listing],[data-ckw]')`);
    await clickOn('[data-act=st-add-menu]');
    await check('Add menu offers affiliate bonuses but excludes checkout and guarantee', `!!$('#st-pop [data-v=bonus]') && !$('#st-pop [data-v=checkout],#st-pop [data-v=guarantee]')`);
    await ev(`closePop()`);
    await publish();
    await check('Unwritten placeholders block publish through the Studio', `curPage().published===null && $('#modal').textContent.includes('Unwritten')`);
    await activate('#modal [data-act=close-modal]');
    await open(path);
    await check('An unpublished bridge is invisible on its public path', `!$('.sp') && $('#view').textContent.includes('Not in this prototype')`);
    await open('page/cutroom-review');
    await check('A bridge slug never resolves as a vendor sales page', `!$('.sp')`);
    await open('a/studio/' + review);

    await ev(`(() => {
      const hero = $('.st-vp h1');
      hero.textContent = 'A closer look at Cutroom';
      hero.dispatchEvent(new Event('input',{bubbles:true}));
      const pg = curPage();
      pg.draft.sections[0].data.sub = 'A guide to what to look for before choosing a podcast editing tool.';
      pg.draft.sections[1].data.body = rt(P('Consider how much time you want to spend finding, trimming and exporting clips.'), P({text: 'See Cutroom’s current details', link: '@checkout'}));
      save(); render();
    })()`);
    await check('Publishing rejects a changed product association, an inserted checkout and hidden purchase buttons', `(() => {
      const pg=curPage(), doc=clone(pg.draft);
      doc.product='wave';
      doc.sections.push(sec('checkout', SECTIONS.checkout.defaults(product('cutroom'))));
      doc.sections.filter(s=>s.type==='hero'||s.type==='cta').forEach(s=>s.show.m=false);
      const ids=bridgeChecks(doc,pg).map(i=>i.id);
      return ['bridge-product','bridge-section','bridge-cta'].every(id=>ids.includes(id));
    })()`);
    await activate('.st-top [data-act=st-dev][data-v=mobile]');
    await activate('.st-top a[href*="preview=1"]');
    await sleep(470);
    await check('Phone draft preview uses a 390 px viewport with its disclosure and Back to editor', `$('#preview-frame').contentWindow.innerWidth===390 && !!$('#preview-frame').contentDocument.querySelector('.af-disclosure') && !!$('[data-act=pv-back]')`);
    await ev(`$('#preview-frame').contentDocument.querySelector('.sp-hero .sp-btn').click()`);
    await check('Draft CTA does not navigate to purchase or create an affiliate click', `!affiliateSession.touches?.cutroom && $('#preview-frame').contentDocument.querySelector('.sp-hero')`);
    await activate('[data-act=pv-back]');
    await sleep(200);
    await check('Preview returns to the same affiliate Studio and phone selection', `curPage().id===${JSON.stringify(review)} && S.studio.device==='mobile' && location.hash.startsWith('#/a/studio/')`);
    await activate('.st-top [data-act=st-dev][data-v=desktop]');
    await activate('.st-top a[href*="preview=1"]');
    await sleep(180);
    await ev('history.back()');
    await sleep(180);
    await check('Browser Back restores the affiliate editor from desktop preview', `curPage().id===${JSON.stringify(review)} && S.studio.device==='desktop' && !!$('.st-vp .af-disclosure')`);
    await publish();
    await check('Publishing creates a frozen, independent revision and exposes a copyable link', `curPage().published===1 && Object.isFrozen(curPage().revisions[0].doc.sections[0].data) && $('[aria-label="Public promotional link"]').value.endsWith('#/${path}')`);
    await activate('#modal [data-act=close-modal]');
    await shot('02-bridge-studio.png');

    await open(path);
    await check('Public desktop bridge has the disclosure before buttons and no editor or checkout', `$('.af-disclosure').compareDocumentPosition($('.sp-btn')) & Node.DOCUMENT_POSITION_FOLLOWING && !$('.studio,.pv-bar,[data-ckw],[contenteditable]') && document.documentElement.scrollWidth<=innerWidth`);
    await check('Public CTA and semantic rich link share the protected affiliate and page route', `$$('.sp a.sp-btn,.sp .rt-ck').length===3 && $$('.sp a.sp-btn,.sp .rt-ck').every(a=>a.getAttribute('href')==='#/r/alex/cutroom/cutroom-review')`);
    await shot('03-published-bridge-desktop.png');
    await size(390, 844, true);
    await sleep(150);
    await check('Public mobile bridge displays disclosure and CTA without horizontal overflow', `innerWidth===390 && $('.af-disclosure').checkVisibility() && $('.sp-hero .sp-btn').checkVisibility() && document.documentElement.scrollWidth<=390`);
    await shot('04-published-bridge-mobile.png');
    await size(1440, 900);

    await open('a/studio/' + review);
    await ev(`curPage().draft.sections[0].data.headline='Edited review draft';save()`);
    await open(path);
    await check('Draft changes do not alter the published review', `$('.sp h1').textContent==='A closer look at Cutroom'`);
    await open('a/studio/' + review);
    await publish();
    await check('Republish creates revision 2 without mutating revision 1', `curPage().published===2 && curPage().revisions[0].doc.sections[0].data.headline==='A closer look at Cutroom'`);
    await activate('#modal [data-act=close-modal]');
    await activate('.st-top [data-act=st-history]');
    await activate('#modal [data-act=st-restore][data-v="1"]');
    await activate('#modal [data-act=st-restore-ok]');
    await check('Restoring copies revision 1 to draft while revision 2 remains public', `curPage().draft.sections[0].data.headline==='A closer look at Cutroom' && curPage().published===2`);
    await publish();
    await activate('#modal [data-act=close-modal]');

    const review2 = await makeDraft('cutroom', 'review');
    await check('A second review has its own slug, section IDs, blank prompts and revisions', `curPage().id!==${JSON.stringify(review)} && curPage().slug==='cutroom-review-2' && curPage().draft.sections[0].id!==pageById(${JSON.stringify(review)}).draft.sections[0].id && curPage().draft.sections[0].data.headline==='Cutroom' && !curPage().published`);
    await makeDraft('wave', 'video');
    await check('Video-led template uses a labelled offline facade', `!!$('.sp-vid') && $('.sp-vid').textContent.includes('no media loaded') && !$('.sp-vid iframe')`);
    const bonus = await makeDraft('wave', 'bonus');
    await check('Bonus-led template has editable affiliate-authored copy and a fulfillment limit', `!!$('.af-bonus [data-rich]') && $('.af-bonus').textContent.includes('Affiliate-provided') && $('.af-bonus').textContent.includes('[Write')`);
    await ev(`(() => {
      const pg = curPage();
      pg.draft.sections[0].data.sub = 'Review the vendor’s details and your own requirements.';
      const bonus = pg.draft.sections.find(s=>s.type==='bonus');
      bonus.data.heading = 'Optional setup checklist';
      bonus.data.body = 'Sample description for the demo workspace.';
      save();
    })()`);
    await publish();
    await activate('#modal [data-act=close-modal]');
    const wavePath = await ev(`bridgePath(curPage())`);
    await open('a/home');
    await check('Management shows owned draft and published pages with distinct copyable links', `$$('.af-page').length===4 && $$('.af-page .af-published').length===2 && $$('.af-page [aria-label="Public promotional link"]').length===2`);
    await shot('01-affiliate-bridge-management.png');
    await size(390, 844, true);
    await sleep(150);
    await check('Affiliate management stays within a 390 px viewport', `document.documentElement.scrollWidth<=390`);
    await size(1440, 900);
    await changePersona('sam');
    await check('Second affiliate cannot list the first affiliate’s pages', `$$('.af-page').length===0`);
    await open('a/studio/' + review);
    await check('Second affiliate cannot open another owner’s editor by hash', `!$('.studio') && curPage()===null`);
    await open(path + '?preview=1');
    await check('Second affiliate cannot use a draft preview URL', `!$('.sp,.pv-bar')`);
    await open('a/studio/pg_cutroom');
    await check('Affiliate route cannot open a vendor sales page as an editor', `!$('.studio') && curPage()===null`);
    await check('Model guards deny publish and restore for other affiliate and vendor pages', `(() => {
      const af=affiliateActor(), own=pageById(${JSON.stringify(review)}), vendor=pageById('pg_cutroom');
      return [own,vendor].every(pg=>!publishPage(pg,af).ok && !restoreRevision(pg,1,af));
    })()`);
    await open('seller/studio');
    await check('Seller picker excludes bridge pages and seller cannot publish one', `$$('.st-pgsel option').length===2 && !publishPage(pageById(${JSON.stringify(review)})).ok`);
    ok('Bridge workflow leaves vendor pages, listing projections, catalog and recovery settings unchanged', await ev(baseline) === before);
    await h.reload();
    await open(path);
    await check('Published bridge survives reload and persona switching', `$('.sp h1').textContent==='A closer look at Cutroom' && activeAffiliate().id==='sam'`);

    await activate('.sp-hero a.sp-btn');
    await sleep(180);
    await check('Bridge link resolves to the vendor’s published sales page', `location.hash==='#/page/cutroom' && !!$('[data-act=ck-pay]')`);
    await ev('history.back()');
    await sleep(180);
    await check('Browser Back returns to the bridge instead of the referral redirect', `location.hash==='#/${path}' && !!$('.af-disclosure')`);
    await activate('.sp-hero a.sp-btn');
    await sleep(180);
    await pay('bridge-buyer@example.test', 'FIRST20');
    await check('Simulated bridge purchase freezes identity, product, bridge ID and mode with the normal coupon', `(() => {
      const order=latestOrder(), at=order.attribution;
      return order.test && order.discountCents===780 && at.mode==='bridge' && at.productId==='cutroom' && at.affiliateId==='alex' && at.bridgePageId===${JSON.stringify(review)} && Object.isFrozen(at);
    })()`);
    await open('r/sam/cutroom');
    await check('Direct link replaces the bridge touch and still resolves to the same vendor sale', `location.hash==='#/page/cutroom' && affiliateSession.touches.cutroom.mode==='direct' && affiliateSession.touches.cutroom.affiliateId==='sam'`);
    await pay('direct-buyer@example.test');
    await check('Simulated direct purchase snapshots the last affiliate without a bridge ID', `latestOrder().attribution.mode==='direct' && latestOrder().attribution.affiliateId==='sam' && !latestOrder().attribution.bridgePageId`);
    await open(wavePath);
    await activate('.sp-hero a.sp-btn');
    await sleep(180);
    await check('Bridge falls back to its own product listing when no sales revision is published', `location.hash==='#/shop/wave' && affiliateSession.touches.wave.bridgePageId===${JSON.stringify(bonus)}`);
    await pay('alex@affiliate.example');
    await check('Affiliate self-referral produces a normal order without an affiliate snapshot', `latestOrder().productId==='wave' && !latestOrder().attribution`);
    await open('r/alex/cutroom/wave-bonus');
    await check('A forged bridge and product pairing cannot create a referral', `$('#view').textContent.includes('Not in this prototype') && affiliateSession.touches.cutroom.affiliateId==='sam'`);
    await open('r/alex/wave');
    await check('Direct promotion also has a listing fallback', `location.hash==='#/shop/wave' && affiliateSession.touches.wave.mode==='direct'`);
    await pay('direct-buyer@example.test');
    await check('A repeat buyer remains eligible to buy without another affiliate snapshot', `latestOrder().productId==='wave' && !latestOrder().attribution`);
    await open('shop/wave');
    await ev(`affiliateSession.touches.wave.at=Date.now()-AFFILIATE_WINDOW-1`);
    await pay('expired@example.test');
    await check('Expired touch is excluded from a simulated purchase', `!latestOrder().attribution`);
    await ev(`delete affiliateSession.touches.wave`);
    await open('shop/wave');
    await pay('ordinary@example.test');
    await check('An ordinary checkout remains available without an eligible affiliate touch', `!latestOrder().attribution && latestOrder().status==='simulated'`);
  } catch (error) {
    h.ok('Affiliate scenarios run to completion', false, error.stack);
  }
  await h.finish();
})().catch(error => { console.error(error); process.exit(2); });
