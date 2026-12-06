import { Game } from './core/Game.js';
import { loadContent } from './content/loadContent.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { PauseMenu } from './ui/PauseMenu.js';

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

async function boot() {
  if (!hasWebGL2()) {
    showFatal('This game needs WebGL 2. Try a current version of Chrome, Edge or Firefox with hardware acceleration on.');
    return;
  }
  const loading = document.createElement('div');
  loading.className = 'boot-loading';
  loading.textContent = 'Wren Hollow, Michigan. December 19, 1996.';
  document.getElementById('ui').append(loading);
  // Let the loading text paint first. Background tabs never fire rAF, so fall back to a timeout.
  await Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    new Promise((r) => setTimeout(r, 120)),
  ]);

  const game = new Game(document.getElementById('view'), document.getElementById('ui'));
  await game.init();
  await loadContent(game);
  new PauseMenu(game);
  const title = new TitleScreen(game);
  loading.remove();
  title.show();
  game.start();
  window.wren = game; // handy in the devtools console
}

boot().catch((err) => {
  console.error(err);
  showFatal(err?.message || String(err));
});
