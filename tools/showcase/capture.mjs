// Frame-exact capture of the game in headless Chrome over the DevTools protocol.
// director.js owns the game clock (one tick per frame, exactly 1/FPS s); each
// frame is taken from Page.startScreencast (canvas + HTML UI composited), which
// is ~40x faster here than Page.captureScreenshot.
// usage: node capture.mjs <outDir> <maxFrames> [director.js] [fps] [w] [h]
// Needs the game served at http://localhost:5180 (node serve.mjs 5180).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [,, outDir, framesArg, director, fpsArg = '30', wArg = '1280', hArg = '724'] = process.argv;
const FRAMES = +framesArg, FPS = +fpsArg, W = +wArg, H = +hArg;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const profile = path.resolve(outDir, '../profile');
fs.mkdirSync(outDir, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio',
  '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--enable-gpu',
  '--use-angle=d3d11', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', '--disable-frame-rate-limit', '--disable-gpu-vsync', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });

async function main() {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(300);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch {}
  }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let castData = null, castWait = null;
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
    if (m.method === 'Page.screencastFrame') {
      castData = m.params.data;
      send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
      if (castWait) { const w = castWait; castWait = null; w(); }
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      console.log('[page error]', m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
    } else if (m.method === 'Runtime.exceptionThrown') {
      console.log('[page exception]', JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    }
  });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const ev = (expr) => send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }).then((r) => r.result?.value);

  await send('Page.navigate', { url: 'http://localhost:5180/' });
  for (let i = 0; i < 120; i++) { await sleep(500); if (await ev("!!(window.wren && wren.state === 'title' && wren.titleScreen)")) break; }
  console.log('ready', await ev("JSON.stringify({tier: wren.renderer.tier, q: wren.settings.get('quality')})"));
  if (director) await ev(fs.readFileSync(director, 'utf8'));
  await send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  const t0 = Date.now();
  for (let f = 0; f < FRAMES; f++) {
    // Advance the game one frame, then take the next screencast frame. (While
    // the world builds, frames can lag: make.sh reports those, and they reuse
    // the previous image.)
    await ev(`window.__dir ? (window.__dir(${f}, ${FPS}), 1) : 0`);
    const got = new Promise((r) => { castWait = () => r(true); });
    if (!(await Promise.race([got, sleep(3000).then(() => false)]))) { castWait = null; console.log('cast timeout', f); }
    if (castData) fs.writeFileSync(path.join(outDir, `f${String(f).padStart(5, '0')}.jpg`), Buffer.from(castData, 'base64'));
    if (f % 30 === 0) console.log(`frame ${f}  ${((Date.now() - t0) / 1000).toFixed(0)}s  ${await ev("JSON.stringify({ph: window.__showPhase, st: wren.state, t: +wren.time.toFixed(2), step: wren.quests.stepId('prologue')})")}`);
    if (await ev('!!window.__showDone')) { console.log('show done at frame', f); break; }
  }
  console.log('done', ((Date.now() - t0) / 1000).toFixed(0), 's');
  fs.writeFileSync(path.resolve(outDir, 'audio_log.json'), (await ev('JSON.stringify(window.__audioLog || [])')) || '[]');
  chrome.kill();
  process.exit(0);
}
main().catch((e) => { console.error(e); chrome.kill(); process.exit(1); });
