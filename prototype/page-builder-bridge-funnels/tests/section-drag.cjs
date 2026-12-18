'use strict';
const {launch} = require('./harness.cjs');
const q = JSON.stringify;

(async () => {
  const h = await launch(), {ev, ok, send} = h;
  const click = selector => ev(`$(${q(selector)}).click()`);
  const order = () => ev('PAGE().sections.map(s=>s.id)');
  const check = async (label, expr) => ok(label, await ev(expr));
  const coords = selector => ev(`(() => {
    const r = $(${q(selector)}).getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  const row = id => `.st-left .st-li[data-sid="${id}"]`;
  const drag = async (from, target, marked = false) => {
    const a = await coords(row(from) + ' .st-section-grip'), b = await coords(target);
    await send('Input.dispatchMouseEvent',{type:'mousePressed', ...a, button:'left', buttons:1, clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved', x:a.x+7, y:a.y+7, button:'left', buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved', ...b, button:'left', buttons:1});
    if (marked) await check('Drag marks its source and intended drop target', `!!$('.st-li.dragging') && !!$('.st-li.over')`);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased', ...b, button:'left', clickCount:1});
  };
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  try {
    await h.size(1440,960);
    await h.open('seller/studio');
    await check('Simple shows small section handles and keeps checkout protected', `simpleStudio() && !!$(${q(row('hero')+' .st-section-grip')}) &&
      !$(${q(row('checkout')+' .st-section-grip')}) && !$('[data-act=st-row-add]')`);
    const initial = await order();
    const revision = await ev('JSON.stringify(publishedRev(curPage()))');
    await drag('problem',row('hero'),true);
    ok('Pointer drag reorders Simple sections in the draft', (await order()).slice(0,3).join() === 'problem,hero,video');
    await check('Canvas order follows the draft and the drop indicator clears', `$$('.st-vp [data-sid]').slice(0,3).map(el=>el.dataset.sid).join()==='problem,hero,video' && !$('.st-li.over,.st-li.dragging')`);
    await click('[data-act=st-draft-undo]');
    ok('Undo restores the original order in one step',same(initial,await order()));
    await click('[data-act=st-draft-redo]');
    const moved = await order();
    ok('Redo restores the Simple reorder',moved[0]==='problem');
    await drag('problem',row('problem'));
    await drag('problem','.st-simple-context');
    ok('Drops on the source and outside the outline leave order intact',same(moved,await order()));
    await click(row('problem')+' [data-act=st-simple-section-menu]');
    await click('#st-pop [data-act=st-move]');
    ok('Simple move-down still works', (await order()).slice(0,2).join() === 'hero,problem');
    await click('[data-act=st-mode][data-v=advanced]');
    await drag('video',row('hero'),true);
    const advanced = await order();
    ok('Pointer drag reorders Advanced sections',advanced.slice(0,3).join()==='video,hero,problem');
    await click('[data-act=st-save-draft]');
    await h.reload();
    await check('Reload retains Advanced session mode and published revision bytes', `!simpleStudio() && JSON.stringify(publishedRev(curPage()))===${q(revision)}`);
    ok('Reload restores saved section order',same(advanced,await order()));
    await click('[data-act=st-mode][data-v=simple]');
    ok('Changing modes retains the saved order',same(advanced,await order()));
    await h.size(390,850,true); await h.sleep(120);
    await click('[data-act=st-simple-outline]');
    const a=await coords(row('video')+' .st-section-grip'), b=await coords(row('hero'));
    const touch=(type,p)=>send('Input.dispatchTouchEvent',{type,touchPoints:p ? [p] : []});
    await touch('touchStart',a);
    await touch('touchMove',{x:a.x+8,y:a.y+8});
    await touch('touchMove',b);
    await touch('touchEnd');
    ok('Phone touch drag reorders the outline', (await order()).slice(0,2).join()==='hero,video');
  } catch (error) { ok('Section drag scenarios completed',false,error.stack); }
  await h.finish();
})().catch(error=>{console.error(error);process.exit(2);});
