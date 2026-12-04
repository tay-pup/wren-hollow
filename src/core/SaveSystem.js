// Versioned save slots in localStorage. Systems contribute through
// game.saveGame()/loadGame(); this class only handles storage.
const PREFIX = 'wrenhollow.save.';
const VERSION = 1;

export class SaveSystem {
  constructor(slot = 'slot1') { this.slot = slot; }

  key() { return PREFIX + this.slot; }

  has() {
    try { return !!localStorage.getItem(this.key()); } catch { return false; }
  }

  read() {
    try {
      const raw = localStorage.getItem(this.key());
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data.version === VERSION ? data : null;
    } catch {
      return null;
    }
  }

  write(payload) {
    try {
      localStorage.setItem(this.key(), JSON.stringify({ version: VERSION, savedAt: Date.now(), ...payload }));
      return true;
    } catch {
      return false;
    }
  }

  clear() {
    try { localStorage.removeItem(this.key()); } catch { /* ignore */ }
  }
}
