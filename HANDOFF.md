# Handoff: where the work stopped

*Last updated 2026-12-04, end of the home-PC session. Update this file at the end
of every session so the next one (on any device) picks up exactly here.*

## The owner works from three places
School laptop, home PC and phone, through Claude Code on the web (claude.ai/code)
and this GitHub repo. **Every session starts by reading this file and ends by
updating it and pushing.** Local sessions: `git pull` first.

## What exists (all done and checked in the browser)
- **P0 Engine foundation** and **P0.5 Graphics v2** (ENGINE.md §6): five quality
  tiers, the town from the ridge, photometric flashlight, quadtree terrain, the
  invisible woods hunt.
- **The full doc set (P1):** story bible, episodes E1–E6, town, cast, casting,
  dialogue, voice, sound, research. Index: `ROADMAP.md` §3.
- **New this session (2026-12-04, home PC):**
  - **Opening rewrite, option B (owner picked it).** Morgan no longer resets a
    breaker. Dot asks him to do a **welfare check on Ruth Halvorsen** (81, Ray's
    mother, on home oxygen, last house before the barricade); her phone died
    with the power. The walk north, the pole knocks, it leaning out, Ruth
    through the door, the lights coming back. Script: `E1_MAKE_DINNER.md`
    S09–S11 (new line IDs `e1_radio_dot_009/010`, `e1_north_*`, `e1_ruth_*`).
    Code: `content/quests/prologue.js` (steps `welfare`, `door`, `lights`).
    Checked end to end in the browser.
  - **Engine v3 step V1, shadows: done.** Lamp, flashlight and moon shadows in
    one atlas, cached and tiered. ENGINE.md §7.3 has the design, tier table and
    what's deferred.
  - **Early slices of V3/V4/V6:** wind gusts, swaying power lines, **snow cover**
    on roofs and ground. The game is snowy now (owner left it to us).
  - **Title screen v2:** a live snowy Alder Street, camera glides between menu
    pages, a passing car with shadow-casting headlights, an Episodes page of VHS
    tapes, and VHS on-screen-display cards (PLAY ▶, episode, title, date) before
    the episode starts. `ui/TitleScreen.js`, `content/episodes.js`.
  - **`docs/art/REFERENCES.md`:** notes on the owner's Fears to Fathom clips
    (what we take vs. what stays ours) and the **3D model policy and ledger**.

## Do next, in this order
1. **V2, real lamps and light** (ENGINE.md §7.1). First thing: the owner
   **dislikes the bright yellow lamp color**. Rethink color and intensity from
   real night photos (sodium, mercury-vapor, incandescent porch bulbs; see
   REFERENCES.md §1). Then modeled fixtures, light profiles, AO, probes.
2. **3D models** (owner approved, 2026-12-04): vendor three's `GLTFLoader`, add
   a textured material path that still uses our lighting and shadows, then
   bring in CC0 models (Poly Haven, Kenney, Quaternius) for houses, interiors
   and props. Log every one in REFERENCES.md §4 first.
3. **Sounds.** The manifest lists sounds whose files don't exist yet (404s in
   the console are expected), including the new `door.ext_wood.knock`,
   `lock.chain_slide`, `creature.knock_pole`. **Ask the owner before
   downloading anything**: each download needs their OK (file name, source,
   size), or they download the Sonniss GDC bundle to a local folder and we pick
   from it. Log every sound in the SOUND.md ledger. Never synthesize.
   **The owner chose one-at-a-time approval (on their phone).** Done so far:
   Kenney Impact Sounds (approved 2026-12-04): 24 files for footsteps (grass,
   concrete, wood, snow), door and pole knocks, tree knock, trash can lid and
   landing, all in `assets/audio/LICENSES.csv`. Picked by name, not by ear:
   the owner should listen and swap any that sound wrong. Kenney RPG Audio
   also done (13 files: jump, equip, flashlight clicks, chain, creature creaks,
   dirt and gravel steps), and Interface Sounds (menu select, objective,
   achievement): 40 files in all, then from Pixabay the transformer hum
   (60 Hz, seamless 58 s loop) and the night-town ambience bed (35 s loop). Kenney UI Audio is skipped (nothing left for
   it to cover). **Still silent:** ambience beds, transformer hum, lamp buzz and
   pops, power down/up, radio squelch, breathing, heartbeat, the creature's
   steps/breath/vanish, branch snaps, dogs, stingers. These need Freesound
   (needs an account: the owner signs in, never Claude) or Pixabay.
4. V3 → V9 after that, one at a time, every tier checked. **Ask D1 before V8.**
5. **Still waiting on the owner:** D1 (how humans are made), D2 (voice scope),
   D3 (release model). ROADMAP §2.

## Things to know
- **The creature has a new design: the owner's own concept art** (2026-12-04,
  sheets in `docs/art/creature/`, all drawn by the owner). Horned, three pale
  eyes, a stitched toothed grin, ashen bristled skin, arms past the knees, long
  black claws. CAST.md §5 is rewritten around it (the four rules are unchanged;
  the face is saved for close, lit moments); BIBLE, CHARACTER_TECH §11, the E1
  basement beat, Sofi's drawing (E2), Tommy's line (E3, text only, ID kept,
  nothing recorded) and the concept page were updated. **The in-game model is
  still the old procedural placeholder**: rebuild it to the sheets in Characters
  v2 (V8), or sooner if the owner asks.
- **New owner rule: no pop-in (CLAUDE.md).** The creature currently appears and
  hides by toggling `visible` instantly (`entities/LeaningMan.js` `appearAt`,
  `hide`; called from `prologue.js` door step, `Wilderness.js`, and the
  creature's own peek/approach logic). Audit these: spawn only outside the view
  (frustum plus line of sight), and when it must vanish in view, cover it (the
  porch-light flash in S11, darkness, an occluder). Sound loops must fade too.
- **The owner sent real photos and a clip** (wet road, fog, headlight
  reflections): notes in `docs/art/REFERENCES.md` §1b, for V2 and V6.
- Rules in `CLAUDE.md` always apply.
- Commits use the owner's GitHub **no-reply** address, never their real email.
- `afterdark_block09/` and `v020_original/` (school laptop only) are not in
  this repo. Leave them alone.
- **Script housekeeping found, not fixed:** `e1_kitchen_mor_006` and `_007`
  each appear twice in `E1_MAKE_DINNER.md` (from before this session). Give
  the second pair new IDs before anything is recorded.
- In the game Ruth talks through a **closed door** until the interiors and
  character kit exist (build note in S11).
- The browser pane slows to about one frame every 1.5 s when the owner's
  monitors are off, so timed scenes look stuck. That's the pane, not the game.
  **Real fps per tier still needs measuring on real machines.**
- Earlier playtest feedback still stands: the forest is too dark to explore
  (needs a pass), and the owner wants dust motes in lamp and flashlight beams
  (V5).
