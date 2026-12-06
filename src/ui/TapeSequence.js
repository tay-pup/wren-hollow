import * as THREE from 'three';

// The episode opening as a VHS tape (2026-12-06, replaces the flat DOM cards).
// It plays over the live title scene: the tape "goes in" (tracking tears the
// picture), the VCR shows its blue PLAY screen, then the title text plays on
// blank tape, and finally the tape picture opens onto the game itself and the
// tape look fades out. Everything, the text included, goes through the same
// post pass (render/shaders/post.js, uTape and friends), so the cards get the
// same colour bleed, shear and noise as the world: one picture, not a web page
// laid over it. Every change is a tape glitch or a fade, never a hard cut.
//
// Times are in seconds from the start. `done` (start the episode) runs while
// the tape is blank, so the world is set up off camera before it is revealed.

const OSD = "'VT323', 'Courier New', monospace";
const SERIF = "'IM Fell English SC', 'Times New Roman', serif";
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const pulse = (t, a, b) => { const k = ramp(t, a, b); return k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0; };

export class TapeSequence {
  constructor(game) {
    this.game = game;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    this.active = false;
    this.t = 0;
    this.drawn = null;
    // Load the two faces now: a card drawn before its font arrives would be blank.
    if (document.fonts?.load) {
      document.fonts.load(`40px ${OSD}`).catch(() => {});
      document.fonts.load(`40px ${SERIF}`).catch(() => {});
    }
    game.addSystem({ update: (dt) => this.update(dt) }, 6);
  }

  play(ep, done) {
    const c = this.canvas, w = Math.min(1600, window.innerWidth || 1280);
    c.width = w;
    c.height = Math.round(w * (window.innerHeight || 720) / (window.innerWidth || 1280));
    this.ep = ep;
    this.done = done;
    this.started = false;
    this.t = 0;
    this.last = 0;
    this.drawn = null;
    this.active = true;
    this.game.tapeBusy = true;
    this.game.audio.play('ui.tape_insert');   // the tape going into the deck, under the insert tracking
    const post = this.game.renderer.post;
    post.tCard.value = this.tex;
    this.skipArm = 0.6;
    this.onKey = () => this.skip();
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('pointerdown', this.onKey);
  }

  // Jump to the reveal: the episode starts now and the tape opens onto it.
  skip() {
    if (!this.active || this.t < this.skipArm || this.t >= T.reveal) return;
    this.start();
    this.t = T.reveal - 0.3;
  }

  start() {
    if (this.started) return;
    this.started = true;
    // the HUD (objective, prompts) stays hidden until the tape opens onto the game
    this.game.hud.root.classList.add('taping');
    this.done?.();
  }

  end() {
    this.active = false;
    this.game.tapeBusy = false;
    this.game.hud.root.classList.remove('taping');
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pointerdown', this.onKey);
    const post = this.game.renderer.post;
    post.uTape.value = 0; post.uTrack.value = 0; post.uBlue.value = 0;
    post.uTapeBlack.value = 0; post.uCard.value = 0; post.tCard.value = null;
  }

  // ---- the cards ---------------------------------------------------------------
  draw(which) {
    if (this.drawn === which) return;
    this.drawn = which;
    const { ctx } = this, W = this.canvas.width, H = this.canvas.height, ep = this.ep;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ecebe4';
    ctx.shadowColor = 'rgba(236,235,228,0.55)';
    ctx.shadowBlur = H * 0.006;
    const text = (s, x, y, size, font, align = 'center', spacing = 0.08) => {
      ctx.font = `${Math.round(size)}px ${font}`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${(size * spacing).toFixed(1)}px`;
      ctx.fillText(s, x, y);
    };
    if (which === 'osd') {
      text('PLAY ▶', W * 0.07, H * 0.1, H * 0.07, OSD, 'left');
      text('SP', W * 0.93, H * 0.1, H * 0.07, OSD, 'right');
    } else if (which === 'show') {
      text('WREN HOLLOW', W / 2, H * 0.47, H * 0.085, SERIF, 'center', 0.12);
      text(`EPISODE ${ep.number}`, W / 2, H * 0.575, H * 0.062, OSD, 'center', 0.2);
    } else if (which === 'title') {
      text(ep.title, W / 2, H * 0.5, H * 0.11, SERIF, 'center', 0.05);
    } else if (which === 'account') {
      text('AN ACCOUNT BY', W / 2, H * 0.45, H * 0.042, OSD, 'center', 0.3);
      text(ep.narrator, W / 2, H * 0.54, H * 0.075, SERIF, 'center', 0.06);
    } else if (which === 'stamp') {
      // the camcorder's own date stamp, where the in-game one sits (HUD .vhs-stamp)
      const d = ep.cards || {};
      const [hm, ampm] = String(d.time || '').split(' ');
      const day = String(d.date || '').toUpperCase().replace(' ', '.');
      text(`${ampm || ''} ${hm || ''}`.trim(), W * 0.06, H * 0.8, H * 0.075, OSD, 'left', 0.06);
      text(`${day} ${d.year || ''}`.trim(), W * 0.06, H * 0.88, H * 0.075, OSD, 'left', 0.06);
    }
    this.tex.needsUpdate = true;
  }

  // ---- per frame ------------------------------------------------------------------
  update(dt) {
    if (!this.active) return;
    // Wall-clock time: the game's frame clock is capped (1/20 s a frame), so on a
    // slow machine the tape would play in slow motion; a pause doesn't stop it either.
    const now = performance.now();
    const step = this.last ? Math.min((now - this.last) / 1000, 0.25) : 0;
    this.last = now;
    const t = (this.t += step), post = this.game.renderer.post;
    // which card is up, and its fade
    let card = null, a = 0;
    for (const c of CARDS) {
      if (t >= c.from && t < c.to) { card = c.id; a = ramp(t, c.from, c.from + 0.22) * (1 - ramp(t, c.to - 0.28, c.to)); break; }
    }
    if (card) this.draw(card);
    if (card === 'osd') a *= t % 1.1 < 0.8 || t < 1.0 ? 1 : 0.85;   // the OSD flickers like a real one
    post.uCard.value = a;

    // the tape look: in, held, then out as the episode settles in
    post.uTape.value = ramp(t, 0, 0.35) * (1 - ramp(t, T.reveal + 1.6, T.reveal + 4.6));
    // tracking: in as the tape goes in, at the blue-to-black switch, at every card, at the reveal
    let tr = pulse(t, 0.0, 0.7) * 0.9 + pulse(t, 1.55, 1.95);
    for (const c of CARDS) if (c.id !== 'osd') tr = Math.max(tr, 0.45 * pulse(t, c.from - 0.12, c.from + 0.22));
    tr = Math.max(tr, 0.8 * pulse(t, T.reveal - 0.1, T.reveal + 0.6), 0.35 * pulse(t, T.reveal + 3.2, T.reveal + 3.9));
    post.uTrack.value = tr;
    post.uBlue.value = ramp(t, 0.45, 0.6) * (1 - ramp(t, 1.62, 1.75));
    post.uTapeBlack.value = ramp(t, 1.6, 1.7) * (1 - ramp(t, T.reveal, T.reveal + 1.6));

    if (t >= T.begin) this.start();
    if (t >= T.reveal + 1.4) { this.game.hud.root.classList.remove('taping'); this.game.tapeBusy = false; }
    if (t >= T.reveal + 4.8) this.end();
  }
}

// When the cards play (seconds). The world is set up behind blank tape at
// T.begin and revealed at T.reveal.
const CARDS = [
  { id: 'osd', from: 0.45, to: 1.68 },
  { id: 'show', from: 2.1, to: 4.4 },
  { id: 'title', from: 4.7, to: 7.0 },
  { id: 'account', from: 7.3, to: 9.6 },
  { id: 'stamp', from: 9.9, to: 13.9 },
];
const T = { begin: 9.9, reveal: 12.3 };
