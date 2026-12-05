# Handoff: where the work stopped

*Last updated 2026-12-04, late home-PC session (creature rebuild). Update this file at the end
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
  - **Showcase video tooling** (`tools/showcase/`, see Things to know).

## Do next, in this order
0. **THE OWNER'S NEW ORDER (2026-12-04): ROADMAP.md, the starred section.**
   C1 the creature (everything) -> C2 the people -> C3 camera, acting, world
   look -> then the game, with a new opening (wake in the house to a ringing
   phone; Mom says take out the trash; real bag and lid physics) and a story
   rewrite. **C1 is in progress:** spec and pipeline in
   docs/characters/CREATURE_BUILD.md §1. The model was **rebuilt from scratch**
   (2026-12-04, late) as a scripted SDF sculpt (tools/creature/sdf.py, head.py,
   body.py, build.py; anim.py for poses, stills, videos; out/ is git-ignored).
   Done: head B with the lipless teeth window and stitched grin, the face
   tearing open in **three flaps** (left, right, chin) onto a bloody inside with
   small teeth and an open throat; body A measured off sheet 4 with ribs on the
   flanks over a caved stomach; hair; a 109-bone rig with part-based weights;
   sheet side-by-sides; a woods-at-night set; 1080p60 videos
   (`tools/creature/out/render_all.sh`, 9 videos, several hours on this PC).
   **Waiting on the owner's review** of the stills and videos sent 2026-12-04.
   Known gaps vs the sheets: pose A's stance is narrower than the sheet, the
   hip projections read a bit flat, hair density changes in bands on the back.
   Next in C1: owner fixes, baked textures, GLB export + LODs for every tier,
   the game import (**GLTFLoader download still needs the owner's OK**), the
   jumpscares, the two kills the owner named (the bite: the face opens and it
   bites the head off; the pin: it pushes you down and rips you open, with
   library squelches), then a sound download batch for approval.
   The items below wait until C1-C3 are done, except where they are part of them.
1. **V2, real lamps and light** (ENGINE.md §7.1, progress in §7.4). **Lamp color
   is done** (2026-12-04): street lamps are mercury vapor (cold blue-green white),
   porches warm incandescent, one palette in `LightManager.js` `LAMP_COLOR`.
   **Ask the owner if they like it** (before/after sent). Next: modeled
   fixtures, light profiles, clustered lights, AO, probes, AgX tonemap.
2. **3D models** (owner approved, 2026-12-04): vendor three's `GLTFLoader`, add
   a textured material path that still uses our lighting and shadows, then
   bring in CC0 models (Poly Haven, Kenney, Quaternius) for houses, interiors
   and props. Log every one in REFERENCES.md §4 first.
3. **Sounds: 65 files in, every one in `assets/audio/LICENSES.csv`** (2026-12-04).
   Kenney Impact, RPG Audio and Interface Sounds (CC0), then Pixabay (Pixabay
   Content License): transformer hum, night-town, wind, rain and woods beds
   (seamless loops, -20 LUFS), dogs, lamp buzz and pops, power down/up, radio
   squelch, trash bag, tired breathing, heartbeat loop, branch snaps, and the
   creature's ice-creak "steps" and vanish. Downloads need the owner's OK per
   named file (they approve batches as a list with names, sources and sizes,
   from their phone). Picked by measurements, not by ear: **the owner should
   listen and flag any that sound wrong.** Never synthesize; one-shots are cut
   with 10 ms fades and peak-normalized, variations come from small pitch
   shifts of a recording.
   **Still silent (on purpose):** `stinger.sighting`, `player.caught`,
   `music.*` (soundtrack: team-made), `obj.breaker_reset` (unused since the
   opening rewrite) and `tool.flashlight_die` (no good match yet). The creature's
   breath and footsteps were removed (owner OK, 2026-12-04): CAST.md §5 says it
   has neither; the woods hunt now answers your steps with ice creaks and the
   odd branch snap.
4. V3 → V9 after that, one at a time, every tier checked. **Ask D1 before V8.**
5. **Still waiting on the owner:** D1 (how humans are made), D2 (voice scope),
   D3 (release model). ROADMAP §2.

## Things to know
- **Showcase video (2026-12-04):** `bash tools/showcase/make.sh` records a
  2-minute tour from the real game (title, menus, VHS cards, porch, blackout,
  welfare walk, Ruth's door and the leaning man, the ridge) in headless Chrome
  on Ultra, frame-exact at 30 fps, and mixes the audio offline from the game's
  own sound files using a log of every `play`/`setLoop`. Output goes to
  `tools/showcase/out/` (git-ignored): a 5 Mbps mp4 and a ~27 MB phone copy
  (the phone upload limit is 30 MiB). The scripted route is `director.js`;
  rerun after big changes to get a fresh video. No voices (nothing recorded)
  and no music (no soundtrack yet), so it has subtitles only.
- **Bug found and fixed while filming:** a `hold` appearance of the leaning man
  (the Ruth's-door reveal) returned before its transform sync, so it was drawn
  at the world origin: **the reveal showed nothing** since the opening rewrite.
  Fixed in `LeaningMan.update` (and `appearAt` now places the model at once).
- **Seen while filming, not fixed (for V2 and the creature rebuild):**
  - From the knock spot, a **tree stands between the player and the creature**
    by the pole, and the placeholder is near-black (`#0b0b0d`), so in this fog
    it barely reads at 17 m. The video walks the player to ~10 m. Move the
    spawn, or make sure the new model reads in the beam.
  - The flashlight **blows out pale surfaces under ~3 m** (Ruth's door at the
    knock distance becomes a white glow) and, aimed level in fog, makes a big
    soft white blob in the middle of the view. Look at it in V2/V5.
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
