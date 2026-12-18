'use strict';
/* Media is optional on existing sections. Only validated URLs reach image/frame attributes. */
function mediaAddress(value) {
  const text = String(value ?? '').trim();
  if (!text || !/^https:\/\//i.test(text) || /[\s<>\\]/.test(text)) return null;
  try {
    const u = new URL(text);
    return u.protocol === 'https:' && u.hostname && !u.username && !u.password ? u : null;
  } catch { return null; }
}
const hostedImageUrl = value => mediaAddress(value)?.href || '';

function videoStart(value) {
  if (/^\d+$/.test(value || '')) return Math.min(Number(value), 86400);
  const parts = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(value || '');
  return parts ? Math.min((Number(parts[1]) || 0) * 3600 + (Number(parts[2]) || 0) * 60 + (Number(parts[3]) || 0), 86400) : 0;
}
function parseVideo(value) {
  if (!String(value ?? '').trim()) return {error: 'Enter a YouTube, Vimeo or Loom video URL.'};
  const u = mediaAddress(value);
  if (!u || u.port) return {error: 'Enter a secure HTTPS video URL without credentials or embed code.'};
  const host = u.hostname.replace(/^www\./, ''), parts = u.pathname.replace(/^\//, '').replace(/\/$/, '').split('/');
  const [first, second] = parts;
  let provider, id, hash, start;
  if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) {
    provider = 'YouTube';
    if (host === 'youtu.be' && parts.length === 1) id = first;
    else if (first === 'watch' && parts.length === 1) id = u.searchParams.get('v');
    else if (['shorts', 'live', 'embed'].includes(first) && parts.length === 2) id = second;
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) return {error: 'This YouTube address needs a video ID. Use a single video rather than a playlist.'};
    start = videoStart(u.searchParams.get('start') ?? u.searchParams.get('t') ?? new URLSearchParams(u.hash.slice(1)).get('t'));
  } else if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
    provider = 'Vimeo';
    if (host === 'player.vimeo.com' && first === 'video' && parts.length === 2) id = second;
    else if (host === 'vimeo.com' && parts.length <= 2) { id = first; hash = second; }
    hash ||= u.searchParams.get('h') || '';
    if (!/^[0-9]{1,16}$/.test(id || '') || (hash && !/^[A-Za-z0-9]{1,64}$/.test(hash))) return {error: 'This Vimeo address needs a valid video ID and, for an unlisted video, its share hash.'};
  } else if (['loom.com', 'useloom.com'].includes(host)) {
    provider = 'Loom';
    if (['share', 'embed'].includes(first) && parts.length === 2) id = second;
    if (!/^[a-f0-9]{32}$/i.test(id || '')) return {error: 'This Loom address needs a recording ID from a share or embed link.'};
  } else {
    return {error: 'Use a video from YouTube, Vimeo or Loom.'};
  }
  return {provider, id, ...(hash ? {hash} : {}), ...(start ? {start} : {})};
}
function videoLinks(video, muted) {
  const {provider, id, hash, start} = video;
  let frame, source;
  if (provider === 'YouTube') {
    frame = new URL('https://www.youtube-nocookie.com/embed/' + id);
    source = new URL('https://www.youtube.com/watch?v=' + id);
    frame.searchParams.set('playsinline', '1');
    if (start) { frame.searchParams.set('start', start); source.searchParams.set('t', start); }
  } else if (provider === 'Vimeo') {
    frame = new URL('https://player.vimeo.com/video/' + id);
    source = new URL('https://vimeo.com/' + id + (hash ? '/' + hash : ''));
    frame.searchParams.set('dnt', '1');
    if (hash) frame.searchParams.set('h', hash);
  } else {
    frame = new URL('https://www.loom.com/embed/' + id);
    source = new URL('https://www.loom.com/share/' + id);
  }
  frame.searchParams.set('autoplay', '1');
  if (muted) frame.searchParams.set(provider === 'YouTube' ? 'mute' : 'muted', '1');
  return {frame: frame.href, source: source.href};
}

const imageModeKey = s => s.type === 'hero' ? 'art' : s.type === 'guarantee' ? 'badge' : 'style';
const imageMode = s => s.data[imageModeKey(s)];
const usesHostedImage = s => ['hero', 'image', 'guarantee'].includes(s.type) && imageMode(s) === 'hosted';
function mediaIssues(doc, pageType = 'sales') {
  const issues = [];
  const checkImage = s => {
    if (!usesHostedImage(s)) return;
    if (!hostedImageUrl(s.data.src)) issues.push({id: 'image-url', text: 'A hosted picture needs a valid HTTPS image URL.', fix: 'Replace or remove the picture.'});
    if (s.data.decorative !== true && !String(s.data.alt ?? '').trim()) issues.push({id: 'image-alt', text: 'A hosted picture needs alternative text.', fix: 'Describe the image or mark it decorative.'});
  };
  for (const s of doc.sections) {
    if (s.type === 'video' && String(s.data.url ?? '').trim()) {
      const {error} = parseVideo(s.data.url);
      if (error) issues.push({id: 'video-url', text: error, fix: 'Replace or remove the video URL.'});
    }
    checkImage(s);
    for (const node of sectionElements(s, pageType)) {
      if (node.extra && node.t === 'picture') checkImage({type: 'image', data: extraContent(s, node.id)});
    }
  }
  return [...issues, ...graphicIssues(doc, pageType)];
}

function hostedPicture(s, context) {
  const d = s.data, src = hostedImageUrl(d.src);
  const size = ['small', 'medium', 'large', 'full'].includes(d.imageSize) ? d.imageSize : 'full';
  const align = ['left', 'center', 'right'].includes(d.imageAlign) ? d.imageAlign : 'center';
  const alt = d.decorative === true ? '' : String(d.alt ?? '').trim();
  if (context.thumb) return '<div class="sp-grad" aria-hidden="true"></div>';
  if (!src) return context.edit ? '<p class="media-image-note">Enter a valid HTTPS image address.</p>' : (alt ? `<p class="media-image-note">${esc(alt)}</p>` : '');
  const error = context.edit ? 'Image could not load. The host may block use on other sites.' : alt;
  return `<div class="media-image media-image-${size} media-image-${align}">
    <img src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer" loading="lazy" decoding="async">
    ${error ? `<p class="media-image-note" hidden>${esc(error)}</p>` : ''}
    ${context.edit ? '<p class="media-image-note" data-image-loading>Loading image…</p>' : ''}
  </div>`;
}
function imageSettled(e) {
  if (!e.target.matches?.('.media-image img')) return;
  e.target.parentElement.querySelector('[data-image-loading]')?.remove();
  if (e.type !== 'error') return;
  e.target.hidden = true;
  const fallback = e.target.nextElementSibling;
  if (fallback) fallback.hidden = false;
}
document.addEventListener('load', imageSettled, true);
document.addEventListener('error', imageSettled, true);

function workingVideo(s, x) {
  const d = s.data, video = parseVideo(d.url);
  if (video.error) return `<div class="sp-w"><div class="media-video-note">${esc(video.error)}</div></div>`;
  const caption = d.caption || video.provider + ' video';
  const action = x.edit ? btn('st-test-video', 'Test video', 'b-soft b-sm', s.id)
    : x.thumb ? '' : `<button class="btn b-primary b-sm" type="button" data-act="media-play">Play video</button>`;
  return `<div class="sp-w"><div class="media-video" data-video="${esc(d.url)}"${!x.edit && !x.thumb && d.autoplay === true ? ' data-media-auto' : ''}>
    <div class="media-cover"><span class="sp-play">${icon('play', 26)}</span>
      <div>${edText(x, s, 'caption', caption, 'b', '', 'Video caption')}<small>${esc(video.provider)}${d.length ? ' · ' + esc(d.length) : ''}</small></div>${action}</div>
  </div></div>`;
}
function mountVideo(shell, video, {muted = false, focus = false} = {}) {
  const {frame, source} = videoLinks(video, muted);
  const player = document.createElement('iframe');
  player.title = video.provider + ' video player';
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  player.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
  player.allowFullscreen = true;
  const note = document.createElement('p');
  note.className = 'media-player-note';
  note.setAttribute('role', 'status');
  const message = document.createTextNode('If the player is unavailable, check the video’s sharing settings or ');
  const link = document.createElement('a');
  link.href = source; link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = 'open it on ' + video.provider;
  note.append(message, link, '.');
  player.addEventListener('error', () => { message.textContent = 'The video player could not load. Check your connection or '; });
  player.src = frame;
  shell.replaceChildren(player, note);
  if (focus) player.focus({preventScroll: true});
}
ACT['media-play'] = el => {
  const shell = el.closest('[data-video]'), video = parseVideo(shell?.dataset.video);
  if (shell && !video.error) mountVideo(shell, video, {focus: true});
};
function testStudioVideo(s) {
  const video = parseVideo(s?.data.url);
  if (video.error) { toast(video.error); return; }
  openModal('Test video', '<div class="media-video media-test"></div>', {foot: btn('close-modal', 'Close', 'b-primary')});
  const shell = $('#modal .media-test');
  // Unload before another test opens, and when the dialog closes (Escape or Close).
  $('#modal').addEventListener('close', () => { if (!$('#modal').open) shell.replaceChildren(); }, {once: true});
  mountVideo(shell, video);
}

// Autoplay begins only when more than half the cover is visible, once per rendered page.
if ('IntersectionObserver' in window) {
  const observed = new Set(), played = new WeakSet();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const shell = entry.target, page = shell.closest('.sp');
      if (!page || !shell.isConnected || entry.intersectionRatio <= .5 || reduceMotion.matches || played.has(page) || shell.querySelector('iframe')) continue;
      const video = parseVideo(shell.dataset.video);
      if (video.error) continue;
      played.add(page);
      observer.unobserve(shell);
      observed.delete(shell);
      delete shell.dataset.mediaAuto;
      mountVideo(shell, video, {muted: true});
    }
  }, {threshold: .51});
  new MutationObserver(() => {
    for (const shell of observed) {
      if (!shell.isConnected) { observer.unobserve(shell); observed.delete(shell); }
    }
    for (const shell of $$('#app [data-media-auto]')) {
      if (!observed.has(shell) && !played.has(shell.closest('.sp'))) { observed.add(shell); observer.observe(shell); }
    }
  }).observe($('#app'), {childList: true, subtree: true});
}
