import { Game } from './core/Game.js';
import { loadContent } from './content/loadContent.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { PauseMenu } from './ui/PauseMenu.js';
import { LoadingScreen } from './ui/LoadingScreen.js';
import { LoadProgress } from './core/LoadProgress.js';

function showFatal(message) {
  const ui = document.getElementById('ui');
  ui.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'fatal';
  const h = document.createElement('h1');
  h.textContent = "Wren Hollow couldn't start";
  const p = document.createElement('p');
  p.textContent = message;
  box.append(h, p);
  ui.append(box);
}

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

// n animation frames, or a short timeout when the tab is in the background
function nextFrames(n) {
  return Promise.race([
    new Promise((r) => { const step = (k) => (k ? requestAnimationFrame(() => step(k - 1)) : r()); step(n); }),
    new Promise((r) => setTimeout(r, 120 + n * 40)),
  ]);
}

// Main-thread stalls while loading (each task over 50 ms), for finding what freezes the bar.
const longTasks = (globalThis.wrenLongTasks = []);
try { new PerformanceObserver((l) => { for (const e of l.getEntries()) longTasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask' }); } catch { /* not supported */ }

// ?coldshaders (testing): make every shader new to the GPU's program cache, so a
// reload compiles like a first launch. The loading scene's worker gets the same nonce
// (globalThis.wrenColdNonce), so its programs can serve the game's, as on a real first launch.
if (new URLSearchParams(location.search).has('coldshaders')) {
  const src = WebGL2RenderingContext.prototype.shaderSource, nonce = (globalThis.wrenColdNonce = Math.random());
  WebGL2RenderingContext.prototype.shaderSource = function (sh, text) { return src.call(this, sh, text + '\n// ' + nonce); };
}
const mark = (name) => (globalThis.wrenBootMarks ||= []).push([name, Math.round(performance.now())]);

async function boot() {
  if (!hasWebGL2()) {
    showFatal('This game needs WebGL 2. Try a current version of Chrome, Edge or Firefox with hardware acceleration on.');
    return;
  }
  // The loading screen follows the real build (ui/LoadingScreen.js, core/LoadProgress.js).
  const loading = new LoadingScreen(document.getElementById('ui'));
  const progress = new LoadProgress();
  loading.follow(progress);
  // Let it paint first. Background tabs never fire rAF, so fall back to a timeout.
  await nextFrames(2);

  const game = new Game(document.getElementById('view'), document.getElementById('ui'));
  await game.init(progress);
  await progress.stage('content');
  await loadContent(game);
  new PauseMenu(game);
  const title = new TitleScreen(game);
  // Compile every shader now, behind the loading screen, not in the first seconds
  // of the title (a hitch there would look like a freeze).
  mark('content done');
  await progress.stage('shaders');
  // The loading scene compiled the same world shaders first: wait for it, so the
  // game's own compile comes from the browser's program cache instead of compiling
  // everything twice at once (a first launch on a cold cache).
  await loading.sceneCompiled;
  try { await game.renderer.warmup((f) => progress.tick(f)); } catch (e) { console.warn('[boot] shader warm-up skipped', e); }
  mark('compiled');
  title.show();
  game.start();
  // The first frames still build shadow maps and passes the warm-up can't reach, so the
  // bar reads 100% only once the title scene is really on screen underneath; then fade.
  await nextFrames(3);
  mark('first frames');
  await progress.finish();
  await new Promise((r) => setTimeout(r, 400));
  // ?holdload (testing): keep the loading screen up to look at its scene
  if (!new URLSearchParams(location.search).has('holdload')) loading.hide();
  else window.wrenLoading = loading;
  mark('hidden');
  window.wren = game; // handy in the devtools console
}

boot().catch((err) => {
  console.error(err);
  showFatal(err?.message || String(err));
});
