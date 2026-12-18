'use strict';
/* node tests/starter.cjs [--screenshots screenshots/starter] : the four-section starter, additive sections and highlights */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch(), {ev, ok, open, size, sleep, clickOn, send, key, CTRL} = h;
  const out = process.argv[2] === '--screenshots' && process.argv[3];
  if (out) fs.mkdirSync(out, {recursive: true});
  const shot = async name => {
    if (!out) return;
    await ev(`$('#toast').classList.remove('show')`); await sleep(350);
    const png = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(out, name), Buffer.from(png.result.data, 'base64'));
  };
  const click = async sel => { await ev(`$(${q(sel)}).scrollIntoView({block:'center'})`); await sleep(80); await clickOn(sel); await sleep(150); };
  const types = () => ev(`PAGE().sections.map(s=>s.type).join()`);
  const snap = () => ev(`PAGE().sections.map(s=>({id:s.id, json:JSON.stringify(s)}))`);
  const others = () => ev(`JSON.stringify(PGS().order.filter(i=>i!==curPage().id).map(i=>PGS().byId[i]))`);
  const FOUR = 'hero,video,bullets,checkout';
  const newPage = async () => { await click(await ev(`simpleStudio()`) ? '[data-act=st-simple-more]' : '.st-top [data-act=st-new-page]'); if (await ev(`simpleStudio()`)) await click('#st-pop [data-act=st-new-page]'); };

  await size(1440, 1000);
  for (const mode of ['advanced', 'simple']) {
    await h.fresh(); await open('seller/studio'); await ev(`switchStudioMode(${q(mode)})`); await sleep(150);
    const existing = await ev(`JSON.stringify(PGS().order.map(i=>PGS().byId[i]))`), count = await ev('PGS().order.length');
    await newPage();
    if (mode === 'advanced') ok('Advanced preselects the simple page and keeps the four templates', await ev(`$('.np-default').getAttribute('aria-checked')==='true' && $$('#modal .np-thumb').length===4`));
    await click('#modal [data-act=st-new-ok]');
    ok(mode + ': a new page has exactly Headline, Video, Bullet points, Checkout', await types() === FOUR && await ev('PGS().order.length') === count + 1, await types());
    ok(mode + ': existing pages are untouched', await ev(`JSON.stringify(PGS().order.slice(0,${count}).map(i=>PGS().byId[i]))`) === existing);
  }
  ok('Starter has empty video, three benefit placeholders, single-column checkout', await ev(`(() => { const [h,v,b,c]=PAGE().sections;
    return h.els.map(e=>e.t).join()==='headline,text' && v.data.url==='' && b.data.heading==='What you get' && b.data.items.length===3 && c.data.layout==='stack' &&
      $$('.st-vp .sp-s').length===4 && !!$('.st-vp .sp-vid') && !!$('.st-vp .ck-stack') && !!$('.st-vp .ck-guarantee') && !$('.st-vp .sp-guar, .st-vp img, .st-vp iframe'); })()`));
  await shot('01-new-page.png');
  ok('Outline lists the four sections', await ev(`$$('.st-list [data-sid]').length===4`), await ev(`$('.st-list').innerText`));
  await ev(`window.scrollTo(0,0)`); await shot('02-outline.png');
  await size(390, 844, true); await open('page/' + await ev('curPage().draft.slug') + '?preview=1&d=m'); await sleep(350);
  ok('Phone preview shows the starter without sideways scroll, leaving out the empty video', await ev(`document.documentElement.scrollWidth<=innerWidth && $$('.sp .sp-s').length===3 && !$('.sp .sp-vid') && !!$('.ck-stack')`));
  await shot('06-phone-starter.png'); await size(1440, 1000);

  /* repeated additions, Simple and Advanced */
  for (const mode of ['simple', 'advanced']) {
    await open('seller/studio'); await ev(`switchStudioMode(${q(mode)})`); await sleep(150);
    const button = mode === 'simple' ? '.st-left [data-act=st-simple-add-menu]' : '[data-act=st-add-menu]';
    const kinds = mode === 'simple' ? ['bullets', 'bullets', 'cta'] : ['faq', 'faq', 'guarantee'];
    for (const kind of kinds) {
      const before = await snap(), checkout = await ev(`PAGE().sections.filter(s=>s.type==='checkout').length`);
      await click(button);
      await click(mode === 'simple' ? `#st-pop [data-act=st-simple-insert][data-v="section:${kind}"]` : `#st-pop [data-act=st-add][data-v="${kind}"]`);
      const after = await snap();
      ok(`${mode}: adding ${kind} keeps every section and its content, in order`, after.length === before.length + 1 && checkout === 1 &&
        q(after.filter(a => before.some(b => b.id === a.id))) === q(before), await types());
    }
    const full = await types();
    await ev(`document.activeElement.blur()`); await click('[data-act=st-draft-undo]');
    ok(mode + ': one undo removes only the last addition', (await snap()).length === full.split(',').length - 1, await types());
    await click('[data-act=st-draft-redo]');
    ok(mode + ': redo restores it', await types() === full, await types());
    await click(button);
    ok(mode + ': added types stay available; a second checkout is not offered', await ev(`(() => { const items=$$('#st-pop [data-act=st-add], #st-pop [data-act=st-simple-insert]').map(b=>b.dataset.v.split(':').pop());
      return ${q(kinds)}.every(k=>items.includes(k)) && !items.includes('checkout'); })()`), await ev(`$('#st-pop').innerText`));
    if (mode === 'advanced') await shot('03-add-menu.png');
    await ev('closePop()');
  }
  const order = await ev(`PAGE().sections.map(s=>s.id).join()`);
  await ev(`(() => { const d=PAGE(); const [x]=d.sections.splice(1,1); d.sections.splice(2,0,x); saveStudio(); studioRefresh(); })()`);
  ok('Sections can still be reordered after additions (drag itself: section-drag.cjs)', await ev(`PAGE().sections.map(s=>s.id).join()`) !== order && await ev(`$$('.st-list .st-grip, .st-list [draggable=true]').length>0`));

  /* highlights: trimmed to the glyphs, custom colour, whole list, override, with an accent */
  await h.fresh(); await open('seller/studio'); await sleep(150);
  await ev(`(() => { const s=t=>PAGE().sections.find(x=>x.type===t);
    s('hero').data.headline={rt:1,blocks:[{t:'p',runs:[{text:'Turn your recordings into '},{text:'income',hl:'#cfe6ff',acc:'underline',accColor:'#c43c20'},{text:' today'}]}]};
    s('hero').data.sub={rt:1,blocks:[{t:'p',runs:[{text:'Highlight the words that matter',hl:1},{text:', or '},{text:'circle one',hl:'#c9f2c7',acc:'circle',accColor:'#2a58bc'}]}]};
    const b=s('bullets'); b.data.listStyle={hl:'#ffd1dc'}; b.data.items=['Every bullet follows the list colour',{rt:1,blocks:[{t:'p',runs:[{text:'This one has its own colour',hl:'#ffdcb0'}]}]},{rt:1,blocks:[{t:'p',runs:[{text:'This one is switched off',hl:0}]}]}];
    saveStudio(); render(); })()`);
  await sleep(350);
  const image = sel => ev(`$$(${q(sel)}).map(m=>getComputedStyle(m).backgroundImage)`);
  ok('Custom highlight colour is rendered', (await image('.st-vp .sp-hero h1 mark'))[0].includes('rgb(207, 230, 255)'));
  const list = await ev(`$$('.st-vp .sp-bul li > span').filter(e=>e.getClientRects().length).map(s=>{const m=s.querySelector('mark'); return m?getComputedStyle(m).backgroundImage.match(/rgb\\([^)]*\\)(?=[^,]*%)/g)?.[0]||getComputedStyle(m).backgroundImage:'none'})`);
  ok('Whole-list highlight applies, and a bullet override or switch-off wins', list[0].includes('255, 209, 220') && list[1].includes('255, 220, 176') && list[2] === 'none', q(list));
  ok('Highlight and accent sit on the same words', await ev(`!!$('.st-vp .sp-hero h1 .rt-accent mark') && $$('svg.rough-annotation').length>=2`));
  // pixels: colour in the middle of the mark's box, none in the top and bottom slivers
  await ev(`$('.st-vp .sp-hero h1').scrollIntoView({block:'center'})`); await sleep(200);
  const box = await ev(`(()=>{const r=$('.st-vp .sp-hero h1 mark').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}})()`);
  const png = (await send('Page.captureScreenshot', {format: 'png'})).result.data;
  const px = await ev(`new Promise(done=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
    const at=f=>[...g.getImageData(Math.round(${box.x}+1),Math.round(${box.y}+${box.h}*f),1,1).data].slice(0,3).join(); done([at(.04),at(.5),at(.97)])};i.src='data:image/png;base64,${png}'})`);
  ok('Highlight is painted around the glyphs, not the whole line box', px[1] === '207,230,255' && px[0] !== px[1] && px[2] !== px[1], q(px));
  await shot('04-custom-highlight.png');
  await ev(`$('.st-vp .sp-bullets').scrollIntoView({block:'center'})`); await sleep(250); await shot('05-list-and-accents.png');
  await h.finish();
})().catch(e => { console.error(e); process.exit(1); });
