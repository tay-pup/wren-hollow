import * as THREE from 'three';
import { settingsPanel, achievementsPanel } from './Panels.js';

const INTRO = [
  'Wren Hollow, Oregon.',
  'December 19, 1996.',
  'The storm came down off the mountain at dusk.',
];

// Title: a slow camera drifting down Alder Street in the fog behind the logo.
// "Press any key", then the menu; New Game plays a short text intro.
export class TitleScreen {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.mode = 'press';
    this.root = document.createElement('div');
    this.root.className = 'screen dim hidden';
    game.uiRoot.append(this.root);
    this.intro = document.createElement('div');
    this.intro.className = 'intro';
    game.uiRoot.append(this.intro);
    game.addSystem({ update: (dt) => this.update(dt) }, 5, ['title']);
    game.bus.on('game:title', () => this.show());
    this.yaw = Math.PI;
  }

  show() {
    const g = this.game;
    this.root.classList.remove('hidden');
    this.render();
    g.hud.fade(1, 0);
    g.hud.fade(0, 2.5);
    g.entities.clear();
    g.tools.reset();
    g.renderer.atmosphere.snap(g.world.titleAtmosphere || g.world.defaultAtmosphere);
    g.audio.setLoop('music', 'music.title', { fade: 3 });
    g.audio.setLoop('amb', 'amb.night_town', { fade: 3 });
  }

  hide() {
    this.root.classList.add('hidden');
  }

  render() {
    const g = this.game;
    this.root.replaceChildren();
    const logo = document.createElement('h1');
    logo.className = 'title-logo';
    logo.innerHTML = 'Wren<br>Hollow';
    const tag = document.createElement('div');
    tag.className = 'title-tag';
    tag.textContent = 'Keep the lights on';
    this.root.append(logo, tag);
    if (this.mode === 'press') {
      const p = document.createElement('div');
      p.className = 'press';
      p.textContent = 'Press any key';
      this.root.append(p);
    } else {
      const menu = document.createElement('div');
      menu.className = 'menu interactive';
      const add = (label, fn, disabled = false) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.disabled = disabled;
        b.addEventListener('click', () => { g.audio.play('ui.select'); fn(); });
        menu.append(b);
      };
      if (g.canContinue()) add('Continue', () => this.begin(false));
      add('New Game', () => this.begin(true));
      add('Settings', () => this.panel(settingsPanel(g, () => this.back())));
      add('Achievements', () => this.panel(achievementsPanel(g, () => this.back())));
      this.root.append(menu);
    }
    const foot = document.createElement('div');
    foot.className = 'footnote';
    foot.textContent = 'v0.1 · foundation build · WASD move · Shift sprint · C crouch · E use · F flashlight · Esc pause';
    this.root.append(foot);
  }

  panel(el) {
    this.root.replaceChildren(el);
  }

  back() {
    this.render();
  }

  begin(fresh) {
    const g = this.game;
    this.mode = 'busy';
    this.hide();
    g.audio.setLoop('music', null, { fade: 2.5 });
    if (!fresh) {
      g.hud.fade(1, 0.6);
      setTimeout(() => { g.continueGame(); g.hud.fade(0, 2); }, 700);
      return;
    }
    this.intro.replaceChildren();
    this.intro.classList.add('on');
    const ps = INTRO.map((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      this.intro.append(p);
      return p;
    });
    ps.forEach((p, i) => setTimeout(() => p.classList.add('on'), 900 + i * 1900));
    const total = 900 + INTRO.length * 1900 + 1400;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', finish);
      window.removeEventListener('pointerdown', finish);
      g.hud.fade(1, 0);
      g.newGame();
      this.intro.classList.remove('on');
      g.hud.fade(0, 3);
    };
    setTimeout(() => {
      window.addEventListener('keydown', finish);
      window.addEventListener('pointerdown', finish);
    }, 400);
    setTimeout(finish, total);
  }

  update(dt) {
    const g = this.game;
    this.t += dt;
    if (this.mode === 'press' && g.input.anyPressed) {
      this.mode = 'menu';
      this.render();
    }
    if (this.mode === 'busy' && g.state === 'title' && this.root.classList.contains('hidden') && !this.intro.classList.contains('on')) {
      this.mode = 'menu';
    }
    // Attract camera: drift north up Alder Street, slowly looking around.
    const cam = g.camera;
    const z = -150 + ((this.t * 1.1) % 120);
    const x = -1.2 + Math.sin(this.t * 0.07) * 1.5;
    const y = g.world.heightAt(x, z) + 1.75;
    cam.position.set(x, y, z);
    const yaw = Math.PI + Math.sin(this.t * 0.05) * 0.45 - 0.15;
    cam.quaternion.setFromEuler(new THREE.Euler(0.04 + Math.sin(this.t * 0.11) * 0.03, yaw, 0, 'YXZ'));
    cam.updateMatrixWorld();
    g.player.position.set(x, y - 1.75, z);
    g.player.eyePos.copy(cam.position);
    g.player.lookDir.set(0, 0, -1).applyQuaternion(cam.quaternion);
  }
}
