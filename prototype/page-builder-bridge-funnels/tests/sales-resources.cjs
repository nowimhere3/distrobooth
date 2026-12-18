'use strict';
/* node tests/sales-resources.cjs [--screenshots screenshots/sales-resources] [--kits <folder>] */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };

(async () => {
  const h = await launch(), {ev, ok, open, size, send, sleep} = h;
  const output = arg('--screenshots'), downloads = arg('--kits') ? path.resolve(arg('--kits')) : fs.mkdtempSync(path.join(os.tmpdir(), 'pbbf-kits-'));
  fs.mkdirSync(downloads, {recursive: true});
  if (output) fs.mkdirSync(output, {recursive: true});
  await send('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads});
  const check = async (label, expr) => ok(label, await ev(expr));
  const click = sel => ev(`$(${q(sel)}).click()`);
  const change = (sel, value) => ev(`(() => { const e=$(${q(sel)}); e.value=${q(value)}; e.dispatchEvent(new Event('change',{bubbles:true})); })()`);
  const task = v => click(`[data-act=res-task][data-v=${v}]`);
  const length = v => click(`[data-act=res-length][data-v=${v}]`);
  const preview = () => ev(`$('.res-preview pre').textContent`);
  const copied = async () => { await ev(`window.__clip=null`); await click('[data-act=res-copy]'); await sleep(60); return ev(`window.__clip`); };
  const stub = () => ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.__clip=v}}})`);
  const download = async name => {
    const f = path.join(downloads, name); fs.rmSync(f, {force: true});
    await click('[data-act=res-download]');
    for (let i = 0; i < 80 && !fs.existsSync(f); i++) await sleep(50);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  };
  const shot = async (name, full) => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show'); window.scrollTo(0,0)`); await sleep(250);
    const png = await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: !!full});
    fs.writeFileSync(path.join(output, name), Buffer.from(png.result.data, 'base64'));
  };
  const state = () => ev(`JSON.stringify([PGS(), S.ent, S.studio, S.guarantees, localStorage.getItem(Object.keys(localStorage)[0]||'')])`);
  const noOverflow = `document.documentElement.scrollWidth <= window.innerWidth`;

  await size(1440, 1000);
  await open('seller/command'); await stub();
  await check('Sales resources sits directly below Sales pages in Selling', `(() => { const l=$$('.sn-g a').map(a=>a.getAttribute('href')); return l[l.indexOf('#/seller/studio')+1]==='#/seller/resources'; })()`);
  await check('Command center shortcut is hidden on desktop', `!$('.res-shortcut').getClientRects().length`);
  await click('.sn-g a[href="#/seller/resources"]'); await sleep(150);
  await ev(`save()`);
  const before = await state();
  await check('Defaults: Sales page, no brief, prompt collapsed, no video length', `$('#res-title').textContent==='Five-Minute Sales Page' && $('[data-on=res-product]').value==='' && !$('.res-preview').open && !$('[data-act=res-length]') && !$('.res-included')`);
  await check('Only the seller\'s own sales page products are offered', `q=$$('[data-on=res-product] option').map(o=>o.value).join(), q===',cutroom,wave'`);
  await shot('01-sales-resources-desktop.png');

  const kits = [['sales', null, 'sales-page.md'], ['bullets', null, 'product-bullets.md'], ['video', 'mini', 'video-mini.md'], ['video', 'full', 'video-full.md']];
  const shots = {'sales-page.md': '02-sales-page-prompt.png', 'product-bullets.md': '03-fascination-bullets.png', 'video-mini.md': '04-mini-vsl.png', 'video-full.md': '05-full-vsl.png'};
  const prompts = {};
  for (const [t, len, file] of kits) {
    await task(t); if (len) await length(len);
    if (!(await ev(`$('.res-preview').open`))) await click('.res-preview summary');
    await sleep(60);
    const text = await preview(), clip = await copied();
    prompts[file] = text;
    ok(file + ': clipboard equals the visible preview', clip === text);
    for (const head of ['Purpose and intended outcome', 'Source materials', 'discover the project', 'buyer and the pain', 'Quality criteria and self-review', 'Output format', 'Illustrative', 'Returning to DistroBooth', 'Check before publishing'])
      ok(file + ': includes ' + head, text.includes(head));
    ok(file + ': no seller data without a brief', !/Cutroom|Waveform|Kite Studio|Sound Works|\$\d/.test(text));
    const md = await download(file);
    ok(file + ': download holds the same prompt and return checklist', md.includes(text.trimEnd()) && md.includes('## Your checklist'));
    ok(file + ': no third-party names or training phrases', !/Benson|Bencivenga|Halbert|Skool|Royalty Ronin|Snap Suggestion|Vital Connection|lizard gatekeeper|crock pot/i.test(md));
    await shot(shots[file], true);
    await click('.res-preview summary'); await sleep(60);
  }
  ok('The four kits are distinct; Full VSL adds planning the Mini lacks', new Set(Object.values(prompts)).size === 4 && prompts['video-full.md'].includes('Belief chain') && !prompts['video-mini.md'].includes('Belief chain'));
  await task('video');
  await check('Video length is remembered within the session and Mini is offered first', `$('[data-act=res-length]').dataset.v==='mini'`);
  await task('sales');

  await change('[data-on=res-product]', 'cutroom'); await click('.res-preview summary'); await sleep(60);
  let text = await preview();
  ok('Selected brief: name, maker and one line only', text.trimEnd().endsWith('Cutroom by Kite Studio\nTurn one recording into ready-to-post clips.') && !/\$39|Studio Pack|caption styles/.test(text));
  await check('The exact brief is shown before copying', `$('.res-included p').innerText.trim()==='Cutroom by Kite Studio\\nTurn one recording into ready-to-post clips.'`);
  ok('Copy includes the selected brief', (await copied()) === text);
  await shot('06-product-brief.png', true);
  let md = await download('sales-page.md');
  ok('Download excludes the selected brief', !!md && !/Cutroom|Kite Studio/.test(md));
  await change('[data-on=res-product]', 'wave'); text = await preview();
  ok('Switching product replaces the whole brief', text.includes('Waveform by Sound Works') && !/Cutroom|Kite Studio/.test(text) && (await copied()) === text);
  await click('[data-act=res-remove]'); text = await preview();
  ok('Remove clears the brief from preview and clipboard', !/Waveform|Sound Works/.test(text) && (await copied()) === text);

  await change('[data-on=res-product]', 'wave');
  await ev(`window.__order=PGS().order.slice(); PGS().order=PGS().order.filter(i=>i!=='pg_wave'); window.__clip=null`);
  await click('[data-act=res-copy]'); await sleep(60);
  await check('A product that lost its page is cleared and nothing is copied', `window.__clip===null && $('[data-on=res-product]').value==='' && !$('.res-included') && !$('.res-preview pre').textContent.includes('Waveform')`);
  await ev(`PGS().order=window.__order; RES.product='orbit'; render()`);
  await check('A product without a seller page cannot be briefed', `!$('.res-included') && !$('.res-preview pre').textContent.includes('Orbit')`);

  await ev(`navigator.clipboard.writeText=async()=>{throw new Error('denied')}; $('#toast').textContent=''`);
  await click('[data-act=res-copy]'); await sleep(80);
  await check('Clipboard denial reveals selected plain text and no success message', `(() => { const t=$('.res-manual textarea'); return t && t.value===$('.res-preview pre').textContent && t.selectionEnd-t.selectionStart===t.value.length && !/Prompt copied/.test($('#toast').textContent); })()`);
  await stub(); await click('[data-act=res-copy]'); await sleep(60);
  await check('A later successful copy removes the fallback', `!$('.res-manual')`);
  ok('Resource interactions change no page, offer, studio or stored state', (await state()) === before);

  await task('video'); await length('mini');
  await size(390, 844, true); await sleep(150);
  await change('[data-on=res-product]', 'cutroom');
  if (await ev(`$('.res-preview').open`)) await click('.res-preview summary');
  await check('Phone: one compact selector replaces the segmented control', `!$('.res-pick .seg').getClientRects().length && !!$('.res-select select').getClientRects().length`);
  await check('Phone: no horizontal overflow', noOverflow);
  await check('Phone: copy action is inside the viewport width', `(() => { const r=$('[data-act=res-copy]').getBoundingClientRect(); return r.left>=0 && r.right<=390; })()`);
  await shot('07-sales-resources-phone.png', true);
  await click('.res-preview summary'); await sleep(60);
  await check('Phone: open prompt does not overflow', noOverflow);
  await change('[data-on=res-task]', 'bullets');
  await check('Phone: selector switches the resource', `$('#res-title').textContent==='Fascination Bullet Generator'`);
  await open('seller/command');
  await check('Phone: command center shows the quiet shortcut', `!!$('.res-shortcut').getClientRects().length && ${noOverflow}`);
  await click('.res-shortcut'); await sleep(150);
  await check('Shortcut opens Sales resources', `location.hash==='#/seller/resources'`);

  await size(1440, 1000); await open('seller/resources');
  const pages = await ev(`JSON.stringify(PGS())`);
  await click('.res-steps a'); await sleep(250);
  ok('Open Sales pages creates and edits nothing', (await ev(`location.hash==='#/seller/studio' && JSON.stringify(PGS())===${q(pages)}`)));
  await check('Studio has no new resource controls', `!$('[href="#/seller/resources"]')`);
  await h.finish();
})().catch(e => { console.error(e); process.exit(1); });
