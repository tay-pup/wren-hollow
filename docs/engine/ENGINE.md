# WREN HOLLOW — Development Roadmap

> *Keep the lights on.*
> A first-person, open-world story horror game for the browser. Fog, sodium lamps, small-town streets at night, and something tall that only moves in the dark.
> Story: [docs/story/BIBLE.md](../story/BIBLE.md) · Sound: [docs/audio/SOUND.md](../audio/SOUND.md) · Production plan: [ROADMAP.md](../../ROADMAP.md) · **Graphics v2: §6**

---

## 0. Pillars

| Pillar | What it means in practice |
|---|---|
| **Light is safety** | Every system ties back to light: lamps, porch lights, the flashlight, the truck's floodlights, the power grid. The creatures live in the dark. |
| **Quiet, lived-in places** | Trash cans, mailboxes, power lines, lit windows. Horror comes from ordinary places going wrong. |
| **Silhouette first** | Creatures and people read by shape against fog. Detail is spent on lighting, not textures. |
| **No UI clutter** | One objective line top-right, subtitles, a small prompt. Everything else is diegetic (paper map, radio, truck dashboard). |
| **Everything is code** | Geometry, rigs, animation, shaders and materials are all procedural JS. Only **sound** is real recorded audio. |
| **Built to grow** | Add a file, register it, list it in the content manifest. No engine edits needed for new tools, entities, quests or regions. |

---

## 1. Performance budget (target: 240 fps = 4.16 ms/frame)

Browsers cap `requestAnimationFrame` to the monitor's refresh rate, so 240 fps needs a 240 Hz display. On 60/144 Hz screens the game runs at refresh rate with lots of headroom.

| Budget | Target | How |
|---|---|---|
| CPU (JS) per frame | < 1.2 ms | No per-frame allocations, fixed pools, spatial hashes, systems sorted once |
| GPU per frame @1080p | < 2.8 ms | Deferred atmosphere pass (fog computed once per pixel), merged static geometry, cell-culled instancing |
| Draw calls | < 120 | Static world merged per 96 m cell into one material, trees instanced per cell |
| Lights | 16 analytic + unlimited fake | Nearest-16 lamps shaded and scattered per pixel; all lamps get cone + halo FX |
| Triangles | < 1.5 M visible | Fog-distance culling of cells (fog hides everything past ~220 m) |
| Memory | < 400 MB | Shared geometry per variant, one shader program for the whole static world |

Quality presets scale: render scale (0.5–1.0), light count (8/16/24), bloom mips, weather particle count, shadow atlas (Phase 1).

---

## 2. Architecture

```
wren-hollow/
  index.html              import map + canvas + UI root
  vendor/three/           three.js r170 (vendored, no build step needed)
  assets/audio/           your sound library + manifest.json
  src/
    main.js               boot: create Game, load content, show title
    core/                 Game loop, EventBus, Registry, Input, Settings, Save, RNG/noise
    render/               Renderer, post pipeline, world material, lights, lamp FX, GeometryBuilder, shaders/
    world/                Terrain, World layout, Colliders, Zones, Weather, builders/ (house, lamp, trees, props)
    characters/           HumanoidRig (procedural skeleton + skinned mesh), Animator (procedural gait/poses)
    entities/             Entity base, EntityManager, Player, NPC, LeaningMan, Interactable
    tools/                Tool base, ToolBelt, Flashlight (… Camcorder, Map, Radio, Flares)
    audio/                AudioManager (WebAudio, HRTF 3D, buses, reverb, manifest loading)
    story/                QuestSystem, Dialogue, Achievements, Director (tension pacing)
    ui/                   HUD, TitleScreen, DebugOverlay, styles.css
    content/              manifest.js + data: quests/, npcs/, achievements.js, atmospheres.js
```

**Extension contract** — every content file exports `register(game)`:

```js
// src/content/tools/road_flare.js
export function register(game) {
  game.registry.register('tool', 'road_flare', { name: 'Road Flare', create: (game) => new RoadFlare(game) });
}
```
…then add one line to `src/content/manifest.js`. Registry kinds: `tool`, `entity`, `npc`, `quest`, `achievement`, `atmosphere`, `zone`.

**Render pipeline**
1. **Opaque pass** → HDR target (half-float color + float depth). One `WorldMaterial` program shades everything: vertex-color albedo, procedural surface patterns (grass, asphalt, siding, shingles, bark, snow), moon + hemisphere ambient, nearest-16 spot lamps, flashlight with cookie, emissive windows, optional PS1 vertex snapping. Skinned and instanced meshes use the same program.
2. **Atmosphere pass** (fullscreen) → reconstructs world position from depth, applies analytic exponential height fog, analytic point-light in-scattering (closed-form `atan` integral for every nearby lamp), ray-marched flashlight beam, procedural night sky (gradient, stars, moon, drifting cloud). Copies depth for the next pass.
3. **FX pass** → additive volumetric light cones, lamp halos, rain/snow (depth-tested against the opaque scene).
4. **Bloom** → 13-tap downsample chain + tent upsample (5 mips).
5. **Composite** → exposure, filmic tonemap, split-tone grade (blue/violet shadows, amber highlights), vignette, chromatic fringe, film grain, ordered dither, and style modes: `clean`, `retro` (low-res nearest + palette), `vhs` (tracking noise, chroma bleed, timestamp).

---

## 3. Phases

Status: ✅ done in this build · 🔶 started / basic version · ⬜ planned

### Phase 0 — Foundation (this build)
- ✅ Game loop, event bus, content registry, dynamic content loader
- ✅ Input with rebindable actions, pointer lock
- ✅ Settings (persisted), save system (localStorage, versioned)
- ✅ Custom renderer: deferred atmosphere, analytic in-scatter, sky, bloom, grade, grain, dither, 3 style modes
- ✅ World material with procedural surfaces and 16 clustered lamps + flashlight
- ✅ Volumetric lamp cones and halos (all lamps, one draw call each)
- ✅ Terrain (heightfield, roads carved in, mountains), chunked and culled
- ✅ Alder Street neighborhood: houses, porches, lit windows, streetlamps, power poles + wires, trash cans, mailboxes, fences, parked cars, bare trees, pine forest
- ✅ Weather: rain and snow, catching lamp light
- ✅ First-person controller: walk/sprint/crouch/jump, stamina, head bob, collision, footstep events
- ✅ Procedural rigged humanoids (19-bone skeleton, smooth-skinned joints, hats/coats), procedural walk/idle/lean
- ✅ The Leaning Man: stalk / peek / freeze-in-light / chase / catch
- ✅ NPC with dialogue, interact prompts
- ✅ Quest system + Prologue chapter; achievements; Director tension meter
- ✅ Audio manager reading your sound files (silent placeholders until you add them)
- ✅ Title screen with attract-mode camera, intro card, pause + settings, debug overlay (F3)
- ✅ Distance-bucketed vegetation instancing with low-poly LODs (2 draws per tree type, map-wide)

**Measured on the foundation build** (title view down Alder Street, 1024×768):
79 draw calls · ~630k triangles · world build ~3 s (terrain 1.7 s) · ~580 fps uncapped in the
desktop app's browser pane. The whole prologue plays through start to finish with no console
errors, including resuming from a mid-quest save.

Known gaps carried into the next phases:
- 🔶 Terrain generation is the slowest boot step (1.7 s) → move to a Web Worker (Phase 2)
- 🔶 Characters read well as silhouettes but faces and clothing are basic (Phase 3)
- 🔶 The game is silent until real recordings are dropped into `assets/audio/` (Phase 7)

### Phase 1 — Renderer II
- ⬜ Shadow atlas: 4 shadowed lamps + flashlight shadow (packed 2048² atlas, PCF)
- ⬜ Interior-mapped windows (fake rooms behind glass, per-house seed)
- ⬜ Wet-surface shader + puddle reflections (screen-space, half res)
- ⬜ Snow accumulation (world-normal mask) and footprints (render-to-texture trail map)
- ⬜ Local fog volumes (ground mist in hollows, steam from manholes, chimney smoke particles)
- ⬜ Temporal AA (optional) / FXAA in composite
- ⬜ GPU-driven tree impostors for far forest; distant mountain silhouette layers
- ⬜ Cutout style mode (two-tone flat shading + edge ink, for dream/flashback sequences)
- ⬜ Optional WebGPU backend behind the same Renderer interface

### Phase 2 — Open world
- ⬜ World streaming: 96 m cells generated in a Web Worker, built on demand
- ⬜ Road network from splines (curved roads, intersections, bridges)
- ⬜ Regions: Alder Street · Millrace (mill district + overpass) · Pine Ridge woods · Kettle Lake + dam · Upper Hollow (snow) · Hollow Electric substation
- ⬜ Water shader (lake, river, dam spillway)
- ⬜ Enterable interiors (home, diner, co-op office, church, cabins) via portal zones
- ⬜ Region atmosphere profiles blended by zone (fog color, density, weather, grade)

### Phase 3 — Characters & animation
- ⬜ Two-bone IK for feet on slopes and hands on objects
- ⬜ Keyframe clip DSL (clips written in code) + blend tree
- ⬜ Face rig (jaw, brows, eyelids) for close dialogue shots
- ⬜ Clothing layers (coats, scarves) with spring-bone secondary motion
- ⬜ Cast of ~25 unique NPCs from parameter presets

### Phase 4 — The truck (core loop, like a vehicle-hub horror game)
- ⬜ Hollow Electric bucket truck: drivable, raycast suspension, snow/ice traction
- ⬜ Upgrades bought with salvaged copper: floodlights, arc-lamp turret, generator, plow blade, winch, armored cab, siren
- ⬜ Garage hub at the co-op yard; truck as a safe zone when the cab lights are on
- ⬜ Bucket lift to reach and repair lines

### Phase 5 — Creatures & AI
- ⬜ Perception: sight cone × light level, hearing (footsteps, engine, doors)
- ⬜ Behavior trees + navmesh (A* over a walkable grid baked per cell)
- ⬜ Director 2.0: tension curve, rest beats, scripted scares per region
- ⬜ Old Hush (giant under the overpass), the Pale Ones (camcorder-only), the Callers (door mimics), the Drift (under the snow)
- ⬜ Boss encounters for the Leaning Man (3 stages, final at the substation)

### Phase 6 — Story content (1–10 hours)
- ⬜ 6 chapters + prologue + 3 endings (see STORY.md)
- ⬜ 40+ NPC side quests, 60 porch lights to restore, 24 cassette tapes, 12 lost pets
- ⬜ Camera-rail cutscenes, radio broadcasts, phone calls
- ⬜ Paper map tool (hand-drawn style rendered to canvas, marks update as you explore)

### Phase 7 — Sound
- ⬜ Full library integration (see sound list)
- ⬜ Occlusion (raycast to listener muffles through walls), reverb zones (street, woods, underpass, interior)
- ⬜ Adaptive music: ambience layers, stalk stingers, chase track, safe-zone theme

### Phase 8 — UX, polish, accessibility
- ⬜ Achievement gallery, chapter select, multiple save slots
- ⬜ Subtitle size/background, colorblind-safe grade, motion-sickness options (no head bob, FOV), hold-vs-toggle
- ⬜ Gamepad support

### Phase 9 — Ship
- ⬜ Profiling pass on low/mid/high hardware, automatic quality detection
- ⬜ Production build (esbuild bundle, minified shaders), PWA offline cache
- ⬜ Desktop build (Electron/Tauri) for storefronts

---

## 4. Milestones

| # | Milestone | Playable result | Rough size |
|---|---|---|---|
| M0 | Foundation | Walk Alder Street at night, prologue, first Leaning Man encounter | this build |
| M1 | Vertical slice | Prologue + Chapter 1 complete, truck drivable, 5 side quests, shadows | 3–4 weeks |
| M2 | Open world alpha | All 6 regions blocked out, streaming, 3 creatures | 6–8 weeks |
| M3 | Content complete | All chapters, endings, side quests, achievements | 8–12 weeks |
| M4 | Beta | Full sound library, polish, accessibility, perf on low-end | 4 weeks |
| M5 | Release | Builds for web + desktop | 2 weeks |

---

## 5. Working rules
- New gameplay = new file in the right folder + a line in `content/manifest.js`.
- Shaders live in `render/shaders/*.js` as template strings; shared GLSL goes in `common.js`.
- All randomness is seeded (`core/rng.js`), so the world is identical every run.
- No allocation inside `update()` loops; reuse scratch vectors.
- Check the debug overlay (F3) after every renderer change: frame ms, draw calls, triangles.

---

## 6. Graphics v2: seeing the town, quality tiers, the flashlight, the mountains

Requested after the foundation build. From the 190 m peak the town was four dots in
fog at 47 fps, and the flashlight's haze ended in a flat disc against the sky.
Causes found in the code:

| Symptom | Cause |
|---|---|
| The town vanishes from the ridge | Camera far plane 700 m; town cells culled past 300 m; lamp glow extinction ignores height (`exp(-density·t)` instead of the height-fog integral); windows are sub-pixel and drop out |
| A hard disc in the sky | The beam march stops at the 34 m flashlight range, so every sky pixel ends its haze on the same sphere |
| Rings in the beam | `flashCookie` multiplies by `sin(t·42)` |
| Haze looks pasted on | The beam's in-scatter outweighs the light it puts on surfaces |
| The world ends | 1.5 km terrain square, nothing beyond it |

### 6.1 Quality tiers
One setting, five tiers, plus **Auto** (the default). Auto reads the WebGL renderer
string and user agent once: ChromeOS, ARM GPUs (Mali, Adreno, PowerVR) and software
renderers → Chromebook; Intel HD/UHD → Low; Iris/Apple M-base → Medium; other
discrete GPUs → High; RTX / Radeon RX 6000+ / Apple Pro/Max → Ultra. Every value
can still be changed by hand.

| Setting | Chromebook | Low | Medium | High | Ultra |
|---|---|---|---|---|---|
| Render scale / pixel ratio cap | 0.5 / 1 | 0.67 / 1 | 0.85 / 1 | 1.0 / 1.5 | 1.0 / 2 |
| Dynamic resolution | on (to 0.35×) | on | off | off | off |
| Lamps per pixel | 6 | 8 | 12 | 16 | 24 |
| View distance (far plane, terrain, town cells) | 1.2 km | 2 km | 3.5 km | 6 km | 12 km |
| Forest draw distance | 220 m | 300 m | 420 m | 600 m | 900 m |
| Flashlight beam march steps | 8 | 10 | 14 | 20 | 28 |
| Terrain detail (LOD split factor) | 1.6 | 2.0 | 2.4 | 2.8 | 3.4 |
| Bloom | off | on | on | on | on |
| Weather particles | 0.25 | 0.4 | 0.7 | 1.0 | 1.0 |

Dynamic resolution watches real frame time and steps render scale by 0.05 (down
fast, up slowly, with hysteresis) to hold about 55 fps on weak machines.

### 6.2 Distance and aerial perspective
- **Fog = height fog + an aerial-perspective floor.** A thin constant haze
  (`fogFloor`, set per atmosphere as a visibility in km) is added to the height fog,
  so far terrain always fades to the horizon color. LOD changes and the world's edge
  happen inside that haze.
- **Correct glow extinction.** Lamp in-scatter is dimmed by the real height-fog
  transmittance to the lamp, not the sea-level one, so a lamp seen from above
  through thin air stays bright.
- **Far plane 1.2–12 km** by tier, near plane 0.1 m with a 32-bit float depth
  buffer. Terrain draws with a polygon offset, so roads and curbs win depth ties at
  distance.

### 6.3 Seeing the town from far away
- **Far lights** (`render/FarLights.js`): one instanced point-sprite draw for every
  lamp **and every lit window**. Each point is at least 1.5 px wide and keeps its
  energy as it shrinks, so the town reads as a grid of sodium dots and warm windows
  from the ridge, like real night photos. Points fade in past 60 m, where the real
  halos and window geometry take over, so nothing doubles up. Lamps and windows
  that switch off (blackouts, the Line falling) go dark here too.
- **Town glow**: up to 8 light clusters (built automatically from the lamp list by
  k-means at boot) light the fog above them, so the valley has a dim orange dome
  you can see from the mountains, and it collapses when the power dies.
- Town cells draw to the tier's view distance (and the town is small enough that
  High and Ultra draw all of it).

### 6.4 The flashlight
Goal: a real two-D-cell incandescent flashlight. A bright hotspot with a soft
spill, a lit circle where it lands, haze that is barely there except in thick fog,
and no edge anywhere.
- **Photometric falloff**: intensity / distance², no hard range cut. The beam just
  gets too dim to see. The cutoff for shading cost is about 120 m, far past
  visibility.
- **Cookie**: a smooth hotspot (about 6°) inside a wide spill (about 24°), with a
  faint, soft reflector ripple (no rings) and a tiny filament-color shift toward
  the edge.
- **Beam haze**: march to the depth buffer, or 140 m for sky pixels. Use the
  inverse-square in-scatter with a Henyey-Greenstein phase (g = 0.55, so the beam is
  brighter looking down it than across it), fog density and height. Interleaved
  noise across 4 frames hides the steps. There's no maximum range, so it fades out
  instead of stopping.
- **Lit circle**: surfaces get the cookie × N·L × 1/d², so the circle is bright
  close up and dim far away, exactly like a real torch on a wall versus down a
  field.
- **Handheld physics**: the light hangs from the hand, not the camera. A
  spring-damper aims it (it lags quick turns and overshoots a little), with walk and
  sprint bob, breathing sway, a small trembling shake when fear is high, and dips
  on landing. The beam comes from the lens, slightly below and right of the eye, so
  its parallax is visible on nearby walls.
- **Battery**: as the cells drain, the filament warms (color shifts toward amber)
  and dims. Story flicker is unchanged.

### 6.5 The mountain range
- **Quadtree terrain** (`world/Terrain.js` v2): a 16 km square split around the
  camera into leaf tiles of 33×33 vertices, from 64 m tiles at your feet (2 m
  spacing, the same as before) to 4 km tiles on the horizon. Tiles are built in a
  queue with a ~2 ms per frame budget, nearest first, and cached; skirts hide the
  seams between levels. This replaces the fixed 1.5 km grid, and boot gets faster
  because only nearby tiles are fine.
- **Heightfield**: the valley and wooded hills are unchanged near town. Beyond them
  a **ring of ridged ranges** rises to 600–900 m peaks 3–6 km out, with domain-warped
  ridges, valleys between them and snow above about 300 m. The playable area keeps
  the same heights, so nothing placed today moves.
- **Far forest**: below the treeline, far terrain is shaded as dark canopy (color
  plus a noisy normal), which reads as forest at night. Real trees are instanced
  out to the tier's forest distance.

### 6.6 The woods take you (no boundary message, ever)
`story/Wilderness.js`. Leaving town works like an out-of-bounds timer that the
player can't see.
- **Safe ground**: the town, inside the Line, plus road corridors listed per
  episode. Anywhere else is the woods.
- **Exposure** (0–1) rises while you're in the woods, faster the deeper you are:
  about 4 min to the end at the tree line, about 1 min a kilometer out, and seconds
  far out. It falls slowly once you're back on safe ground.
- **Stages** (each one is only sound, light and the creature, never text):
  1. *Quiet* (0.2): the ambience thins; insects stop.
  2. *Company* (0.4): a branch snaps behind you, distant knocks, the flashlight stutters once.
  3. *Watched* (0.6): the creature stands between the trees at 50–70 m and is gone when lit.
  4. *Hunted* (0.8): dead air. Footsteps pace yours. It appears closer each time.
  5. *Taken* (1.0): the flashlight dies, it comes from behind, and the screen cuts to black. You wake at the last checkpoint; nothing on screen says why.
- Uses whatever entity is registered as `wildHunter` (the Leaning Man now, the
  Neighbor later). The kill counts as a normal catch for stats and achievements.
- Debug overlay (F3) shows `wild` exposure and stage for tuning; players never see it.

### 6.7 Exit tests
- From the 190 m peak, every street of town reads as lit dots and windows. 60+ fps on High at 1080p.
- The flashlight never shows an edge against the sky; no visible rings; the circle on a wall 2 m away is bright, and at 40 m it's dim.
- Chromebook tier holds 45+ fps on a 2020 Intel UHD Chromebook at its default scale.
- Walking straight out of town ends in the dark within about 6 minutes, and no text appears at any point.

### 6.8 Status (Dec 4, 2026)
Built: all of §6.1–6.6. Files: `core/Settings.js` (tiers and auto-detect), `render/Renderer.js`
(far plane, beam steps, dynamic resolution), `render/shaders/common.js` and `atmosphere.js`
(haze layer, cookie, beam, glow), `render/FarLights.js`, `render/LightManager.js`
(importance-sorted lamps, window lights, glow clusters, bounce), `tools/Flashlight.js`
(handheld physics), `world/Terrain.js` (quadtree plus ranges), `world/World.js` (fog
culling, raycast), `story/Wilderness.js`, and the lethal mode in `entities/LeaningMan.js`.

Checked in the dev browser on an Intel UHD laptop (auto-detected as Low):
- From the ridge the town shows as lamp and window points; the ranges fade into haze.
- The flashlight against the sky shows no disc or rings, and there's a lit circle on walls.
- In the woods, stages 4 and 5 end in the cut to black and a respawn in town.
- No console errors.

Not measured yet: real frame rates per tier. The browser pane was throttled
during testing, so the 60 fps exit test still needs a run in a normal browser window.

Tuning knobs: `FarLights` `KINDS` (far brightness per lamp type), `flashCookie`
and the `55.0` gain in `directLight`, the beam gain `7.5` in `atmosphere.js`,
`Wilderness` rates and stage thresholds.

---

## 7. Engine v3 (in progress: V1 done)

*Requested by the owner on 2026-12-04. V1 (shadows) built the same day; results in §7.3.*
The goal is **a genuine engine to build every episode on**, aiming at Unreal 5
*feel* in the browser. Owner's words: "deepen the lighting and physics engine… a
system for building faces with the characters, clothes, accessories, shadows,
realistic lighting, particle effects, weather, moving branches, grass, power
lines, lights actual lamps, movement physics", and "one of the most massive
browser projects out there".

**Being honest about "UE5 level".** The browser has no Nanite or Lumen, and
Chromebooks are a hard floor (CLAUDE.md). What we can reach is the *look* UE5
games get at small scale: real shadows, bounce light, wet surfaces, wind,
volumetrics, believable faces, all tiered so Ultra is lavish and Chromebook still
runs. Stay on **WebGL2** (three r170) for v3. Keep a **WebGPU** path in mind
(three's `WebGPURenderer`/TSL) but don't port to it until WebGL2 hits a wall.

**Art direction comes from real reference images.** Before v3's visual work,
gather actual screenshots of Fears to Fathom (official Steam page and press kit)
and other references. Store **links and our own written notes** in
`docs/art/REFERENCES.md`; don't commit their images (copyright). Study the
grain, camera, light color, interior density and faces, and write down what we
take and what we don't (FEARS_TO_FATHOM.md §3, originality rule).

### 7.1 Build order
Each step is one or more sessions and ends with its exit test on **every tier**.

| # | System | What it means here | Chromebook floor |
|---|---|---|---|
| V1 | **Shadows** | Cascaded moon/sky shadow maps (2–4 cascades), a **lamp shadow atlas** for the N most important lamps (spot and cube), soft PCF/PCSS, contact shadows near the camera, flashlight shadow | Blob shadows plus 1 lamp shadow |
| V2 | **Real lamps and light** | Modeled fixtures (cobra-head street lamps, porch globes, bare bulbs, TVs) with emissive bulbs, **IES-style light profiles**, clustered forward lighting for many more lamps, GTAO/SSAO, baked **irradiance probes** per district for bounce, AgX tonemap and auto-exposure | Fewer lamps, no AO, no probes |
| V3 | **Wind and vegetation** | One global wind field. Trees with trunk/branch/leaf sway (vertex animation from baked pivot data), **moving branches**, GPU-instanced **grass** with LOD and player bending | Trees sway, no grass |
| V4 | **Power lines** | Catenary wires pole to pole with wind sway, insulators and transformers, sparks and arcing for outages (story-critical: the Co-op, ice storm) | Static wires |
| V5 | **Particles** | GPU instanced particles, soft and lit by lamps: dust in the flashlight beam, breath vapor, sparks, smoke, snow, rain splashes | Capped counts |
| V6 | **Weather** | Rain, snow, sleet and **freezing rain** with wind; wet surfaces (darkening, puddles, ripples, reflections on Ultra); iced wires and branches; fog banks | Simple rain and snow, no reflections |
| V7 | **Movement physics** | Character controller v2: acceleration curves, slopes, step-up, crouch, lean, footstep surfaces, head bob tied to steps. **Prop physics** via vendored **Rapier** (`rapier3d-compat`, Apache-2.0, a single JS file with embedded WASM, fits "no build step"): pick up, throw, hinged doors | Same controller, fewer physics bodies |
| V8 | **Characters v2: the face builder** | This is decision **D1** (B recommended: MPFB2/MakeHuman CC0 base meshes). Morph-target faces, a **character builder tool page** (`tools/character-builder/`) to build every CAST.md face, layered **clothes**, bone-attached **accessories** (glasses, hats, pins), hair cards, skin (SSS approximation) and eye shaders, visemes for lip-sync | Lower LOD meshes, simpler skin |
| V9 | **Post and camera** | TAA (helps foliage), the "Tape" look (grain, chroma bleed, sharpen, slight posterize), lens dirt, subtle chromatic aberration, motion blur option | Grain only |

**Exit test for v3:** the Alder Street block at night, in freezing rain and wind:
swaying trees and wires, lamp and flashlight shadows, wet road reflections on
Ultra, a builder-made character talking under a porch light. It must hold the
target on the reference machine and stay playable on the Chromebook tier.

### 7.2 Where v3 sits
v3 replaces the narrower "Shadows" and "Characters v2" rows of ROADMAP P2 and
sits between P1 and P2 as **P1.5**. P1's exit (D1–D3 decided, E1 script locked,
cast assigned) can run in parallel, because it's writing and casting, not code.

### 7.3 V1 results: shadows (done 2026-12-04)
**Design.** One shadow **atlas** (`render/ShadowAtlas.js`): a square grid of
tiles in a single depth texture with hardware compare, sampled through
`sampler2DShadow` (free 2×2 PCF per tap) plus a rotated 16-tap Poisson disk
(`shadowAt()` in `shaders/common.js`, behind `#define LAMP_SHADOWS`). Tiles:
- **Lamps:** the N nearest shadow-worthy lamps (street, porch, lantern,
  headlight) within 40 m get a spot-style tile aimed down their cone (omni lamps
  get a wide downward frustum). Normal-offset bias scales with distance.
- **Flashlight:** its own tile, fov 52°, 28 m.
- **Moon:** one orthographic ±70 m tile, texel-snapped to stop shimmer,
  re-rendered when the camera moves 4 m or every 0.5 s. Darkens moonlight to 25%,
  never to black.

**Keeping it cheap.** A lamp tile is **cached**: it re-renders only when it is
new, when something with a rig (a person, the creature) or a car is inside its
range, or on a slow trickle (0.4 s). Lamp and flashlight passes skip terrain and
draw only the **near tree instances** (Vegetation writes instances within
`SHADOW_DIST` = 35 m first and records `shadowCount`); far LOD batches are hidden.
A lamp pass costs about 30–55k triangles (it was ~500k before culling), and a
quiet street adds nothing on most frames. When shadows are off, a 4×4 dummy
compare texture is bound so `sampler2DShadow` stays valid.

| Tier | Lamp tiles | Tile res | Flashlight | Moon | Taps | Tiles updated / frame |
|---|---|---|---|---|---|---|
| Chromebook | 1 | 512 | no | no | 1 | 1 |
| Low | 2 | 512 | no | no | 4 | 1 |
| Medium | 4 | 1024 | yes | no | 6 | 2 |
| High | 6 | 1024 | yes | yes | 10 | 3 |
| Ultra | 8 | 1024 | yes | yes | 16 | 8 |

Checked in the browser on Ultra and Chromebook (no GL errors; Chromebook title
scene 73 draw calls, 284k triangles). `uDebugView = 1` (flat grey albedo)
shows the shadows clearly. Real fps still needs measuring on real machines.

**Deferred** (pick up later, in order of value): contact shadows near the
camera, blob shadows under characters on Chromebook, cube (point-light) tiles,
wire shadows (with V4), PCSS-style penumbra on Ultra.

**Early slices of later steps** (built because the title screen needed them):
- **V3:** wind gusts and a tip flutter in the world vertex shader, driven by
  `uWindAmp` (each atmosphere profile's `wind`).
- **V4:** wires sway between poles (`aSway` attribute in `buildWires`, swayed in
  `createLineMaterial`).
- **V6:** **snow cover** (`uSnow`, each profile's `snow`): per-surface amount
  (ground and roofs full, asphalt light, siding none) times upward-facing, with
  noise. The game is now snowy (the owner left snow to us).

**Title screen v2** (`ui/TitleScreen.js`, `content/episodes.js`): a live,
snowing Alder Street with camera glides between pages, a passing car whose
headlights cast shadows, an episode page of VHS tapes, and VHS on-screen-display
title cards before an episode. Notes on the references: `docs/art/REFERENCES.md` §2.

### 7.4 V2 progress: real lamps and light (started 2026-12-04)
**Step 1, lamp color (done).** The owner disliked the bright yellow lamps. They
were orange sodium (`#ffa45c`), and ACES pushes bright oranges toward yellow, so
the hot cores and fog domes read yellow. Now, from one palette
(`LAMP_COLOR` in `render/LightManager.js`):
- **Street and yard lamps: mercury vapor** `#c9e6dd`, a cold blue-green white.
  It's right for a small town in 1996 (sodium was still replacing it) and it
  matches the owner's photos: a cold grey scene with small warm points.
- **Porch bulbs: incandescent** `#ffc994`, warm but less saturated than before.
- Lit windows stay warm (interiors are incandescent; TVs stay blue).

Intensities are unchanged. Checked on every tier (title street, the welfare walk,
the ridge). The far town lights take their color from the lamps.

**Still to do in V2, in order:** modeled fixtures (cobra-head heads with an
emissive lens, porch globes, bare bulbs), light profiles (IES-style falloff per
fixture), more lamps through clustered lighting, AO, district probes, AgX
tonemap and auto-exposure. AgX also fixes the orange→yellow hue shift for good.

## 8. Photoreal pass (owner, 2026-12-06): "a photo would never look like this"

The owner's dawn screenshot over West Oak Street, and what makes it read as a game
rather than a photo:
- **Light has no direction.** Only ambient sky/ground light: no sun or moon casting
  shadows across the snow, nothing dark under trees, eaves or cars, so the ground
  shape (the lidar ravines) can't be seen (HANDOFF: the heights are right).
- **The air is one colour.** The fog is the same lilac at 20 m and 2 km, and the
  grade tints everything purple. Real winter air: blue-grey in shade, warm where
  lit, and at night over a lit town, low cloud glows orange from the sodium lights.
- **The snow is paint.** Flat white albedo: no grain, sparkle, drifts, wind-scoured
  banks, footprints or tire tracks; grass and weeds don't poke through; branches,
  pine boughs and roofs carry no snow; the roads stay clean black asphalt in a storm
  (real: packed snow and slush, two dark tire ruts, plowed berms along the edges).
- **The trees are stylized** cones and sticks, and their near/far models don't
  match, so swaps show (now dissolved, §8.2, but still visible as stipple).
- **Textures:** none of the surfaces have real material maps.

### 8.1 What to build, in order
1. **Tone and grade:** a filmic tone curve (AgX or ACES) with physical exposure
   per time of day; neutral grade; chromatic aberration and vignette way down.
2. **A directional light with shadows:** the moon (night) or the low winter sun
   behind overcast (day), cascaded shadow maps over terrain, trees, houses
   (tiered: Chromebook 1 cascade at 512, Ultra 3 at 2048), plus SSAO for contact
   shadows where houses, trees and fences meet the snow.
3. **Snow as a material:** CC0 PBR snow (ambientCG / Poly Haven: albedo, normal,
   roughness) tri-planar on the terrain, glints in the specular, slope- and
   wind-driven depth (thin on steep banks, drifts on the lee side of houses and
   fences, earth and leaf litter showing in ravines), snow on top faces of every
   model (already a `snowCover` term: give it texture and thickness), roads as
   packed snow with ruts, plow berms along every street.
4. **Air:** height fog plus aerial perspective whose colour comes from the light
   (sky colour in shade, sun/moon colour in scatter), sky glow over the town at
   night, snowfall with depth (near flakes big and blurred, far ones a soft veil).
5. **Real models with real LODs:** trees, houses, props from CC0/CC-BY libraries
   (licence ledger), each with matching LODs and an octahedral impostor for the far
   field, so swaps are invisible; textures with mipmaps loaded before anything is
   in view (no texture pop).
6. **TAA** (temporal anti-aliasing): smooths the LOD dither into a true fade and the
   thin branches and wires; window **reflections** (screen-space plus a cube map of
   the street) for the owner's "windows, reflections".
Every step keeps the Chromebook tier working (cheaper paths, not removals).

### 8.2 Done so far
- **Vegetation LOD crossfade** (2026-12-06): near and far tree models dissolve into
  each other over 14 m around 65 m with complementary screen-space dither
  (`LOD_FADE` in render/WorldMaterial.js, `createLodMaterial`, world/Vegetation.js),
  and every instanced prop dissolves out over the last 18% of its range instead of
  vanishing. Stipple stays visible mid-band until the models match (8.1 step 5) and
  TAA exists (step 6).
- **Lighting and snow, first pass** (2026-12-06; steps 1–4 in part):
  - *Tone and grade:* AgX replaces the ACES fit (`render/shaders/post.js`). Bright
    lamps roll toward white the way a sensor does. The default grade is neutral:
    saturation 1, contrast 1, no shadow or highlight tint, vignette 0.22 applied
    before the curve, chromatic aberration 0.003.
  - *Light:* the moon is plain Lambert now (`moonLight()` in `shaders/common.js`);
    it used to be wrapped by +0.25, which flattened the relief. Each profile has
    a `moonDir`, so dev mode's dawn, day and dusk get a real low winter sun. The
    village profiles are neutral moonlight (moon about 5× the sky light) instead
    of violet fog, with a dull amber town glow on the cloud base.
  - *Shadows:* a second, wide moon cascade covers 800 m at about 0.8 m per texel
    (`ShadowAtlas.js`, `shadowMoonFar`, High and Ultra). It includes the far tree
    LODs, is redrawn when the camera has moved 25 m or every 3 s, and cross-fades
    from the near 140 m tile. The far edge fades to unshadowed, so no line shows.
  - *Snow:* fresh-snow albedo is 0.80–0.90; it was 0.6.
    - A height field (drifts, wind ripples, grain) is shaded as bump without
      tangents (Mikkelsen 2010).
    - Crystal glints flash for the moon, the lamps and the flashlight.
    - Streets have packed, dirty snow, two wet tyre tracks per lane with lamp
      reflections in them, and ploughed berms at the edges. The position across
      the road rides in the surface id, 1.6..2.4 (`band(..., lanes)` in
      `regions/fruitport.js`).
    - Tiered by `snowDetail`: Chromebook 0 (flat), Low and Medium 1 (bump and wet
      road), High and Ultra 2 (plus glints). All procedural so far: no texture
      files, so nothing to add to the ledger.
  - *Still to do in §8.1:*
    - SSAO and contact shadows.
    - A CC0 snow texture set, if the procedural version isn't enough up close.
    - Drift depth on the lee side of houses and fences, and earth showing in
      ravines.
    - Snow on branches.
    - Snowfall with depth.
    - Aerial perspective coloured by the light.
    - Steps 5 and 6.
