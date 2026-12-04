# Handoff: where the work stopped

*Last updated 2026-12-04, end of the school-laptop session. Update this file at
the end of every session so the next one (on any device) picks up exactly here.*

## The owner works from three places
School laptop, home PC and phone, through Claude Code on the web (claude.ai/code)
and this GitHub repo. **Every session starts by reading this file and ends by
updating it and pushing.** Local sessions: `git pull` first.

## What exists (all done and checked in the browser)
- **P0 Engine foundation** and **P0.5 Graphics v2**: five quality tiers
  (Chromebook → Ultra, auto-detect, dynamic resolution), the town visible from
  the ridge (far lights, town glow, aerial haze, fog culling), a photometric
  flashlight with spring physics, quadtree terrain with a procedural mountain
  range, and the woods hunt (an invisible out-of-bounds timer, no UI ever).
  Details: `docs/engine/ENGINE.md` §6. Real fps per tier was never measured
  (the app's browser pane was throttled), so measure it on a real machine.
- **The full doc set (P1, pre-production):** story bible, opening, episodes
  E1–E6, town, cast, character tech, dialogue, voice, sound library, Fears to
  Fathom research, concept sheet. Index: `ROADMAP.md` §3.
- **New this session:** `docs/casting/CASTING.md` (casting sheet with actor
  slots plus recording advice), the Engine v3 plan (`ENGINE.md` §7, ROADMAP
  P1.5) and this file.

## What the owner asked for most recently (2026-12-04)
1. **Engine v3, next.** In their words: deepen the lighting and physics engine
   "so we have a genuine engine to build off": faces/characters with clothes and
   accessories, shadows, realistic lighting, particles, weather, moving
   branches, grass, power lines, real lamps, movement physics. "Unreal Engine 5
   level", "one of the most massive browser projects out there". They gave
   broad freedom ("you can literally do what you want kinda") **as long as the
   art style and design use actual image references from Fears to Fathom.**
   **Planned, not started.** The plan, build order V1–V9 and exit test are in
   `ENGINE.md` §7.
2. **Casting doc:** done (`docs/casting/CASTING.md`). The owner voices Morgan
   (the most lines); female roles go to others, probably their sister. They
   have a FIFINE USB mic, friends with computers, and wanted to know about
   phone vs mic and getting crisp audio; that advice is in CASTING.md §2.
3. **A splicing system** for Callers "eventually": specified in VOICE.md §6–§7
   and CASTING.md §3, built in P2.

## Do next, in this order
1. **Art references (before any v3 visuals).** Look at real Fears to Fathom
   screenshots (official Steam store page, press kit) and other references.
   Write `docs/art/REFERENCES.md`: links (don't commit their images, copyright),
   our own notes on what makes the look work (grain, camera, light color,
   interior density, faces), and what we take vs. what stays ours
   (`docs/research/FEARS_TO_FATHOM.md` §3, originality rule).
2. **Engine v3 step V1, Shadows** (`ENGINE.md` §7.1), then V2, V3 and so on, one
   at a time. Each step: build it, check **every tier** in the browser
   (Chromebook especially), note results in ENGINE.md, update this file, push.
3. **Still waiting on the owner:** decisions **D1** (how humans are made; B
   hybrid is recommended, and V8 depends on it), **D2** (voice scope), **D3**
   (release model). See ROADMAP §2. Ask before V8 starts.

## Things to know
- Rules in `CLAUDE.md` always apply: no out-of-bounds text, no synthesized SFX,
  no AI voices, every tier must work, originality, roadmap order.
- Commits use the owner's GitHub **no-reply** address, never their real email.
- On the school laptop, `afterdark_block09/` and `v020_original/` sit in the
  project folder: an older, separate project that is **not** in this repo
  (excluded locally). Leave them alone unless the owner asks.
- The Claude desktop app's browser pane blocks typing passwords, so GitHub
  sign-ins happen in the owner's own browser.

## Late update, 2026-12-04: owner feedback from playing
The owner played it on Chromebook and Ultra tiers and said:
- **The streetlights look "horrid"**: big flat fan-shaped light cones. **Quick fix
  done:** cone meshes are much fainter and softer (`render/LampFX.js`). The real
  fix is Engine v3 **V2** (modeled fixtures, IES-style profiles, shadows).
- **Standing under a streetlight washed the whole screen orange.** **Quick fix
  done:** lamp fog scattering eases off as the camera gets close
  (`shaders/atmosphere.js`, the `under` factor).
- **The flashlight is too weak and doesn't feel like a real one.** **Quick fix
  done:** about 2x power and a wider spill (`shaders/common.js`: gain 120,
  spill 0.4). Re-tune it during V2 against real flashlight photos.
- **The forest is too dark to explore, and exploring should be allowed.** The
  hunt should only start **once the player gets high up.** **Done:**
  `story/Wilderness.js` now only counts depth above `highGround` (70 m over the
  town) or past `farLimit` (1,400 m out). Tune both after playtesting. The
  forest's darkness itself (moon ambient, flashlight) still needs a proper pass.
- **Wants ambient particles in the light** (dust motes in lamp and flashlight
  beams): Engine v3 **V5**.
- **The bar for lighting:** "incredibly realistic and crisp, Unreal Engine 5
  quality", while still **scaled to the game's own rendering and art style**.
  Treat this as the goal for V1–V2 and V9.

These quick fixes were checked only briefly (the game loads and plays, no shader
errors). Look at them on every tier before starting V1.
- **Last word from the owner:** they don't like the lamp lighting "at all":
  the **bright yellow** color in particular. Rethink lamp color and intensity
  from real night photos (sodium, mercury-vapor, incandescent porch bulbs) as
  part of V2. They'll pick this up at home.
