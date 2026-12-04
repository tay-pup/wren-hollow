// Minimal HUD: one objective line top-right, an interact prompt, subtitles,
// toasts, chapter cards, a stamina hairline, the VHS stamp and screen fades.
export class HUD {
  constructor(game) {
    this.game = game;
    this.root = this.el('hud hidden', game.uiRoot);
    this.objective = this.el('objective', this.root);
    this.dot = this.el('dot', this.root);
    this.prompt = this.el('prompt', this.root);
    this.subtitle = this.el('subtitle', this.root);
    this.toastEl = this.el('toast', this.root);
    this.stamina = this.el('stamina', this.root);
    this.staminaBar = this.el('', this.stamina, 'i');
    this.chapterEl = this.el('chapter', game.uiRoot);
    this.vhs = this.el('vhs-stamp', this.root);
    this.lockHint = this.el('lock-hint', this.root);
    this.lockHint.textContent = 'Click to continue';
    this.fadeValue = 0;
    this.fadeTarget = 0;
    this.fadeRate = 1;
    this.toasts = [];
    this.toastTimer = 0;
    this.lastPrompt = '';
    this.objectiveText = '';

    const bus = game.bus;
    bus.on('objective', () => this.setObjective(game.quests.currentObjective()));
    bus.on('subtitle', (s) => this.setSubtitle(s));
    bus.on('achievement', (a) => { this.toast('Achievement', a.title, a.desc); game.audio.play('ui.achievement'); });
    bus.on('tool:given', (t) => { if (game.state === 'playing') this.toast('New tool', t.name, t.id === 'flashlight' ? 'F to toggle' : ''); });
    bus.on('state', ({ to }) => this.root.classList.toggle('hidden', to === 'title'));
  }

  el(cls, parent, tag = 'div') {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    parent.append(e);
    return e;
  }

  setObjective(text) {
    text = text || '';
    if (text === this.objectiveText) return;
    this.objectiveText = text;
    this.objective.classList.add('swap');
    setTimeout(() => {
      this.objective.textContent = text;
      this.objective.classList.remove('swap');
      if (text) this.game.audio.play('ui.objective');
    }, 700);
  }

  setSubtitle(s) {
    if (!s || !this.game.settings.get('subtitles')) { this.subtitle.classList.remove('on'); return; }
    this.subtitle.replaceChildren();
    if (s.speaker) this.el('who', this.subtitle, 'span').textContent = s.speaker;
    this.subtitle.append(document.createTextNode(s.text));
    this.subtitle.classList.add('on');
  }

  toast(kind, title, desc = '') {
    this.toasts.push({ kind, title, desc });
  }

  chapter(small, title, seconds = 5) {
    this.chapterEl.replaceChildren();
    this.el('', this.chapterEl, 'small').textContent = small;
    this.el('', this.chapterEl, 'h2').textContent = title;
    this.chapterEl.classList.add('on');
    clearTimeout(this.chapterTimeout);
    this.chapterTimeout = setTimeout(() => this.chapterEl.classList.remove('on'), seconds * 1000);
  }

  fade(to, seconds = 1) {
    this.fadeTarget = to;
    this.fadeRate = Math.abs(to - this.fadeValue) / Math.max(seconds, 0.01);
  }

  clock() {
    const mins = 21 * 60 + 40 + Math.floor(this.game.stats.playTime / 60 * 4);
    const h24 = Math.floor(mins / 60) % 24, m = mins % 60;
    const h12 = ((h24 + 11) % 12) + 1;
    return `${h24 < 12 ? 'AM' : 'PM'} ${String(h12).padStart(2, ' ')}:${String(m).padStart(2, '0')}\n19 Dec. 1996`;
  }

  update(dt) {
    const g = this.game;
    if (this.fadeValue !== this.fadeTarget) {
      const step = this.fadeRate * Math.max(dt, g.realDt || 0);
      this.fadeValue = this.fadeValue < this.fadeTarget ? Math.min(this.fadeTarget, this.fadeValue + step) : Math.max(this.fadeTarget, this.fadeValue - step);
      g.renderer.post.uFade.value = this.fadeValue;
    }

    const focus = g.state === 'playing' ? g.player.focus : null;
    const text = focus ? focus.interact.prompt : '';
    if (text !== this.lastPrompt) {
      this.lastPrompt = text;
      if (text) {
        this.prompt.replaceChildren();
        this.el('', this.prompt, 'kbd').textContent = 'E';
        this.prompt.append(document.createTextNode(text));
      }
      this.prompt.classList.toggle('on', !!text);
    }

    this.lockHint.classList.toggle('on', g.state === 'playing' && !g.input.locked && this.fadeValue < 0.5);

    const st = g.player.stamina;
    this.stamina.classList.toggle('on', g.state === 'playing' && st < 0.98);
    this.staminaBar.style.transform = `scaleX(${st.toFixed(3)})`;

    const vhsOn = g.settings.get('style') === 'vhs' && g.state !== 'title';
    this.vhs.classList.toggle('on', vhsOn);
    if (vhsOn && g.frame % 30 === 0) this.vhs.textContent = this.clock();

    this.toastTimer -= g.realDt || dt;
    if (this.toastTimer <= 0) {
      if (this.toastEl.classList.contains('on')) { this.toastEl.classList.remove('on'); this.toastTimer = 0.6; }
      else if (this.toasts.length) {
        const t = this.toasts.shift();
        this.toastEl.replaceChildren();
        this.el('', this.toastEl, 'small').textContent = t.kind;
        this.el('', this.toastEl, 'b').textContent = t.title;
        if (t.desc) this.el('', this.toastEl, 'span').textContent = t.desc;
        this.toastEl.classList.add('on');
        this.toastTimer = 4.5;
      }
    }
  }
}
