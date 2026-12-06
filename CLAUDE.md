# Wren Hollow — notes for Claude

First-person episodic story horror game for the browser. three.js r170 (vendored in
`vendor/three/`), plain ES modules with an import map: **no build step, no npm install.**

## Run it
- `node serve.mjs 5180`, then open http://localhost:5180 (`?dev` adds dev-only overlay lines).
- In the browser console, `window.wren` is the Game. F3 toggles the performance overlay.
  Dev mode: F8, type `tay_pup` (fly, time, weather, teleport, map; `ui/DevMode.js`).
- `node --check <file>` is the quick syntax check; there's no test suite yet.

## Where things are
- **`HANDOFF.md`: where the last session stopped and what's next. Read it first, every session.**
- `ROADMAP.md`: the production plan, open decisions (D1–D6) and the doc index.
- `docs/casting/CASTING.md`: voice roles, actor slots, recording advice for the owner's gear.
- `docs/story/`: BIBLE.md, the opening and episodes E1–E6. `docs/world/CITY.md` is the new map (Fruitport, 2026-12-06); TOWN.md the old valley. `docs/characters/`: CAST and CHARACTER_TECH.
- `docs/systems/`: DIALOGUE and VOICE. `docs/audio/SOUND.md`. `docs/engine/ENGINE.md` (§6 is Graphics v2, §7 is Engine v3). `docs/concept/index.html`.
- `docs/art/REFERENCES.md`: reference notes (links only, no copied images) and the 3D model license ledger.
- Code: `src/core` (loop, settings, registry), `src/render` (renderer, shaders, lights, FarLights),
  `src/world` (quadtree Terrain, World, regions, builders), `src/entities`, `src/tools`, `src/story`
  (quests, Director, Wilderness), `src/content` (data plus `manifest.js`; new content registers here).

## Rules the owner set (don't break these)
- **Never show an out-of-bounds message, or any text about the woods.** `story/Wilderness.js` is
  an invisible timer; only sound, light and the creature communicate it.
- **Sound:** only voice lines and the soundtrack are made by the team. Every other sound comes from
  the free libraries in `docs/audio/SOUND.md` (Sonniss GDC, Freesound CC0/CC-BY, Kenney, Pixabay), is
  logged in the license ledger, and is never NC-licensed. Never synthesize SFX.
- **Voice:** recorded by the owner and friends. Line IDs never change after recording, and Callers are
  splices of real recorded lines (VOICE.md §6). No AI voice cloning.
- **Every quality tier must keep working:** Chromebook → Ultra (`core/Settings.js` `QUALITY_PRESETS`).
  Check the Chromebook tier after renderer changes.
- **Originality:** Fears to Fathom is a reference for the genre, never a template
  (`docs/research/FEARS_TO_FATHOM.md` §3). Don't recreate any existing game.
- **No pop-in, ever (owner, 2026-12-04).** Anything that appears, disappears or is set up
  (the creature, props, people, cars, LOD swaps) happens **off camera**, never in front of the
  player. If a change must happen in view, cover it in-world (darkness, a light flash, an
  occluder, a fade). The same goes for sound: loops and beds fade, nothing cuts in or out, and
  anything that appears or happens makes a real sound.
- Follow the roadmap order; nothing new goes into the game until the step before it is done.
- Engine working rules (ENGINE.md §5): no per-frame allocations, seeded randomness, shaders in
  `render/shaders/*.js`, and new gameplay as a new file plus a line in `content/manifest.js`.
