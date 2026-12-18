'use strict';
/* node tests/color.cjs [--screenshots <directory>] — universal colour picker and whole-list formatting. */
const fs = require('node:fs'), path = require('node:path');
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch({advancedStudio: true});
  const {ev, open, size, reload, clickOn, type, key, sleep, send, ok} = h;
  const output = process.argv[2] === '--screenshots' && process.argv[3];
  if (output) fs.mkdirSync(output, {recursive: true});
  const check = async (name, expr) => { const v = await ev(expr); ok(name, !!v, v); };
  const settle = () => sleep(100);
  const click = async selector => { await ev(`$(${q(selector)}).scrollIntoView({block:'nearest'})`); await clickOn(selector); await settle(); };
  const command = (act, value) => click(`.fmt-bar [data-act=${act}]${value ? `[data-v="${value}"]` : ''}`);
  const pop = (act, value) => click(`#st-pop [data-act=${act}]${value === undefined ? '' : `[data-v="${value}"]`}`);
  const panel = async name => { await ev(`ACT['st-panel']({dataset:{v:${q(name)}}})`); await settle(); };
  const openPicker = kind => click(`[data-act=st-color-pick][data-k=${kind}]`);
  const mouse = (type, x, y, buttons = 1) => send('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons, clickCount: 1});
  const drag = async (selector, from, to) => {
    const r = await ev(`(()=>{const r=$(${q(selector)}).getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`);
    const at = ([fx, fy]) => [r[0] + r[2] * fx, r[1] + r[3] * fy];
    await mouse('mousePressed', ...at(from));
    for (let i = 1; i <= 6; i++) await mouse('mouseMoved', ...at([from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6]));
    await mouse('mouseReleased', ...at(to), 0);
    await settle();
  };
  const hexInput = async value => {
    await ev(`(()=>{const i=$('#st-pop .cp-hex');i.focus();i.select()})()`);
    await type(value); await settle();
  };
  const steps = () => ev('getDraftHistory(curPage()).undo.length');
  const undo = async () => { await ev(`applyDraftStep('undo')`); await settle(); };
  const redo = async () => { await ev(`applyDraftStep('redo')`); await settle(); };
  const shot = async (name, full = false) => {
    if (!output) return;
    await ev(`$('#toast').classList.remove('show'); document.fonts.ready.then(() => true)`);
    await sleep(150);
    const {result} = await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: full});
    fs.writeFileSync(path.join(output, name), Buffer.from(result.data, 'base64'));
  };
  const bulletText = n => `.st-vp [data-ed=bullets][data-k="items.${n}"]`;
  const selectWords = (selector, start, end) => ev(`(()=>{const ed=$$(${q(selector)}).find(e=>e.getClientRects().length);
    ed.focus({preventScroll:true});rteRestore(ed,{b:0,o:${start}},{b:0,o:${end}});rteToolbar()})()`);
  const liStyle = prop => `$$('.st-vp .sp-bul li > span').filter(e=>e.getClientRects().length).map(e=>getComputedStyle(e).${prop})`;
  const showList = () => ev(`$('.st-vp .sp-bullets').scrollIntoView({block:'start'})`);
  // the marker icon is part of the list but not part of any bullet's text
  const pickList = async () => { await showList(); const n = await ev(`$$('.st-vp .sp-bullets .sp-bul li svg').findIndex(e=>e.getClientRects().length)`); await clickOn('.st-vp .sp-bullets .sp-bul li svg', {n}); await settle(); };

  try {
    await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    await size(1500, 950);
    await open('seller/studio');

    /* ---------- conversion and validation ---------- */
    await check('HEX input accepts 3 or 6 digits with or without #', `parseHex('#ABC')==='#aabbcc' && parseHex('1c6959')==='#1c6959'`);
    await check('Malformed and unsafe colour values are refused', `['','red','#12','#1234567','#12345g','url(x)','#fff;color:red','rgb(1,2,3)'].every(v=>parseHex(v)===null) && !validHex('#ABCDEF') && !validHex(null)`);
    await check('HSV conversion round-trips HEX colours', `['#000000','#ffffff','#ff0000','#1c6959','#5c49cb','#ffe68a','#d54224','#808080'].every(c=>hsvToHex(hexToHsv(c))===c)`);
    await check('Contrast and readable ink are computed', `Math.round(contrastRatio('#000000','#ffffff'))===21 && readableInk('#ffee00')===INK_DARK && readableInk('#1d1b24')===INK_LIGHT && BRANDS.every(c=>readableInk(c)===INK_LIGHT)`);
    const seed = await ev('JSON.stringify(PAGE())');
    const live = await ev('JSON.stringify(publishedRev(curPage()))');
    await check('Unsafe stored colours never reach the page style', `(()=>{const d=clone(PAGE());d.theme.brand='red;} body{display:none';d.theme.bg='x';d.theme.brandInk='url(x)';d.layout={frame:'boxed',backdrop:'"><script>'};
      d.sections[0].style={bgc:'#000;x'};d.sections.find(s=>s.type==='bullets').data.listStyle={color:'red',size:999,font:'__proto__',hl:'x',align:'justify'};
      const h=renderPage(d,{});return !/display:none|<script|url\\(x\\)|#000;x|999|justify/.test(h)&&h.includes('--brand:#5c49cb')&&h.includes('--bg:#fbf8f3')})()`);

    /* ---------- picker: open, drag, one undo step ---------- */
    await panel('theme');
    await openPicker('brand');
    await check('Brand picker shows grid, hue strip, preview, HEX, presets, saved and recent', `['.cp-sv','.cp-hue','.cp-preview','.cp-hex','.cp-library','[data-act=cp-done]'].every(s=>$('#st-pop '+s)) && $('#st-pop .cp-hex').value==='#5c49cb' && $$('#st-pop [data-act=cp-pick][data-v^="#"]').length>=6`);
    ok('Opening the picker changes nothing', await ev('JSON.stringify(PAGE())') === seed && await steps() === 0);
    await drag('#st-pop .cp-hue', [.1, .5], [.35, .5]);
    await drag('#st-pop .cp-sv', [.2, .2], [.8, .45]);
    await check('Dragging previews on the canvas immediately', `PAGE().theme.brand!=='#5c49cb' && validHex(PAGE().theme.brand) && $('.st-vp .sp').getAttribute('style').includes('--brand:'+PAGE().theme.brand)`);
    ok('A preview is not yet an undo step or a saved draft', await steps() === 0 && await ev(`JSON.stringify(JSON.parse(localStorage.getItem(STORE_KEY)).pages?.byId?.pg_cutroom?.draft||null).indexOf(PAGE().theme.brand)<0`));
    const dragged = await ev('PAGE().theme.brand');
    await pop('cp-done');
    ok('Completing the drags creates exactly one undo step', await steps() === 1 && await ev('PAGE().theme.brand') === dragged);
    await check('The applied colour is saved and recorded as recent', `$('[data-draft-status]').textContent==='All changes saved' && colorLibrary('seller').recentColors[0]===PAGE().theme.brand`);
    await undo();
    ok('One undo returns the original document exactly', await ev('JSON.stringify(PAGE())') === seed);
    await redo();
    ok('Redo re-applies the chosen colour', await ev('PAGE().theme.brand') === dragged);
    await undo();

    /* ---------- Escape, outside click, keyboard ---------- */
    await panel('theme'); await openPicker('brand');
    const recentBefore = await ev(`JSON.stringify(colorLibrary('seller').recentColors)`);
    await drag('#st-pop .cp-sv', [.3, .3], [.9, .7]);
    await key('Escape'); await settle();
    ok('Escape restores the previous colour without an undo step', !(await ev(`$('#st-pop')`)) && await ev('JSON.stringify(PAGE())') === seed && await steps() === 0);
    ok('A cancelled colour is not added to recent', await ev(`JSON.stringify(colorLibrary('seller').recentColors)`) === recentBefore);
    await openPicker('brand');
    await ev(`$('#st-pop .cp-sv').focus()`);
    const s0 = await ev('PAGE().theme.brand');
    for (let i = 0; i < 4; i++) await key('ArrowDown');
    for (let i = 0; i < 3; i++) await key('ArrowLeft');
    await ev(`$('#st-pop .cp-hue').focus()`);
    for (let i = 0; i < 20; i++) await key('ArrowRight');
    await check('Arrow keys change saturation, brightness and hue', `PAGE().theme.brand!==${q(s0)}`);
    await key('Enter'); await settle();
    ok('Enter completes a keyboard interaction as one step', !(await ev(`$('#st-pop')`)) && await steps() === 1);
    await undo();
    await panel('theme'); await openPicker('brand'); await hexInput('#1c6959');
    await clickOn('.st-ph, .st-title'); await settle();
    ok('A click outside completes the choice once', !(await ev(`$('#st-pop')`)) && await ev(`PAGE().theme.brand`) === '#1c6959' && await steps() === 1);
    await undo();

    /* ---------- HEX, contrast, button ink ---------- */
    await panel('theme'); await openPicker('brand'); await hexInput('zzz');
    ok('An incomplete HEX entry changes nothing', await ev('JSON.stringify(PAGE())') === seed);
    await key('Enter');
    await check('A malformed HEX entry is explained', `$('#st-pop .cp-msg').textContent.includes('HEX')`);
    await hexInput('#ffe100');
    await check('Low contrast is pointed out without blocking', `$('#st-pop .cp-msg').classList.contains('warn') && !$('#st-pop [data-act=cp-done]').disabled`);
    await pop('cp-done');
    await check('A light brand colour gets dark button text', `PAGE().theme.brandInk===INK_DARK && getComputedStyle($('.st-vp .sp-btn')).color==='rgb(25, 24, 30)'`);
    await panel('theme'); await click(`[data-act=st-theme][data-k=brand][data-v="#5c49cb"]`);
    await check('A preset swatch restores white button text and leaves no flag', `!('brandInk' in PAGE().theme) && getComputedStyle($('.st-vp .sp-btn')).color==='rgb(255, 255, 255)'`);

    /* ---------- saved and recent ---------- */
    await panel('theme'); await openPicker('bg'); await hexInput('#f3eefc');
    await pop('cp-save');
    await check('Save current adds a private brand colour', `colorLibrary('seller').brandColors.join()==='#f3eefc' && !!$('#st-pop [data-act=cp-remove][data-v="#f3eefc"]') && !JSON.stringify(S.pages).includes('brandColors')`);
    await pop('cp-save');
    await check('A saved colour is not duplicated', `colorLibrary('seller').brandColors.length===1`);
    await shot('01-picker-custom-color.png');
    await pop('cp-done');
    await check('Custom page background is stored as HEX and rendered', `PAGE().theme.bg==='#f3eefc' && $('.st-vp .sp').getAttribute('style').includes('--bg:#f3eefc')`);
    await ev(`for(let i=0;i<11;i++) addRecentColor('#0000'+(16+i).toString(16),'seller'); addRecentColor('#000015','seller')`);
    await check('Recent history keeps the last eight without duplicates', `(()=>{const r=colorLibrary('seller').recentColors;return r.length===8&&new Set(r).size===8&&r[0]==='#000015'})()`);
    await panel('theme'); await openPicker('bg');
    await shot('02-saved-and-recent.png');
    await pop('cp-remove', '#f3eefc');
    await check('A saved colour can be removed', `colorLibrary('seller').brandColors.length===0 && !$('#st-pop [data-act=cp-remove]')`);
    await pop('cp-cancel');

    /* ---------- backdrop, section background ---------- */
    await ev(`ACT['st-lay']({dataset:{k:'frame',v:'boxed'}})`); await panel('theme');
    await openPicker('backdrop'); await hexInput('#223344'); await pop('cp-done');
    await check('Custom backdrop is stored as HEX and rendered', `PAGE().layout.backdrop==='#223344' && $('.st-vp .sp').getAttribute('style').includes('--backdrop:#223344')`);
    const beforeSection = await ev('JSON.stringify(PAGE())');
    await ev(`selectSection('bullets'); S.studio.itab='style'; refreshPanels({left:false})`);
    await openPicker('sectionBg'); await hexInput('#101820'); await pop('cp-done');
    await check('Custom section background switches to light text', `secById('bullets').style.bgc==='#101820' && !secById('bullets').style.bg && $('.st-vp [data-sid=bullets]').classList.contains('sp-tone-dark') && getComputedStyle($('.st-vp [data-sid=bullets]')).backgroundColor==='rgb(16, 24, 32)'`);
    await click(`[data-act=st-sty][data-k=bg][data-v="sand"]`);
    await check('Choosing a preset replaces the custom section colour', `secById('bullets').style.bg==='sand' && !secById('bullets').style.bgc`);
    await openPicker('sectionBg'); await pop('cp-pick', '');
    ok('Reset returns the section to the inherited page colour', await ev('JSON.stringify(PAGE())') === beforeSection);
    await ev(`selectSection('checkout'); S.studio.itab='style'; refreshPanels({left:false})`);
    await openPicker('sectionBg'); await hexInput('#000000');
    await check('The checkout keeps its light-background rule', `$('#st-pop .cp-msg').textContent.includes('light background') && !secById('checkout').style?.bgc`);
    await pop('cp-cancel');

    /* ---------- text colour and highlight keep the selection ---------- */
    await ev(`applyDraftStep('undo')`); await settle();
    await selectWords('.st-vp [data-ed=problem][data-k=heading]', 0, 4);
    const textSteps = await steps();
    await command('fb-color');
    await drag('#st-pop .cp-sv', [.9, .3], [.7, .55]);
    await check('Colour drag previews only the selected characters', `(()=>{const span=$('.st-vp [data-ed=problem][data-k=heading] span');return !!span && span.textContent==='Your' && !!span.style.color && typeof secById('problem').data.heading==='string'})()`);
    await hexInput('#2a58bc'); await pop('cp-done');
    await check('The selection survives the picker and receives the colour', `getSelection().toString()==='Your' && secById('problem').data.heading.blocks[0].runs[0].color==='#2a58bc' && secById('problem').data.heading.blocks[0].runs[0].text==='Your'`);
    ok('A text colour is one undo step', await steps() === textSteps + 1);
    await selectWords('.st-vp [data-ed=problem][data-k=heading]', 0, 4);
    await command('fb-hlcolor'); await hexInput('#cfe6ff'); await key('Escape'); await settle();
    await check('Escape in the highlight picker restores text and selection', `!$('.st-vp [data-ed=problem][data-k=heading] mark') && !secById('problem').data.heading.blocks[0].runs[0].hl && getSelection().toString()==='Your'`);
    await command('fb-hlcolor'); await pop('fb-hl-set', '#cfe6ff');
    await check('A custom highlight colour is stored and rendered', `secById('problem').data.heading.blocks[0].runs[0].hl==='#cfe6ff' && getComputedStyle($('.st-vp [data-ed=problem] mark')).backgroundImage.includes('rgb(207, 230, 255)')`);
    await command('fb-hlcolor'); await pop('fb-hl-set', '#ffe68a');
    await check('Default yellow is stored in the existing highlight form', `secById('problem').data.heading.blocks[0].runs[0].hl===1`);

    /* ---------- whole list ---------- */
    await pickList();
    await check('Clicking the list selects every bullet and activates the toolbar', `RTE.group?.sid==='bullets' && $('.fmt-bar').classList.contains('on') && $('.st-vp .sp-bul').classList.contains('list-selected') && $('.fb-hint').textContent.includes('Whole bullet list') && !$('.fmt-bar [data-act=fb-size]').disabled`);
    await check('List-only toolbar disables style, list and link controls', `$$('.fmt-bar [data-act=fb-style], .fmt-bar [data-act=fb-list], .fmt-bar [data-act=fb-link]').every(b=>b.disabled)`);
    const itemsBefore = await ev(`JSON.stringify(secById('bullets').data.items)`);
    const headingBefore = await ev(`JSON.stringify(secById('bullets').data.heading)`);
    await shot('03-whole-list-selected.png');
    await command('fb-size'); await pop('fb-size-set', 24);
    await check('Whole-list font size applies to every bullet', `secById('bullets').data.listStyle.size===24 && ${liStyle('fontSize')}.every(v=>v==='24px')`);
    await command('fb-align', 'center');
    await check('Whole-list centering moves marker and text together', `$$('.st-vp .sp-bul li').every(li=>{const a=li.querySelector('svg').getBoundingClientRect(),b=li.querySelector('span').getBoundingClientRect(),c=li.getBoundingClientRect(),z=+$('.st-vp').dataset.z;return Math.abs((a.left-c.left)-(c.right-b.right))<3 && b.left-a.right<14*z})`);
    await command('fb-font'); await pop('fb-font-set', 'editorial');
    for (const mark of ['b', 'i', 'u']) await command('fb-mark', mark);
    await check('Whole-list font, bold, italic and underline show on every bullet', `$$('.st-vp .sp-bul li > span').every(s=>s.querySelector('strong') && s.querySelector('em') && s.querySelector('u') && getComputedStyle(s).fontFamily.startsWith('Georgia'))`);
    await command('fb-color'); await hexInput('#1c6959'); await pop('cp-done');
    await check('Whole-list text colour applies to every bullet', `secById('bullets').data.listStyle.color==='#1c6959' && ${liStyle('color')}.every(v=>v==='rgb(28, 105, 89)')`);
    const listSteps = await steps();
    await command('fb-hlcolor'); await drag('#st-pop .cp-hue', [.2, .5], [.5, .5]); await hexInput('#ffd1dc'); await pop('cp-done');
    await check('Whole-list highlight applies to every bullet', `$$('.st-vp .sp-bul li > span mark').filter(e=>e.getClientRects().length).length===secById('bullets').data.items.length && getComputedStyle($('.st-vp .sp-bul mark')).backgroundImage.includes('rgb(255, 209, 220)')`);
    await check('Highlighted list text keeps the list colour', `$$('.st-vp .sp-bul mark').every(m=>getComputedStyle(m).color==='rgb(28, 105, 89)')`);
    ok('A whole-list picker change is one undo step', await steps() === listSteps + 1);
    ok('List formatting rewrites no bullet and leaves the heading alone', await ev(`JSON.stringify(secById('bullets').data.items)`) === itemsBefore && await ev(`JSON.stringify(secById('bullets').data.heading)`) === headingBefore);
    await undo();
    await check('Undo removes only the latest list change and keeps the list selected', `!secById('bullets').data.listStyle.hl && secById('bullets').data.listStyle.size===24 && RTE.group?.sid==='bullets'`);
    await redo();
    await shot('04-enlarged-centered-list.png');

    /* ---------- heading and single bullet overrides ---------- */
    await selectWords('.st-vp [data-ed=bullets][data-k=heading]', 0, 4);
    await check('Selecting the heading ends list mode', `!RTE.group && !$('.st-vp .list-selected') && $('.fb-hint').textContent.includes('Heading')`);
    await command('fb-mark', 'u');
    await check('The heading is formatted independently', `secById('bullets').data.heading.blocks[0].runs[0].u===1 && secById('bullets').data.listStyle.size===24`);
    const first = await ev(`rtPlain(secById('bullets').data.items[0])`);
    await selectWords(bulletText(0), 0, first.length);
    await check('A single bullet shows its effective inherited formatting', `$('.fb-size span').textContent==='24' && $('.fmt-bar [data-v=b]').getAttribute('aria-pressed')==='true'`);
    await command('fb-mark', 'b');
    await check('A bullet can switch off an inherited style', `secById('bullets').data.items[0].blocks[0].runs.every(r=>r.b===0 && !r.i && !r.size) && !$(${q(bulletText(0))}+' strong') && !!$(${q(bulletText(1))}+' strong')`);
    await command('fb-size'); await pop('fb-size-set', 36);
    await check('A bullet override wins over the list size', `parseFloat(getComputedStyle($(${q(bulletText(0))}+' span[style]')).fontSize)>24 && getComputedStyle($(${q(bulletText(1))})).fontSize==='24px'`);
    await selectWords(bulletText(1), 0, 4);
    await command('fb-mark', 'hl');
    await check('Selected words keep their own formatting', `secById('bullets').data.items[1].blocks[0].runs[0].hl===0 && !secById('bullets').data.items[1].blocks[0].runs.at(-1).hasOwnProperty('hl')`);
    await selectWords(bulletText(2), 0, 0);
    await ev(`(()=>{const ed=$(${q(bulletText(2))});const len=ed.textContent.length;rteRestore(ed,{b:0,o:len},{b:0,o:len})})()`);
    await type(' now');
    await check('Typing in a bullet never copies the list style into its words', `typeof secById('bullets').data.items[2]==='string' && secById('bullets').data.items[2].endsWith(' now') && !!$(${q(bulletText(2))}+' strong')`);
    await shot('05-independent-heading-and-bullet.png');
    await key('Enter'); await settle(); await type('Fresh bullet'); await settle();
    await check('A new bullet inherits the list style', `secById('bullets').data.items[3]==='Fresh bullet' && !!$(${q(bulletText(3))}+' strong') && getComputedStyle($(${q(bulletText(3))})).fontSize==='24px' && $(${q(bulletText(3))}).closest('li').dataset.align==='center'`);

    /* ---------- persistence and publication ---------- */
    ok('Draft edits never touch the published revision', await ev('JSON.stringify(publishedRev(curPage()))') === live);
    await ev(`ACT['st-save-draft']()`);
    const draft = await ev('JSON.stringify(PAGE())');
    await reload(); await open('seller/studio');
    ok('Reload restores the saved draft exactly', await ev('JSON.stringify(PAGE())') === draft);
    await check('Saved and recent colours survive reload', `colorLibrary('seller').recentColors.length>0`);
    await open('page/cutroom?preview=1');
    await check('Preview draft shows the list style', `getComputedStyle($('.sp-bul li > span')).color==='rgb(28, 105, 89)' && !$('.sp-bul [contenteditable]') && !$('.sp-bul [data-inh]')`);
    await open('seller/studio');
    await check('Publishing succeeds with list and colour styling', `publishPage(curPage(), studioActor()).ok && save()`);
    await open('page/cutroom');
    await check('Published page carries list styling and highlight', `!!$('.sp-bul strong') && !!$('.sp-bul mark') && getComputedStyle($('.sp-bul li')).justifyContent==='center'`);
    await check('Published page never includes the colour library', `!$('#app').innerHTML.includes('brandColors')`);
    await size(390, 844, true); await reload(); await open('page/cutroom');

    await check('Phone rendering keeps the centered list without overflow', `document.documentElement.scrollWidth===390 && $$('.sp-bul li').some(li=>li.getClientRects().length && getComputedStyle(li).justifyContent==='center')`);
    await ev(`$('.sp-bullets').scrollIntoView()`);
    await shot('06-phone-preview.png');
    await size(1500, 950); await reload(); await open('seller/studio');
    await ev(`S.studio.device='mobile'; render()`); await settle();
    await pickList();
    await check('Whole-list selection works in the Studio phone preview', `RTE.group?.sid==='bullets' && !$('.fmt-bar [data-act=fb-size]').disabled`);
    await ev(`S.studio.device='desktop'; render()`); await settle();

    /* ---------- clear formatting ---------- */
    await pickList();
    await command('fb-clear');
    await check('Clear formatting removes the list style and every bullet override, keeping words', `!('listStyle' in secById('bullets').data) && secById('bullets').data.items.every(v=>typeof v==='string') && secById('bullets').data.items[3]==='Fresh bullet' && typeof secById('bullets').data.heading==='object'`);
    await undo();
    await check('One undo brings all list formatting back', `secById('bullets').data.listStyle.size===24 && typeof secById('bullets').data.items[0]==='object'`);

    /* ---------- leaving the picker by pressing something else ---------- */
    await panel('theme'); await openPicker('brand'); await hexInput('#2a58bc');
    await click('[data-act=st-zoom][data-v="100"]');
    await check('A press on another control applies the colour and still works', `PAGE().theme.brand==='#2a58bc' && S.studio.zoom==='100' && !$('#st-pop')`);
    await selectWords('.st-vp [data-ed=problem][data-k=heading]', 5, 15);
    await command('fb-color'); await hexInput('#834184');
    await clickOn('.st-vp [data-ed=problem][data-k=body]', {fx: .03, fy: .15}); await settle();
    await check('Pressing other text applies the colour and moves the cursor there', `secById('problem').data.heading.blocks[0].runs.some(r=>r.color==='#834184') && !$('#st-pop') && document.activeElement.dataset.k==='body' && RTE.cur===document.activeElement`);
    await pickList();
    await command('fb-color'); await hexInput('#2a58bc');
    await click('[data-act=st-panel][data-v=content]');
    await check('Pressing elsewhere completes a list colour', `secById('bullets').data.listStyle.color==='#2a58bc' && !$('#st-pop') && S.studio.panel==='content'`);
    await pickList(); await command('fb-color'); await hexInput('#d54224'); await key('Escape'); await settle();
    await check('Escape restores a list colour', `secById('bullets').data.listStyle.color==='#2a58bc' && RTE.group?.sid==='bullets'`);

    await click('[data-act=st-zoom][data-v=fit]');

    /* ---------- affiliate ownership ---------- */
    await ev(`(()=>{const pg=createBridgePage('wave','review',affiliateActor());window.bridgeId=pg.id;go(affiliateEditorPath(pg));save()})()`);
    await sleep(250);
    await check('An affiliate starts with a private, empty colour library', `colorOwnerKey().startsWith('affiliate:') && colorLibrary().brandColors.length===0 && colorLibrary().recentColors.length===0`);
    await ev(`insertSection('bullets')`); await sleep(150);
    await ev(`(()=>{const s=PAGE().sections.find(s=>s.type==='bullets');s.data.items=['First point','Second point'];saveStudio();refreshCanvas();window.listId=s.id;selectBulletList(s.id)})()`);
    await command('fb-color'); await hexInput('#6b2f8a'); await pop('cp-save'); await pop('cp-done');
    await check('Affiliate list formatting and colours stay in the affiliate library', `secById(listId).data.listStyle.color==='#6b2f8a' && colorLibrary().brandColors.join()==='#6b2f8a' && !colorLibrary('seller').brandColors.includes('#6b2f8a') && !colorLibrary('seller').recentColors.includes('#6b2f8a')`);
    await check('Another affiliate cannot see those colours', `colorLibrary('affiliate:someone-else').brandColors.length===0`);
    await check('Element removal also removes its list style', `(()=>{const s=clone(secById(listId));return removeSectionElement(s,'bridge','items') && !('listStyle' in s.data) && !('items' in s.data)})()`);
    await check('Legacy seeded documents are unchanged by opening and selecting', `(()=>{const d=pageDefault();return !JSON.stringify(d).match(/listStyle|bgc|brandInk/)})()`);
  } catch (error) {
    ok('suite reaches all checks', false, error.stack);
  }
  await h.finish();
})().catch(error => { console.error(error); process.exit(2); });
