'use strict';
/* Build 7: headline graphics, button appearance and destinations, product guarantees.
   node tests/offers.cjs [--screenshots <directory>] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, open, reload, fresh, size, sleep, send, ok} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const intercepted = new Set();
  const art = 'https://assets.example.test/headline.svg', art2 = 'https://assets.example.test/headline-2.svg', badge = 'https://assets.example.test/badge.svg';
  h.on('Fetch.requestPaused', ({requestId, request}) => {
    intercepted.add(request.url);
    const svg = request.url.includes('badge')
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><circle cx="120" cy="120" r="112" fill="#1c6959"/><text x="120" y="135" fill="#fff" font-size="42" text-anchor="middle" font-family="sans-serif">SAFE BUY</text></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="220"><rect width="900" height="220" rx="24" fill="#33236f"/><text x="450" y="140" fill="#fff" font-size="74" text-anchor="middle" font-family="sans-serif" font-weight="700">CLIPS, ALL WEEK</text></svg>';
    send('Fetch.fulfillRequest', {requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'image/svg+xml'}], body: Buffer.from(svg).toString('base64')});
  });
  await send('Fetch.enable', {patterns: [{urlPattern: 'https://assets.example.test/*'}]});

  const check = async (name, expr) => { let v, info; try { v = await ev(expr); } catch (e) { info = e.message; } ok(name, !!v, info ?? v); };
  const click = selector => ev(`$(${q(selector)}).click()`);
  const act = (name, value) => click(`[data-act="${name}"]${value === undefined ? '' : `[data-v="${value}"]`}`);
  const select = (sid, id = null) => ev(`selectSection(${q(sid)},{element:${q(id)}})`);
  const set = (selector, value, event = 'input') => ev(`(() => { const el=$(${q(selector)}); el.value=${q(value)}; el.dispatchEvent(new Event(${q(event)},{bubbles:true})); })()`);
  const right = (on, k) => `.st-right [data-on=${on}]${k ? `[data-k="${k}"]` : ''}`;
  const add = async type => { await act('st-element-add-menu', 'end'); await ev(`$$('#st-pop [data-act=st-element-add]').find(b=>b.dataset.v.endsWith(':${type}')).click()`); return ev('selectedElement()?.id'); };
  const elementText = (id, text) => ev(`(() => { const el=$('.st-right [data-k="elements.${id}.text"]'); el.value=${q(text)}; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  const publish = () => ev(`(() => { const r=publishPage(curPage(), studioActor()); if (r.ok) { saveStudio(); render(); } return r.ok ? 'ok' : r.issues.map(i=>i.id).join(','); })()`);
  const issues = () => ev(`pageChecks(PAGE(), curPage()).map(i=>i.id).join(',')`);
  const settle = async () => { await sleep(150); };
  const shot = async (name, selector) => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show'); ${selector ? `$(${q(selector)})?.scrollIntoView({block:'center'});` : ''} document.fonts.ready.then(()=>true)`);
    await sleep(350);
    const {result} = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(output, name), Buffer.from(result.data, 'base64'));
  };
  const studio = async () => { await open('seller/studio'); await settle(); };

  try {
    await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    await size(1360, 900);

    /* ---------- graphic headlines ---------- */
    await studio();
    const words = await ev('PAGE().sections[0].data.headline');
    await select('hero', 'headline');
    await check('Selecting a headline offers the graphic control', `!!$('.st-right [data-on=st-graphic]')`);
    await set(right('st-graphic'), 'replace', 'change');
    await set(right('st-media-url', 'headlineGraphic.src'), art);
    await set(right('st-media-url', 'headlineGraphic.src'), art, 'change');
    await settle();
    await check('A graphic headline reuses the hosted image record and keeps the words in the headline field', `SEL().data.headlineGraphic.style==='hosted' && SEL().data.headlineGraphic.src===${q(art)} && SEL().data.headline===${q(words)}`);
    await check('The editor shows the graphic with the words still editable as the only h1', `$$('.st-vp .sp h1').length===1 && $('.st-vp .sp h1').matches('[contenteditable]') && !!$('.st-vp .sp-gh-wrap img')`);
    await check('Existing image width and alignment controls are offered', `!!$('.st-right [data-k="headlineGraphic.imageSize"]') && !!$('.st-right [data-k="headlineGraphic.imageAlign"]')`);
    await set(right('st-fsel', 'headlineGraphic.imageSize'), 'large', 'change');
    await check('Width applies to the headline graphic', `!!$('.st-vp .sp-gh-wrap .media-image-large')`);
    await shot('01-graphic-headline-editor.png', '.st-vp .sp-hero');
    await check('A graphic headline without words cannot publish', `(() => { const d=clone(PAGE()); d.sections[0].data.headline=''; return pageChecks(d).some(i=>i.id==='headline-words'); })()`);
    await check('An unsafe graphic address is refused and never rendered', `(() => { const d=clone(PAGE()); d.sections[0].data.headlineGraphic.src='javascript:alert(1)'; return pageChecks(d).some(i=>i.id==='image-url') && !renderPage(d).includes('javascript:'); })()`);
    ok('Graphic headline publishes', await publish() === 'ok');
    await open('page/cutroom'); await settle();
    await check('The published h1 carries the semantic words and a decorative graphic', `(() => { const hs=$$('.sp h1'); return hs.length===1 && hs[0].textContent.trim()===${q(words)} && hs[0].querySelector('img').alt==='' && !!hs[0].querySelector('.sp-vh') && hs[0].querySelector('img').referrerPolicy==='no-referrer'; })()`);
    await shot('02-published-graphic-headline.png', '.sp-hero');
    await check('A graphic headline still feeds the listing with its words', `listingContent(product('cutroom')).lead===${q(words)}`);

    await studio(); await select('hero', 'headline');
    await set(right('st-graphic'), 'left', 'change');
    await check('An accompanying graphic needs alternative text', `pageChecks(PAGE()).some(i=>i.id==='image-alt') && $$('.st-vp .sp h1').length===1`);
    await set(right('st-f', 'headlineGraphic.alt'), 'Calendar full of short clips');
    await check('Text beside picture renders the picture with its alternative text and the visible words', `!!$('.st-vp .sp-gh-left img[alt="Calendar full of short clips"]') && $('.st-vp .sp-gh-left h1').textContent.trim()===${q(words)} && !pageChecks(PAGE()).some(i=>i.id==='image-alt')`);
    await set(right('st-media-url', 'headlineGraphic.src'), art2); await ev(`$(${q(right('st-media-url', 'headlineGraphic.src'))}).dispatchEvent(new Event('change',{bubbles:true}))`);
    await check('The graphic can be replaced', `SEL().data.headlineGraphic.src===${q(art2)} && $('.st-vp .sp-gh-left img').src===${q(art2)}`);
    await click('.st-right [data-act=st-remove-media]');
    await check('Removing the graphic returns a plain text headline', `!('headlineGraphic' in SEL().data) && !$('.st-vp .sp-gh-wrap') && $('.st-vp .sp h1').textContent.trim()===${q(words)}`);
    await act('st-draft-undo');
    await check('Undo restores the headline graphic', `secById('hero').data.headlineGraphic?.src===${q(art2)}`);
    await act('st-draft-redo');
    await check('Redo removes it again', `!secById('hero').data.headlineGraphic`);

    /* ---------- headline listing sync ---------- */
    await select('hero', 'headline'); await act('st-element-remove');
    await check('A removed preset headline is not read from stale fields', `(() => { const d=clone(PAGE()); d.sections[0].data.headline='Stale words'; return mainHeadline(d)===''; })()`);
    await select('hero');
    const headline = await add('headline');
    await elementText(headline, 'A freshly authored headline');
    await check('A newly added headline element is the single h1', `$$('.st-vp .sp h1').length===1 && $('.st-vp .sp h1').textContent.trim()==='A freshly authored headline'`);
    ok('New headline element publishes', await publish() === 'ok');
    await check('The listing reads the materialized headline element', `listingContent(product('cutroom')).lead==='A freshly authored headline'`);
    await select('hero', headline);
    await act('st-element-duplicate');
    await check('A duplicated headline is secondary', `$$('.st-vp .sp h1').length===1 && $$('.st-vp .sp-hero h2').length===1`);
    await ev(`PAGE().listingSync=false; saveStudio()`);
    await publish();
    await check('Listing sync off keeps the default listing words', `listingContent(product('cutroom')).lead===product('cutroom').line`);
    await ev(`PAGE().listingSync=true; const s=PAGE().sections[0]; for (const n of [...s.els]) if (n.t==='headline') removeSectionElement(s,'sales',n.id); saveStudio(); render();`);
    await publish();
    await check('With no headline left the listing falls back to the product line', `listingContent(product('cutroom')).lead===product('cutroom').line`);
    await check('An affiliate headline never reaches the vendor listing', `(() => {
      const before=JSON.stringify(listingContent(product('cutroom')));
      const pg=createBridgePage('cutroom','review',affiliateActor()); pg.draft.sections[0].data.headline='Affiliate words';
      pg.draft.sections[1].data.body='My own experience.'; pg.draft.sections[0].data.sub='Intro';
      const r=publishPage(pg,affiliateActor()); save();
      return r.ok && JSON.stringify(listingContent(product('cutroom')))===before;
    })()`);

    /* ---------- button appearance ---------- */
    await fresh(); await studio();
    await select('hero', 'cta');
    await check('A product button offers Solid, Outline and Text link styles', `$$('.st-right [data-act=st-variant]').map(b=>b.textContent).join()==='Solid,Outline,Text link'`);
    await check('A preset product button has no destination switch', `!$('.st-right [data-on=st-btn-dest]')`);
    const paint = `(() => { const s=getComputedStyle($('.st-vp .sp-hero [data-element=cta].sp-btn')); return [s.backgroundColor,s.color,s.borderTopWidth,s.borderTopLeftRadius,s.paddingLeft].join(); })()`;
    const plain = await ev(paint);
    await act('st-element-duplicate');
    const copy = await ev('selectedElement().id');
    await act('st-variant', 'outline');
    await click('.st-right [data-act=st-color-pick][data-k=look-ink]');
    await ev(`(()=>{const i=$('#st-pop .cp-hex'); i.focus(); i.select();})()`);
    await h.type('#136847'); await click('#st-pop [data-act=cp-done]'); await settle();
    await set(right('st-look', 'radius'), '4');
    await set(right('st-look', 'px'), '40');
    await set(right('st-look', 'bw'), '3');
    await set(right('st-look-sel', 'width'), 'full', 'change');
    await check('The copy takes its own validated appearance through the shared colour picker', `(() => { const l=extraContent(SEL(),${q(copy)}).look; return l.variant==='outline' && l.ink==='#136847' && l.radius===4 && l.px===40 && l.bw===3 && l.width==='full'; })()`);
    await check('The original button is unchanged', `!SEL().data.ctaStyle && !$('.st-vp .sp-hero [data-element=cta].sp-btn').classList.contains('sp-look') && ${paint}===${q(plain)}`);
    await check('Canvas shows the outline, radius and full width', `(() => { const b=$('.st-vp [data-element=${q(copy)}].sp-btn'), s=getComputedStyle(b); return s.borderTopWidth==='3px' && s.borderTopLeftRadius==='4px' && s.color==='rgb(19, 104, 71)' && b.offsetWidth>=b.parentElement.clientWidth-1; })()`);
    await shot('03-button-styling-controls.png', `.st-vp [data-element="${copy}"]`);
    await act('st-draft-undo');
    await check('Undo steps back one appearance change', `!extraContent(secById('hero'),${q(copy)}).look.width`);
    await act('st-draft-redo');
    await check('Redo restores it', `extraContent(secById('hero'),${q(copy)}).look.width==='full'`);
    await select('hero', 'cta');
    await set(right('st-look-sel', 'align'), 'right', 'change');
    await set(right('st-look', 'radius'), '22');
    await check('A preset button stores its own appearance beside its label', `secById('hero').data.ctaStyle.align==='right' && secById('hero').data.ctaStyle.radius===22 && extraContent(secById('hero'),${q(copy)}).look.radius===4`);
    await select('hero', 'cta'); await act('st-element-duplicate');
    await check('Duplicating a styled button copies the appearance independently', `(() => { const n=selectedElement(), l=extraContent(SEL(),n.id).look; return n.extra && l.radius===22 && l!==SEL().data.ctaStyle; })()`);
    await check('Stored appearance is re-validated on render', `JSON.stringify(cleanLook({bg:'red;}</style>',radius:999,px:-1,align:'x',variant:'evil'}))==='{}'`);
    await click('[data-act=st-save-draft]'); await reload(); await studio();
    await check('Saved draft keeps every button appearance after reload', `PAGE().sections[0].data.ctaStyle.radius===22 && extraContent(PAGE().sections[0],${q(copy)}).look.variant==='outline'`);

    /* ---------- external buttons ---------- */
    await select('hero');
    const link = await add('button');
    await set(right('st-btn-dest'), 'link', 'change');
    await elementText(link, 'Watch the demo');
    await check('An empty link button blocks publishing', `pageChecks(PAGE()).some(i=>i.id==='external-url')`);
    for (const bad of ['javascript:alert(1)', 'http://docs.example.test', 'data:text/html,x', 'https://user:pw@docs.example.test', 'docs.example.test', '#checkout']) {
      await set(right('st-btn-url'), bad);
      await check('Unsafe or malformed destination refused: ' + bad, `pageChecks(PAGE()).some(i=>i.id==='external-url') && !/sp-ext[^>]*href=/.test(renderPage(PAGE()))`);
    }
    await set(right('st-btn-url'), 'https://docs.example.test/demo');
    await elementText(link, 'Buy now $5');
    await check('A link button cannot pose as checkout', `pageChecks(PAGE()).some(i=>i.id==='external-checkout-words')`);
    await elementText(link, 'Watch the demo');
    await check('An ordinary link is not a checkout destination', `(() => { const s={id:'x',type:'hero',show:{d:true,m:true},data:{elements:{'e-a':{text:'Docs',url:'https://docs.example.test'}}},els:[{id:'e-a',t:'button',extra:true}]}; return authoredDestination(s,'sales','d')===''; })()`);
    ok('A valid link button publishes', await publish() === 'ok', await issues());
    await shot('04-independently-styled-buttons.png', '.st-vp .sp-hero .sp-btn');
    await open('page/cutroom'); await settle();
    await check('The public link opens safely in a new tab without checkout behaviour', `(() => { const a=$('.sp a.sp-ext'); return a.getAttribute('href')==='https://docs.example.test/demo' && a.target==='_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel) && !a.dataset.act; })()`);
    await check('Product buttons still go to the protected checkout', `$$('.sp-hero a.sp-btn:not(.sp-ext)').every(a=>a.getAttribute('href')==='#checkout' && a.dataset.act==='goto-checkout') && !!$('.sp [data-act=ck-pay]') && !$('.sp [data-act=ck-pay]').classList.contains('sp-look')`);
    await check('Affiliate pages cannot hold an external button', `(() => {
      const pg=createBridgePage('cutroom','review',affiliateActor()), s=pg.draft.sections[0];
      const node=insertExtraElement(s,'bridge','button',{text:'Go',url:'https://elsewhere.example.test'},null,false);
      return node===null || (pageChecks(pg.draft,pg).some(i=>i.id==='element-layout') && !renderPage(pg.draft,{bridge:pg}).includes('elsewhere.example.test'));
    })()`);

    /* ---------- product guarantee ---------- */
    await fresh(); await studio();
    await check('Seeded products keep the standard 30-day terms', `DEMO.CATALOG.every(p=>productTerms(p.id).enabled && productTerms(p.id).days===30)`);
    await check('Every starter template agrees with its product terms', `DEMO.CATALOG.every(p=>TEMPLATE_ORDER.every(t=>claimIssues(TEMPLATES[t].build(p),'sales',productTerms(p.id)).length===0))`);
    await ev(`(() => { const p=product('cutroom'); session(p).email='early@buyer.example'; placeOrder(p); save(); })()`);
    await check('An order records the terms offered at purchase', `latestOrder().guarantee.days===30 && Object.isFrozen(latestOrder().guarantee)`);
    await select('guarantee');
    await set(right('st-terms', 'days'), '14');
    await check('The product setting drives the draft seal, trust line and sticky bar', `$('.st-vp .sp-seal b').textContent==='14' && $('.st-vp .sp-trust').textContent.includes('14-day guarantee') && $('.st-vp .sp-buybar small').textContent.includes('14-day guarantee')`);
    await check('The published page, listing and new orders keep the published terms until republish', `liveTerms('cutroom').days===30 && termsStale(curPage()) && pageState(curPage())==='changes' && $('.st-right .st-terms-state').textContent.includes('30-day')`);
    await shot('05-guarantee-configuration.png');
    await check('Stale page wording blocks republishing', `pageChecks(PAGE()).some(i=>i.id==='guarantee-claim')`);
    await click('.st-right [data-act=st-guar-follow]');
    await check('Use product wording makes the section follow the terms', `!('heading' in secById('guarantee').data) && $('.st-vp .sp-guar h3').textContent==='14-day money-back guarantee' && !pageChecks(PAGE()).some(i=>i.id==='guarantee-claim')`);
    await open('page/cutroom'); await settle();
    await check('Published revision 1 is untouched by the new setting', `$('.sp-seal b').textContent==='30' && $('.sp-guar h3').textContent==='30-day money-back guarantee' && $('.sp-trust').textContent.includes('30-day guarantee')`);
    await studio();
    ok('Republishing freezes the new terms with the revision', await publish() === 'ok' && await ev(`curPage().revisions.at(-1).terms.days===14 && !curPage().revisions[0].terms && !termsStale(curPage())`));
    await open('page/cutroom'); await settle();
    await check('Published page states one consistent guarantee', `$('.sp-seal b').textContent==='14' && !/30-day|30 days/.test($('.sp').textContent)`);
    await open('shop/cutroom'); await settle();
    await check('The marketplace listing states the same guarantee', `$('.ls-guar b').textContent==='14-day money-back guarantee'`);
    await check('New orders record new terms and earlier orders keep theirs', `(() => { const p=product('cutroom'); session(p).email='later@buyer.example'; const o=placeOrder(p); save(); return o.guarantee.days===14 && ENT().orders[0].guarantee.days===30; })()`);
    await reload();
    await check('Terms, revisions and order snapshots survive a reload', `liveTerms('cutroom').days===14 && ENT().orders[0].guarantee.days===30 && Object.isFrozen(ENT().orders[0].guarantee)`);

    /* badge layouts */
    await studio(); await select('guarantee');
    await set(right('st-fsel', 'badge'), 'hosted', 'change');
    await set(right('st-media-url', 'src'), badge);
    await check('A custom badge needs alternative text', `pageChecks(PAGE()).some(i=>i.id==='image-alt')`);
    await set(right('st-f', 'alt'), 'Vendor money-back badge');
    await set(right('st-fsel', 'imageSize'), 'medium', 'change');
    const order = `(()=>{const g=$('.st-vp .sp-guar'); return [...g.children].map(c=>c.classList.contains('grow')?'text':'badge').join()})()`;
    for (const [pos, expected, dir] of [['left', 'badge,text', 'row'], ['right', 'text,badge', 'row'], ['above', 'badge,text', 'column'], ['below', 'text,badge', 'column'], ['full', 'badge,text', 'column']]) {
      await set(right('st-fsel', 'badgePos'), pos, 'change');
      ok('Badge position ' + pos, await ev(order) === expected && await ev(`getComputedStyle($('.st-vp .sp-guar')).flexDirection`) === dir);
    }
    await set(right('st-fsel', 'badgePos'), 'right', 'change');
    await settle();
    await shot('06-custom-guarantee-badge.png', '.st-vp .sp-guar');
    await set(right('st-fsel', 'badge'), 'none', 'change');
    await check('Text-only presentation removes the badge', `!$('.st-vp .sp-guar .sp-seal, .st-vp .sp-guar .sp-badge') && !!$('.st-vp .sp-guar h3')`);
    await act('st-draft-undo');
    await check('Undo restores the badge', `secById('guarantee').data.badge==='hosted'`);

    /* custom wording, no duration, and no guarantee */
    await set(right('st-terms', 'days'), '0');
    await set(right('st-terms', 'title'), 'Lifetime fix-or-refund promise');
    await set(right('st-terms', 'wording'), 'We fix it or refund you.');
    await check('Custom wording and an open-ended term render without a day count', `$('.st-vp .sp-guar h3').textContent==='Lifetime fix-or-refund promise' && $('.st-vp .sp-guar').textContent.includes('We fix it or refund you.') && !$('.st-vp .sp-seal b')`);
    await click('.st-right [data-act=st-terms-on]');
    await check('Checkout stays on phones when it was placed after the hidden guarantee', `(() => { const d=clone(PAGE()); d.mobile.checkoutAfter='guarantee'; const box=document.createElement('div'); box.innerHTML=renderPage(d); return box.querySelectorAll('.sp-checkout').length===1 && !box.querySelector('.sp-checkout.hide-m'); })()`);
    await check('Switching the guarantee off removes every generated claim from the draft', `(() => { const html=renderPage(PAGE()), box=document.createElement('div'); box.innerHTML=html; return !/guarantee|refund|30 days/i.test(box.textContent); })()`);
    await check('The editor explains the hidden section', `$('.st-vp .sp-guarantee').textContent.includes('off for this product')`);
    ok('A page without a guarantee publishes', await publish() === 'ok', await issues());
    await open('page/cutroom'); await settle();
    await check('Buyers see no guarantee section, trust claim or sticky claim', `!$('.sp-guarantee') && !/guarantee|refund/i.test($('.sp').textContent)`);
    await open('shop/cutroom'); await settle();
    await check('The listing claims nothing either', `!$('.ls-guar') && !/money-back|and guarantee/i.test($('.listing').textContent)`);
    await check('A product with no configured guarantee makes no claim in any starter page', `(() => {
      const p=product('orbit'); delete p.guarantee;
      return !productTerms('orbit').enabled && TEMPLATE_ORDER.every(t => { const box=document.createElement('div'); box.innerHTML=renderPage(TEMPLATES[t].build(p)); return !/guarantee|refund|30 days/i.test(box.textContent); });
    })()`);
    await check('Unsupported claims are flagged when no guarantee exists', `claimConflicts('Email within 30 days for a full refund.',{enabled:false}) && !claimConflicts('No refunds are offered.',{enabled:false})`);

    /* ---------- affiliate pages ---------- */
    await fresh(); await studio();
    await ev(`(() => { const pg=createBridgePage('cutroom','review',affiliateActor()); pg.draft.sections[0].data.sub='My introduction.'; pg.draft.sections[1].data.body='My own experience.'; save(); go(affiliateEditorPath(pg)); })()`);
    await settle();
    await click('[data-act=st-panel][data-v=disclosure]');
    await check('Affiliates have no guarantee term controls', `!$('.st-terms') && !$('[data-on=st-terms]')`);
    await click('[data-act=st-vendor-guarantee]');
    await check('Affiliates can present the vendor’s published terms, read only', `$('.st-vp .sp-vendor-guar h3').textContent==='30-day money-back guarantee' && !$('.st-vp .sp-vendor-guar [contenteditable]')`);
    await check('A vendor draft change does not reach the affiliate page', `(() => { setTerms('cutroom',{days:7}); render(); return liveTerms('cutroom').days===30 && $('.st-vp .sp-vendor-guar h3').textContent.startsWith('30-day'); })()`);
    await check('An affiliate cannot publish different guarantee terms', `(() => { const d=clone(PAGE()); d.sections[1].data.body='Backed by a 90-day money-back guarantee.'; return pageChecks(d,curPage()).some(i=>i.id==='guarantee-claim'); })()`);
    ok('The affiliate page publishes with its vendor destination', await publish() === 'ok', await issues());
    await shot('07-affiliate-protected-button.png', '.st-vp .sp-cta');
    await check('A vendor button is still required on each device', `(() => { const d=clone(PAGE()); d.sections.forEach(s=>s.show.m=false); return pageChecks(d,curPage()).some(i=>i.id==='bridge-cta'); })()`);
    const bridge = await ev('bridgePath(curPage())'), referral = await ev('bridgeReferralPath(curPage())');
    await open(bridge); await settle();
    await check('The public vendor button keeps the tracked route', `$$('.sp a.sp-btn').every(a=>a.getAttribute('href')==='#/${referral}')`);
    await click('.sp a.sp-btn'); await sleep(250);
    await check('Attribution survives to the order', `(() => { const p=product('cutroom'); session(p).email='referred@buyer.example'; const o=placeOrder(p); save(); return o.attribution?.affiliateId==='alex' && o.attribution.mode==='bridge'; })()`);

    /* ---------- phone ---------- */
    await fresh(); await studio();
    await select('hero', 'headline'); await set(right('st-graphic'), 'left', 'change');
    await set(right('st-media-url', 'headlineGraphic.src'), art); await set(right('st-f', 'headlineGraphic.alt'), 'Clip art');
    await act('st-dev', 'mobile'); await settle();
    await check('The phone preview stacks the headline graphic and fits the viewport', `getComputedStyle($('.st-vp .sp-gh-left')).gridTemplateColumns.split(' ').length===1 && $('.st-vp').scrollWidth<=390`);
    await shot('08-phone-preview.png', '.st-vp .sp-hero');
    ok('Phone layout publishes', await publish() === 'ok', await issues());
    await size(390, 844); await open('page/cutroom'); await settle();
    await check('The published phone page does not scroll sideways', `document.documentElement.scrollWidth<=390 && $$('.sp h1').length===1`);
  } catch (error) { ok('Build 7 suite completed', false, error.stack); }
  await h.finish({intercepted});
})().catch(error => { console.error(error); process.exit(2); });
