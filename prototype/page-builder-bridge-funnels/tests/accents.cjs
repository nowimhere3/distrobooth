'use strict';
/* node tests/accents.cjs [--screenshots screenshots/decorative-typography] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch(), {ev, ok, open, size, key, type, sleep, reload, clickOn, send, CTRL} = h;
  const out = process.argv[2] === '--screenshots' && process.argv[3];
  if (out) fs.mkdirSync(out, {recursive: true});
  const shot = async name => {
    if (!out) return;
    await ev(`$('#toast').classList.remove('show')`); await sleep(300);
    const png = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(out, name), Buffer.from(png.result.data, 'base64'));
  };
  const head = '.st-vp .sp-hero [data-k="headline"]', lead = '.st-vp .sp-hero [data-k="sub"]', bullet = '.st-vp .sp-bullets [data-k="items.0"]';
  const show = async sel => { await ev(`$(${q(sel)}).scrollIntoView({block:'center'})`); await sleep(120); };
  const select = async (sel, words) => { await show(sel); await ev(`(() => { const e=$(${q(sel)}); e.focus();
    const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT), nodes=[]; let text='';
    for (let n; (n=w.nextNode());) { nodes.push([n,text.length]); text+=n.nodeValue.replace(/\\u00a0/g,' '); }
    const from=text.indexOf(${q(words)}), at=i=>{ const [n,s]=[...nodes].reverse().find(x=>x[1]<=i); return [n,i-s]; };
    const r=document.createRange(); r.setStart(...at(from)); r.setEnd(...at(from+${words.length})); const s=getSelection(); s.removeAllRanges(); s.addRange(r); })()`); await sleep(60); };
  const menu = async () => { await clickOn('.fmt-bar [data-act=fb-accent]'); await sleep(80); };
  const accent = async (sel, words, kind) => { await select(sel, words); await menu(); await clickOn(`#st-pop [data-act=fb-accent-set][data-v="${kind}"]`); await sleep(250); };
  const recolor = async (sel, words, hex) => { await select(sel, words); await menu(); await clickOn('#st-pop [data-act=fb-accent-color]'); await sleep(120); await clickOn(`#st-pop [data-act=fb-color-set][data-v="${hex}"]`); await sleep(250); };
  const spans = root => ev(`$$(${q(root + ' .rt-accent')}).map(x=>x.dataset.accent+':'+x.dataset.accentColor+':'+x.textContent).join('|')`);
  const data = () => ev(`JSON.stringify(curPage().draft.sections)`);
  const counts = () => ev(`(() => ({svg: $$('svg.rough-annotation').length, layers: $$('.accent-layer').length, inside: $$('[contenteditable=true] svg.rough-annotation').length,
    lines: $$('.sp .rt-accent').filter(x=>!x.closest('.sp-vh')).reduce((n,x)=>n+[...x.getClientRects()].filter(r=>r.width>=3&&r.height>=3).length,0) }))()`);
  // every drawing sits on a line of accented text, at whatever scale the canvas is shown
  const aligned = () => ev(`(() => { const lines=$$('.sp .rt-accent').flatMap(x=>[...x.getClientRects()]).filter(r=>r.width>=3);
    return $$('svg.rough-annotation').every(s => { const b=[...s.querySelectorAll('path')].map(p=>p.getBoundingClientRect()); if(!b.length) return false;
      const x=(Math.min(...b.map(r=>r.left))+Math.max(...b.map(r=>r.right)))/2, y=(Math.min(...b.map(r=>r.top))+Math.max(...b.map(r=>r.bottom)))/2;
      return lines.some(r=>x>r.left-14&&x<r.right+14&&y>r.top-12&&y<r.bottom+12); }); })()`);
  const noOverflow = () => ev(`document.documentElement.scrollWidth<=innerWidth`);

  await size(1440, 1000); await h.fresh();
  await open('page/cutroom'); await sleep(250);
  ok('Unaccented page gets no overlay or inline positioning', (await counts()).layers === 0 && await ev(`!$('.sp').getAttribute('style')?.includes('position')`));

  await open('seller/studio');
  await ev(`(() => { const s=t=>curPage().draft.sections.find(x=>x.type===t);
    s('hero').data.headline='Turn your recordings into income.'; s('hero').data.sub='Skip the hours of editing. One timeline handles captions for every shape.'; saveStudio(); render(); })()`);
  await sleep(250);
  await select(head, 'income'); await menu();
  ok('Menu offers None and four effects with samples', await ev(`$$('#st-pop [data-act=fb-accent-set]').map(b=>b.textContent.replace(/^Aa/,'')).join()`) === 'None,Hand-drawn underline,Circle,Box,Strikethrough' && await ev(`$$('#st-pop .acc-sample').length`) === 5);
  await show(head); await shot('01-toolbar-dropdown.png'); await ev(`closePop()`);

  await select(head, 'income'); await clickOn('.fmt-bar [data-act=fb-mark][data-v=hl]'); await sleep(150);
  await accent(head, 'income', 'underline');
  ok('Underline applied with the red default', await spans(head) === 'underline:#c43c20:income', await spans(head));
  ok('Yellow highlight and underline share the word', await ev(`!!$(${q(head + ' .rt-accent mark.rt-highlight')})`));
  ok('Selection stays on the word', await ev(`String(getSelection())`) === 'income', await ev(`String(getSelection())`));
  await accent(lead, 'One timeline', 'circle');
  await accent(lead, 'captions', 'box');
  await accent(lead, 'hours of editing', 'strike');
  ok('Circle, box and strikethrough applied to body text', await spans(lead) === 'strike:#c43c20:hours of editing|circle:#c43c20:One timeline|box:#c43c20:captions', await spans(lead));
  const first = await ev(`$(${q(bullet)}).textContent.trim().split(' ')[0]`);
  await accent(bullet, first, 'underline');
  ok('Bullet point accent applied', (await spans(bullet)).split('|')[0] === 'underline:#c43c20:' + first, await spans(bullet));
  let c = await counts();
  ok('One drawing per accented line, none inside editable text', c.svg === c.lines && c.svg >= 4 && c.inside === 0, q(c));
  ok('Drawings line up on the scaled canvas', await aligned() && await ev(`+$('.st-vp').dataset.z`) < 1, await ev(`$('.st-vp').dataset.z`));
  ok('Saved page holds accent metadata only', !/<svg|<path|rough|accent-layer/.test(await data()) && /"acc":"circle","accColor":"#c43c20"/.test(await data()));

  await recolor(lead, 'One timeline', '#2a58bc');
  ok('Accent colour changes, text colour does not', (await spans(lead)).includes('circle:#2a58bc:One timeline') && !/"color":"#2a58bc"/.test(await data()), await spans(lead));
  ok('The drawing uses the new colour', await ev(`$$('svg.rough-annotation path').some(p=>p.getAttribute('stroke')==='#2a58bc')`));

  await select(head, 'income'); await clickOn('.fmt-bar [data-act=fb-mark][data-v=b]'); await sleep(200);
  await accent(head, 'income', '');
  ok('None removes only the accent', await spans(head) === '' && await ev(`!!$(${q(head + ' mark')}) && !!$(${q(head + ' strong')})`));
  await key('z', CTRL); await sleep(300);
  ok('Undo restores the accent', (await spans(head)) === 'underline:#c43c20:income', await spans(head));
  await key('y', CTRL); await sleep(300);
  ok('Redo removes it again', await spans(head) === '');
  await key('z', CTRL); await sleep(300);

  await ev(`(() => { const e=$(${q(head)}); e.focus(); const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); let n,last; while((n=w.nextNode())) last=n; getSelection().collapse(last,last.length); })()`);
  await type(' Today'); await sleep(600);
  ok('Typing continues after an accented word', await ev(`$(${q(head)}).textContent.endsWith('income. Today')`) && await ev(`document.activeElement===$(${q(head)})`) && (await spans(head)) === 'underline:#c43c20:income', await ev(`$(${q(head)}).innerHTML`));
  await ev(`(() => { const e=$(${q(head)}); const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())) { const i=n.nodeValue.indexOf('into'); if(i>=0){ e.focus(); getSelection().collapse(n,i); return; } } })()`);
  await key('Enter'); await sleep(600);
  ok('Manual headline break keeps the accent', /"br":1,"m":1/.test(await data()) && (await spans(head)) === 'underline:#c43c20:income' && await aligned());

  const before = await counts();
  for (let i = 0; i < 6; i++) { await ev('render()'); await sleep(80); }
  await size(1100, 900); await sleep(400); await size(1440, 1000); await sleep(400);
  c = await counts();
  ok('No duplicate or orphaned drawings after redraws and resizes', c.svg === c.lines && c.svg === before.svg && c.layers === 1, q([before, c]));

  await ev(`document.activeElement.blur()`); await reload(); await open('seller/studio'); await sleep(300);
  ok('Accents survive save and reload', (await spans(lead)).includes('circle:#2a58bc') && (await spans(head)).includes('underline') && (await counts()).svg >= 4);
  await ev(`switchStudioMode('advanced')`); await sleep(400);
  ok('Advanced Studio shows the accents and the Accents menu', await aligned() && (await counts()).svg >= 4 && await ev(`!!$('.fmt-bar [data-act=fb-accent]').getClientRects().length`));
  await select(lead, 'captions'); await menu();
  ok('Accents menu opens in Advanced', await ev(`!!$('#st-pop.pop-accents')`)); await ev('closePop()');
  await ev(`switchStudioMode('simple')`); await sleep(300);

  const livePath = '.sp .rt-accent';
  await open('page/cutroom'); await sleep(300);
  ok('Published page is unchanged before republishing', await ev(`$$(${q(livePath)}).length`) === 0 && (await counts()).svg === 0);
  await open('seller/studio'); await ev(`publishPage(curPage())`); await open('page/cutroom'); await sleep(400);
  c = await counts();
  ok('Published desktop page draws every accent', c.svg === c.lines && c.svg >= 4 && await aligned() && await noOverflow(), q(c));
  await shot('02-desktop-published.png');
  const price = await ev(`JSON.stringify(quote(product('cutroom')))`);
  ok('Checkout totals are unaffected', JSON.parse(price).total === 3900 || /3900/.test(price), price);
  await size(390, 844, true); await open('page/cutroom?preview=1&d=m'); await sleep(500);
  c = await counts();
  ok('Phone preview draws every accent with no sideways scroll', c.svg === c.lines && c.svg >= 4 && await aligned() && await noOverflow(), q(c));
  await shot('03-phone-preview.png');
  await size(390, 844, true);
  await ev(`(() => { const d=pageById('pg_cutroom').draft.sections.find(x=>x.type==='hero').data;
    d.sub={rt:1,blocks:[{t:'p',runs:[{text:'This phrase is deliberately long enough to wrap onto several phone lines',acc:'circle',accColor:'#c43c20'},{text:' and '},{text:'so is this boxed one which keeps going for a while',acc:'box',accColor:'#136847'}]}]}; save(); render(); })()`);
  await sleep(500); c = await counts();
  ok('Wrapped circle and box are drawn per line without overflow', c.svg === c.lines && c.svg >= 6 && await aligned() && await noOverflow(), q(c));
  await shot('04-phone-wrapped.png');

  await size(1440, 1000); await ev('localStorage.clear(); sessionStorage.clear()'); await reload();
  await open('a/promote/cutroom'); await clickOn('[data-act=af-create]'); await sleep(400);
  const aff = '.st-vp [data-rich][data-k="headline"]';
  const words = await ev(`$(${q(aff)}).textContent.trim().split(' ')[0]`);
  await accent(aff, words, 'box');
  ok('Affiliate Studio applies an accent', (await spans(aff)).startsWith('box:#c43c20:') && (await counts()).svg === 1 && await aligned(), await spans(aff));
  // the template's [bracketed] notes block publishing: replace them, keeping the accented headline
  await ev(`(() => { const walk=o=>{ for (const k in o) { if (typeof o[k]==='string') o[k]=o[k].replace(/\\[[^\\]]*\\]/g,'my own words'); else if (o[k]&&typeof o[k]==='object') walk(o[k]); } }; walk(curPage().draft.sections); saveStudio(); })()`);
  const pub = await ev(`(() => { const r=publishPage(curPage(), affiliateActor()); return {ok:r.ok, issues:r.issues, slug:curPage().draft.slug, handle:curPage().owner.id}; })()`);
  await open('go/' + pub.handle + '/' + pub.slug); await sleep(500);
  ok('Affiliate published page draws the accent', pub.ok && (await counts()).svg === 1 && await aligned(), q([pub, await counts()]));
  ok('Version 1.4 title', await ev('document.title') === 'DistroBooth 1.4 - Decorative Typography', await ev('document.title'));
  await h.finish();
})().catch(e => { console.error(e); process.exit(1); });
