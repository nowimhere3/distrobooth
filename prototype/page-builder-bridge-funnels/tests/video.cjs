'use strict';
/* node tests/video.cjs [--screenshots screenshots/video] : cover wording, provider labels and empty video sections */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;
const URLS = {YouTube: 'https://youtu.be/M7lc1UVf-VE', Vimeo: 'https://vimeo.com/76979871/abcd1234', Loom: 'https://www.loom.com/share/473fad25ebd24b5ea8091503253dfecf'};

(async () => {
  const h = await launch(), {ev, ok, open, size, sleep, send, on} = h;
  const out = process.argv[2] === '--screenshots' && process.argv[3];
  if (out) fs.mkdirSync(out, {recursive: true});
  const shot = async name => {
    if (!out) return;
    await ev(`$('#toast').classList.remove('show')`); await sleep(350);
    const png = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(out, name), Buffer.from(png.result.data, 'base64'));
  };
  const intercepted = new Set();   // no provider is ever contacted
  on('Fetch.requestPaused', async ({requestId, request}) => {
    intercepted.add(request.url);
    await send('Fetch.fulfillRequest', {requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'text/html'}], body: Buffer.from('<body style="background:#211b40;color:#fff;font:16px system-ui">Player fixture').toString('base64')});
  });
  await send('Fetch.enable', {patterns: ['*://www.youtube-nocookie.com/embed/*', '*://player.vimeo.com/video/*', '*://www.loom.com/embed/*'].map(urlPattern => ({urlPattern}))});
  const click = async sel => { await ev(`$(${q(sel)}).click()`); await sleep(150); };
  const field = async (k, v) => { await ev(`(()=>{const el=$('.st-right [data-k=${k}]'); if(!el){PAGE().sections.find(s=>s.type==='video').data.${k}=${q(v)}; saveStudio(); refreshCanvas(); return;} el.value=${q(v)}; for(const t of ['input','change']) el.dispatchEvent(new Event(t,{bubbles:true}));})()`); await sleep(100); };
  const cover = root => ev(`$(${q(root + ' .media-cover')})?.innerText.replace(/\\s+/g,' ').trim()`);
  const video = `PAGE().sections.find(s=>s.type==='video')`;
  const select = async () => { await ev(`selectSection(${video}.id)`); await sleep(150); if (!await ev(`!!$('.st-right [data-k=url]')`)) { await ev(`$('.st-context, .st-simple-context').querySelector('[data-act=st-simple-settings]').click()`); await sleep(150); } };
  const publish = async () => { await click('.st-top [data-act=st-publish]'); await ev(`$('#modal').open && $('#modal').close()`); };
  const live = async () => { await open(await ev(`bridgePage(curPage()) ? bridgePath(curPage()) : 'page/' + curPage().draft.slug`)); await sleep(200); };

  await size(1440, 900);
  for (const mode of ['simple', 'advanced']) {
    await h.fresh(); await open('seller/studio'); await ev(`switchStudioMode(${q(mode)})`); await sleep(150);
    await ev(`(()=>{const pg=pageById('pg_cutroom'); pg.draft=minimalSalesDoc(product('cutroom')); pg.draft.sections.find(s=>s.type==='bullets').data.items=['One','Two','Three']; S.studio.page=pg.id; save(); render();})()`); await sleep(200);
    ok(mode + ': empty video keeps its editable placeholder in Studio', await ev(`!!$('.st-vp .sp-video .sp-vid [data-ed]')`));
    await shot(mode + '-01-empty-editor.png');
    await publish(); await live();
    ok(mode + ': published page leaves no empty video band', await ev(`$$('.sp-s').map(s=>s.classList[1]).join()==='sp-hero,sp-bullets,sp-checkout' && !$('.sp-vid') && !/demo placeholder/i.test($('.sp').textContent)`), await ev(`$$('.sp-s').map(s=>s.classList[1]).join()`));
    ok(mode + ': saved and published documents keep the video section', await ev(`[curPage().draft, publishedRev(curPage()).doc].every(d=>d.sections.map(s=>s.type).join()==='hero,video,bullets,checkout')`));
    await shot(mode + '-02-empty-published.png');

    await open('seller/studio'); await select();
    for (const [name, url] of Object.entries(URLS)) {
      await field('url', url); await field('caption', 'Watch the walkthrough');
      ok(`${mode}: ${name} cover headline stays editable on the canvas`, await ev(`!!$('.st-vp .media-cover [data-ed][data-k=caption]')`));
      const text = await cover('.st-vp');
      ok(`${mode}: ${name} cover has headline and Play video, no provider`, text === 'Watch the walkthrough Play video', text);
      ok(`${mode}: ${name} is still identified in settings`, await ev(`$('#st-media-message').textContent===${q(name + ' video ready to test.')}`));
      await click('.st-vp [data-act=st-test-video]'); await sleep(200);
      ok(`${mode}: ${name} editor test playback opens`, await ev(`$('#modal').open && !!$('#modal iframe')`));
      await click('#modal [data-act=close-modal]');
    }
    await field('caption', '');
    ok(mode + ': a blank headline does not fall back to a provider name', await cover('.st-vp') === 'Play video' || /^Video caption/.test(await cover('.st-vp')), await cover('.st-vp'));
    await field('caption', 'Watch the walkthrough');
    await field('playLabel', 'Watch <the> demo');
    ok(mode + ': button wording is editable and escaped', await ev(`$('.st-vp [data-act=st-test-video]').textContent==='Watch <the> demo'`), await cover('.st-vp'));
    await field('playLabel', '');
    ok(mode + ': clearing it restores Play video', await ev(`$('.st-vp [data-act=st-test-video]').textContent==='Play video'`));
    await shot(mode + '-03-configured-editor.png');
    await field('playLabel', 'See it work');
    await publish(); await live();
    ok(mode + ': published cover matches, with the chosen wording', await cover('.sp') === 'Watch the walkthrough See it work', await cover('.sp'));
    await shot(mode + '-04-configured-published.png');
    await size(390, 844, true); await sleep(250);
    ok(mode + ': phone cover fits', await ev(`document.documentElement.scrollWidth<=innerWidth && !!$('.media-cover [data-act=media-play]')`));
    await ev(`$('.media-cover').scrollIntoView({block:'center'})`); await shot(mode + '-05-configured-phone.png');
    await click('[data-act=media-play]');
    ok(mode + ': published playback mounts the player', await ev(`!!$('.media-video iframe')`));
    await size(1440, 900);
  }

  /* affiliate page, and the phone buy bar waiting on a section that is left out */
  await h.fresh(); await ev(`(()=>{const pg=pageById('pg_cutroom'), d=pg.draft; d.mobile.stickyBar=true; d.mobile.buyAfter=d.sections.find(s=>s.type==='video').id; publishPage(pg);})()`);
  await size(390, 844, true); await open('page/cutroom'); await sleep(250);
  ok('Buy bar is not held back by a left-out video', await ev(`!$('.sp-video') && !!$('.sp-buybar') && !$('.sp-buybar.away')`));
  await size(1440, 900); await open('a/promote/wave'); await click('[data-act=af-create][data-v=video]'); await sleep(250);
  ok('Affiliate Studio shows the empty placeholder', await ev(`!!$('.st-vp .sp-vid')`));
  const path_ = await ev('bridgePath(curPage())'), bridgeId = await ev('curPage().id');
  await ev(`(()=>{const d=curPage().draft; d.sections[0].data.sub='A closer look.'; d.sections.find(s=>s.type==='video').data.caption='Walk through'; d.sections.find(s=>s.type==='text').data.body='Read the vendor description.'; save(); render();})()`); await sleep(150);
  await ev(`(()=>{publishPage(curPage(), {role:'affiliate', id:curPage().owner.id});})()`);
  if (await ev('!!curPage().published')) {
    await open(path_); await sleep(200);
    ok('Published affiliate page omits the empty video', await ev(`!$('.sp-vid') && !$('.sp-video') && !!$('.sp')`));
  } else ok('Published affiliate page omits the empty video', false, 'affiliate page did not publish');
  await open('a/studio/' + bridgeId); await select();
  await field('url', URLS.Loom);
  ok('Affiliate cover: no provider, Play video', await cover('.st-vp') === 'Walk through Play video', await cover('.st-vp'));
  await publish(); await live();
  ok('Published affiliate cover matches', await cover('.sp') === 'Walk through Play video', await cover('.sp'));
  await h.finish({intercepted});
})().catch(e => { console.error(e); process.exit(2); });
