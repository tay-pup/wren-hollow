import { settingsPanel, achievementsPanel } from './Panels.js';

export class PauseMenu {
  constructor(game) {
    this.game = game;
    this.root = document.createElement('div');
    this.root.className = 'screen dim hidden';
    game.uiRoot.append(this.root);
    game.bus.on('game:pause', () => this.show());
    game.bus.on('game:resume', () => this.hide());
    game.bus.on('game:title', () => this.hide());
  }

  show() {
    this.root.classList.remove('hidden');
    this.menu();
  }

  hide() {
    this.root.classList.add('hidden');
  }

  menu() {
    const g = this.game;
    this.root.replaceChildren();
    const h = document.createElement('h1');
    h.className = 'title-logo';
    h.style.fontSize = 'clamp(36px, 5vw, 72px)';
    h.textContent = 'Paused';
    const objective = document.createElement('div');
    objective.className = 'title-tag';
    objective.textContent = g.quests.currentObjective() || '';
    const menu = document.createElement('div');
    menu.className = 'menu interactive';
    const add = (label, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', () => { g.audio.play('ui.select'); fn(); });
      menu.append(b);
    };
    add('Resume', () => g.resume());
    add('Settings', () => { this.root.replaceChildren(settingsPanel(g, () => this.menu())); });
    add('Achievements', () => { this.root.replaceChildren(achievementsPanel(g, () => this.menu())); });
    add('Quit to Title', () => g.quitToTitle());
    this.root.append(h, objective, menu);
  }
}
