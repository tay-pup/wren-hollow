// Subtitle-style dialogue. Lines are strings or { s: speaker, t: text, v: voiceId, d: seconds }.
// Lines auto-advance (reading speed) and E / click skips ahead. The HUD
// renders whatever this emits on 'subtitle'.
export class Dialogue {
  constructor(game) {
    this.game = game;
    this.queue = [];
    this.current = null;
    this.timer = 0;
    this.onDone = null;
    this.voice = null;
  }

  get busy() { return !!this.current; }

  play(lines, { speaker = null, onDone = null, interrupt = true } = {}) {
    if (this.current && !interrupt) {
      this.queue.push(...lines.map((l) => this.norm(l, speaker)));
      return;
    }
    this.finishCurrent(false);
    this.queue = lines.map((l) => this.norm(l, speaker));
    this.onDone = onDone;
    this.next();
  }

  // One-off line that doesn't interrupt (radio chatter, barks).
  say(text, speaker = null, seconds) {
    this.play([{ s: speaker, t: text, d: seconds }], { interrupt: false });
  }

  norm(l, speaker) {
    return typeof l === 'string' ? { s: speaker, t: l } : { s: l.s ?? speaker, t: l.t, v: l.v, d: l.d };
  }

  next() {
    this.voice?.stop?.(0.1);
    this.voice = null;
    this.current = this.queue.shift() || null;
    if (!this.current) {
      this.game.bus.emit('subtitle', null);
      const cb = this.onDone;
      this.onDone = null;
      cb?.();
      return;
    }
    const c = this.current;
    this.age = 0;
    this.timer = c.d ?? Math.max(2.2, 1.0 + c.t.length * 0.055);
    if (c.v) this.game.audio.play(c.v, { bus: 'voice' }).then((h) => { this.voice = h; });
    this.game.bus.emit('subtitle', { speaker: c.s, text: c.t });
  }

  finishCurrent(callDone) {
    if (!this.current) return;
    this.queue = [];
    this.current = null;
    this.game.bus.emit('subtitle', null);
    if (callDone) { const cb = this.onDone; this.onDone = null; cb?.(); } else this.onDone = null;
  }

  update(dt) {
    if (!this.current) return;
    this.timer -= dt;
    this.age += dt;
    const input = this.game.input;
    // The key that started a conversation must not also skip its first line.
    const skip = this.age > 0.35 && (input.pressed('interact') || input.pressed('primary'));
    if (this.timer <= 0 || skip) this.next();
  }
}
