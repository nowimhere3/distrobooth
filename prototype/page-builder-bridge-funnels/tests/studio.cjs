'use strict';
/* Universal Page Studio checks. Run from anywhere:
     node tests/studio.cjs            all parts
     node tests/studio.cjs text       rich text, safety, undo
     node tests/studio.cjs pages      documents, templates, sections, revisions, listing
     node tests/studio.cjs layout     widths, previews, checkout targets
     node tests/studio.cjs nav        preview bar and viewport, returning to the editor, live tab, cross-tab saves
   Parts use separate browsers and storage, so they can run at the same time. */
const {launch} = require('./harness.cjs');
const want = process.argv[2] || 'all';

const PARTS = {
  /* =============== rich text =============== */
  async text(h) {
    const {ev, open, fresh, reload, key, type, clickOn, ok, sleep, CTRL, SHIFT} = h;
    const body = () => ev(`secById('problem').data.body`);
    const blocks = async () => (await body()).blocks;
    const pick = (sel, a, b) => ev(`(()=>{const ed=document.querySelector('.st-vp .sp-text .rt');ed.focus();const els=ed.querySelectorAll(${JSON.stringify(sel)});const A=els[${a}],B=els[${b ?? a}];const r=document.createRange();r.setStart(A.firstChild,0);r.setEnd(B.firstChild,B.firstChild.length);const s=getSelection();s.removeAllRanges();s.addRange(r);return s.toString()})()`);
    const studioText = async () => { await fresh(); await open('seller/studio'); await ev(`selectSection('problem');(()=>{const sc=document.querySelector('.st-scroll'),el=document.querySelector('.st-vp .sp-text');sc.scrollTop+=el.getBoundingClientRect().top-sc.getBoundingClientRect().top-20})()`); await sleep(80); };

    await studioText();
    const ORIG = await body();
    ok('T: authored V2 copy is still a plain string and the page opens as Published', typeof ORIG === 'string' && await ev(`pageState(curPage())==='published'`));
    ok('T: V2 copy renders as the same two paragraphs', await ev(`[...document.querySelectorAll('.st-vp .sp-text .rt > p')].map(p=>p.textContent).join('\\n\\n')`) === ORIG);
    ok('T: the toolbar is idle until text is clicked', await ev(`!document.querySelector('.fmt-bar').classList.contains('on') && [...document.querySelectorAll('.fmt-bar button')].every(b=>b.disabled)`));

    await clickOn('.st-vp .sp-text .rt p', {times: 2, fx: .12, fy: .2});
    const word = (await ev(`getSelection().toString()`)).trim();
    ok('T: clicking body text activates the toolbar', word.length > 1 && await ev(`document.querySelector('.fmt-bar').classList.contains('on') && !document.querySelector('[data-act=fb-mark]').disabled`), word);
    await clickOn('[data-act=fb-mark][data-v=b]');
    const run = async () => (await blocks())[0].runs.find(r => r.text?.trim() === word);
    ok('T: Bold button formats only the selected word', (await run())?.b === 1 && (await blocks())[0].runs.filter(r => r.b).length === 1, JSON.stringify((await blocks())[0]));
    ok('T: formatting keeps the selection', (await ev(`getSelection().toString()`)).trim() === word);
    await key('i', CTRL); await key('u', CTRL);
    ok('T: Ctrl+I and Ctrl+U add italic and underline', (await run())?.i === 1 && (await run())?.u === 1);
    ok('T: toolbar shows the active formats', await ev(`['b','i','u'].every(k=>document.querySelector('[data-act=fb-mark][data-v='+k+']').getAttribute('aria-pressed')==='true')`));
    await clickOn('[data-act=fb-color]'); await clickOn('#st-pop [data-v=brand]');
    await clickOn('[data-act=fb-font]'); await clickOn('#st-pop [data-v=editorial]');
    await clickOn('[data-act=fb-size]'); await clickOn('#st-pop [data-v="24"]');
    ok('T: text colour, font and size are stored as tokens', JSON.stringify(await run()) === JSON.stringify({text: (await run()).text, b: 1, i: 1, u: 1, color: 'brand', font: 'editorial', size: 24}), JSON.stringify(await run()));
    ok('T: the words themselves are unchanged', await ev(`rtPlain(secById('problem').data.body)`) === ORIG);
    await key('b', CTRL); ok('T: Bold toggles off again', !(await run()).b);

    // typing, lists, headings, alignment
    await clickOn('.st-vp .sp-text .rt p', {n: 1, fy: .8}); await key('End', CTRL); await key('Enter'); await type('First point'); await key('Enter'); await type('Second point');
    ok('T: Enter starts new paragraphs', (await blocks()).length === 4 && (await blocks())[3].runs[0].text === 'Second point');
    await pick('p', 2, 3); await clickOn('[data-act=fb-list][data-v=ul]');
    ok('T: bulleted list', (await blocks()).slice(2).every(b => b.t === 'li' && b.list === 'ul') && await ev(`document.querySelectorAll('.st-vp .sp-text .rt ul > li').length`) === 2);
    await clickOn('[data-act=fb-list][data-v=ol]');
    ok('T: switching to a numbered list', (await blocks()).slice(2).every(b => b.list === 'ol') && await ev(`document.querySelectorAll('.st-vp .sp-text .rt ol > li').length`) === 2);
    await key('End', CTRL); await key('Enter'); await key('Enter'); await type('Closing line');
    ok('T: Enter on an empty item leaves the list', (await blocks()).at(-1).t === 'p' && (await blocks()).at(-1).runs[0].text === 'Closing line', JSON.stringify((await blocks()).slice(-2)));
    const last = async () => (await blocks()).at(-1), lastP = async () => pick('p, h2, h3', (await ev(`document.querySelectorAll('.st-vp .sp-text .rt > p, .st-vp .sp-text .rt > h2, .st-vp .sp-text .rt > h3').length`)) - 1);
    await lastP(); await clickOn('[data-act=fb-align][data-v=center]'); ok('T: align center', (await last()).align === 'center');
    await clickOn('[data-act=fb-align][data-v=right]'); ok('T: align right', (await last()).align === 'right');
    await clickOn('[data-act=fb-style]'); await clickOn('#st-pop [data-v=h2]'); ok('T: heading style', (await last()).t === 'h2' && await ev(`!!document.querySelector('.st-vp .sp-text .rt h2')`));
    await clickOn('[data-act=fb-align][data-v=left]'); ok('T: align left clears the override', (await last()).align === undefined);

    // links
    await lastP(); await key('k', CTRL); await type('javascript:alert(1)'); await key('Enter');
    ok('T: a javascript: link is refused with an explanation', /https:\/\//.test(await ev(`document.querySelector('.pop-err')?.textContent||''`)) && !(await last()).runs.some(r => r.link));
    await ev(`document.querySelector('#st-pop input[name=href]').select()`); await type('https://example.com/guide'); await key('Enter');
    ok('T: an https link is stored', (await last()).runs[0].link === 'https://example.com/guide', JSON.stringify(await last()));
    await ev(`ACT['fb-link'](document.querySelector('[data-act=fb-link]'))`); await clickOn('#st-pop [data-act=fb-link-ck]');
    ok('T: a checkout link is stored as a semantic target', (await last()).runs[0].link === '@checkout');

    // persistence
    const saved = JSON.stringify(await body());
    await reload();
    ok('T: all formatting survives a reload', JSON.stringify(await body()) === saved);
    ok('T: stored content is structured data, never HTML', !/[<>]/.test(saved) && JSON.parse(saved).rt === 1);
    ok('T: the editor, the public renderer and the saved model agree', await ev(`(()=>{const v=secById('problem').data.body;const d=document.createElement('div');d.innerHTML=rtHTML(v);return JSON.stringify(rtFromEl(d))===JSON.stringify(v)})()`));
    ok('T: formatting is a draft change only', await ev(`pageState(curPage())==='changes' && typeof publishedRev(curPage()).doc.sections.find(s=>s.id==='problem').data.body==='string'`));

    // undo / redo / typing style / clear
    await studioText(); await clickOn('.st-vp .sp-text .rt p', {times: 2, fx: .12, fy: .2}); await key('b', CTRL);
    await key('z', CTRL); ok('T: Ctrl+Z undoes formatting and the page is Published again', await body() === ORIG && await ev(`pageState(curPage())==='published'`));
    await key('z', CTRL + SHIFT); ok('T: Ctrl+Shift+Z redoes it', (await blocks())[0].runs.some(r => r.b));
    await clickOn('[data-act=fb-clear]'); ok('T: Clear formatting returns to the original plain copy', await body() === ORIG);
    await clickOn('.st-vp .sp-text .rt p', {n: 1, fy: .8}); await key('End', CTRL); await type(' '); await key('b', CTRL); await type('Really.');
    ok('T: choosing Bold with no selection applies to what is typed next', (await last()).runs.at(-1).b === 1 && /Really\./.test((await last()).runs.at(-1).text), JSON.stringify(await last()));
    await clickOn('[data-act=fb-size]'); await clickOn('#st-pop [data-v="30"]'); await type(' Big');
    ok('T: choosing a size with no selection applies to what is typed next', (await last()).runs.at(-1).size === 30 && /Big/.test((await last()).runs.at(-1).text), JSON.stringify(await last()));

    // safety
    const hostile = `<p onclick="window.__x=1">Hi <b>there</b><img src=x onerror="window.__x=1"><script>window.__x=1<\/script></p><iframe src="https://evil.example"></iframe><p><a href="javascript:window.__x=1">a</a> <a href="data:text/html,x">b</a> <a href="http://plain.example">c</a> <a href="https://ok.example/p">d</a></p><svg onload="window.__x=1"></svg><style>*{display:none}</style><form><input value="secret"></form>`;
    const parsed = await ev(`(()=>{const d=new DOMParser().parseFromString(${JSON.stringify(hostile)},'text/html').body;return rtFromEl(d)})()`);
    ok('T: hostile markup is reduced to its text', parsed.blocks.map(b => b.runs.map(r => r.text).join('')).join('|') === 'Hi there|a b c d', JSON.stringify(parsed));
    ok('T: only the https link survives', JSON.stringify(parsed.blocks.flatMap(b => b.runs).map(r => r.link).filter(Boolean)) === '["https://ok.example/p"]');
    const tampered = await ev(`rtHTML({rt:1,blocks:[{t:'p"><script>window.__x=1</script>',align:'center;position:fixed',runs:[{text:'<img src=x onerror="window.__x=1">',color:'red;background:url(https://evil.example)',font:'"><b',size:'99px',link:'javascript:window.__x=1'}]}]})`);
    ok('T: a tampered saved document cannot inject markup, styles or scripts', !/<img|<script|javascript:|evil\.example|position:fixed/.test(tampered) && /&lt;img/.test(tampered), tampered);
    await studioText(); await clickOn('.st-vp .sp-text .rt p', {n: 1, fy: .8}); await key('End', CTRL);
    await ev(`(()=>{const dt=new DataTransfer();dt.setData('text/html','<b onclick="window.__x=1">BOLD</b><img src=x onerror="window.__x=1">');dt.setData('text/plain',' pasted text');document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))})()`);
    ok('T: paste arrives as plain text', / pasted text$/.test(await ev(`rtPlain(secById('problem').data.body)`)) && await ev(`!document.querySelector('.st-vp .rt img, .st-vp .rt [onclick]')`), await ev(`rtPlain(secById('problem').data.body)`));
    await ev(`(()=>{const e=document.querySelector('.st-vp h1');e.focus();getSelection().selectAllChildren(e)})()`); await type('<script>window.__x=1</script> & "quotes"');
    await ev(`refreshCanvas()`);
    ok('T: markup typed into a headline stays literal text', await ev(`document.querySelector('.st-vp h1').textContent`) === '<script>window.__x=1</script> & "quotes"' && await ev(`!document.querySelector('.st-vp h1 script')`));
    ok('T: nothing hostile ever executed', await ev(`window.__x===undefined`));

    // direct editing of plain fields
    await studioText(); await ev(`document.querySelector('.st-scroll').scrollTop=0`);
    await clickOn('.st-vp h1'); await key('End', CTRL); await type(' Today.');
    ok('T: headline edits on the page update the draft, inspector and outline together', await ev(`(()=>{const h=PAGE().sections[0].data.headline;return / Today\\.$/.test(h)&&document.querySelector('textarea[data-k=headline]').value===h&&document.querySelector('.st-li small').textContent===h})()`));
    await ev(`(()=>{const t=document.querySelector('textarea[data-k=headline]');t.value='From the panel';t.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    ok('T: inspector edits update the page', await ev(`document.querySelector('.st-vp h1').textContent`) === 'From the panel');
    ok('T: Advanced retains inspector editing and exposes the Simple switch', await ev(`!!$('.st-right textarea[data-k=headline]') && $('[data-act=st-mode][data-v=advanced]').getAttribute('aria-pressed')==='true' && !!$('[data-act=st-mode][data-v=simple]')`));
  },

  /* =============== documents, templates, sections, revisions, listing =============== */
  async pages(h) {
    const {ev, open, fresh, reload, key, type, clickOn, ok, sleep, CTRL} = h;
    const types = () => ev(`PAGE().sections.map(s=>s.type).join()`);
    const snap = id => ev(`JSON.stringify(pageById('${id}').draft)`);

    // independent documents
    await fresh(); await open('seller/studio');
    const wave0 = await snap('pg_wave'), cut0 = await snap('pg_cutroom');
    await ev(`ACT['st-lay']({dataset:{k:'width',v:'wide'}});ACT['st-sty']({dataset:{k:'bg',v:'brand'}})`);
    ok('P: page design changes stay in their own document', await snap('pg_wave') === wave0 && await snap('pg_cutroom') !== cut0);
    ok('P: the published revision keeps the old design', await ev(`(()=>{const r=publishedRev(curPage()).doc;return !r.layout&&!r.sections[0].style})()`));
    await ev(`ACT['st-lay']({dataset:{k:'width',v:'standard'}});ACT['st-sty']({dataset:{k:'bg',v:''}})`);
    ok('P: choosing the defaults again leaves no trace in the document', await snap('pg_cutroom') === cut0 && await ev(`pageState(curPage())==='published'`));

    // templates
    ok('P: four starter templates, built only from registered sections', await ev(`TEMPLATE_ORDER.length===4 && TEMPLATE_ORDER.every(k=>{const d=TEMPLATES[k].build(product('orbit'));return d.sections.every(s=>SECTIONS[s.type])&&d.sections.filter(s=>s.type==='checkout').length===1&&d.sections[0].type==='hero'})`));
    ok('P: every template state survives saving unchanged', await ev(`TEMPLATE_ORDER.every(k=>DEMO.CATALOG.every(p=>{const d=TEMPLATES[k].build(p);return sameDoc(clone(d),d)&&d.product===p.id}))`));
    ok('P: template copy never claims a subscription a product doesn’t have', await ev(`DEMO.CATALOG.filter(p=>!p.plan).every(p=>TEMPLATE_ORDER.every(k=>!/a month|monthly plan|\\$undefined|null|undefined/.test(JSON.stringify(TEMPLATES[k].build(p)))))`));
    await clickOn('[data-act=st-new-page]'); await sleep(150);
    ok('P: New page shows four live template previews', await ev(`document.querySelectorAll('#modal .np-tpl .np-thumb .sp').length`) === 4);
    ok('P: previews hold no live checkout or links to it', await ev(`!document.querySelector('#modal .np-thumb [data-ckw], #modal .np-thumb [data-act=goto-checkout]')`));
    await clickOn('#modal .np-tpl[data-v=launch]'); await clickOn('#modal [data-act=st-new-ok]'); await sleep(120);
    const A = await ev(`curPage().id`);
    ok('P: the chosen template becomes a new draft page', await ev(`curPage().template.id==='launch'&&curPage().template.version===TEMPLATES.launch.version&&pageState(curPage())==='draft'&&PAGE().layout.width==='narrow'`));
    const B = await ev(`(()=>{const p=createPage('stack','launch');save();return p.id})()`), b0 = await snap(B);
    const tpl0 = await ev(`JSON.stringify(TEMPLATES.launch.build(product('stack')).sections.map(s=>[s.type,s.data,s.style]))`);
    await ev(`(()=>{const d=pageById('${A}').draft;d.sections[0].data.headline='ONLY A';d.sections.find(s=>s.type==='text').data.body.blocks[0].runs[0].text='ONLY A';d.layout.width='wide';d.sections.find(s=>s.type==='cta').style.bg='ink';d.sections.pop();save()})()`);
    ok('P: editing one page leaves a sibling from the same template untouched', await snap(B) === b0);
    ok('P: editing a page never changes the template', await ev(`JSON.stringify(TEMPLATES.launch.build(product('stack')).sections.map(s=>[s.type,s.data,s.style]))`) === tpl0);
    ok('P: pages from one template share no section ids', await ev(`(()=>{const a=pageById('${A}').draft.sections.map(s=>s.id),b=pageById('${B}').draft.sections.map(s=>s.id);return !a.some(x=>b.includes(x))&&new Set(b).size===b.length})()`));
    ok('P: template notes block publishing, in plain and rich text', await ev(`(()=>{const r=publishPage(pageById('${B}'));return !r.ok&&r.issues.length===1&&r.issues[0].id==='template-notes'&&/Text/.test(r.issues[0].text)&&/Testimonials/.test(r.issues[0].text)&&!pageById('${B}').published})()`));
    await ev(`(()=>{const d=pageById('${B}').draft;d.sections=d.sections.filter(s=>s.type!=='testimonials');d.sections.find(s=>s.type==='text').data.body='Our story.';save()})()`);
    ok('P: replacing or removing the notes clears the block', await ev(`publishPage(pageById('${B}')).ok`));
    ok('P: the quick-start template is publishable as is', await ev(`TEMPLATE_ORDER.filter(k=>pageChecks(TEMPLATES[k].build(product('pulse'))).length===0).join()`) === 'starter');
    await reload(); ok('P: created pages persist', await ev(`PGS().order.length===4 && pageById('${A}').draft.sections[0].data.headline==='ONLY A'`));

    // sections: add, reorder, duplicate, delete, undo
    await fresh(); await open('seller/studio');
    const T0 = await types();
    await clickOn('.st-vp .sp-hero > .sp-ins'); ok('S: the + between sections opens the section menu', await ev(`document.querySelectorAll('#st-pop [data-act=st-add]').length`) === 10);
    ok('S: a second checkout is not offered', await ev(`!document.querySelector('#st-pop [data-v=checkout]')`));
    await clickOn('#st-pop [data-v=cta]'); await sleep(60);
    ok('S: the section lands exactly where the + was', await types() === T0.replace('hero,', 'hero,cta,'), await types());
    await ev(`document.querySelector('[data-act=st-add-menu]').click()`); await ev(`document.querySelector('#st-pop [data-v=faq]').click()`);
    ok('S: Add section in the outline inserts after the selected one', await types() === T0.replace('hero,', 'hero,cta,faq,'));
    const faq = await ev(`S.studio.sel`);
    await ev(`document.querySelector('.st-li[data-sid="${faq}"] [data-act=st-move][data-v$=":-1"]').click()`);
    ok('S: arrows reorder and keep the selection', await types() === T0.replace('hero,', 'hero,faq,cta,') && await ev(`S.studio.sel`) === faq);
    ok('S: canvas order follows the outline', await ev(`[...document.querySelectorAll('.st-vp .sp-s[data-sid]')].map(e=>e.dataset.sid).join()===PAGE().sections.map(s=>s.id).join()`));
    await ev(`(()=>{const li=document.querySelectorAll('.st-li'),dt=new DataTransfer(),f=(t,e)=>e.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}));f('dragstart',li[1]);f('dragover',li[3]);f('drop',li[3])})()`);
    ok('S: drag and drop reorders', (await types()).startsWith('hero,cta,video,faq,'), await types());
    await ev(`selectSection('benefits')`); await ev(`document.querySelector('.st-vp .sp-s.sel [data-act=st-dup]').click()`);
    const dup = await ev(`S.studio.sel`);
    await ev(`(()=>{const f=document.querySelector('.st-right [data-k="items.0.t"]');f.value='COPY';f.dispatchEvent(new Event('input',{bubbles:true}));ACT['st-sty']({dataset:{k:'bg',v:'ink'}})})()`);
    ok('S: a duplicate is a deep, independent copy', dup !== 'benefits' && await ev(`secById('benefits').data.items[0].t!=='COPY'&&!secById('benefits').style`));
    const n = await ev(`PAGE().sections.length`), before = await types();
    await ev(`document.querySelector('.st-vp .sp-s.sel [data-act=st-del]').click()`);
    ok('S: delete removes the section', await ev(`PAGE().sections.length`) === n - 1 && await ev(`!secById('${dup}')`));
    await ev(`document.querySelector('#toast [data-act=st-undo-del]').click()`);
    ok('S: undo puts it back in place with its content', await types() === before && await ev(`secById('${dup}').data.items[0].t === 'COPY' && secById('${dup}').style.bg === 'ink'`));
    await ev(`selectSection('checkout');document.querySelector('.st-vp .sp-s.sel [data-act=st-dup]').click()`);
    ok('S: the checkout cannot be duplicated', await ev(`PAGE().sections.filter(s=>s.type==='checkout').length`) === 1);

    // new sections: this page's product, and nothing unwritten goes live
    await ev(`(()=>{const p=createPage('orbit','starter');S.studio.pageId=p.id;save();render()})()`); await sleep(60);
    ok('S: new sections on another product’s page never mention Cutroom or its maker', await ev(`Object.keys(SECTIONS).every(t=>!/Cutroom|Kite Studio|\\$39|undefined|null/.test(JSON.stringify(secDefault(t,product('orbit')))))&&/Get Orbit/.test(JSON.stringify(secDefault('cta',product('orbit'))))`));
    await ev(`insertSection('cta',1)`); ok('S: a section filled from product facts can be published', await ev(`pageChecks(PAGE()).length===0`));
    await ev(`(()=>{insertSection('text',1);document.querySelector('.st-scroll').scrollTop=0})()`); await sleep(700);
    ok('S: an unwritten section blocks publishing and is named', await ev(`(()=>{const r=publishPage(curPage());return !r.ok&&r.issues[0].id==='template-notes'&&/Text/.test(r.issues[0].text)})()`));
    await clickOn('.st-vp .sp-s.sel h2'); await type('Why Orbit');
    ok('S: clicking a note and typing replaces all of it', await ev(`SEL().data.heading`) === 'Why Orbit', await ev(`SEL().data.heading`));
    await clickOn('.st-vp .sp-s.sel .rt p'); await type('Because spreadsheets go stale.');
    ok('S: the same works in formatted text', await ev(`rtPlain(SEL().data.body).trim()`) === 'Because spreadsheets go stale.', await ev(`rtPlain(SEL().data.body)`));
    ok('S: with every note written the page publishes', await ev(`publishPage(curPage()).ok`));
    await ev(`insertSection('testimonials')`); ok('S: an unwritten testimonial can never go live', await ev(`pageChecks(PAGE()).map(i=>i.id).join()`) === 'template-notes');
    await fresh(); await open('seller/studio');

    // selection, list items
    await ev(`selectSection('hero')`); await ev(`document.querySelector('.st-scroll').scrollTop=0`);
    await ev(`selectSection('bullets');document.querySelector('.st-scroll').scrollTop=document.querySelector('.st-vp .sp-bullets').offsetTop*(+document.querySelector('.st-vp').dataset.z)-40`); await sleep(60);
    await clickOn('.st-vp .sp-bullets .sp-bul li span', {n: 1});
    ok('S: clicking bullet text selects the list in its section without moving the cursor away', await ev(`S.studio.sel==='bullets'&&S.studio.el==='items'&&document.activeElement.dataset.k==='items.1'&&document.querySelector('.st-element-crumb b').textContent==='Bullet list'`));
    await key('End'); await key('Enter'); await type('Typed bullet');
    ok('S: Enter adds the next bullet', await ev(`secById('bullets').data.items[2]`) === 'Typed bullet' && await ev(`secById('bullets').data.items.length`) === 7);
    await ev(`secById('bullets').data.items[2]='';save();refreshCanvas();focusField('bullets','items.2')`); await key('Backspace');
    ok('S: Backspace removes an empty bullet', await ev(`secById('bullets').data.items.length===6&&document.activeElement.dataset.k==='items.1'`));
    await ev(`selectSection('faq')`); await ev(`document.querySelector('.st-right [data-act=st-item-add]').click()`);
    await ev(`(()=>{const i=document.querySelector('.st-right [data-k="items.3.q"]');i.value='Can I pay yearly?';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    ok('S: list items are added and edited from the inspector', await ev(`secById('faq').data.items[3].q==='Can I pay yearly?'&&[...document.querySelectorAll('.st-vp [data-sid=faq] .sp-qa-q')].pop().textContent==='Can I pay yearly?'`));
    await ev(`document.querySelector('.st-right [data-act=st-item][data-v="items:3:up"]').click();document.querySelector('.st-right [data-act=st-item][data-v="items:0:del"]').click()`);
    ok('S: list items reorder and delete', await ev(`secById('faq').data.items.map(x=>x.q).join('|')`) === 'Do I need a paid AI service?|Can I pay yearly?|What is the Studio Pack?', await ev(`secById('faq').data.items.map(x=>x.q).join('|')`));

    // draft / published isolation, publishing, revisions
    await fresh(); await open('seller/studio');
    await ev(`(()=>{secById('problem').data.body=rt(P('Secret ',{text:'draft',b:1,color:'#c43c20'}));secById('hero').data.sub=rt(P({text:'Formatted promise',i:1}));setOpt(PAGE(),'layout','width','narrow',LAYOUT_DEFAULT);setOpt(secById('benefits'),'style','bg','ink',STYLE_DEFAULT);save()})()`);
    await open('page/cutroom');
    ok('R: rich text, width and section style stay private until published', await ev(`!/Secret/.test(document.querySelector('.sp').textContent)&&document.querySelector('.sp').classList.contains('sp-wid-standard')&&!document.querySelector('.sp-bg-ink')`));
    await open('page/cutroom?preview=1');
    ok('R: the seller preview shows the draft', await ev(`document.querySelector('.sp-text strong').textContent==='draft'&&document.querySelector('.sp').classList.contains('sp-wid-narrow')&&!!document.querySelector('.sp-bg-ink')`));
    await open('seller/studio'); await clickOn('[data-act=st-publish]'); await ev(`closeModal()`); await open('page/cutroom');
    ok('R: publishing makes the same content public', await ev(`document.querySelector('.sp-text strong').textContent==='draft'&&getComputedStyle(document.querySelector('.sp-text strong span')).color==='rgb(196, 60, 32)'&&document.querySelector('.sp').classList.contains('sp-wid-narrow')`));
    ok('R: the public page carries no editor controls', await ev(`!document.querySelector('.sp [contenteditable], .sp [data-ed], .sp-tools, .sp-ins, .sp-edit')`));
    ok('R: rich content inside a revision is frozen', await ev(`(()=>{const r=pageById('pg_cutroom').revisions[1].doc,b=r.sections.find(s=>s.id==='problem').data.body;return Object.isFrozen(b)&&Object.isFrozen(b.blocks[0].runs)&&Object.isFrozen(r.layout)})()`));
    await open('seller/studio'); await clickOn('[data-act=st-history]'); await clickOn('#modal [data-act=st-restore][data-v="1"]'); await clickOn('#modal [data-act=st-restore-ok]');
    ok('R: restoring revision 1 brings back its text and design as a draft', await ev(`typeof secById('problem').data.body==='string'&&!PAGE().layout&&!secById('benefits').style&&curPage().published===2&&pageState(curPage())==='changes'`));
    await ev(`restoreRevision(curPage(),2);save();render()`);
    ok('R: restoring revision 2 brings formatting and width back', await ev(`isRich(secById('problem').data.body)&&PAGE().layout.width==='narrow'&&pageState(curPage())==='published'`));
    await ev(`(()=>{const el=document.querySelector('.st-vp .sp-text .rt');RTE.commit(el,rt(P('Changed after restore')))})()`);
    ok('R: editing a restored draft never reaches the stored revision', await ev(`/Secret/.test(rtPlain(curPage().revisions[1].doc.sections.find(s=>s.id==='problem').data.body))`));

    // listing synchronisation
    await fresh();
    await ev(`(()=>{const d=pageById('pg_cutroom').draft;d.sections.find(s=>s.type==='hero').data.sub=rt(P({text:'Bold sub',b:1}));d.sections.find(s=>s.type==='bullets').data.items=['Kept bullet','','   '];save()})()`);
    await open('shop/cutroom'); ok('L: draft edits stay off the listing', await ev(`/Highlights found/.test(document.querySelector('.ls-bul').textContent)`));
    await ev(`publishPage(pageById('pg_cutroom'));save()`); await open('shop/cutroom');
    ok('L: the listing follows the published page and skips blank bullets', await ev(`document.querySelectorAll('.ls-bul li').length===1&&/Kept bullet/.test(document.querySelector('.ls-bul').textContent)`));
    ok('L: no formatting objects leak into the listing', await ev(`!/\\[object|"rt"|runs/.test(document.querySelector('.listing').innerHTML)`));
    await open('page/cutroom'); ok('L: blank bullets stay off the public page too', await ev(`document.querySelectorAll('.sp-bullets .sp-bul li').length`) === 1);
    const C = await ev(`(()=>{const p=createPage('orbit','classic');save();return p.id})()`);
    await open('shop/orbit'); ok('L: an unpublished template page projects nothing', await ev(`!document.querySelector('.ls-full')&&!/\\[Add/.test(document.querySelector('.listing').textContent)`));
    ok('L: template placeholder quotes can never reach a listing', await ev(`!publishPage(pageById('${C}')).ok&&listingContent(product('orbit')).quotes.length===0`));
  },

  /* =============== widths, previews, checkout targets =============== */
  async layout(h) {
    const {ev, open, fresh, size, clickOn, ok, sleep} = h;
    const box = sel => ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(innerWidth-r.right),w:Math.round(r.width)}})()`);
    const setLayout = o => ev(`(()=>{const pg=pageById('pg_cutroom');pg.draft.sections.find(s=>s.type==='video').data.url='https://youtu.be/M7lc1UVf-VE';/* an empty video is left off the published page */for(const [k,v] of Object.entries(${JSON.stringify(o)}))setOpt(pg.draft,'layout',k,v,LAYOUT_DEFAULT);const r=publishPage(pg);save();return r.ok})()`);
    const near = (a, b, t = 2) => Math.abs(a - b) <= t;

    await fresh();
    for (const [w, px] of [['standard', 980], ['narrow', 680], ['wide', 1180]]) {
      await size(1440, 900); await setLayout({width: w}); await open('page/cutroom');
      const b = await box('.sp-video .sp-w');
      ok(`W: ${w} content is ${px}px and centered on a 1440px screen`, near(b.w, px) && near(b.l, b.r), JSON.stringify(b));
      await size(820, 1000); const t = await box('.sp-video .sp-w');
      ok(`W: ${w} fits an 820px tablet`, t.w <= Math.min(px, 820) && near(t.l, t.r) && await ev(`document.documentElement.scrollWidth<=innerWidth`), JSON.stringify(t));
      await size(390, 844, true); const m = await box('.sp-video .sp-w');
      ok(`W: ${w} fits a 390px phone without sideways scrolling`, near(m.w, 358) && near(m.l, m.r) && await ev(`document.documentElement.scrollWidth<=innerWidth`), JSON.stringify(m));
    }
    await size(1440, 900); await setLayout({width: 'narrow', frame: 'boxed', backdrop: 'stone', border: true, spacing: 'roomy', dividers: false}); await open('page/cutroom');
    const sheet = await box('.sp-sheet');
    ok('W: a centered page sits on its backdrop', near(sheet.w, 800) && near(sheet.l, sheet.r) && await ev(`getComputedStyle(document.querySelector('.sp')).backgroundColor==='rgb(223, 227, 233)'&&parseFloat(getComputedStyle(document.querySelector('.sp-sheet')).borderTopLeftRadius)>10`), JSON.stringify(sheet));
    ok('W: spacing and divider choices apply', await ev(`(()=>{const c=getComputedStyle(document.querySelector('.sp-text'));return c.paddingTop==='60px'&&c.borderBottomWidth==='0px'})()`));
    await size(390, 844, true); ok('W: on phones the centered page uses the full screen', (await box('.sp-sheet')).w === 390);
    await size(1440, 900);
    await ev(`(()=>{const pg=pageById('pg_cutroom'),s=pg.draft.sections.find(x=>x.id==='benefits');s.style={bg:'ink',box:'card',border:true,pad:'l'};publishPage(pg);save()})()`); await open('page/cutroom');
    ok('W: a section card has its own background, outline, rounding and padding', await ev(`(()=>{const s=document.querySelector('.sp-benefits'),b=getComputedStyle(s.querySelector('.sp-box'));return b.backgroundColor==='rgb(23, 21, 31)'&&b.borderTopWidth==='1px'&&parseFloat(b.borderTopLeftRadius)>10&&getComputedStyle(s).paddingTop==='96px'&&getComputedStyle(s.querySelector('h2')).color==='rgb(244, 243, 248)'})()`));
    ok('W: a section never inherits its inner item’s card styling (video, FAQ)', await ev(`['.sp-video','.sp-faq'].every(q=>getComputedStyle(document.querySelector('.sp-s'+q)).backgroundColor==='rgba(0, 0, 0, 0)')`));

    // the Studio preview is the published layout, not an approximation
    const geo = root => ev(`(()=>{const root=document.querySelector('${root}'),z=root.closest('.st-vp')?(+root.closest('.st-vp').dataset.z):1,R=root.getBoundingClientRect();const pick=q=>{const e=root.querySelector(q),r=e.getBoundingClientRect();return [(r.left-R.left)/z,r.width/z,r.height/z].map(Math.round)};return {w:Math.round(R.width/z),h1:pick('h1'),fs:getComputedStyle(root.querySelector('h1')).fontSize,lead:pick('.sp-lead'),vid:pick('.media-video'),body:pick('.sp-text .rt'),ben:pick('.sp-ben > div'),guar:pick('.sp-guar'),ck:pick('.sp-checkout .sp-w')}})()`);
    const same = (a, b) => Object.keys(a).every(k => Array.isArray(a[k]) ? a[k].every((v, i) => near(v, b[k][i], 1)) : k === 'fs' ? near(parseFloat(a[k]) , parseFloat(b[k]), .6) : near(a[k], b[k]));
    for (const lay of [{}, {width: 'narrow', frame: 'boxed', spacing: 'roomy'}, {width: 'wide'}]) {
      await fresh(); await setLayout(lay); const name = JSON.stringify(lay) === '{}' ? 'standard' : Object.values(lay).join('/');
      await size(1280, 900); await open('page/cutroom'); const pubD = await geo('.hosted .sp');
      await size(390, 844, true); await open('page/cutroom'); const pubM = await geo('.hosted .sp');
      await size(1440, 900); await ev(`S.studio.device='desktop'`); await open('seller/studio'); await sleep(80); const stD = await geo('.st-vp .sp');
      await ev(`S.studio.device='mobile'`); await open('seller/studio'); await sleep(80); const stM = await geo('.st-vp .sp');
      ok(`V: desktop preview matches the published page at 1280px (${name})`, same(pubD, stD), JSON.stringify([pubD, stD]));
      ok(`V: phone preview matches the published page at 390px (${name})`, same(pubM, stM), JSON.stringify([pubM, stM]));
    }
    await ev(`S.studio.device='desktop'`); await open('seller/studio');
    await size(1180, 800); await sleep(120); ok('V: the desktop preview rescales when the window shrinks', await ev(`(()=>{const f=document.querySelector('.st-frame').getBoundingClientRect(),s=document.querySelector('.st-stage').getBoundingClientRect();return f.width<=s.width&&document.querySelector('.st-vp').style.width==='1280px'})()`));
    await size(1440, 900); await sleep(100); await clickOn('[data-act=st-zoom][data-v="100"]'); ok('V: 100% zoom shows actual size', await ev(`(+document.querySelector('.st-vp').dataset.z)`) === 1);
    await clickOn('[data-act=st-zoom][data-v=fit]');
    // the app header wraps on phones: the Studio must fill the window again after widening, with nothing cut off at either size
    await size(390, 844, true); await open('seller/studio'); await sleep(120);
    ok('V: on a phone the canvas and toolbar stay inside the screen', await ev(`document.querySelector('.st-frame').getBoundingClientRect().right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.fmt-bar').offsetHeight<60`));
    await size(1280, 800); await sleep(200);
    ok('V: after widening a narrow window the Studio fills it exactly', await ev(`Math.abs(document.querySelector('.studio').getBoundingClientRect().bottom-innerHeight)<=1`), await ev(`document.querySelector('.studio').getBoundingClientRect().bottom`));
    ok('V: the formatting bar is a single row at 1280px', await ev(`document.querySelector('.fmt-bar').offsetHeight`) < 60);
    await size(1440, 900); await sleep(100);

    // large formatted text on phones
    await ev(`(()=>{const pg=pageById('pg_cutroom');pg.draft.sections.find(s=>s.id==='problem').data.body=rt(P({text:'Extraordinarily large words',size:48}));publishPage(pg);save()})()`);
    await size(390, 844, true); await open('page/cutroom');
    ok('V: large formatted text shrinks to fit phones', await ev(`parseFloat(getComputedStyle(document.querySelector('.sp-text .rt span')).fontSize)<=45&&document.documentElement.scrollWidth<=innerWidth`), await ev(`getComputedStyle(document.querySelector('.sp-text .rt span')).fontSize`));

    // checkout targets
    await size(1440, 900); await fresh();
    await ev(`(()=>{const pg=pageById('pg_cutroom'),d=pg.draft;d.mobile.checkoutAfter='video';d.sections.find(s=>s.id==='problem').data.body=rt(P('Ready? ',{text:'Buy now',link:'@checkout'}),P({text:'Guide',link:'https://example.com/guide'}));window.__r=publishPage(pg).ok;save()})()`);
    const reach = async sel => { await open('page/cutroom'); await ev(`document.activeElement?.blur();document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(60); return ev(`JSON.stringify([document.activeElement?.closest('[data-ckw]')?.id||null,location.hash])`); };
    ok('C: a text link to checkout reaches the desktop checkout and stays on the page', await ev('window.__r') && await reach('.sp-text a.rt-ck') === '["checkout","#/page/cutroom"]');
    ok('C: the hero button still reaches checkout', await reach('.sp-hero .sp-btn') === '["checkout","#/page/cutroom"]');
    await size(390, 844, true);
    ok('C: on phones the same link reaches the moved checkout', await reach('.sp-text a.rt-ck') === '["checkout-m","#/page/cutroom"]');
    ok('C: web links open safely in a new tab', await ev(`(()=>{const a=document.querySelector('.sp-text a[href^=https]');return a.target==='_blank'&&/noopener/.test(a.rel)&&/noreferrer/.test(a.rel)})()`));
    await size(1440, 900);
    const only = js => ev(`(()=>{const d=clone(pageById('pg_cutroom').draft);d.mobile.stickyBar=false;d.sections=d.sections.filter(s=>s.type!=='hero'&&s.type!=='cta');const ck=d.sections.find(s=>s.type==='checkout'),tx=d.sections.find(s=>s.id==='problem');${js};return pageChecks(d).map(i=>i.id).join()})()`);
    ok('C: a checkout link with no checkout blocks publishing', await only(`d.sections=d.sections.filter(s=>s!==ck)`) === 'no-checkout');
    ok('C: a checkout link where checkout is hidden blocks publishing for that device only', await only(`ck.show.m=false`) === 'ck-hidden-m' && await only(`ck.show.d=false`) === 'ck-hidden-d');
    ok('C: hiding the linking section clears the block', await only(`ck.show.m=false;tx.show.m=false`) === '');
    for (const [dev, only] of [['mobile', 'only-m'], ['desktop', 'hide-m']]) {
      await ev(`S.studio.device='${dev}'`); await open('seller/studio'); await ev(`document.querySelector('.st-li[data-sid=checkout] .st-li-b').click()`); await sleep(700);
      ok(`C: choosing a moved checkout in the outline shows the copy used on ${dev}`, await ev(`(()=>{const el=document.querySelector('.st-vp .sp-checkout.${only}'),r=el.getBoundingClientRect(),s=document.querySelector('.st-scroll').getBoundingClientRect();return el.classList.contains('sel')&&r.height>0&&Math.abs(r.top-s.top)<60})()`));
    }
    await ev(`selectSection('hero')`);
    const orders = await ev(`S.ent.orders.length`);
    await clickOn('.st-vp .sp-checkout.hide-m [data-ckw]', {fx: .8, fy: .3});
    ok('C: clicking the checkout in the Studio selects it and never buys', await ev(`S.studio.sel`) === 'checkout' && await ev(`S.ent.orders.length`) === orders && /studio/.test(await ev(`location.hash`)), await ev(`JSON.stringify([S.studio.sel,S.ent.orders.length,location.hash,document.querySelector('.st-scroll').scrollTop])`));
    await clickOn('.st-vp .sp-hero .sp-btn').catch(() => {}); ok('C: buttons in the Studio are editable text, not links', await ev(`document.querySelectorAll('.st-vp a[data-act=goto-checkout]:not(.sp-buybar a)').length`) === 0);
  },

  /* =============== preview navigation and device controls (Build 1) =============== */
  async nav(h) {
    const {ev, send, size, open, fresh, type, clickOn, ok, sleep} = h;
    const shown = sel => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.checkVisibility()).length`);
    const where = () => ev(`(()=>{const sc=document.querySelector('.st-scroll'),el=document.querySelector('.st-vp .sp-s[data-sid="'+S.studio.sel+'"]');return {page:document.querySelector('.studio').dataset.page,sel:S.studio.sel,panel:S.studio.panel,device:S.studio.device,y:sc.scrollTop,win:scrollY,hash:location.hash}})()`);
    const back = async () => { await clickOn('.pv-bar [data-act=pv-back]'); await sleep(250); };
    const sameSpot = (a, b) => a.page === b.page && a.sel === b.sel && a.panel === b.panel && a.device === b.device && Math.abs(a.y - b.y) <= 40 && Math.abs(a.win - b.win) <= 40;
    const park = async (sec, extra = 140) => { await ev(`selectSection('${sec}',{scroll:true})`); await sleep(900); await ev(`document.querySelector('.st-scroll').scrollTop+=${extra}`); await sleep(60); };

    await fresh(); await open('seller/studio');
    ok('N: the Studio shows exactly one Desktop/Phone switch', await shown('[data-act=st-dev]') === 2 && await ev(`document.querySelectorAll('[data-act=device]').length`) === 0);
    ok('N: prototype controls sit in a closed Prototype menu', await shown('[data-act=reset]') === 0 && await shown('.pb-menu summary') === 1);
    await clickOn('.pb-menu summary'); ok('N: the menu opens with Labels and Reset', await shown('.pb-pop [data-act=labels]') === 1 && await shown('.pb-pop [data-act=reset]') === 1);
    await clickOn('.st-top'); ok('N: clicking elsewhere closes it', await shown('[data-act=reset]') === 0);
    await open('hub'); await clickOn('.pb-menu summary'); ok('N: other screens keep the phone frame option inside the menu', await shown('.pb-pop [data-act=device]') === 2);
    await ev(`S.device='mobile';save()`); await open('seller/studio');
    ok('N: the prototype phone frame never wraps the Studio', await ev(`!document.querySelector('#phone-frame')&&!!document.querySelector('.st-body')`));
    await open('shop'); await sleep(500);
    await ev(`document.querySelector('#phone-frame').contentWindow.location.hash='#/seller/studio'`); await sleep(700);
    ok('N: a Studio link followed inside the phone frame opens in the full window', await ev(`location.hash==='#/seller/studio'&&!document.querySelector('#phone-frame')&&!!document.querySelector('.st-body')`));
    await ev(`S.device='desktop';save()`);

    // draft preview, desktop
    await fresh(); await open('seller/studio'); await ev(`ACT['st-panel']({dataset:{v:'theme'}})`); await park('benefits');
    let before = await where();
    await clickOn('a[href*="preview=1"]'); await sleep(250);
    ok('N: draft preview has a Back to editor bar', await shown('.pv-bar [data-act=pv-back]') === 1);
    await ev(`window.scrollTo(0,99999)`); await sleep(120);
    ok('N: the bar stays on screen at any scroll position', await ev(`(()=>{const b=document.querySelector('.pv-bar').getBoundingClientRect(),h=document.querySelector('.pbar').getBoundingClientRect().bottom;return Math.abs(b.top-h)<=1&&b.bottom<innerHeight})()`), await ev(`JSON.stringify([document.querySelector('.pv-bar').getBoundingClientRect().top,scrollY])`));
    await back(); let after = await where();
    ok('N: Back to editor restores page, section, panel, device and canvas position', sameSpot(before, after), JSON.stringify([before, after]));
    await clickOn('a[href*="preview=1"]'); await sleep(200); await ev(`history.back()`); await sleep(350); after = await where();
    ok('N: browser Back restores the same', sameSpot(before, after), JSON.stringify([before, after]));

    // viewport follows the Studio, and switching it in preview leaves the Studio alone
    await ev(`ACT['st-dev']({dataset:{v:'mobile'}})`); await sleep(200); await park('quotes', 80); before = await where();
    await clickOn('a[href*="preview=1"]'); await sleep(900);
    ok('N: preview opens in the Studio’s phone view as a real 390px viewport', await ev(`document.querySelector('#preview-frame').contentWindow.innerWidth`) === 390);
    ok('N: the frame shows the draft page without a second bar or app chrome', await ev(`(()=>{const d=document.querySelector('#preview-frame').contentDocument;return !!d.querySelector('.sp')&&!d.querySelector('.pv-bar')&&!d.querySelector('.pbar')&&!d.querySelector('.studio')})()`));
    await ev(`(()=>{const w=document.querySelector('#preview-frame').contentWindow;w.__alive=1;const b=w.document.querySelector('[data-on=ck-bump]');b.click()})()`); await sleep(300);
    ok('N: using the checkout inside the phone frame does not reload it', await ev(`document.querySelector('#preview-frame').contentWindow.__alive`) === 1);
    await clickOn('.pv-bar [data-act=pv-dev][data-v=d]'); await sleep(200);
    ok('N: the preview can switch to desktop', await ev(`!document.querySelector('#preview-frame')&&!!document.querySelector('.hosted > .sp')`));
    await back(); after = await where();
    ok('N: returning keeps the Studio on the phone view at the same place', sameSpot(before, after), JSON.stringify([before, after]));
    await ev(`ACT['st-dev']({dataset:{v:'desktop'}})`); await sleep(200);
    await clickOn('a[href*="preview=1"]'); await sleep(200);
    ok('N: desktop Studio opens a desktop preview', await ev(`!document.querySelector('#preview-frame')`)); await back();

    // narrow window: the whole window scrolls too
    await size(900, 700); await open('seller/studio'); await park('faq', 0); await ev(`window.scrollTo(0,260)`); before = await where();
    await ev(`location.hash='#/page/cutroom?preview=1'`); await sleep(250); await back(); after = await where();
    ok('N: a narrow window returns to the same window and canvas position', sameSpot(before, after), JSON.stringify([before, after]));
    await size(390, 844, true); await open('page/cutroom?preview=1');
    ok('N: a real phone gets the page itself, no frame and no size switch', await ev(`!document.querySelector('#preview-frame')&&!document.querySelector('.pv-bar .seg')&&!!document.querySelector('.pv-bar [data-act=pv-back]')&&document.documentElement.scrollWidth<=innerWidth`));
    await size(1440, 900);

    // live page opens beside the editor
    await fresh(); await open('seller/studio');
    ok('N: View live is set to open a new tab', await ev(`(()=>{const a=[...document.querySelectorAll('.st-top a')].find(x=>/View live/.test(x.textContent));return a.target==='_blank'&&/noopener/.test(a.rel)})()`));
    const tabs = async () => (await send('Target.getTargets')).result.targetInfos.filter(t => t.type === 'page').length;
    const n0 = await tabs();
    await clickOn('.st-top a[target=_blank]'); await sleep(900);
    ok('N: clicking it opens one and the editor stays put', await tabs() === n0 + 1 && await ev(`location.hash==='#/seller/studio'&&!!document.querySelector('.st-body')`));
    await open('page/cutroom');
    ok('N: the public page shows no seller controls', await ev(`!document.querySelector('.pv-bar,.unpub,.studio,[data-act=pv-back],.sp [contenteditable]')`));

    // saves from another document
    await fresh(); await open('seller/studio'); await ev(`ACT['st-panel']({dataset:{v:'listing'}})`);
    await ev(`(()=>{const f=document.createElement('iframe');f.id='other';f.style.cssText='position:fixed;left:-2000px;width:600px;height:400px';f.src='index.html?embed=1#/shop';document.body.append(f)})()`); await sleep(900);
    const other = js => ev(`document.querySelector('#other').contentWindow.eval(${JSON.stringify(js)})`);
    await clickOn('.st-vp h1'); await ev(`window.__h1=document.activeElement`);
    await other(`S.filters.range=7; S.studio.panel='content'; S.studio.sel='faq'; save()`); await sleep(250);
    await type('Z');
    ok('N: an unrelated save elsewhere leaves the cursor, selection and panel alone', await ev(`document.activeElement===window.__h1&&window.__h1.isConnected&&/Z/.test(window.__h1.textContent)&&S.studio.sel==='hero'&&S.studio.panel==='listing'&&S.filters.range===7`), await ev(`JSON.stringify([document.activeElement.tagName,S.studio.sel,S.studio.panel,S.filters.range])`));
    await other(`pageById('pg_wave').draft.sections[0].data.headline='Other page edit'; save()`); await sleep(250);
    ok('N: an edit to a different page does not redraw this one', await ev(`window.__h1.isConnected&&pageById('pg_wave').draft.sections[0].data.headline==='Other page edit'`));
    await other(`pageById('pg_cutroom').draft.sections[0].data.headline='Changed in another tab'; save()`); await sleep(300);
    ok('N: a change to the open page is shown, keeping this tab’s panel and selection', await ev(`document.querySelector('.st-vp h1').textContent==='Changed in another tab'&&S.studio.sel==='hero'&&S.studio.panel==='listing'`));
    await ev(`document.querySelector('#other').remove()`);
  },
};

(async () => {
  const names = want === 'all' ? Object.keys(PARTS) : [want];
  if (!names.every(n => PARTS[n])) { console.error('Unknown part. Use: ' + Object.keys(PARTS).join(', ')); process.exit(2); }
  const h = await launch({advancedStudio: true});
  await h.size(1440, 900);
  for (const n of names) { try { await PARTS[n](h); } catch (e) { h.ok(`${n}: part ran to the end`, false, e.message); } await h.size(1440, 900); }
  await h.finish();
})().catch(e => { console.error('DRIVER ERROR', e); process.exit(2); });
