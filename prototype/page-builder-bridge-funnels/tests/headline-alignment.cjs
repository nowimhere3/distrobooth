'use strict';
const fs = require('fs');
const path = require('path');
const {launch} = require('./harness.cjs');

const shotsDir = path.resolve(__dirname, '../screenshots/headline-alignment');
fs.mkdirSync(shotsDir, {recursive: true});

async function measure(ev, label) {
  return ev(`(() => {
    const sec = document.querySelector('.sp-hero');
    const w = sec?.querySelector('.sp-hero-g');
    const t = sec?.querySelector('.sp-hero-t');
    const h = sec?.querySelector('h1, h2.sp-hero-headline');
    if (!sec || !w || !t || !h) return {label: ${JSON.stringify(label)}, missing: true};
    const rs = sec.getBoundingClientRect(), rt = t.getBoundingClientRect(), rh = h.getBoundingClientRect();
    const sc = rs.left + rs.width / 2;
    const tc = rt.left + rt.width / 2;
    const hc = rh.left + rh.width / 2;
    return {
      label: ${JSON.stringify(label)},
      secClass: sec.className,
      wClass: w.className,
      gridCols: getComputedStyle(w).gridTemplateColumns,
      tracks: getComputedStyle(w).gridTemplateColumns.trim().split(/\\s+/).length,
      secCenter: +sc.toFixed(2),
      tCenter: +tc.toFixed(2),
      hCenter: +hc.toFixed(2),
      tOffset: +(tc - sc).toFixed(2),
      hOffset: +(hc - sc).toFixed(2),
    };
  })()`);
}

(async () => {
  const h = await launch();
  const {ev, ok, send} = h;
  try {
    await h.size(1280, 900);
    await h.open('seller/studio');

    // Capture baseline published revision and verify two-column layout before edits
    const pubBefore = await ev(`JSON.stringify(publishedRev(curPage()))`);
    const mTwoCol = await measure(ev, 'cutroom-2col-before');
    ok('two-column hero renders 2 grid tracks', mTwoCol.tracks === 2, JSON.stringify(mTwoCol));

    // Cutroom: remove right-side image, set One column + Center
    await ev(`(() => {
      const s = curPage().draft.sections.find(x => x.type === 'hero');
      s.data.art = 'none';
      s.style = {...(s.style || {}), align: 'center'};
      saveStudio();
      render();
    })()`);
    await h.sleep(100);
    const mSimple = await measure(ev, 'cutroom-simple-desktop');
    ok('Cutroom Simple Studio centered (<=1px)', Math.abs(mSimple.tOffset) <= 1 && Math.abs(mSimple.hOffset) <= 1, JSON.stringify(mSimple));

    // Switch to Advanced Studio
    await ev(`switchStudioMode('advanced')`);
    await h.sleep(100);
    const mAdv = await measure(ev, 'cutroom-advanced-desktop');
    ok('Cutroom Advanced Studio centered (<=1px)', Math.abs(mAdv.tOffset) <= 1 && Math.abs(mAdv.hOffset) <= 1, JSON.stringify(mAdv));

    // Reload preserves appearance and does not mutate published revision
    await h.reload();
    await h.sleep(100);
    const pubAfter = await ev(`JSON.stringify(publishedRev(curPage()))`);
    ok('draft changes do not mutate published revision', pubBefore === pubAfter);
    const mReload = await measure(ev, 'cutroom-advanced-after-reload');
    ok('reload preserves centered appearance (<=1px)', Math.abs(mReload.tOffset) <= 1 && Math.abs(mReload.hOffset) <= 1, JSON.stringify(mReload));

    // Desktop draft preview at 1280px + after screenshot
    await h.open('page/cutroom?preview=1');
    await h.sleep(120);
    const mPrev1280 = await measure(ev, 'cutroom-preview-1280');
    ok('Cutroom draft preview 1280px centered (<=1px)', Math.abs(mPrev1280.tOffset) <= 1 && Math.abs(mPrev1280.hOffset) <= 1, JSON.stringify(mPrev1280));
    const shot = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(shotsDir, '02-after-cutroom-1280.png'), Buffer.from(shot.result?.data || shot.data, 'base64'));

    // Phone preview at 390px
    await h.size(390, 844, true);
    await h.sleep(120);
    const mPrev390 = await measure(ev, 'cutroom-preview-390');
    ok('Cutroom draft preview 390px centered (<=1px)', Math.abs(mPrev390.tOffset) <= 1 && Math.abs(mPrev390.hOffset) <= 1, JSON.stringify(mPrev390));

    // Waveform (second seeded page, no data.align)
    await h.size(1280, 900, false);
    await ev(`(() => {
      const s = pageById('pg_wave').draft.sections.find(x => x.type === 'hero');
      s.data.art = 'none';
      s.style = {...(s.style || {}), align: 'center'};
      save();
    })()`);
    await h.open('page/wave?preview=1');
    await h.sleep(120);
    const mWave = await measure(ev, 'waveform-preview-1280');
    ok('Waveform draft preview 1280px centered (<=1px)', Math.abs(mWave.tOffset) <= 1 && Math.abs(mWave.hOffset) <= 1, JSON.stringify(mWave));

    // Left alignment still positions container flush left
    await ev(`(() => {
      const s = pageById('pg_cutroom').draft.sections.find(x => x.type === 'hero');
      s.style = {...(s.style || {}), align: 'left'};
      save();
    })()`);
    await h.open('page/cutroom?preview=1');
    await h.sleep(120);
    const mLeft = await measure(ev, 'cutroom-left-1280');
    ok('left alignment remains left-aligned (offset < -50px)', mLeft.tOffset < -50, JSON.stringify(mLeft));

    // Legacy centered hero (data.align === 'center') remains centered
    await ev(`(() => {
      const s = pageById('pg_cutroom').draft.sections.find(x => x.type === 'hero');
      delete s.style;
      s.data.align = 'center';
      save();
    })()`);
    await h.open('page/cutroom?preview=1');
    await h.sleep(120);
    const mLegacy = await measure(ev, 'cutroom-legacy-center-1280');
    ok('legacy data.align=center remains centered (<=1px)', Math.abs(mLegacy.tOffset) <= 1 && Math.abs(mLegacy.hOffset) <= 1, JSON.stringify(mLegacy));

    // Intentional two-column layout still works on published Cutroom page
    await h.open('page/cutroom');
    await h.sleep(120);
    const mPub2Col = await measure(ev, 'cutroom-published-2col-1280');
    ok('published Cutroom keeps 2-column layout', mPub2Col.tracks === 2, JSON.stringify(mPub2Col));

    console.log('MEASUREMENTS:', JSON.stringify([mTwoCol, mSimple, mAdv, mReload, mPrev1280, mPrev390, mWave, mLeft, mLegacy, mPub2Col], null, 2));
    await h.finish();
  } catch (err) {
    console.error(err);
    await h.close();
    process.exit(1);
  }
})().catch(err => { console.error(err); process.exit(1); });
