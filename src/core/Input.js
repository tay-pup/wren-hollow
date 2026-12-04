// Action-based input. Gameplay asks for actions ("sprint"), never raw keys,
// so bindings can be changed without touching gameplay code.
export const DEFAULT_BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft'],
  jump: ['Space'],
  interact: ['KeyE'],
  flashlight: ['KeyF'],
  primary: ['Mouse0'],
  secondary: ['Mouse2'],
  tool1: ['Digit1'],
  tool2: ['Digit2'],
  tool3: ['Digit3'],
  tool4: ['Digit4'],
  pause: ['Escape', 'KeyP'],
  debug: ['F3', 'Backquote'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.bindings = structuredClone(DEFAULT_BINDINGS);
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.locked = false;
    this.anyPressed = false;
    this.lockListeners = new Set();
    this.boundCodes = new Set(Object.values(this.bindings).flat());

    window.addEventListener('keydown', (e) => {
      if (this.boundCodes.has(e.code) && (this.locked || e.code === 'F3')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressedKeys.add(e.code);
      this.anyPressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousedown', (e) => {
      const code = 'Mouse' + e.button;
      this.keys.add(code);
      this.pressedKeys.add(code);
      this.anyPressed = true;
    });
    window.addEventListener('mouseup', (e) => this.keys.delete('Mouse' + e.button));
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    window.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      for (const fn of this.lockListeners) fn(this.locked);
    });
  }

  down(action) {
    const codes = this.bindings[action];
    if (codes) for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  pressed(action) {
    const codes = this.bindings[action];
    if (codes) for (const c of codes) if (this.pressedKeys.has(c)) return true;
    return false;
  }

  axis(neg, pos) {
    return (this.down(pos) ? 1 : 0) - (this.down(neg) ? 1 : 0);
  }

  async lock() {
    if (this.locked) return;
    try {
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try { await this.canvas.requestPointerLock(); } catch { /* user must click again */ }
    }
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  onLockChange(fn) {
    this.lockListeners.add(fn);
    return () => this.lockListeners.delete(fn);
  }

  endFrame() {
    this.pressedKeys.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.anyPressed = false;
  }
}
