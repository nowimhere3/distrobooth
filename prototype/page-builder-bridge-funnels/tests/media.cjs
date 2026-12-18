'use strict';
/* node tests/media.cjs [--screenshots <directory>] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const provider = {
  youtube: 'https://youtu.be/M7lc1UVf-VE?t=35',
  vimeo: 'https://vimeo.com/76979871/abcd1234',
  loom: 'https://www.loom.com/share/473fad25ebd24b5ea8091503253dfecf',
};
const fixture = 'https://media-fixture.example/';
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs><linearGradient id="sky" x2="1" y2="1"><stop stop-color="#211b40"/><stop offset="1" stop-color="#8056ce"/></linearGradient></defs>
  <path fill="url(#sky)" d="M0 0h800v450H0z"/><circle cx="592" cy="135" r="62" fill="#ffd099"/>
  <path d="M0 361 198 207l94 69 112-122 216 207 180-124v213H0z" fill="#4e347f"/>
  <path d="M0 409 239 311l161 46 201-78 199 68v103H0z" fill="#2b204d"/>
  <text x="42" y="59" font-family="sans-serif" font-size="28" fill="#fff">Hosted image fixture</text></svg>`;
const arg = value => JSON.stringify(value);
const scenarios = [
  ['YouTube watch', 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=1m4s', 'YouTube', 64],
  ['YouTube shortened', provider.youtube, 'YouTube', 35],
  ['YouTube Shorts', 'https://youtube.com/shorts/M7lc1UVf-VE', 'YouTube'],
  ['YouTube live', 'https://www.youtube.com/live/M7lc1UVf-VE', 'YouTube'],
  ['YouTube embed', 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?start=20', 'YouTube', 20],
  ['Vimeo share', provider.vimeo, 'Vimeo', 0, 'abcd1234'],
  ['Vimeo player', 'https://player.vimeo.com/video/76979871?h=93afe4', 'Vimeo', 0, '93afe4'],
  ['Loom share', provider.loom, 'Loom'],
  ['Loom embed', 'https://www.loom.com/embed/473fad25ebd24b5ea8091503253dfecf?autoplay=1', 'Loom'],
];
const rejected = [
  'javascript:alert(1)', 'http://youtu.be/M7lc1UVf-VE', 'data:video/mp4;base64,AA',
  '<iframe src="https://youtube.com/embed/M7lc1UVf-VE"></iframe>',
  'https://youtube.com.evil.example/watch?v=M7lc1UVf-VE', 'https://u:p@youtube.com/watch?v=M7lc1UVf-VE',
  'https://youtube.com/playlist?list=abc', 'https://youtu.be/short', 'https://loom.com/share/not-an-id',
  'https://player.vimeo.com/video/76979871?h=%22%3E', 'https://vimeo.com/76979871/valid/extra',
];

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, send, size, open, sleep, on, ok} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const intercepted = new Set(), requests = [];
  const check = async (name, expr) => ok(name, !!(await ev(expr)));
  const fill = (key, val) => ev(`(() => {
    const el=$('.st-right [data-k="${key}"]'); el.value=${arg(val)};
    for(const kind of ['input','change']) el.dispatchEvent(new Event(kind,{bubbles:true}));
  })()`);
  const act = selector => ev(`document.querySelector(${arg(selector)}).click()`);
  const shot = async (file) => {
    if (!output) return;
    await ev(`$('#toast').hidden=true`);
    const img = await send('Page.captureScreenshot', {format: 'png'});
    await ev(`$('#toast').hidden=false`);
    fs.writeFileSync(path.join(output, file), Buffer.from(img.result.data, 'base64'));
  };
  on('Fetch.requestPaused', async ({requestId, request}) => {
    intercepted.add(request.url); requests.push(request);
    const image = request.url.startsWith(fixture);
    const type = image && !request.url.endsWith('/broken') ? 'image/svg+xml' : 'text/html';
    const body = image ? (type === 'image/svg+xml' ? artwork : 'Not an image')
      : '<!doctype html><style>body{background:#211b40;color:white;font:16px system-ui;padding:16px}</style><p>Intercepted player fixture</p><video controls width="210" height="85"></video>';
    await send('Fetch.fulfillRequest', {requestId, responseCode: 200,
      responseHeaders: [{name: 'Content-Type', value: type}, {name: 'Cache-Control', value: 'no-store'}],
      body: Buffer.from(body).toString('base64')});
  });
  await send('Fetch.enable', {patterns: [
    '*://www.youtube-nocookie.com/embed/*', '*://player.vimeo.com/video/*', '*://www.loom.com/embed/*', fixture + '*',
  ].map(urlPattern => ({urlPattern}))});

  try {
    await size(1280, 900);
    for (const [name, url, kind, start, hash] of scenarios) {
      await check(name + ' normalization', `(() => {const v=parseVideo(${arg(url)}); return v.provider===${arg(kind)} && (v.start||0)===${arg(start || 0)} && (v.hash||'')===${arg(hash || '')}})()`);
    }
    for (const url of rejected) await check('Reject video: ' + url, `!!parseVideo(${arg(url)}).error`);
    for (const url of ['http://x.example/a', 'data:image/png;base64,AAA', 'blob:https://x.example/id', 'javascript:alert(1)', 'https://u:p@x.example/a', '//x.example/a']) {
      await check('Reject hosted image: ' + url, `!hostedImageUrl(${arg(url)})`);
    }
    await check('Accept an HTTPS hosted image with encoded punctuation', `hostedImageUrl('https://x.example/a%28b%29.png?size=2').includes('size=2')`);

    await open('seller/studio');
    await check('Opening a legacy page keeps its published revision and media defaults', `pageState(curPage())==='published' && curPage().published===1 && !('autoplay' in secById('video').data)`);
    await ev(`selectSection('video')`);
    await fill('url', provider.youtube);
    await check('Seller cover remains local with the default autoplay off', `!!$('.media-cover') && !$('.media-video iframe') && $('[data-act=st-media-toggle]').getAttribute('aria-checked')==='false'`);
    ok('Editing a video URL made no provider request', requests.length === 0);
    await act('.st-right [data-act=st-test-video]');
    await sleep(400);
    await check('Test video opens inside the modal with provider permissions', `(() => {const f=$('#modal iframe');return f.referrerPolicy==='strict-origin-when-cross-origin' && f.allow.includes('fullscreen') && !$('.st-vp iframe') && new URL(f.src).searchParams.get('start')==='35'})()`);
    const ref = requests.find(r => r.url.includes('youtube-nocookie'));
    ok('The intercepted YouTube iframe request sends the loopback origin as Referer', !!ref && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(Object.entries(ref.headers).find(([k]) => k.toLowerCase()==='referer')?.[1] || ''));
    await act('#modal [data-act=close-modal]');
    await sleep(100);
    await check('Closing the test unloads the iframe', `!$('#modal iframe')`);

    await ev(`selectSection('hero')`);
    await fill('art', 'hosted');
    await fill('src', fixture + 'first.svg');
    await fill('alt', 'Mountains and a peach sun');
    await fill('imageSize', 'medium');
    await fill('imageAlign', 'right');
    await act('[data-act=st-replace-media]');
    await check('Replace image focuses the editable URL', `document.activeElement.dataset.k==='src'`);
    await fill('src', fixture + 'replacement.svg');
    await sleep(350);
    await check('Seller Hero image has the replacement URL, right alignment, contained sizing and no referrer', `!!$('.media-image-medium.media-image-right img[src$="replacement.svg"][referrerpolicy=no-referrer][loading=lazy]')`);
    const imgReq = requests.find(r => r.url.endsWith('replacement.svg'));
    ok('Hosted image requests omit Referer', !!imgReq && !Object.keys(imgReq.headers).some(k=>k.toLowerCase()==='referer'));
    await h.reload();
    await check('Seller draft survives reload without changing its original revision', `curPage().draft.sections.find(s=>s.id==='hero').data.imageAlign==='right' && publishedRev(curPage()).doc.sections[0].data.art==='product'`);
    await act('.st-top [data-act=st-dev][data-v=mobile]');
    await act('.st-top a[href*="preview=1"]');
    await sleep(400);
    await check('Phone draft preview preserves hosted image and autoplay-off cover', `(() => {const f=$('#preview-frame');return f.contentWindow.innerWidth===390 && !!f.contentDocument.querySelector('.media-image-right') && !f.contentDocument.querySelector('.media-video iframe')})()`);
    await act('[data-act=pv-back]');
    await sleep(170);
    await check('Returning retains seller page, phone layout and hosted settings', `location.hash==='#/seller/studio' && S.studio.device==='mobile' && !!$('.st-vp .media-image-medium')`);
    await act('.st-top [data-act=st-dev][data-v=desktop]');
    await act('.st-top [data-act=st-publish]');
    await act('#modal [data-act=close-modal]');
    const beforePlay = requests.filter(r=>r.url.includes('/embed/')).length;
    await open('page/cutroom');
    await sleep(300);
    ok('Published manual cover made no provider request before Play', requests.filter(r=>r.url.includes('/embed/')).length === beforePlay);
    await check('Published Hero image preserves intrinsic aspect ratio', `(() => { const i=$('.media-image img');return i.naturalWidth===800 && Math.abs(i.clientWidth/i.clientHeight-800/450)<.03 })()`);
    await shot('01-seller-hosted-hero-and-video.png');
    await act('[data-act=media-play]');
    await sleep(300);
    await check('Play replaces the cover with one ordinary player', `$$('.media-video iframe').length===1 && !$('.media-cover') && !new URL($('.media-video iframe').src).searchParams.has('mute')`);
    await open('seller/studio');
    await ev(`selectSection('hero')`);
    await act('[data-act=st-remove-media]');
    await check('Removing the Hero image clears its draft settings', `secById('hero').data.art==='none' && !('src' in secById('hero').data)`);
    await ev(`selectSection('video')`);
    await act('[data-act=st-remove-media]');
    await check('Removing video restores the empty placeholder in draft', `!secById('video').data.url && !!$('.sp-vid')`);
    await open('page/cutroom');
    await h.reload();
    await check('Published media survives reload and later draft removal', `!!$('.media-image img[src$="replacement.svg"]') && !!$('.media-cover') && !$('.media-video iframe')`);

    await open('a/promote/wave');
    await act('[data-act=af-create][data-v=video]');
    await sleep(170);
    const bridge = await ev(`({id:curPage().id,path:bridgePath(curPage())})`);
    await ev(`(() => {
      const pg=curPage();
      pg.draft.sections[0].data.sub='A demo of how to evaluate the product.';
      pg.draft.sections.find(s=>s.type==='video').data.caption='Walk through the product';
      pg.draft.sections.find(s=>s.type==='text').data.body='Review the vendor description before deciding.';
      selectSection(pg.draft.sections.find(s=>s.type==='video').id);
    })()`);
    await check('Affiliate Studio exposes the shared video URL and controls', `!!$('.st-right [data-k=url]') && !!$('.st-right [data-act=st-test-video]')`);
    await fill('url', provider.vimeo);
    await act('.st-right [data-act=st-test-video]');
    await sleep(250);
    await check('Vimeo unlisted hash and privacy preferences are forwarded', `(() => {const u=new URL($('#modal iframe').src);return u.searchParams.get('h')==='abcd1234' && u.searchParams.get('dnt')==='1'})()`);
    await act('#modal [data-act=close-modal]');
    await fill('url', provider.loom);
    await ev(`insertSection('image')`);
    await fill('style', 'hosted');
    await fill('src', fixture + 'broken');
    await fill('alt', 'Alternate description for the broken picture');
    await sleep(500);
    await check('Broken image shows an actionable Studio fallback', `!!$('.media-image img[hidden]') && $('.media-image-note').innerText.includes('host may block')`);
    await act('.st-top [data-act=st-publish]');
    await act('#modal [data-act=close-modal]');
    await open(bridge.path);
    await ev(`$('.media-image').scrollIntoView()`);
    await sleep(450);
    await check('Broken published image surfaces its authored alternative text', `$('.media-image-note').checkVisibility() && $('.media-image-note').innerText==='Alternate description for the broken picture'`);

    await open('a/studio/' + bridge.id);
    await ev(`selectSection(PAGE().sections.find(s=>s.type==='image').id)`);
    await fill('src', fixture + 'bridge.svg');
    await fill('imageAlign', 'left');
    await act('[data-act=st-media-toggle][data-v=decorative]');
    await h.reload();
    await check('Affiliate media settings persist on reload and decorative images get empty alt text', `!!$('.st-vp img[src$="bridge.svg"][alt=""]') && !!$('.st-vp .media-image-left') && PAGE().sections.some(s=>s.type==='video' && parseVideo(s.data.url).provider==='Loom')`);
    await check('Affiliate draft and published image settings remain separate', `publishedRev(curPage()).doc.sections.find(s=>s.type==='image').data.src.endsWith('/broken')`);
    await act('.st-top [data-act=st-publish]');
    await act('#modal [data-act=close-modal]');
    await size(390, 844, true);
    await open(bridge.path);
    await h.reload();
    await ev(`$('.media-cover').scrollIntoView()`);
    await sleep(250);
    await check('Published mobile affiliate preserves both media sections and has no horizontal overflow', `innerWidth===390 && document.documentElement.scrollWidth===390 && !!$('.media-cover') && !!$('.media-image-left')`);
    await shot('02-affiliate-phone-video-cover.png');
    await ev(`$('.media-image').scrollIntoView()`);
    await sleep(250);
    await shot('03-affiliate-phone-hosted-image.png');

    // Two visible automatic covers in a minimal public page at once.
    const showAutomatic = (space = 0) => ev(`(() => {
      const d=pageForProduct(product('cutroom'));
      d.mobile.stickyBar=false;
      d.sections=[sec('video',{url:${arg(provider.vimeo)},caption:'Automatic A',autoplay:true}),
        sec('video',{url:${arg(provider.loom)},caption:'Automatic B',autoplay:true})];
      $('#app').innerHTML='<div style="height:${space}px"></div><main class="hosted">'+renderPage(d)+'</main>';
      window.scrollTo(0,0);
    })()`);
    await size(1280, 900);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await showAutomatic();
    await sleep(400);
    await check('Reduced motion keeps both automatic videos behind their covers', `$$('.media-cover').length===2 && !$('.media-video iframe')`);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await showAutomatic(1200);
    await sleep(200);
    await check('Offscreen videos do not autoplay', `!$('.media-video iframe')`);
    await ev(`$('.media-cover').scrollIntoView()`);
    await sleep(430);
    await check('Only one visible video autoplays muted with ordinary player controls enabled', `(() => {
      const f=$$('.media-video iframe'), u=new URL(f[0]?.src);
      return f.length===1 && u.searchParams.get('autoplay')==='1' && u.searchParams.get('muted')==='1' && !u.searchParams.has('controls');
    })()`);
    await check('All provider embed URLs explicitly request muted autoplay when automatic', `[
      ${arg(provider.youtube)},${arg(provider.vimeo)},${arg(provider.loom)}
    ].every(url=>{const link=new URL(videoLinks(parseVideo(url),true).frame);return link.searchParams.get('autoplay')==='1'&&(link.searchParams.get('mute')||link.searchParams.get('muted'))==='1'})`);
    await check('Publish blocks an unsupported video, invalid image and missing meaningful alt', `(() => {
      const d=pageForProduct(product('cutroom'));
      d.sections.push(sec('video',{url:'https://example.test/a'}),sec('image',{style:'hosted',src:'https://example.test/a.png'}),sec('image',{style:'hosted',src:'data:image/png,a',decorative:true}));
      return ['video-url','image-url','image-alt'].every(key=>pageChecks(d).some(issue=>issue.id===key));
    })()`);
  } catch (error) { h.ok('Working media scenarios complete', false, error.stack); }
  await h.finish({intercepted});
})().catch(error => { console.error(error); process.exit(2); });
