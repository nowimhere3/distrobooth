'use strict';
/* Hand-drawn text accents, drawn with the vendored Rough Notation (vendor/rough-notation, MIT).
   Page documents store only run.acc and run.accColor. The SVGs are drawn here into an overlay beside the page,
   never inside editable text, and are rebuilt whenever the text's line boxes change.
   Each line of a wrapped accent is annotated on its own, so circles and boxes never stretch across lines. */
(() => {
  // library type and padding [top, right, bottom, left]
  const DRAW = {underline: ['underline', 0], circle: ['circle', [3, 6, 3, 6]], box: ['box', [1, 3, 1, 3]], strike: ['strike-through', 0]};
  const drawn = new Map();   // .sp page root -> {signature, layer, notes}
  const seedOf = text => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 1 || 1;
  function drop(root) {
    const d = drawn.get(root); if (!d) return;
    d.notes.forEach(n => n.remove()); d.layer.remove(); drawn.delete(root);
  }
  // Line boxes of every accent on this page, in screen pixels relative to the page's corner.
  function measure(root) {
    const origin = root.getBoundingClientRect(), items = [];
    if (!origin.width) return items;
    root.querySelectorAll('.rt-accent').forEach(span => {
      const type = span.dataset.accent, raw = span.dataset.accentColor;
      if (!Object.hasOwn(DRAW, type) || span.closest('.sp-vh')) return;
      const style = getComputedStyle(span);
      if (style.visibility === 'hidden') return;
      const color = raw === 'brand' ? style.getPropertyValue('--brand').trim() || 'currentColor' : raw;
      const size = parseFloat(style.fontSize) || 16;
      let line = 0;
      for (const r of span.getClientRects()) {
        if (r.width < 3 || r.height < 3) continue;
        items.push({type, color, x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height,
          width: Math.max(1.5, Math.min(3.5, size / 16)), seed: seedOf(type + span.textContent + line++)});
      }
    });
    return items;
  }
  function draw(root) {
    const items = measure(root), scale = root.offsetWidth ? root.getBoundingClientRect().width / root.offsetWidth : 1;
    if (!items.length) return drop(root);
    const signature = JSON.stringify([scale.toFixed(3), items.map(i => [i.type, i.color, Math.round(i.x), Math.round(i.y), Math.round(i.w), Math.round(i.h), i.seed])]);
    const old = drawn.get(root);
    if (old && old.signature === signature && old.layer.parentNode === root) return;
    drop(root);
    if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
    const layer = document.createElement('div');
    layer.className = 'accent-layer'; layer.setAttribute('aria-hidden', 'true'); layer.setAttribute('contenteditable', 'false');
    // Studio scales the canvas. Undo that for the overlay so it works in the screen pixels the library measures.
    layer.style.transform = `scale(${1 / scale})`;
    root.append(layer);
    const notes = items.map(i => {
      const target = document.createElement('i');
      target.style.cssText = `left:${i.x}px;top:${i.y}px;width:${i.w}px;height:${i.h}px`;
      layer.append(target);
      const [type, padding] = DRAW[i.type];
      const note = RoughNotation.annotate(target, {type, color: i.color, animate: false, iterations: 2, multiline: false,
        strokeWidth: i.width * scale, padding: Array.isArray(padding) ? padding.map(v => v * scale) : padding});
      note._seed = i.seed;   // a redraw keeps the same hand-drawn shape
      note.show();
      return note;
    });
    drawn.set(root, {signature, layer, notes});
  }
  function sync() {
    queued = false;
    for (const root of [...drawn.keys()]) if (!root.isConnected) drop(root);
    const roots = new Set([...document.querySelectorAll('.rt-accent')].map(x => x.closest('.sp')).filter(Boolean));
    for (const root of drawn.keys()) roots.add(root);
    roots.forEach(root => { draw(root); if (!watched.has(root)) { watched.add(root); sizes?.observe(root); } });
  }
  let queued = false;
  const watched = new WeakSet();
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
  const sizes = window.ResizeObserver ? new ResizeObserver(later) : null;
  new MutationObserver(list => {
    if (list.some(m => !(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('.accent-layer') &&
      ![...m.addedNodes, ...m.removedNodes].every(n => n.classList?.contains('accent-layer')))) later();
  }).observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'open', 'hidden', 'data-z']});
  addEventListener('resize', later);
  document.addEventListener('load', later, true);
  document.fonts?.ready.then(later);
  document.fonts?.addEventListener?.('loadingdone', later);
  later();
})();
