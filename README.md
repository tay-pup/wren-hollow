# Wren Hollow — *Keep the lights on*

A first-person story horror game for the browser. A small mountain town, one
night in December 1996, a blackout, and something that only moves in the dark.
Everything you see is modeled in code: terrain, houses, lamps, trees, people,
the creature, the flashlight in your hand. No build step, no dependencies
beyond the vendored three.js.

- **Roadmap:** [ROADMAP.md](ROADMAP.md) — phases, performance budget, milestones
- **Story bible:** [docs/STORY.md](docs/STORY.md) — chapters, cast, creatures, achievements
- **Sound library:** [assets/audio/README.md](assets/audio/README.md) — what to record or license, and where it goes

## Run it

```
node serve.mjs
```

Then open http://localhost:5180/. Any static file server works; `serve.mjs` is
just a zero-dependency one. Opening `index.html` from disk does not work
(browsers block ES modules on `file://`).

Controls: WASD move · Shift sprint · C crouch · Space jump · E use / talk ·
F flashlight · 1–4 or wheel switch tools · Esc pause · F3 performance overlay.

**About 240 fps:** the browser caps the frame rate at your monitor's refresh
rate, so 240 fps needs a 240 Hz display. The renderer is built to leave that
headroom (budget in the roadmap; `F3` shows frame time, draw calls, triangles).
Settings → *Render scale* and *Lights per pixel* trade quality for speed.

## How it's put together

```
src/
  core/        Game loop, EventBus, Registry, Input, Settings, SaveSystem
  render/      Renderer (5-pass pipeline), LightManager, WorldMaterial,
               Atmosphere profiles, GeometryBuilder, LampFX, shaders/
  world/       World, Terrain, Colliders, Zones, Weather, Vegetation,
               builders/ (house, utility poles, props, trees), regions/ (alder, forest)
  characters/  HumanoidRig (procedural skinned skeleton), Animator
  entities/    Entity, EntityManager, Player, NPC, Interactable, LeaningMan
  tools/       Tool, ToolBelt, Flashlight
  story/       QuestSystem, Dialogue, Achievements, Director (fear / pacing)
  audio/       AudioManager (WebAudio, HRTF, lazy-loaded library)
  ui/          HUD, TitleScreen, PauseMenu, Panels, DebugOverlay, styles.css
  content/     Everything game-specific, loaded from content/manifest.js
```

Engine code never names specific content. Content files register things in the
registry and talk through events, so adding to the game is adding files.

### Add a tool

1. Write the class in `src/tools/`, extending `Tool` (see `Flashlight.js`):
   build `this.model` with a `GeometryBuilder`, override `onPrimary`, `tick`, `passive`.
2. Register it in a content file:
   ```js
   export function register(game) {
     game.registry.register('tool', 'flare', { name: 'Road Flare', create: (g) => new Flare(g) });
   }
   ```
3. Add the file to `src/content/manifest.js`. Give it to the player from a quest
   step: `g.tools.give('flare')`.

### Add an entity or NPC

Register a `spawn`; `create(game)` returns an `Entity` (or an array). For a townsperson:

```js
game.registry.register('spawn', 'rosa', {
  create: (g) => new NPC(g, { id: 'rosa', name: 'Rosa', position, yaw, lines: ['...'] }),
});
```

New creatures extend `Entity` and get `update(dt)`; `LeaningMan.js` shows
perception (watched / lit / beamed), modes and the bus events the Director and
sound layer listen for.

### Add a quest

A quest is data: ordered steps with an objective, a `start` to set things up,
and a finish condition (`on` a bus event, or a polled `check`). `replay` restores
lasting effects when a save is loaded mid-chapter. See
`src/content/quests/prologue.js` and the schema at the top of `src/story/QuestSystem.js`.

### Add a sound

Put the file in `assets/audio/`, list it under an id in `manifest.json`, and map
an event to it in `src/content/sound_events.js`. Missing files are skipped
silently, so the game always runs.

### Add a look

Atmosphere profiles (fog, sky, grade, weather) live in `src/content/atmospheres.js`.
Zones switch between them and the renderer blends over a few seconds.

## Status

Foundation build: Alder Street, the forest and mountains, the full Prologue
(roughly 10–15 minutes), the Leaning Man, the flashlight, 20 achievements (12 live).
The rest of the story is planned chapter by chapter in the roadmap.
