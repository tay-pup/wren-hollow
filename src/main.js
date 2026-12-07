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
  await progress.stage('shaders');
  try { await game.renderer.gl.compileAsync(game.scene, game.camera); } catch (e) { console.warn('[boot] shader warm-up skipped', e); }
  title.show();
  game.start();
  // The first frames still build shadow maps and passes the warm-up can't reach, so the
  // bar reads 100% only once the title scene is really on screen underneath; then fade.
  await nextFrames(3);
  await progress.finish();
  await new Promise((r) => setTimeout(r, 400));
  loading.hide();
  window.wren = game; // handy in the devtools console
}

boot().catch((err) => {
  console.error(err);
  showFatal(err?.message || String(err));
});
