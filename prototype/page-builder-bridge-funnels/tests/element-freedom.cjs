'use strict';
/* node tests/element-freedom.cjs [--screenshots <directory>] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, open, reload, size, sleep, send, ok, key, type} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const intercepted = new Set();
  const imageUrl = 'https://assets.example.test/element-freedom.svg';
  h.on('Fetch.requestPaused', ({requestId, request}) => {
    intercepted.add(request.url);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="460"><defs><linearGradient id="a"><stop stop-color="#6249d3"/><stop offset="1" stop-color="#d96383"/></linearGradient></defs><rect width="960" height="460" fill="url(#a)"/><path d="M0 340 340 140 610 280 790 175 960 260V460H0Z" fill="#221943"/><text x="56" y="90" fill="#fff" font-size="45" font-family="sans-serif">CUTROOM / First cut</text></svg>';
    send('Fetch.fulfillRequest', {requestId, responseCode: 200, responseHeaders: [{name:'Content-Type',value:'image/svg+xml'}], body: Buffer.from(svg).toString('base64')});
  });
  await send('Fetch.enable', {patterns:[{urlPattern:'https://assets.example.test/*'}]});
  const check = async (name, expr) => ok(name, !!(await ev(expr)));
  const click = selector => ev(`$(${q(selector)}).click()`);
  const act = (name, value) => click(`[data-act="${name}"]${value === undefined ? '' : `[data-v="${value}"]`}`);
  const menu = (name, suffix) => click(`#st-pop [data-act="${name}"][data-v$=":${suffix}"]`);
  const select = (sid, id = null) => ev(`selectSection(${q(sid)},{element:${q(id)}})`);
  const value = (k, text, event = 'input') => ev(`(() => {
    const el=$('.st-right [data-k='+CSS.escape(${q(k)})+']');el.value=${q(text)};el.dispatchEvent(new Event(${q(event)},{bubbles:true}));
  })()`);
  const elt = (id, k = 'text') => `elements.${id}.${k}`;
  const selectText = (sid, path, end) => ev(`(() => {
    const el=$$('.st-vp [data-ed][data-k]').find(e=>e.dataset.ed===${q(sid)} && e.dataset.k===${q(path)} && e.getClientRects().length);
    el.focus({preventScroll:true});rteRestore(el,{b:0,o:0},{b:0,o:${end ?? 'el.textContent.length'}});rteToolbar();
  })()`);
  const add = async (kind, place = 'end') => {
    await act('st-element-add-menu', place); await menu('st-element-add', kind);
    return ev('selectedElement()?.id');
  };
  const replace = async kind => { await act('st-element-replace-menu'); await menu('st-element-replace', kind); };
  const transfer = async sid => { await act('st-element-transfer-menu'); await menu('st-element-transfer', sid); };
  const shot = async (name, full = false) => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show');document.fonts.ready.then(()=>true)`);
    await sleep(130);
    const {result} = await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:full});
    fs.writeFileSync(path.join(output,name),Buffer.from(result.data,'base64'));
  };
  const undo = () => act('st-draft-undo'), redo = () => act('st-draft-redo');

  try {
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await size(1280,900); await open('seller/studio');
    const before = await ev('JSON.stringify(PAGE())');
    const live = await ev('JSON.stringify(publishedRev(curPage()))');
    await select('hero','art');
    ok('Selecting a legacy picture never materializes its preset', await ev('JSON.stringify(PAGE())') === before);
    await act('st-element-remove');
    await check('Removing the preset picture keeps the rest of the Headline section and selection valid', `SEL().elsVersion===1 && !elementById(SEL(),'sales','art') && !selectedElement() && !!$('.sp-hero h1')`);
    await act('st-element-add-menu','end');
    await check('Add menu offers all ten Headline elements and excludes checkout', `$$('#st-pop [data-act=st-element-add]').length===10 && !$('#st-pop [data-v$=":checkout"]')`);
    await shot('01-add-element-menu.png');
    await menu('st-element-add','picture');
    const picture = await ev('selectedElement().id');
    await value(elt(picture,'style'),'hosted','change');
    await value(elt(picture,'src'),imageUrl);
    await value(elt(picture,'alt'),'Illustration of a first cut');
    await check('Added picture uses the existing hosted image controls and no-referrer image renderer', `(() => {
      const img=$('.sp-hero [data-element=${q(picture)}] img');
      return img?.src===${q(imageUrl)} && img.alt==='Illustration of a first cut' && img.referrerPolicy==='no-referrer';
    })()`);
    await check('Publishing validates every added hosted picture', `(() => {
      const d=clone(PAGE()), p=d.sections[0].data.elements[${q(picture)}];p.src='javascript:alert(1)';p.alt='';
      return ['image-url','image-alt'].every(id=>pageChecks(d).some(i=>i.id===id)) && !renderPage(d).includes('javascript:');
    })()`);
    await select('hero','sub');
    const supporting = await add('supporting','after');
    await selectText('hero',elt(supporting));
    await type('Turn a recording into short clips with one review pass.');
    await check('Add after keeps the anchor and selects the new supporting text', `SEL().els[SEL().els.findIndex(n=>n.id==='sub')+1].id===${q(supporting)} && selectedElement().id===${q(supporting)}`);
    await select('hero','headline');
    const small = await add('smallHeading','before');
    await value(elt(small),'A simpler edit');
    await check('Add before keeps the legacy headline text and inserts in document order', `SEL().els[SEL().els.findIndex(n=>n.id==='headline')-1].id===${q(small)} && typeof SEL().data.headline==='string'`);
    await shot('02-customized-headline.png');
    await select('hero','cta'); await act('st-element-duplicate');
    const button = await ev('selectedElement().id');
    await check('Duplicating a preset button creates its own identity and keeps the product label', `selectedElement().extra && selectedElement().id!=='cta' && extraContent(SEL(),${q(button)}).text==='Get Cutroom' && SEL().data.cta==='Get Cutroom'`);
    await value(elt(button),'Get Cutroom now');
    await selectText('hero',elt(button),3);
    await act('fb-mark','i'); await act('fb-color');
    await ev(`(()=>{const input=$('#st-pop .cp-hex');input.focus();input.select()})()`);
    await type('#e6dcff'); await click('#st-pop [data-act=cp-done]');
    await check('Copy can be formatted with the shared picker without changing the original', `(() => {
      const v=extraContent(SEL(),${q(button)}).text;
      return v.blocks[0].runs[0].i===1 && v.blocks[0].runs[0].color==='#e6dcff' && SEL().data.cta==='Get Cutroom';
    })()`);
    await ev(`$('.st-scroll').scrollTop=0`);
    await shot('03-independently-formatted-duplicate.png');

    await select('hero',supporting);
    await replace('text');
    await check('Compatible replacement keeps the same ID, selection and text', `selectedElement().id===${q(supporting)} && selectedElement().t==='text' && rtPlain(extraContent(SEL(),${q(supporting)}).text).startsWith('Turn a recording')`);
    await transfer('problem');
    await check('Section move preserves identity and authored content', `S.studio.sel==='problem' && selectedElement().id===${q(supporting)} && rtPlain(extraContent(SEL(),${q(supporting)}).text).startsWith('Turn a recording') && !elementById(secById('hero'),'sales',${q(supporting)})`);
    await undo();
    await check('Undo restores the element, its source section and selection', `S.studio.sel==='hero' && selectedElement().id===${q(supporting)}`);
    await redo();
    await check('Redo returns selection to the moved element in the destination', `S.studio.sel==='problem' && selectedElement().id===${q(supporting)}`);

    await select('hero',picture); const photo = await ev(`JSON.stringify(extraContent(SEL(),${q(picture)}))`);
    await replace('headline');
    await check('Replacing a picture with text requires a warning', `$('#modal').open && $('#modal').textContent.includes('discard') && selectedElement().t==='picture'`);
    await click('#modal [data-act=close-modal]');
    ok('Cancel leaves the picture payload intact', await ev(`JSON.stringify(extraContent(SEL(),${q(picture)}))`) === photo);
    await replace('headline'); await act('st-element-replace-confirm');
    await check('Confirmed picture replacement keeps useful alt text and removes the old media fields', `selectedElement().id===${q(picture)} && selectedElement().t==='headline' && extraContent(SEL(),${q(picture)}).text==='Illustration of a first cut' && !('src' in extraContent(SEL(),${q(picture)}))`);
    await undo();
    ok('Undo restores the full hosted picture configuration', await ev(`JSON.stringify(extraContent(SEL(),${q(picture)}))`) === photo);
    await act('st-element-duplicate');
    const secondPicture = await ev('selectedElement().id');
    await value(elt(secondPicture,'alt'),'Independent photo alt');
    await check('Picture copies retain their own media and alt values', `extraContent(SEL(),${q(secondPicture)}).src===${q(imageUrl)} && extraContent(SEL(),${q(secondPicture)}).alt==='Independent photo alt' && extraContent(SEL(),${q(picture)}).alt==='Illustration of a first cut'`);
    await act('st-element-remove');

    await select('hero',button);
    await ev(`(() => {
      const src=$('.st-li.on [data-outline-element=${q(button)}]'), dest=$('.st-li.on [data-outline-element=eyebrow]');
      const d=new DataTransfer();
      for(const [type,el] of [['dragstart',src],['dragover',dest],['drop',dest],['dragend',src]])
        el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:d}));
    })()`);
    await check('Dropping within the element outline reorders the canvas and retains selection', `SEL().els[0].id===${q(button)} && selectedElement().id===${q(button)} && $('.st-li.on .st-elements li').dataset.outlineElement===${q(button)}`);
    await act('st-element-move','1');
    await check('Move down changes the order by one place', `SEL().els[1].id===${q(button)}`);
    await act('st-element-move','-1');
    await ev(`$('.st-scroll').scrollTop=0`);
    await shot('04-reordered-element-outline.png');

    // Complete coverage of the menu types, keeping every placeholder draft-only until filled.
    for (const [kind, text] of [['headline','A second headline'],['text','Longer body copy.'],['caption','A caption'],['trust','Built for local editing'],['price','Intro offer'],['button','View the offer']]) {
      await select('hero');
      const id = await add(kind);
      await check('Add works for ' + kind, `selectedElement()?.t===${q(kind)} && !!$('.st-vp [data-element=${q(id)}]')`);
      if (kind === 'text') { await selectText('hero',elt(id)); await type(text); }
      else await value(elt(id),text);
    }
    await select('hero');
    const bullet = await add('bullets');
    await value(elt(bullet,'items.0'),'Fast clips');
    await click('.st-right [data-act=st-list-all]');
    await act('fb-mark','b');
    await act('fb-size'); await click('#st-pop [data-act=fb-size-set][data-v="24"]');
    await selectText('hero',elt(bullet,'items.0'),4);
    await act('fb-mark','b');
    await act('st-element-duplicate');
    const copy = await ev('selectedElement().id');
    await check('Duplicated list carries inherited style and independent word overrides', `(() => {
      const a=extraContent(SEL(),${q(bullet)}), b=extraContent(SEL(),${q(copy)});
      return a!==b && a.items!==b.items && a.listStyle!==b.listStyle && sameDoc(a,b) && b.listStyle.b===1 && b.listStyle.size===24 && b.items[0].blocks[0].runs[0].b===0;
    })()`);
    await act('st-item-add',elt(copy,'items'));
    await value(elt(copy,'items.1'),'Styled by the list');
    await check('A new bullet inherits its own copied list style without changing the source list', `(() => {
      const li=$$('.st-vp [data-ed=hero]').find(e=>e.dataset.k===${q(elt(copy,'items.1'))});
      return li.querySelector('strong')?.textContent==='Styled by the list' && extraContent(SEL(),${q(bullet)}).items.length===1 && extraContent(SEL(),${q(copy)}).items[1]==='Styled by the list';
    })()`);
    await act('st-item',elt(copy,'items') + ':0:copy');
    await check('Duplicating an individual bullet copies its override without sharing the run model', `(() => {
      const list=extraContent(SEL(),${q(copy)}).items;
      return list.length===3 && list[0]!==list[1] && sameDoc(list[0],list[1]) && list[1].blocks[0].runs[0].b===0;
    })()`);
    await transfer('bullets');
    await check('A moved list keeps grouped formatting, overrides and identity', `SEL().id==='bullets' && selectedElement().id===${q(copy)} && extraContent(SEL(),${q(copy)}).listStyle.size===24 && extraContent(SEL(),${q(copy)}).items[0].blocks[0].runs[0].b===0`);
    await select('checkout');
    await check('Checkout offers no individual element controls and keeps authoritative quote', `!$('.st-right [data-act=st-element-add-menu]') && !$('.st-li.on .st-elements') && quote(product('cutroom')).total===3900`);
    await check('The model rejects checkout placement and invalid or repeated element IDs', `(() => {
      const d=clone(PAGE()), s=d.sections[0], node=s.els.find(n=>n.extra);
      const ck=d.sections.find(n=>n.type==='checkout');
      if (transferSectionElement(s,ck,'sales',node.id) || insertExtraElement(ck,'sales','button',{text:'Pay'},null,false)) return false;
      s.els.push(clone(node));
      return pageChecks(d).some(i=>i.id==='element-layout');
    })()`);
    await check('Publishing rejects an incompatible picture in a Bullet points section and repeat generated IDs across sections', `(() => {
      const doc=clone(PAGE()), from=doc.sections[0], list=doc.sections.find(s=>s.type==='bullets'), pictureNode=from.els.find(n=>n.id===${q(picture)});
      list.els.push(clone(pictureNode));list.data.elements[pictureNode.id]=clone(from.data.elements[pictureNode.id]);
      if (validElements(list,'sales')) return false;
      const duplicate=clone(from);duplicate.id='duplicate-hero';doc.sections.push(duplicate);
      return pageChecks(doc).filter(i=>i.id==='element-layout').length>=2;
    })()`);
    await check('A duplicate section remaps added IDs and copies content', `(() => {
      const d=clone(secById('bullets')), copy=clone(d);refreshCopiedElementIds(copy);
      const a=d.els.find(n=>n.extra), b=copy.els.find(n=>n.extra);
      return a.id!==b.id && sameDoc(extraContent(d,a.id),extraContent(copy,b.id)) && validElements(copy,'sales');
    })()`);
    await select('hero',picture); await act('st-save-draft'); await reload();
    await check('Save draft and reload preserve added media and selected element', `selectedElement()?.id===${q(picture)} && extraContent(SEL(),${q(picture)}).src===${q(imageUrl)} && $('[data-draft-status]').textContent==='All changes saved'`);
    ok('All draft edits leave the existing live seller revision untouched', await ev('JSON.stringify(publishedRev(curPage()))') === live);
    await check('Seller publish snapshots the customized draft', `publishPage(curPage(),studioActor()).ok`);
    await open('page/cutroom');
    await check('Published desktop has the protected checkout and real product links', `innerWidth===1280 && document.documentElement.scrollWidth===1280 && !!$('.sp .ck-sum') && $$('.sp-hero .sp-btn[data-act=goto-checkout]').length>=2`);

    await ev(`(() => {const pg=createBridgePage('wave','review',affiliateActor());const d=pg.draft;
      d.sections[0].data.sub='A hosted review of Waveform.';
      d.sections.find(s=>s.type==='text').data.body='Here is our original review.';
      save();go(affiliateEditorPath(pg));
    })()`);
    await sleep(180);
    const bridge = await ev(`({id:curPage().id,path:bridgePath(curPage()),head:PAGE().sections[0].id,text:PAGE().sections.find(s=>s.type==='text').id})`);
    await select(bridge.head);
    await act('st-element-add-menu','end');
    await check('Affiliate menu hides seller price, trust and checkout while retaining pictures and product buttons', `!$('#st-pop [data-v$=":price"],#st-pop [data-v$=":trust"],#st-pop [data-v$=":checkout"]') && !!$('#st-pop [data-v$=":picture"]') && !!$('#st-pop [data-v$=":button"]')`);
    await menu('st-element-add','button');
    const referral = await ev('selectedElement().id');
    await value(elt(referral),'See Waveform details');
    await transfer(bridge.text);
    await ev(`(() => {const pg=curPage(), h=pg.draft.sections[0], c=pg.draft.sections.find(s=>s.type==='cta');
      removeSectionElement(h,'bridge','cta');removeSectionElement(c,'bridge','button');saveStudio();render();
    })()`);
    await check('Bridge can publish with its only tracked product button moved to a Text section', `!pageChecks(PAGE(),curPage()).some(i=>i.id==='bridge-cta')`);
    await check('A hidden added phone button fails the existing per-device vendor check', `(() => {
      const doc=clone(PAGE()), s=doc.sections.find(s=>s.id===${q(bridge.text)}); s.els.find(n=>n.id===${q(referral)}).show={d:true,m:false};
      return pageChecks(doc,curPage()).some(i=>i.id==='bridge-cta');
    })()`);
    await check('Wrong owner cannot publish, and seller-only types cannot be inserted into bridge sections', `(() => {
      const pg=curPage(), s=SEL();
      return !publishPage(pg,SELLER_ACTOR).ok && !insertExtraElement(s,'bridge','price',{text:'A price'},null,false);
    })()`);
    await select(bridge.text,referral);
    await shot('05-customized-affiliate-studio.png');
    await check('Affiliate can publish its customized page', `publishPage(curPage(),studioActor()).ok`);
    await open(bridge.path);
    await check('Published button keeps the locked affiliate referral and disclosure', `$('.sp-text .sp-btn').getAttribute('href').startsWith('#/r/alex/wave/') && !!$('.af-disclosure-footer') && !$('.ck')`);
    await open('a/studio/' + bridge.id); await act('st-dev','mobile');
    await click('.st-top a[href$="?preview=1"]'); await sleep(220);
    await check('Phone preview uses a 390px viewport and renders the moved button', `$('#preview-frame').contentWindow.innerWidth===390 && $('#preview-frame').contentDocument.querySelector('.sp-text .sp-btn').textContent==='See Waveform details'`);
    await shot('06-phone-preview.png');
    await open('a/home');
    await ev(`(() => {const el=$('[data-on=af-persona]');el.value='sam';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await open('a/studio/' + bridge.id);
    await check('Another affiliate cannot open or alter the edited bridge', `!$('.studio') && !publishPage(pageById(${q(bridge.id)}),affiliateActor()).ok`);
  } catch (error) {
    ok('suite reaches all checks',false,error.stack);
  }
  await h.finish({intercepted});
})().catch(error => { console.error(error);process.exit(2); });
