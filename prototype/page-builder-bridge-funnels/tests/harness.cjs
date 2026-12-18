'use strict';
/* Zero-dependency browser harness for the Studio checks: loopback server + headless Chrome/Edge over CDP, with real
   mouse and keyboard input. Uses its own temporary browser profile and a free port, so suites can run side by side. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const {spawn} = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const CHROME = [process.env.CHROME, process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p));
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml'};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function launch({advancedStudio = false} = {}) {
  if (!CHROME) throw new Error('Chrome or Edge not found. Set CHROME=<path>.');
  const server = http.createServer((req, res) => {
    const f = path.resolve(ROOT, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'content-type': MIME[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pbbf-studio-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + prof, 'about:blank'], {stdio: 'ignore'});
  const portFile = path.join(prof, 'DevToolsActivePort');
  let tabs;
  for (let i = 0; i < 100 && !tabs?.length; i++) { try { const port = fs.readFileSync(portFile, 'utf8').split('\n')[0]; tabs = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter(t => t.type === 'page'); } catch { /* starting */ } if (!tabs?.length) await sleep(100); }
  const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0; const pend = new Map(), errors = [], reqs = [], listeners = new Map();
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map(a => a.value ?? a.description).join(' '));   // action errors are caught and logged by core.js
    else if (d.method === 'Network.requestWillBeSent') reqs.push(d.params.request.url);
    listeners.get(d.method)?.(d.params, d.sessionId);
  };
  const send = (method, params = {}, sessionId) => new Promise(r => {
    const i = ++id; pend.set(i, r); ws.send(JSON.stringify({id: i, method, params, sessionId}));
  });
  const ev = async expr => { const r = await send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true}); if (r.result.exceptionDetails) throw new Error(expr.slice(0, 160) + ' -> ' + r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  for (const d of ['Runtime', 'Page', 'Network']) await send(d + '.enable');
  await send('Emulation.setFocusEmulationEnabled', {enabled: true});

  const size = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile});
  const ready = async () => { for (let i = 0; i < 80; i++) { try { if (await ev(`document.readyState==='complete' && typeof render==='function' && !!document.querySelector('#view')`)) return; } catch { /* navigating */ } await sleep(50); } };
  const reload = async () => { await ev('window.__old=1;location.reload()'); for (let i = 0; i < 80; i++) { try { if (!(await ev('window.__old'))) break; } catch { /* navigating */ } await sleep(40); } await ready(); };
  const seedMode = advancedStudio ? "sessionStorage.setItem(STUDIO_MODE_KEY, 'advanced'); editorMode = 'advanced';" : '';
  const open = async hash => { await ev(`location.hash==='#/${hash}' ? render() : (location.hash='#/${hash}')`); await sleep(150); };
  const fresh = async () => { await ev('localStorage.clear(); sessionStorage.clear(); ' + seedMode); await reload(); };
  await send('Page.navigate', {url: origin + '/index.html#/hub'}); await ready();
  if (advancedStudio) await ev(seedMode);

  /* real input */
  const KEYS = {Enter: ['Enter', 13, '\r'], Backspace: ['Backspace', 8], End: ['End', 35], Home: ['Home', 36], Escape: ['Escape', 27]};
  const CTRL = 2, SHIFT = 8;
  const key = async (k, mod = 0) => {
    const [code, vk, text] = KEYS[k] || ['Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0)], b = {key: k, code, windowsVirtualKeyCode: vk, modifiers: mod};
    await send('Input.dispatchKeyEvent', {type: text && !mod ? 'keyDown' : 'rawKeyDown', ...b, ...(text && !mod ? {text} : {})}); await send('Input.dispatchKeyEvent', {type: 'keyUp', ...b}); await sleep(20);
  };
  const type = async text => { await send('Input.insertText', {text}); await sleep(30); };
  const clickOn = async (sel, {n = 0, times = 1, fx = .5, fy = .5} = {}) => {
    const r = await ev(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${n}];if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`);
    if (!r) throw new Error('nothing to click: ' + sel);
    const x = r[0] + r[2] * fx, y = r[1] + r[3] * fy;
    await send('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y});
    for (let i = 1; i <= times; i++) for (const t of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', {type: t, x, y, button: 'left', clickCount: i});
    await sleep(60);
  };
  const results = [];
  const ok = (name, pass, info) => { results.push([!!pass, name, info]); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${!pass && info != null ? '  [' + String(info).slice(0, 500) + ']' : ''}`); };
  const close = async () => {
    ws.close(); ch.kill(); server.close(); await sleep(150); try { fs.rmSync(prof, {recursive: true, force: true}); } catch { /* browser still closing */ }
  };
  const finish = async ({intercepted = new Set()} = {}) => {
    ok('zero uncaught exceptions or logged errors', errors.length === 0, errors.join(' | '));
    const out = reqs.filter(u => !u.startsWith(origin) && !/^(data|about|blob):/.test(u) && !intercepted.has(u)); ok('no requests outside the local test server', out.length === 0, out.join(', '));
    const good = results.filter(r => r[0]).length; console.log(`\n${good}/${results.length} passed`);
    await close();
    process.exit(good === results.length ? 0 : 1);
  };
  const on = (method, listener) => listeners.set(method, listener);
  return {ev, send, on, size, open, fresh, reload, key, type, clickOn, ok, finish, close, sleep, errors, CTRL, SHIFT};
}
module.exports = {launch};
