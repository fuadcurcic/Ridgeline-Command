// Drive Ridgeline Command in headless Edge over the Chrome DevTools Protocol and take screenshots.
// Needs the dev server running (npm run dev). Plain Node 22+ (global fetch and WebSocket), no packages.
//
//   node drive.mjs --out <dir> [--url http://localhost:5173/] [--difficulty easy|moderate|hard] [--steps steps.mjs]
//
// Writes <dir>/1-start.png (start screen) and <dir>/2-selected.png (a unit selected, its reach shown), prints a JSON
// report, and exits 1 if the page never became ready or threw errors. --steps runs your own module afterwards: it
// default-exports async (h) => {...}, where h holds send, ev, shot, click, key, square, sleep (see below).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s*--/).filter(Boolean)
  .map(a => { const [k, ...v] = a.split(' '); return [k, v.join(' ')] }));
const OUT = resolve(args.out || join(tmpdir(), 'ridgeline-run'));
const URL_ = args.url || 'http://localhost:5173/';
const DIFFICULTY = ['easy', 'moderate', 'hard'].indexOf(args.difficulty || 'easy');
mkdirSync(OUT, { recursive: true });

const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
  .find(existsSync);
if (!EDGE) { console.error('Microsoft Edge not found'); process.exit(2) }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'ridgeline-edge-')); // fresh profile: no saved battle, so the start screen shows
const edge = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--window-size=1400,1000', '--no-first-run', 'about:blank'], { stdio: 'ignore' });

const report = { url: URL_, out: OUT, ready: false, errors: [] };
let ws, port;

/**
 * Shut Edge down completely. Killing only the process we spawned is not enough on Windows: its GPU and renderer
 * processes live on and keep burning CPU (which slows everything else, the tests included). So ask Edge to quit
 * over the protocol, then kill whatever is left of its process tree, then delete the throwaway profile.
 */
async function closeEdge() {
  const exited = new Promise(r => edge.exitCode !== null ? r() : edge.once('exit', r));
  try {
    const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const browser = new WebSocket(webSocketDebuggerUrl);
    await new Promise((r, j) => { browser.addEventListener('open', r); browser.addEventListener('error', j) });
    browser.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
    await Promise.race([exited, sleep(3000)]);
  } catch { /* no port yet, or already gone */ }
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' });
  else edge.kill('SIGKILL');
  await Promise.race([exited, sleep(2000)]);
  // Edge's child processes can hold files for a moment after it quits: retry for a few seconds
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 15, retryDelay: 300 }) } catch { /* still locked: leave it to the temp cleanup */ }
}

try {
  // Edge writes the port it chose to DevToolsActivePort in the profile.
  for (let i = 0; i < 80 && !port; i++) {
    try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim() } catch { await sleep(250) }
  }
  if (!port) throw new Error('Edge did not open a debugging port');
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') } catch { await sleep(250) }
  }
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j) });

  let id = 0; const pending = new Map();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Runtime.exceptionThrown') report.errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') report.errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  });

  // Helpers, also handed to --steps.
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) });
  /** Evaluate an expression in the page (promises awaited) and return its value. */
  const ev = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  /** Save a PNG of the viewport to <out>/<name>.png. */
  const shot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.result.data, 'base64'));
  };
  /** Click at viewport pixels; button 'right' for the repair menu. */
  const click = async (x, y, button = 'left') => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: 1 });
  };
  /** Press a key the game listens for: key('n'), key('e'), key(' '), key('Escape'). */
  const key = async k => {
    const codes = { Escape: 27, ' ': 32, Enter: 13 };
    const vk = codes[k] ?? k.toUpperCase().charCodeAt(0);
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, windowsVirtualKeyCode: vk }); // keyDown with text never reaches the page for Escape
    if (k.length === 1) await send('Input.dispatchKeyEvent', { type: 'char', key: k, text: k });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: vk });
  };
  /** Viewport pixels of the centre of map square (x, y), or null if it is scrolled out of the board's view. */
  const square = (x, y) => ev(`(() => {
    const c = document.getElementById('c'), s = document.getElementById('scroller').getBoundingClientRect(), r = c.getBoundingClientRect();
    const sq = r.width / (c.width / 48); // 48 = TILE in src/render/palette.ts
    const px = r.left + (${x} + 0.5) * sq, py = r.top + (${y} + 0.5) * sq;
    return px > s.left && px < s.right && py > s.top && py < s.bottom ? [px, py] : null;
  })()`);
  const h = { send, ev, shot, click, key, square, sleep, out: OUT };

  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: URL_ });

  // Ready = the start screen is up. A cold Vite start re-optimizes dependencies and reloads the page, so poll.
  for (let i = 0; i < 80 && !report.ready; i++) {
    await sleep(250);
    report.ready = !!(await ev(`document.getElementById('ov')?.classList.contains('on') && document.getElementById('lv')?.options.length > 0`));
  }
  if (!report.ready) throw new Error('start screen never appeared');
  await sleep(500); // fonts and art
  await shot('1-start');
  report.startScreen = await ev(`({ title: document.getElementById('ovT').textContent,
    buttons: [...document.querySelectorAll('#ovBtns button b')].map(b => b.textContent) })`);

  await ev(`document.querySelectorAll('#ovBtns button')[${DIFFICULTY}].click()`);
  await sleep(600);
  await ev(`document.getElementById('c').focus()`);
  await key('n'); // select the next unit that can still move
  await sleep(600);
  await shot('2-selected');
  report.battle = await ev(`({
    level: document.getElementById('lv').selectedOptions[0]?.textContent,
    difficulty: document.getElementById('diff').selectedOptions[0]?.textContent,
    turn: document.getElementById('turnT').textContent,
    sides: document.getElementById('count').innerText.split('\\n'),
    selected: document.getElementById('info').innerText.split('\\n').filter(Boolean).slice(0, 6),
  })`);

  if (args.steps) await (await import(pathToFileURL(resolve(args.steps)).href)).default(h);
} catch (e) {
  report.errors.push(`driver: ${e.message}`);
} finally {
  ws?.close();
  await closeEdge();
}
report.screenshots = ['1-start.png', '2-selected.png'].map(f => join(OUT, f)).filter(existsSync);
console.log(JSON.stringify(report, null, 2));
process.exit(report.ready && report.errors.length === 0 ? 0 : 1);
