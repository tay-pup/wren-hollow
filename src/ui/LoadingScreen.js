import { Settings } from '../core/Settings.js';

// The loading screen (v2, 2026-12-06). Behind it: the real town around the home,
// drawn by the game's own renderer in a worker (ui/loadscene/), so it keeps moving
// however busy the main thread is with the build. Over it: a place-and-date card,
// and along the bottom the real progress (core/LoadProgress.js): a bar, the stage
// being built and a percentage, with control tips turning over beside it.
//
// The scene fades up from black once its first frame is drawn (a first launch
// compiles its shaders first). Where a worker can't draw (no OffscreenCanvas, or
// the export is missing) the screen stays dark: no stand-in art. When loading
// finishes the screen holds a moment, then fades out over the first frames of the
// title screen, and the worker is stopped (its GPU memory freed).

const TIPS = [
  'WASD to move. Shift to sprint, C to crouch.',
  'E to use doors, phones and switches.',
  'F turns the flashlight on and off.',
  'Esc pauses the game.',
  'Keep the lights on.',
];

const MIN_SHOWN = 2500;   // ms the scene stays once it has faded up

export class LoadingScreen {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'loadscreen';
    this.el.innerHTML = `
      <canvas class="ls-view"></canvas>
      <div class="ls-shade"></div>
      <div class="ls-stripe"></div>
      <div class="ls-card"><div class="ls-title">Wren Hollow</div><div class="ls-sub">Fruitport, Michigan &middot; December 19, 1996</div></div>
      <div class="ls-bottom">
        <div class="ls-tip"></div>
        <div class="ls-status"><span class="ls-label">Starting</span><span class="ls-detail"></span><span class="ls-pct">0%</span></div>
        <div class="ls-bar"><div class="ls-fill"></div><div class="ls-shine"></div></div>
      </div>`;
    root.append(this.el);
    this.fill = this.el.querySelector('.ls-fill');
    this.labelEl = this.el.querySelector('.ls-label');
    this.detailEl = this.el.querySelector('.ls-detail');
    this.pctEl = this.el.querySelector('.ls-pct');
    this.tipEl = this.el.querySelector('.ls-tip');
    this.view = this.el.querySelector('.ls-view');
    this.tipIndex = 0;
    this.showTip();
    this.tipTimer = setInterval(() => this.showTip(), 5200);
    this.startScene();
  }

  startScene() {
    // Resolves once the scene's shaders are compiled, or it isn't shown (main.js
    // waits on it before compiling the game's own; never more than 25 s).
    let done;
    this.sceneCompiled = new Promise((r) => { done = r; setTimeout(r, 25000); });
    this.sceneDone = done;
    if (typeof OffscreenCanvas === 'undefined' || !this.view.transferControlToOffscreen) { done(); return; }
    try {
      const w = new Worker(new URL('./loadscene/worker.js', import.meta.url), { type: 'module' });
      this.worker = w;
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'ready') {
          this.sceneDone();
          if (this.hiding) return;
          this.view.classList.add('on');
          this.shownAt = performance.now();
          (globalThis.wrenBootMarks ||= []).push(['scene shown', Math.round(this.shownAt)]);
        }
        else if (m.type === 'error') { console.warn('[loading] scene not shown:', m.message); this.stopScene(); }
      };
      w.onerror = (e) => { console.warn('[loading] scene worker failed', e.message || e); this.stopScene(); };
      const off = this.view.transferControlToOffscreen();
      const settings = { ...new Settings().values };
      w.postMessage({ type: 'init', canvas: off, ...this.size(), settings, cold: globalThis.wrenColdNonce ?? 0 }, [off]);
      this.onResize = () => w.postMessage({ type: 'resize', ...this.size() });
      window.addEventListener('resize', this.onResize);
    } catch (e) {
      console.warn('[loading] scene not shown', e);
      this.stopScene();
    }
  }

  size() { return { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 }; }

  stopScene() {
    this.sceneDone?.();
    if (!this.worker) return;
    window.removeEventListener('resize', this.onResize);
    this.worker.postMessage({ type: 'stop' });
    const w = this.worker;
    this.worker = null;
    // give it a moment to release its context, then end it
    setTimeout(() => w.terminate(), 300);
  }

  showTip() {
    const el = this.tipEl;
    el.classList.remove('in');
    void el.offsetWidth;   // restart the fade-in
    el.textContent = TIPS[this.tipIndex++ % TIPS.length];
    el.classList.add('in');
  }

  // follow a LoadProgress
  follow(progress) {
    progress.onChange((v, label, detail) => this.set(v, label, detail));
  }

  set(v, label, detail = '') {
    this.fill.style.transform = `scaleX(${v.toFixed(4)})`;
    this.pctEl.textContent = `${Math.floor(v * 100)}%`;
    if (label) this.labelEl.textContent = label;
    this.detailEl.textContent = detail || '';
  }

  // Fade out over whatever is now drawn underneath (call once the first frames are up)
  async hide() {
    // A scene that only just faded up (a first launch compiles its shaders first)
    // stays a moment, so it doesn't flash in and straight out.
    if (this.shownAt) await new Promise((r) => setTimeout(r, Math.max(0, MIN_SHOWN - (performance.now() - this.shownAt))));
    this.hiding = true;
    clearInterval(this.tipTimer);
    this.el.classList.add('done');
    await new Promise((r) => setTimeout(r, 1600));
    this.stopScene();
    this.el.remove();
  }
}
