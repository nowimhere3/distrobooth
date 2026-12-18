'use strict';
/* node tests/defaults.cjs [--screenshots <directory>] */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, ok, open, size, sleep, send} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const check = async (name, expr) => ok(name, !!(await ev(expr)));
  const click = selector => ev(`document.querySelector(${q(selector)}).click()`);
  const change = (selector, value, event = 'change') => ev(`(() => {
    const el = document.querySelector(${q(selector)});
    el.value = ${q(value)}; el.dispatchEvent(new Event(${q(event)}, {bubbles:true}));
  })()`);
  const screenshot = async filename => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show')`);
    await sleep(230);
    const result = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(output, filename), Buffer.from(result.result.data, 'base64'));
  };
  const startBridge = async () => {
    await open('a/promote/cutroom');
    await click('[data-act=af-create][data-v=review]');
    await sleep(150);
    return ev('({id:curPage().id, path:bridgePath(curPage())})');
  };
  const readyBridgeCopy = () => ev(`(() => {
    PAGE().sections[0].data.sub = 'An introduction to the product.';
    PAGE().sections.find(s=>s.type==='text').data.body = 'Compare the product details before deciding.';
    save(); render();
  })()`);
  const publish = async () => {
    await click('.st-top [data-act=st-publish]');
    const title = await ev(`$('#modal h2').textContent`);
    await click('#modal [data-act=close-modal]');
    return title;
  };

  try {
    await size(1280, 900);
    await open('seller/studio');
    await check('Seeded Cutroom remains published revision 1 with the existing split checkout', `pageState(curPage())==='published' && curPage().published===1 && publishedRev(curPage()).doc.sections.find(s=>s.type==='checkout').data.layout==='split' && !!$('.st-vp .ck-split')`);
    await check('Seeded Waveform retains the original draft checkout layout', `pageById('pg_wave').draft.sections.find(s=>s.type==='checkout').data.layout==='split'`);
    await check('All four seller starters default to a single column', `TEMPLATE_ORDER.every(k=>TEMPLATES[k].build(product('cutroom')).sections.find(s=>s.type==='checkout').data.layout==='stack')`);
    await check('Existing layout option is preserved and new inserted checkout defaults to stack', `secDefault('checkout',product('cutroom')).layout==='stack' && SECTIONS.checkout.fields.find(f=>f.k==='layout').options.some(k=>k[0]==='split')`);
    await check('Opening defaults does not rewrite the saved font pairing', `!('headingFont' in PAGE().theme) && !('bodyFont' in PAGE().theme) && $('.st-vp .sp').style.getPropertyValue('--hf')===FONTS[PAGE().theme.font][1]`);
    await check('Hero inspector and canvas use Small heading with the existing field key', `$('.st-right input[data-k=eyebrow]').closest('label').textContent.includes('Small heading') && $('.st-vp [data-k=eyebrow]').getAttribute('aria-label')==='Small heading'`);
    const oldCutroom = await ev(`JSON.stringify(pageById('pg_cutroom'))`);
    const quoteBefore = await ev(`JSON.stringify(quote(product('cutroom')))`);
    await click('[data-act=st-new-page]');
    await click('[data-act=np-tpl][data-v=starter]');
    const sku = await ev(`$('#np-prod').value`);
    await click('[data-act=st-new-ok]');
    await check('New page created through Studio has a single-column checkout', `PAGE().sections.find(s=>s.type==='checkout').data.layout==='stack' && !!$('.st-vp .ck-stack')`);
    await ev(`selectSection(PAGE().sections.find(s=>s.type==='checkout').id)`);
    await change('.st-right [data-k=layout]', 'split');
    await check('Seller can choose the two-column layout on the new page', `!!$('.st-vp .ck-split')`);
    await change('.st-right [data-k=layout]', 'stack');
    await click('[data-act=st-panel][data-v=theme]');
    await check('Design panel exposes a pairing and two independently labelled font selectors', `$$('[data-on=st-page-font]').length===3 && $('[data-k=headingFont]').closest('label').textContent.includes('Heading font') && $('[data-k=bodyFont]').closest('label').textContent.includes('Body font')`);
    await change('[data-on=st-page-font][data-k=font]', 'editorial');
    await check('A pairing applies both existing stacks', `PAGE().theme.font==='editorial' && $('.st-vp .sp').style.getPropertyValue('--hf')===FONTS.editorial[1] && $('.st-vp .sp').style.getPropertyValue('--bf')===FONTS.editorial[2]`);
    await change('[data-on=st-page-font][data-k=bodyFont]', 'rounded');
    await check('Body override leaves the selected heading font in place', `$('.st-vp .sp').style.getPropertyValue('--hf')===FONTS.editorial[1] && $('.st-vp .sp').style.getPropertyValue('--bf')===FONTS.rounded[2]`);
    await change('[data-on=st-page-font][data-k=headingFont]', 'classic');
    await check('Heading override leaves the body font in place', `$('.st-vp .sp').style.getPropertyValue('--hf')===FONTS.classic[1] && $('.st-vp .sp').style.getPropertyValue('--bf')===FONTS.rounded[2]`);
    await h.reload();
    await check('Both fonts remain selected after a Studio reload', `$('[data-k=headingFont]').value==='classic' && $('[data-k=bodyFont]').value==='rounded' && PAGE().theme.headingFont==='classic' && PAGE().theme.bodyFont==='rounded'`);
    await ev(`$('[data-on=st-page-font][data-k=font]').scrollIntoView({block:'center'})`);
    await screenshot('01-seller-studio-font-dropdowns.png');
    ok('New seller page publishes through the normal button', (await publish()).includes('Page published'));
    await open('page/' + sku);
    await h.reload();
    await check('Published checkout and independent font stacks survive reload', `!!$('.ck-stack') && $('.sp').style.getPropertyValue('--hf')===FONTS.classic[1] && $('.sp').style.getPropertyValue('--bf')===FONTS.rounded[2]`);
    await ev(`$('.ck').scrollIntoView();window.scrollBy(0,-100)`);
    await screenshot('02-single-column-checkout-desktop.png');
    ok('New defaults leave original Cutroom page and quote byte-identical', await ev(`JSON.stringify(pageById('pg_cutroom'))`) === oldCutroom && await ev(`JSON.stringify(quote(product('cutroom')))`) === quoteBefore);
    await open('seller/studio');
    await change('[data-on=st-page-font][data-k=font]', 'humanist');
    await check('Choosing a pairing replaces custom overrides and refreshes the draft preview', `!PAGE().theme.headingFont && !PAGE().theme.bodyFont && $('.st-vp .sp').style.getPropertyValue('--hf')===FONTS.humanist[1] && publishedRev(curPage()).doc.theme.headingFont==='classic'`);

    const bridge = await startBridge();
    await readyBridgeCopy();
    await click('[data-act=st-panel][data-v=disclosure]');
    await check('New affiliate draft shows a footer disclosure and the optional button disclosure is off', `!!$('.st-vp .af-disclosure-footer') && !$('.st-vp .af-disclosure-near') && $('[data-act=st-disclosure-near]').getAttribute('aria-checked')==='false'`);
    const custom = 'I may receive a commission when you buy through my link.';
    await change('textarea[data-on=st-disclosure]', custom, 'input');
    await check('Entering custom wording replaces the entire starter sentence', `$('.af-disclosure-footer [data-disclosure-text]').textContent===${q(custom)} && !$('.af-disclosure-footer [data-disclosure-text]').textContent.includes('Alex Rivera')`);
    await change('textarea[data-on=st-disclosure]', '<b>Paid link</b>', 'input');
    await check('Disclosure editor renders author wording as plain text', `$('.af-disclosure-footer [data-disclosure-text]').textContent==='<b>Paid link</b>' && !$('.af-disclosure-footer [data-disclosure-text] b')`);
    await change('textarea[data-on=st-disclosure]', '  ', 'input');
    await check('Empty custom disclosure is blocked from publish and the preview keeps a truthful fallback', `pageChecks(PAGE(),curPage()).some(i=>i.id==='bridge-disclosure') && $('.af-disclosure-footer').textContent.includes('may earn a commission')`);
    await change('textarea[data-on=st-disclosure]', custom, 'input');
    await click('[data-act=st-disclosure-near]');
    await check('Optional disclosure appears beside both buttons', `$$('.st-vp .sp-btn + .af-disclosure-near').length===2`);
    await click('[data-act=st-disclosure-near]');
    await check('Removing the optional copies leaves the footer intact', `!$('.st-vp .af-disclosure-near') && !!$('.st-vp .af-disclosure-footer')`);
    await click('[data-act=st-disclosure-near]');
    await h.reload();
    await check('Disclosure wording and optional placement survive reload', `$('[data-on=st-disclosure]').value===${q(custom)} && $$('.af-disclosure-near').length===2`);
    ok('New bridge with custom wording publishes', (await publish()).includes('Page published'));

    await size(390, 844, true);
    await open(bridge.path);
    await check('Published phone view has readable footer and near-button disclosures within the viewport width', `innerWidth===390 && document.documentElement.scrollWidth===390 && $('.af-disclosure-footer').checkVisibility() && $$('.sp-btn + .af-disclosure-near').length===2`);
    await ev(`window.scrollTo(0,document.documentElement.scrollHeight)`);
    await screenshot('03-bridge-disclosure-phone.png');
    await size(1280, 900);
    await open('a/studio/' + bridge.id);
    await ev(`for(const s of [...PAGE().sections])ACT['st-del']({dataset:{v:s.id}})`);
    await check('Deleting every ordinary section leaves the primary disclosure in the canvas', `PAGE().sections.length===0 && !!$('.st-vp .af-disclosure-footer') && $('.st-vp .af-disclosure-footer [data-disclosure-text]').textContent===${q(custom)}`);
    await check('An empty bridge remains blocked because neither device can reach the vendor', `pageChecks(PAGE(),curPage()).some(i=>i.id==='bridge-cta')`);
    await ev(`PAGE().sections.push(sec('text',{heading:'Review',body:rt(P({text:'Visit the vendor product page',link:'@checkout'}))})); save(); render()`);
    await check('A readable semantic text link alone is a valid vendor destination on both devices', `!pageChecks(PAGE(),curPage()).some(i=>i.id==='bridge-cta') && !$('.st-vp .sp-btn')`);
    await check('A desktop-only link leaves phone publishing blocked', `(() => {const d=clone(PAGE());d.sections[0].show.m=false;return pageChecks(d,curPage()).some(i=>i.id==='bridge-cta')})()`);
    await check('An unrelated external link does not count as the vendor destination', `(() => {const d=clone(PAGE());d.sections[0].data.body=rt(P({text:'External link',link:'https://example.com'}));return pageChecks(d,curPage()).some(i=>i.id==='bridge-cta')})()`);
    ok('Bridge publishes with a vendor text link and no product buttons', (await publish()).includes('Page published'));
    await open(bridge.path);
    await check('Published text link keeps the original bridge referral destination', `$('.rt-ck').getAttribute('href').startsWith('#/r/alex/cutroom/') && !!$('.af-disclosure-footer')`);

    const legacy = await startBridge();
    await readyBridgeCopy();
    await ev(`(() => {
      const pg=curPage();
      delete pg.draft.disclosure;
      pg.revisions.push(deepFreezeRev({number:1,at:SEED_AT,note:'Legacy fixture',doc:clone(pg.draft)}));
      pg.published=1;
      save();
    })()`);
    await open(legacy.path);
    await check('Legacy published revision still has its original disclosure before the first button', `!$('.af-disclosure-footer') && !!($('.af-disclosure').compareDocumentPosition($('.sp-btn')) & Node.DOCUMENT_POSITION_FOLLOWING)`);
    await open('a/studio/' + legacy.id);
    await check('Opening the legacy draft previews the footer without adding a stored field', `!!$('.af-disclosure-footer') && !PAGE().disclosure && $('.st-top [data-act=st-publish]').textContent.trim()==='Republish'`);
    await open(legacy.path);
    await check('Previewing the legacy draft has no effect on its published disclosure', `!$('.af-disclosure-footer') && !!$('.af-disclosure')`);
    await open('a/studio/' + legacy.id);
    ok('Explicit republish applies the footer to the legacy bridge', (await publish()).includes('Page published'));
    await check('Republish owns a new revision while retaining the legacy revision unchanged', `curPage().published===2 && !curPage().revisions[0].doc.disclosure && Object.isFrozen(curPage().revisions[0].doc) && !!publishedRev(curPage()).doc.disclosure`);
    await open(legacy.path);
    await check('Reopened public page uses the new footer revision', `!!$('.af-disclosure-footer') && $$('.af-disclosure').length===1`);
  } catch (err) {
    h.ok('Simpler defaults scenarios complete', false, err.stack);
  }
  await h.finish();
})().catch(err => { console.error(err); process.exit(2); });
