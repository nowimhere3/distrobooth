'use strict';
/* node tests/headline-break.cjs : Enter adds a manual line break inside one headline (real keyboard input). */
const {launch} = require('./harness.cjs');

(async () => {
  const h = await launch(), {ev, ok, open, size, key, type, sleep, reload, CTRL} = h;
  const sel = '.st-vp .sp-hero [data-k="headline"]';
  const lines = s => ev(`$(${JSON.stringify(s)}).innerText.replace(/\\u00a0/g,' ').split('\\n').map(x=>x.trim()).filter(Boolean).join('|')`);
  const stored = () => ev(`JSON.stringify(curPage().draft.sections.find(s=>s.type==='hero').data.headline)`);
  const breaks = async () => ((await stored()).match(/"br":1,"m":1/g) || []).length;
  const caretBefore = word => ev(`(() => { const e=$(${JSON.stringify(sel)}); e.focus(); const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
    for (let n; (n=w.nextNode());) { const i=n.nodeValue.indexOf(${JSON.stringify(word)}); if (i>=0) { getSelection().collapse(n,i); return true; } } return false; })()`);
  const caretLineStart = () => ev(`(() => { const r=getSelection().getRangeAt(0); const p=r.startContainer; return p.nodeType===3 ? p.nodeValue.slice(r.startOffset).replace(/\\u00a0/g,' ') : ''; })()`);
  const centred = () => ev(`(() => { const s=$('.sp-hero').getBoundingClientRect(), t=$('.sp-hero h1, .sp-hero h2.sp-hero-headline').getBoundingClientRect(); return Math.abs((t.left+t.width/2)-(s.left+s.width/2)); })()`);
  const two = 'Turn one recording|into a week of clips.';

  await size(1280, 900); await h.fresh(); await open('seller/studio');
  await ev(`(() => { const s=curPage().draft.sections.find(x=>x.type==='hero'); s.data.headline='Turn one recording into a week of clips.'; s.data.art='none'; s.style={...(s.style||{}),align:'center'}; saveStudio(); render(); })()`);
  await sleep(150);
  const published = await ev(`JSON.stringify(publishedRev(curPage()))`), sections = await ev(`curPage().draft.sections.length`);
  ok('Unbroken headline is centred', await centred() <= 1);

  ok('Caret placed before "into"', await caretBefore('into'));
  await sleep(500); await key('Enter'); await sleep(120);
  ok('Enter shows two lines', await lines(sel) === two, await lines(sel));
  ok('One manual break is stored in the one headline', await breaks() === 1, await stored());
  ok('Editor keeps focus, caret starts line two', await ev(`document.activeElement===$(${JSON.stringify(sel)})`) && (await caretLineStart()).startsWith('into'), await caretLineStart());
  ok('No new section or heading element', await ev(`curPage().draft.sections.length`) === sections && await ev(`$$('.st-vp .sp-hero h1').length`) === 1);
  ok('Plain text stays one line', await ev(`mainHeadline(curPage().draft)`) === 'Turn one recording into a week of clips.', await ev(`mainHeadline(curPage().draft)`));
  ok('Broken headline is still centred', await centred() <= 1);

  await type('really '); await sleep(600);
  ok('Typing continues on the new line', await lines(sel) === 'Turn one recording|really into a week of clips.', await lines(sel));
  await key('z', CTRL); await sleep(100);
  ok('Undo removes the typing, keeps the break', await lines(sel) === two, await lines(sel));
  await key('z', CTRL); await sleep(100);
  ok('Undo removes the break', await breaks() === 0 && await lines(sel) === 'Turn one recording into a week of clips.', await lines(sel));
  await key('y', CTRL); await sleep(100);
  ok('Redo restores the break', await breaks() === 1 && await lines(sel) === two, await lines(sel));

  await caretBefore('into'); await key('Backspace'); await sleep(600);
  ok('Backspace at the start of line two rejoins', await breaks() === 0 && await lines(sel) === 'Turn one recording into a week of clips.', await stored());
  ok('The space before the break is kept', (await stored()).includes('recording into'), await stored());
  await caretBefore('into'); await key('Enter'); await sleep(600);
  await ev(`(() => { const n=$(${JSON.stringify(sel)}).firstChild; getSelection().collapse(n, n.nodeValue.length); })()`);
  for (const type_ of ['rawKeyDown', 'keyUp']) await h.send('Input.dispatchKeyEvent', {type: type_, key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46});
  await sleep(600);
  ok('Delete at the end of line one rejoins', await breaks() === 0 && (await stored()).includes('recording into'), await stored());
  await caretBefore('into'); await key('Enter'); await sleep(600);
  ok('Break inserted again', await breaks() === 1);

  await ev(`(() => { const e=$(${JSON.stringify(sel)}); e.blur(); })()`);
  await reload(); await open('seller/studio'); await sleep(150);
  ok('Break survives save and reload', await breaks() === 1 && await lines(sel) === two, await lines(sel));
  await ev(`switchStudioMode('advanced')`); await sleep(150);
  ok('Advanced shows the break', await lines(sel) === two, await lines(sel));
  await ev(`switchStudioMode('simple')`); await sleep(150);
  ok('Back in Simple the break remains', await lines(sel) === two && await breaks() === 1);
  ok('Published revision is unchanged', await ev(`JSON.stringify(publishedRev(curPage()))`) === published);

  const live = '.sp-hero h1';
  for (const [w, ht, mobile, name] of [[1280, 900, false, 'desktop'], [390, 844, true, 'phone']]) {
    await size(w, ht, mobile); await open('page/cutroom?preview=1' + (mobile ? '&d=m' : '')); await sleep(250);
    ok(name + ' preview shows the break', (await lines(live)).startsWith('Turn one recording|into'), await lines(live));
    ok(name + ' preview headline is centred, no overflow', await centred() <= 1 && await ev(`document.documentElement.scrollWidth<=window.innerWidth`), await centred());
  }
  await size(1280, 900); await open('page/cutroom'); await sleep(200);
  ok('Live page is unchanged before republishing', !(await lines(live)).includes('|'), await lines(live));
  await open('seller/studio'); await ev(`publishPage(curPage())`); await open('page/cutroom'); await sleep(200);
  ok('Republished page shows the break', await lines(live) === two && await ev(`!!publishedRev(pageById('pg_cutroom'))`), await lines(live));
  ok('Listing title is one clean line', await ev(`listingContent(product('cutroom')).lead`) === 'Turn one recording into a week of clips.', await ev(`listingContent(product('cutroom')).lead`));

  await open('seller/studio'); await sleep(150);
  const trust = '.st-vp .sp-hero [data-k="eyebrow"]';
  if (await ev(`!!$(${JSON.stringify(trust)})`)) {
    await h.clickOn(trust); await key('Enter'); await sleep(100);
    ok('Enter in a small heading still just leaves the field', await ev(`document.activeElement!==$(${JSON.stringify(trust)}) && !$(${JSON.stringify(trust)}).querySelector('br')`));
  }
  const bullet = '.st-vp .sp-bullets [data-k="items.0"]', count = () => ev(`curPage().draft.sections.find(s=>s.type==='bullets').data.items.length`), before = await count();
  await ev(`$(${JSON.stringify(bullet)}).scrollIntoView({block:'center'})`); await sleep(150); await h.clickOn(bullet); await key('End'); await key('Enter'); await sleep(150);
  ok('Enter in a bullet still adds a bullet', await count() === before + 1);
  await h.finish();
})().catch(e => { console.error(e); process.exit(1); });
