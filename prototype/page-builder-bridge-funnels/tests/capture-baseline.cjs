'use strict';
/* node tests/capture-baseline.cjs <output-folder|-> [comparison-folder] [--existing] */
const fs = require('node:fs');
const path = require('node:path');
const {launch} = require('./harness.cjs');

(async () => {
  const args = process.argv.slice(2), existing = args.includes('--existing');
  const [destination, reference] = args.filter(arg => arg !== '--existing');
  if (!destination || (destination === '-' && !reference)) throw new Error('Supply an output folder or use - with a comparison folder');
  if (destination !== '-') fs.mkdirSync(destination, {recursive: true});
  const h = await launch();
  try {
    await h.send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    const cases = await h.ev(`[
      ...pageList().map(p=>({key:p.draft.slug, id:p.id})),
      ...${existing ? '[]' : "TEMPLATE_ORDER.map(key=>({key:'seller-'+key, template:key}))"},
      ...Object.keys(BRIDGE_TEMPLATES).map(key=>({key:'affiliate-'+key, bridge:key})),
    ]`);
    for (const width of [1280, 390]) {
      await h.size(width, 900, width === 390);
      for (const sample of cases) {
        await h.ev(`(() => {
          const example = ${JSON.stringify(sample)}, p = product('cutroom');
          const bridge = example.bridge ? createBridgePage(p.id, example.bridge, affiliateActor()) : null;
          const pg = example.id ? pageById(example.id) : bridge;
          const doc = pg ? publishedRev(pg)?.doc || pg.draft : TEMPLATES[example.template].build(p);
          if (bridge && ${existing}) delete doc.disclosure;
          document.querySelector('#app').innerHTML = '<main class="hosted">'+renderPage(doc,{bridge})+'</main>';
          window.scrollTo(0,0);
        })()`);
        await h.ev('document.fonts.ready.then(() => true)');
        const metrics = await h.ev(`(() => ({
          width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
          text: document.querySelector('.sp').innerText,
          sections: [...document.querySelectorAll('.sp-s')].filter(s=>s.getClientRects().length)
            .map(s=>{const {x,y,width,height}=s.getBoundingClientRect();return [x,y,width,height]}),
        }))()`);
        const png = await h.send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true});
        const entries = {
          png: Buffer.from(png.result.data, 'base64'),
          json: Buffer.from(JSON.stringify(metrics, null, 2) + '\n'),
        };
        const name = `${width}-${sample.key}`;
        for (const [ext, bytes] of Object.entries(entries)) {
          const file = `${name}.${ext}`;
          if (destination !== '-') fs.writeFileSync(path.join(destination, file), bytes);
          if (reference) h.ok(`${file} matches`, fs.readFileSync(path.join(reference, file)).equals(bytes));
        }
        if (!reference) h.ok(`${name} captured at the requested width`, metrics.width === width && metrics.scrollWidth === width);
      }
    }
  } catch (error) { h.ok('Baseline capture complete', false, error.stack); }
  await h.finish();
})().catch(error => { console.error(error); process.exit(2); });
