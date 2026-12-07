import { EventBus } from './EventBus.js';
import { Registry } from './Registry.js';
import { Settings } from './Settings.js';
import { Input } from './Input.js';
import { SaveSystem } from './SaveSystem.js';
import { Renderer } from '../render/Renderer.js';
import { World } from '../world/World.js';
import { EntityManager } from '../entities/EntityManager.js';
import { Player } from '../entities/Player.js';
import { ToolBelt } from '../tools/ToolBelt.js';
import { AudioManager } from '../audio/AudioManager.js';
import { QuestSystem } from '../story/QuestSystem.js';
import { Dialogue } from '../story/Dialogue.js';
import { Achievements } from '../story/Achievements.js';
import { Director } from '../story/Director.js';
import { Wilderness } from '../story/Wilderness.js';
import { HUD } from '../ui/HUD.js';
import { DebugOverlay } from '../ui/DebugOverlay.js';
import { DevMode } from '../ui/DevMode.js';

const ALL = ['title', 'playing', 'paused', 'cutscene'];
const AUTOSAVE_SECONDS = 60;

// The Game owns every subsystem and runs the frame loop.
// States: title -> playing <-> paused, playing <-> cutscene.
export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.bus = new EventBus();
    this.registry = new Registry();
    this.settings = new Settings();
    this.input = new Input(canvas);
    this.save = new SaveSystem();
    this.state = 'boot';
    this.systems = [];
    this.time = 0;          // game time (stops while paused)
    this.frame = 0;
    this.timeScale = 1;
    this.lastNow = 0;
    this.autosaveTimer = 0;
    this.flags = new Set(); // story flags, saved
    this.stats = { distance: 0, sprintTime: 0, playTime: 0, caught: 0 };
  }

  // progress: core/LoadProgress.js (optional; the loading screen follows it)
  async init(progress = null) {
    this.renderer = new Renderer(this);
    this.scene = this.renderer.scene;
    this.camera = this.renderer.camera;
    this.lights = this.renderer.lights;

    this.world = new World(this);
    await this.world.load(progress);
    await this.world.build(progress);

    this.entities = new EntityManager(this);
    this.player = new Player(this);
    this.tools = new ToolBelt(this);
    this.audio = new AudioManager(this);
    await progress?.stage('audio');
    await this.audio.init();
    this.dialogue = new Dialogue(this);
    this.quests = new QuestSystem(this);
    this.achievements = new Achievements(this);
    this.director = new Director(this);
    this.wilderness = new Wilderness(this);
    this.hud = new HUD(this);
    this.debug = new DebugOverlay(this);
    this.devMode = new DevMode(this);       // F8 + code: flight, time, weather, map (ui/DevMode.js)

    this.addSystem(this.devMode, 5, ALL);
    this.addSystem(this.player, 10, ['playing']);
    this.addSystem(this.tools, 20, ['playing']);
    this.addSystem(this.entities, 30, ['title', 'playing', 'cutscene']);
    this.addSystem(this.world, 40, ['title', 'playing', 'cutscene']);
    this.addSystem(this.director, 50, ['playing']);
    this.addSystem(this.wilderness, 55, ['playing']);
    this.addSystem(this.quests, 60, ['playing', 'cutscene']);
    this.addSystem(this.achievements, 65, ['playing']);
    this.addSystem(this.dialogue, 70, ['playing', 'cutscene']);
    this.addSystem(this.audio, 80, ALL);
    this.addSystem(this.hud, 90, ALL);
    this.addSystem(this.debug, 95, ALL);

    // Pointer lock needs a user gesture; if starting the game couldn't grab it,
    // the next click on the scene does.
    window.addEventListener('pointerdown', (e) => {
      if (this.state === 'playing' && !this.input.locked && !e.target.closest?.('.interactive, button')) this.input.lock();
    });
    this.input.onLockChange((locked) => {
      if (!locked && this.state === 'playing' && !this.tapeBusy && !this.devHoldLock) this.pause();
    });
    // Save after the next step has been entered (advance() is synchronous).
    this.bus.on('quest:step', () => queueMicrotask(() => this.saveGame()));
  }

  addSystem(sys, order = 0, states = ALL) {
    this.systems.push({ sys, order, states: new Set(states) });
    this.systems.sort((a, b) => a.order - b.order);
  }

  setState(next) {
    const prev = this.state;
    if (prev === next) return;
    this.state = next;
    this.bus.emit('state', { from: prev, to: next });
  }

  start() {
    this.setState('title');
    requestAnimationFrame(this.tick);
  }

  tick = (now) => {
    requestAnimationFrame(this.tick);
    const dt = this.lastNow ? Math.min((now - this.lastNow) / 1000, 1 / 20) : 1 / 60;
    this.lastNow = now;
    this.realDt = dt;

    // (not while the opening tape plays: Esc skips the tape there, ui/TapeSequence.js)
    if (this.state === 'playing' && this.input.pressed('pause') && !this.tapeBusy) this.pause();

    const gdt = this.state === 'paused' ? 0 : dt * this.timeScale;
    this.time += gdt;
    this.frame++;
    if (this.state === 'playing') {
      this.stats.playTime += gdt;
      this.autosaveTimer += gdt;
      if (this.autosaveTimer > AUTOSAVE_SECONDS) this.saveGame();
    }

    for (const s of this.systems) {
      if (s.states.has(this.state)) s.sys.update(gdt, this);
    }
    this.renderer.render(dt);
    this.input.endFrame();
  };

  // ---- flow -------------------------------------------------------------
  newGame() {
    this.flags.clear();
    this.stats = { distance: 0, sprintTime: 0, playTime: 0, caught: 0 };
    this.entities.populate();
    this.player.spawn(this.world.spawnPoint, this.world.spawnYaw);
    this.tools.reset();
    this.quests.reset();
    this.setState('playing');
    this.bus.emit('game:new');
    this.input.lock();
  }

  canContinue() { return this.save.has(); }

  continueGame() {
    const data = this.save.read();
    if (!data) return this.newGame();
    this.flags = new Set(data.flags || []);
    this.stats = { ...this.stats, ...(data.stats || {}) };
    this.entities.populate();
    this.player.restore(data.player);
    this.tools.restore(data.tools);
    this.quests.restore(data.quests);
    this.setState('playing');
    this.bus.emit('game:continue', data);
    this.input.lock();
  }

  saveGame() {
    this.autosaveTimer = 0;
    if (this.state === 'title') return;
    this.save.write({
      flags: [...this.flags],
      stats: this.stats,
      player: this.player.serialize(),
      tools: this.tools.serialize(),
      quests: this.quests.serialize(),
    });
  }

  pause() {
    if (this.state !== 'playing') return;
    this.setState('paused');
    this.input.unlock();
    this.bus.emit('game:pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.setState('playing');
    this.input.lock();
    this.bus.emit('game:resume');
  }

  quitToTitle() {
    this.saveGame();
    this.input.unlock();
    this.setState('title');
    this.bus.emit('game:title');
  }

  setFlag(name) {
    if (this.flags.has(name)) return;
    this.flags.add(name);
    this.bus.emit('flag', name);
  }
}
