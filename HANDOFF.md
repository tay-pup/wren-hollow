# Handoff: where the work stopped

> **2026-12-07: the game moved to Unity.** The owner restarted it in Unity 6.6 (URP), one
> system at a time, in a new project next to this one: `../wren-hollow-unity` (its own
> CLAUDE.md and HANDOFF.md). This three.js version is retired. Its story, casting, voice,
> sound and world docs still apply. `src/content/homePlan.js` (the home at real size) is
> the source of the Unity house's `HomePlan.json`. `src/render/shaders/glass.js` was
> unfinished when the move happened.

*Last updated 2026-12-06, newest (the loading screen draws the real town; no more freeze at 96%; houses to be our own).*

## The owner works from three places
School laptop, home PC and phone, through Claude Code on the web (claude.ai/code)
and this GitHub repo. **Every session starts by reading this file and ends by
updating it and pushing.** Local sessions: `git pull` first.

## Newest (2026-12-06): the loading screen is the real town; loading freezes fixed
- **The owner rejected the SVG loading scenes** ("real 3D, real stuff from the game")
  and said loading still paused, worst at 96%.
- **The freezes:** the shader warm-up compiled for the screen's sRGB output, but the
  scene draws into linear HDR targets, so the first frame recompiled every world
  shader on the main thread: 14 s on a cold shader cache. `Renderer.warmup()`
  compiles each pass against its real target, plus the post passes, FX, every
  shadow-depth variant and the skinned and double-sided world variants (New Game
  also stalled 8 s before). The bar moves through the GPU compile. Now nothing
  blocks the main thread for more than ~0.3 s on a warm load.
  - `?coldshaders` makes a reload compile like a first launch (main page and
    loading worker share one nonce). `wrenBootMarks`, `wrenLoadGaps` and
    `wrenLongTasks` in the console show where loading spends its time.
  - `?holdload` keeps the loading screen up to look at it.
- **The loading scene** (`ui/loadscene/`): a worker draws the real street around the
  home with the game's own Renderer, materials, lamps, LampFX, FarLights and snow,
  on an OffscreenCanvas. It keeps moving whatever the main thread does. Workers
  have no import maps, so `worker.js` links the game modules itself (fetch,
  rewrite the specifiers, blob URLs). Two shots: standing in 5th Ave looking down
  the line of lamps, then the title's high shot over the block, joined through
  black.
  - The geometry is cut from the built game by `tools/loadscene/export.js` (run in
    the console on the title screen; it saves `assets/loadscene/street.*` through a
    localhost-only PUT in serve.mjs). **Re-run it whenever the town near the home
    changes.**
  - Timings (Chromebook settings on this PC): warm, the street shows at 0.7–1.5 s
    and loading ends at ~4.4 s (High ~6.8 s). On a cold first launch the worker
    compiles first and the game's compile then comes from the browser's program
    cache (0.1 s), so a first launch got faster (18 s → 16 s). The scene then
    stays at least 2.5 s before the title.
  - **`assets/loadscene/` is not committed yet**: today the export holds the
    downloaded house models (4 MB). Commit it once the houses are our own. Without
    it the screen is plain dark with the bar (never stand-in art).
- **Owner decision: houses are built by us, not downloaded.** Walking into
  suburban_v2, the owner found it far too small. Every house (outside and inside)
  is to come from our own builder at real size: less to load, and fully custom. The
  hollowing experiment on suburban_v2 was dropped (not committed).

## Earlier (2026-12-06): the campus, piece by piece against the aerials
- The owner wants the whole campus to match reality "pretty much 1:1" and said to
  keep going without asking about each piece. Every piece was checked from straight
  above with the NAIP photo laid over it (`tools/map/source/aerial/setup.js`):
  - High school front: the entrance plaza, the walk along the loop, the planted
    beds, the accessible stalls, the south lot's stalls and islands, the clerestory
    and glass bay. `campusTrace.js` holds the traced outlines.
  - Stadium, bus row and garage: they already lined up. Added the garage's yellow
    staff stalls with X-hatched bays.
  - Edgewood's playground: twelve timber-edged wood-chip beds, the gaga pit, the
    shovelled shed pad, two walks and the fence to the field (the court is OSM's).
  - Middle school: it lined up. Added the play structure at the north-west corner.
  - Trees and roads: they line up. A thicket north-east of the stadium woods grew up
    after the 2016 lidar, so it's seeded in `campus.js`.
- Fixed: chain-link fences looked purple and green on High. The lens fringe
  (`post.js`) sampled red and blue raw, a pixel or two apart, which split the
  pixel-fine wire into colour. It now moves only the smooth part of the picture.
  The tape look keeps the raw split.
- Chromebook and High were checked, with no console errors.
- The last of the list, also against NAIP:
  - Beech St has one walk along the school, set back about 11 m from the road's
    centre behind a grass strip, and none on the house side.
  - The south lot ends at its last row: grass to the walk, and a grass corner west
    of the row (`UNPAVE` in campusTrace.js, applied in MapData).
  - The east walk of the front lot is now a raised concrete walk, with yellow pads
    where it and the loop's north walk meet the exit lane.
  - The big planted bed in the loop is its real length (about 20 m).
  - `slab()` tops follow the ground (split to 3 m), so long walks don't float or
    sink.
  - The practice field behind the middle school has no light towers; only the
    stadium does.

## Earlier (2026-12-06): a real loading screen (replaced, see Newest)
- The game used to sit on a still "place and date" line while the town built. Now
  `ui/LoadingScreen.js` shows five original night scenes of the town in snow (SVG
  drawn in code, no image files): 5th Ave, the high school, Spring Lake, Pontaluna
  Rd, the home. They cross-fade with a slow push-in, with snow, grain and a place
  card. Along the bottom: the real progress, the stage name, a percentage and control
  tips. It fades out over the title once the first title frames are drawn.
- `core/LoadProgress.js` holds the weighted stages. MapData counts download bytes;
  Models counts models; `World.build` and `buildFruitport` are now async and yield
  every ~60 ms in their long loops. The seeded RNG order is unchanged, so the town is
  identical. Shaders are compiled behind the screen (`compileAsync`).
- Cost: about +0.5 s of build time for the paint breaks (Chromebook: town 2.6 s).
- On High, in a hidden browser pane, the first title frame took ~15 s to draw (the
  bar now waits for it). Worth timing in a visible window on real hardware.
- School: the north and west sides were checked against NAIP (they match). Yellow
  ramp pads are on the 6th Ave walk at both lot entrances.

## Earlier (2026-12-06): the high school re-massed; wear and winter on buildings
- The owner said the high school top view did not match Google and the layering was
  wrong. It was re-checked with an orthographic top view and the NAIP photo laid over
  it (helpers in `tools/map/source/aerial/setup.js`, gitignored, with the aerials).
  The old PAC and 16.5 m stage house north of the commons were not there and are gone.
  The commons is now set back behind a curved two-storey brick band running both ways
  from the tower. The stage block behind it is as tall as the commons. A two-storey
  classroom block sits by the diagonal wing. All of it is in SCHOOLS.md.
- The tower reads **FHS** (the owner's call), about 14 m to the cap, the letters 2.2 m.
- `render/shaders/weather.js`: wall streaks, stains, rust, paint chips and frost on
  glass. School roofs hold snow; icicles on parapets, eaves and door canopies.
- Sidewalks along 6th Ave and Beech St by the school; yellow ramp pads at the walk.
- Chromebook and High tiers checked, no console errors.

## Earlier (2026-12-06): the school campus, recognisable from every angle
The owner wants the schools to be recognisable to a local from any angle: the
lots, cars, sidewalks, entrance, back, bus depot, drop-off loop, the open back field
with its fence, the ball fields between the middle and high school. It's a tall
school. Full write-up: `docs/world/SCHOOLS.md`.
- **High school**: `world/builders/school.js`. Brick wings on the OSM outline, the
  commons with its blue clerestory band, the gym and the stage block. The
  entrance has a buff stone tower lettered FHS, a glass lobby, a
  canopy, three flags and a sign.
- **Campus**: `world/regions/campus.js`, `builders/campus_props.js`, and
  `regions/campusTrace.js` (traced from public-domain NAIP aerials).
  - The front lot has islands, young maples, a diagonal walk and stall lines; lot
    lights stay on at night.
  - A 400 m stadium track with lanes, the home stands and press box, light towers.
  - A bus row along the stadium fence and a metal bus garage with six doors.
  - Ball fields with backstops, dugouts and fences; tennis courts; the back-field fence.
- **Fixes along the way**:
  - `ShadowAtlas` now clears its depth target once at creation. Before, the whole
    world went invisible (sampler mismatch) when no shadow lamp was near.
  - `LightManager` grows its distance array.
  - `MapData.paveCampus` paves the OSM lots, the traced front and the track.
  - `fetch_lpc.mjs` takes an optional box.
  - `campusClear()` keeps 2016 lidar trees off newer pavement.
- **Edgewood Elementary** (the long buff-brick school on Pontaluna right behind the HS
  back field, `buildElementary`) has its playground. The **middle school** (west along
  Pontaluna, `buildMiddleSchool`) is orange-tan brick with a blue fascia, an entrance,
  a sign island and buses. Both were checked against Street View.
- **Next:** the remaining angles in SCHOOLS.md "Still to do", then back to the
  interior plan below.

## Earlier (2026-12-06): rooms behind the windows, real textures on the houses
The owner OK'd fake rooms behind the windows of houses you can't enter, with full rooms
only in the story houses.
- **Rooms behind windows** (`render/shaders/rooms.js`, `windowRoom`): every glass
  surface (SURF.glass, id 12) is interior-mapped. A room 4.2 x 2.8 x 3.6 m in the window's
  frame, with wallpaper or panelling, carpet or boards, a piece of furniture, a picture, a
  doorway, a lamp (lit windows: surf.x is the strength, vColor the colour), corner shading
  and some sheer curtains. Hashed per room. Dark rooms read dimly by day. Past 220 m it's
  just the average colour. Lit windows in `house.js`, `footprint.js` and the far
  `buildBlock` are glass now (the old curtain quads are gone).
- **Scanned textures** (`render/SurfaceTextures.js`, `shaders/surfaceTex.js`): CC0
  ambientCG siding, shingles, brick and planks (colour and normal, 512 px,
  `assets/textures/surfaces/`, ledger REFERENCES.md §5). One texture array, planar-mapped
  along each wall or roof. The paint colour stays and the scan adds grain and relief. It
  fades in when loaded. Only on snowDetail >= 1, so Chromebook keeps the procedural detail
  (checked: it compiles and shows no change there).
- **Next:** steps 1–4 of the list below (hollow the home, our own rooms, indoor
  lighting, decor), then the wake-up phone opening.

## Earlier (2026-12-06): enterable houses, the start of the real game
The owner asked for (1) full decorated interiors, then (2) the real game loop and story,
starting by **waking up to the phone ringing**; (3) no objective text top-right; (4) a
study of old-style horror games; then (5) "houses are definitely too small, and all
houses need amazing real 3D textures and decor inside and outside".
- **Done:**
  - Objective line removed from the HUD (`ui/HUD.js`). It's still on the pause screen.
  - `docs/research/HORROR_GAMES.md`: about 30 games studied for the loop, rooms,
    structure, dialogue, credits and UI, plus our own recommendations (Part 4).
  - **Enterable houses** (`world/Interior.js`): a model with `enter: true` is scanned
    into a 10 cm grid of floors (up to 4 per cell: floors, stair treads, upstairs) and
    walls (10 cm height bands). Walls block between knee and head above your feet;
    floors replace the terrain inside. `World.groundAt` and `resolveInteriors` (Player)
    use it. Home, Walt's and Ruth's have it. You can walk in through home's front doors.
  - **Doors** (`entities/Door.js`, `content/doors.js`, Models `doors`): leaves are cut
    out of the model by a box and swing about a hinge, with sounds. While a leaf is
    open its collider is off. Home's French doors are set up.
  - **House sounds** (Freesound CC0, in LICENSES.csv): phone ring loop (Western Electric
    500 bell), pick up, hang up, dial tone, interior door open/close, light switch
    on/off, sitting up in bed, fridge hum, clock tick (`sfx/house/`).
  - Models are never shrunk now (scale 1.0–1.35; home is 1.0).
- **Found:** the home model's own interior is crude (exterior siding inside, no
  finishes; the upstairs is an empty shell). The ground floor has rooms, a kitchen
  counter, a table and stairs.
- **Next, in order** (owner, 2026-12-06: our own houses, real size):
  1. A house builder of our own (`world/builders/`): exterior and interior from a
     plan, at real dimensions (2.4–2.7 m ceilings, 0.9 x 2.03 m doors, rooms 3 m
     and up), siding/roof/trim with the surface scans, walk-in rooms with
     wallpaper, panelling, linoleum, carpet, ceilings, trim, stairs and doors. It
     replaces the downloaded house models, starting with the home (E1 needs: the
     yellow kitchen with the wall phone, den, dining, hall closet, basement door,
     upstairs rooms; see E1). Indoor lighting: a mask so sky and moon don't light
     inside, lamps with switches, see-through windows.
  2. Re-export the loading scene (`tools/loadscene/export.js`) and commit it.
  3. Decor: CC0 furniture (Poly Haven, Kenney furniture, Quaternius) plus our own
     1970s pieces. E1's yellow kitchen with the wall phone, Grandpa's room, Morgan's
     bedroom, the basement.
  4. The new opening: wake in Morgan's bed at dusk, the phone rings until answered
     (the ring stops and restarts if you dawdle), Mom's call, then take out the trash.
     Then the existing chain (Walt, blackout, Dot, Ruth).
  5. The owner wants **all** houses textured and decorated inside and out. Plan: real
     PBR textures for the data-built houses' siding, roofs and trim (ambientCG CC0)
     first. Interiors only for houses you can enter; other houses get lit window
     interiors seen through the glass (interior mapping) instead of full rooms.

## Earlier (2026-12-06, newest): downloaded models, shovelled driveways, junctions
The owner picked 16 Sketchfab models (all CC-BY, logged in REFERENCES.md §4) and
downloaded them through their own Chrome. **They live only in `assets/models/` on the
home PC** (Git LFS is full; the folder is gitignored). On any other machine the game
builds those houses from the map data as before.
- `world/Models.js` loads, bakes and places them: home (suburban_v2), Walt's
  (ranch_style), Ruth's (old_wooden_enterable), two abandoned houses by Ruth, 13
  neighbours within 220 m of home, and the three gas stations. Brand lettering, a
  parody chain logo and sign are removed (`drop`, `scrub`); no real business names.
- `tools/models/optimize.mjs` + `.html` make the 1024 px (hi) and 512 px (lo) copies.
- Chromebook loads only the three story houses (the models are 12k–100k triangles).
- Owner: driveways and sidewalks were snowed over. Pavement (driveways, lots,
  sidewalks, the models' own walks) is now shovelled: bare with a dusting and a few
  packed patches.
- Owner: roads joined oddly. Where roads cross, the plough berms and tyre tracks now
  fade out and both surfaces match (no berm across the other road, no flicker), and the
  centre line stops at the crossing.
- Owner: pines had snow only on their lower halves (snow needed a nearly flat face;
  the top tiers are steep). Foliage now holds snow on steeper faces.
- Owner recorded ~1.5 min of reference footage for the creature; ask where it is when
  creature work starts.

**Next:**
- **Full interiors** for the houses you can enter (owner asked): home first (E1's
  yellow 1970s kitchen, Grandpa's room, basement), then Walt's and Ruth's. Heavily
  decorated with CC0/CC-BY furniture, real see-through windows with reflections,
  room-and-portal culling (ROADMAP P3).
- The three schools in full detail (owner, see below).
- Check the Chromebook tier in a real run (only checked that the lo files load).

## Earlier (2026-12-06, latest): house models from the data, and distant lights
The owner chose "House models", approach "both" (data-driven builder for every house,
plus downloaded models for story houses and landmarks later).
- Done: every house now stands on its real outline, split into wings. It gets its real
  roof shape from the lidar, its roof colour from the aerial photo, and a garage door
  facing its real driveway. It also has framed windows and reflective glass. CITY.md
  "House models".
- Owner: distant lamps looked like big white fuzzballs. LampFX halos no longer grow
  with distance, and FarLights' fog halo is a fraction of a degree, with most of the
  energy in the sharp point.
- Checked on Ultra and Chromebook; no console errors.

**Next:**
- Downloaded models for home, Walt's, Ruth's and landmarks: Sketchfab needs an account,
  so ask the owner.
- **The three schools in full detail (owner):** Fruitport High, Edgewood Elementary,
  Fruitport Middle. Recognisable at the entrance; fields, soccer goals, sheds, facades.
- Then the rest of the queue below.

## Earlier (2026-12-06, later): real building outlines, lidar roofs, driveways from aerial photos
The owner OK'd the lighting ("looks good, move on"), and the big upgrade started:
- Buildings stand on their real outlines. This fixed the schools in the road.
- Roof heights come from the lidar.
- Driveways, lots and pads come from NAIP 2022 imagery.
- Mailboxes and bins sit at the real driveway mouths.
- Non-residential buildings are dark at night (owner).

CITY.md "Real outlines, roofs and driveways" has the details. Checked on Ultra and
Chromebook; no console errors.

**Next in the upgrade:**
- Doors and entrances on the big buildings.
- Gas stations: canopy and pumps.
- Fences, guardrails, power lines and street lamps from OSM.
- Driveways under trees, from the lidar's ground returns.
- The Street View survey per street.

## Latest (2026-12-06, late): lighting and snow, photoreal pass part 1
The owner picked "Lighting and snow" (ENGINE.md §8). Done, and checked on Ultra and Chromebook
with no console errors:
- AgX tone curve and a neutral grade.
- Real Lambert moonlight with a moon/sun direction per profile.
- A second, 800 m moon shadow cascade (High and Ultra).
- Neutral moonlit village profiles; the violet is gone.
- Snow with drifts, ripples and glints.
- Streets as packed snow with wet tyre tracks and plough berms.
- Dev mode's dawn, day and dusk now have a real low sun.

ENGINE.md §8.2 has the details and the rest of §8.1.

**Not measured:** frame rate. The test window was hidden, so the page drew once a second.
Check F3 on the home PC, and on a real Chromebook if one is around.

**Next:**
- Owner's verdict on the look.
- Then either the rest of §8.1 (SSAO, drifts against houses, snowfall depth, snow on
  branches), or the big building upgrade.

## Latest (2026-12-06, night): the real map is in the game, with 1 m lidar ground
- **The game plays on Fruitport's real map** (commit 9007748): MapData, fruitport.js,
  16,650 buildings (OSM + Microsoft footprints), roads, water, forest by NLCD, home =
  211 5th Ave. Checked on Ultra and Chromebook, no console errors. CITY.md "In the game".
- **1 m lidar ground** for the 4 × 4 km core (`tools/map/fetch_lidar.mjs`, `detail.i16.gz`,
  4.2 MB): matches USGS within cm; 1 m terrain mesh near the player. CITY.md "The 1 m
  lidar core". **Owner's priority now: accuracy** (forest, wildlife, houses, buildings,
  every hill). Next, in order: forest from the lidar point cloud (canopy height model),
  the rest of the township's ground at 1 m (streamed), house heights/roofs/colours from
  the owner's photos. See CITY.md "Accuracy plan".

- **Real trees in the core, from the 2016 lidar point cloud** (owner OK'd LASzip):
  91,965 crowns at their real spot and height, evergreen vs hardwood from the
  leaf-off returns; young understory seeded under them. Ultra 14k real trees in
  range (28k total), Chromebook 5.6k (8.5k). CITY.md "Accuracy plan".
- **Play area line, proposal v1** (`assets/map/fruitport/play_area.json`, CITY.md "Play
  area"): village limits + Calvary, middle school, north gas stations, Pomona Park,
  library; 3.67 km², 22 road crossings. The owner edits it on the dev map (F8, M, B);
  edits live in localStorage until copied into the file. Not enforced in game yet.
- **Owner, next after the line: the big upgrade.** Every house, school, gas station,
  store and parking lot accurate and at real size: real house models, porches, doors,
  windows (with reflections), stairs, rocks and other props. Bugs to fix on the way:
  schools reach into the road (one min-area rectangle per footprint: use the real
  OSM/Microsoft polygons), and hundreds of driveways, trash cans and mailboxes are
  wrongly placed (they're seeded per house: use OSM `service=driveway` and the
  Street View survey instead).
- **Owner: "the heights still aren't right, ravines and deeper parts missing; I want
  Street View level detail."** Checked 2026-12-06: the game's heights match the lidar
  (the ravine SE of home: 0 → −5.7 → 0 m, same as USGS), but the snow ground has no
  slope shading, so relief is invisible, worst at night. To do with the upgrade:
  terrain shading that shows the ground's shape (slope and hollow darkening, snow
  that thins on steep banks, exposed earth and leaf litter in ravines, a detail
  texture), houses and buildings set on the real ground instead of levelled pads,
  real building heights (OSM tags, the lidar roof heights: first returns over each
  footprint), and the 1 m lidar beyond the 4 km core (streamed) for the play area's edges.
- **Owner: trees visibly pop between models; the snow is atrocious ("can barely tell
  it's not just white grass"); the lighting and atmosphere are unrealistic ("a photo
  would never look like this").** Tree pop fixed with a dissolve (ENGINE.md §8.2).
  The photoreal plan is ENGINE.md §8: tone curve, a shadowing sun/moon + SSAO, PBR
  snow with drifts/ruts/berms, light-coloured air and town sky glow, real models with
  matching LODs and impostors, TAA, window reflections.
- **Fix queue (owner):** the dev map's tiles load oddly and zooming out looks wrong
  (partly fixed: coarse tiles stand in while fine ones load, faster loading with the
  map open; still to do:
  smooth fractional zoom between levels).
- **Dev mode:** F8 then type `tay_pup` (remembered per browser; F8 toggles after).
  V fly (wheel = speed), T time (night/dawn/day/dusk), G weather, H home, N next
  place, M full map (wheel zoom, drag, click teleport, M/Esc close). Corner minimap
  + street/coordinates line. Zones respect `atmosphere.override` while it's on.
- **Owner's newest asks (in CITY.md "Accuracy plan"):** fences, guardrails, parking
  lots, driveways, sidewalks, trails, road textures and lines, real light posts and
  power lines, bins, mailboxes, house detail and colours, neighbourhoods; Street
  View as look-only reference via a per-street survey file; animals = real animated
  models. **Next:** OSM extras (lots, fences, power, lamps, paths) → big buildings as
  real outlines → survey + build the home block from Street View.

- **OWNER NOTES, 2026-12-06 (recorded, not fixed yet):**
  - **Creature sound: every single one of its sounds needs a rework.** They sound
    extremely bad, with crackly effects. Redo the whole set from the free libraries
    (clean sources, no crackle/clipping; check each cut at the game's playback level).
  - **No jumpscares and no death animations exist yet.** Both still to do (C1).
  - **The creature must always spawn out of view** (the no-pop-in rule; check every
    spawn and despawn path, not just the main one).
  - **Playable area is too big.** The owner wanted *relative* Fruitport: the village and
    what's around it, not the whole township. Outside it: roads that lead on to the
    highways, and the edges closed off in-world by roadblocks, deep forest (where the
    creature gets you: story/Wilderness.js, no text ever), water. The map data can stay
    bigger than the play area (scenery past the closures), but the player never
    gets past them. Boundary to be drawn with the owner (dev map, M). CITY.md "Play area".

## Earlier (2026-12-06, late): title v3 shot, snow fixed, city scope
- **Title v3 shot:** long lens (40°) from the far sidewalk, the house fills the frame and
  sits right of the logo; the street runs between camera and house so passing cars wash it.
  Each shot carries its own fov; `restoreFov()` gives the player's fov back under black/tape.
  Atmosphere `title_snow` thinned (fog 0.0105, bluer sky light). Checked on auto and Chromebook.
- **Snow and rain never rendered before this fix:** the weather billboards faced away from the
  camera and were backface-culled. `world/Weather.js` is now DoubleSide; snow flakes are small,
  varied and slightly stretched (owner: "real snow, thin particles").
- **Menu sounds done:** real tape-deck clicks (ui.select), ui.back, ui.page (whoosh with the
  camera glide), ui.tape_insert at the start of the opening. Owner gave blanket OK for downloads.
- **Engine decision (owner, 2026-12-06): stay on three.js.** Unreal can't run in a browser;
  Unity's web build is weaker than its desktop one. Don't relitigate.
- **Map importer done:** `node tools/map/import.mjs` → `assets/map/fruitport/` (height, NLCD land
  cover, roads, buildings, places). See CITY.md "The importer". **Next: load it in the game**
  (Terrain.heightAt / forestAt / vegetation from the rasters, road ribbons, building extrusion).
- **City scope:** `docs/world/CITY.md`: origin (0,0) = 211 5th Ave (43.12875, −86.15942);
  Fruitport High = 357 N 6th Ave, one block west; Calvary (owner to confirm) across Pontaluna;
  Wescos, Speedway, Pomona Park, police (5825 Airline Hwy) placed. The OSM box misses the
  south end of the township, so a second extract is needed. Next step: the importer.
- **Scan guide v2:** wardrobe, lighting, phone settings, checklist (`docs/characters/SCAN_GUIDE.md`).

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
**THE OWNER'S NEWEST ORDER (2026-12-06): ROADMAP.md, the ★★ section.** Title
screen (waiting for the owner's reference clips) -> the Fruitport-map city ->
real-life lighting -> C1 continues. Done this session:
- **Sound library:** 55 cuts from 37 approved Pixabay sounds (kills, creature
  voice and body, scare hits, presence drone loop). In manifest.json and
  LICENSES.csv. Breathing/sniffing exist but CAST §5 says it never breathes, so
  they're unused so far.
- **Title transitions and the VHS opening** (see ROADMAP ★★ 1). Esc/click skips
  the tape; Esc doesn't pause the game while the tape plays.
- **Map data downloaded** (owner approved): `tools/map/source/fruitport_osm.json`
  (Overpass extract of 43.112..43.210 N, 86.212..86.060 W) and `fruitport_dem.tif`
  (USGS 3DEP, 1240x1090 float32, same box). Not committed; re-download with the
  same box.
- **Kill clips (WIP, not exported):** `kill_bite` passes check_clips;
  `kill_pin` still clips (forearm R through thigh R mid-rake); the last fix
  (wind-up at (-0.28,-1.8,1.2)) is in clips.py but wasn't re-baked.
- **Owner feedback to act on (C1):** gaps on the arms and legs, blood still
  outside the mouth (right cheek flap), white blowout up close, clips don't blend,
  weak run, no climbing yet, needs snow tracks, claw marks, particles, all sounds.
  **New direction:** the creature first appears as a near-human (the owner's own
  scanned likeness) and tears out of the body, leaving the corpse.
- **Creature GLBs are not on GitHub:** the repo's LFS budget is used up. They're
  only on the home PC (rebuild with the pipeline, ~50 min).
- **Test rule:** mute the game in browser tests (suspend `wren.audio.ctx`).

0. **THE OWNER'S NEW ORDER (2026-12-04): ROADMAP.md, the starred section.**
   C1 the creature (everything) -> C2 the people -> C3 camera, acting, world
   look -> then the game, with a new opening (wake in the house to a ringing
   phone; Mom says take out the trash; real bag and lid physics) and a story
   rewrite. **C1 is in progress** (spec: docs/characters/CREATURE_BUILD.md §1).
   The creature is a scripted SDF sculpt (tools/creature/: sdf.py, head.py,
   body.py, build.py; clips.py for the game clips; check_clips.py; export.py;
   out/ is git-ignored) and **it's in the game** (src/characters/CreatureModel.js,
   CreatureAnimator.js, render/CreatureMaterial.js + shaders/creature.js,
   entities/LeaningMan.js swaps it in off camera).
   **Pipeline:** `blender -b --python tools/creature/build.py -- [--quick]` ->
   `blender -b out/creature.blend --python clips.py` (~25 min, every frame keyed)
   -> `blender -b out/creature_anim.blend --python check_clips.py` (must print
   CHECK OK: nothing below the ground, no limb through another) ->
   `blender -b out/creature_anim.blend --python export.py -- [--quick]` (5 LOD
   GLBs + clips.json into assets/models/creature/). In-game capture:
   `node tools/showcase/capture.mjs tools/showcase/out_creature 1900 creature_director.js`.
   **Done 2026-12-04/05 (owner feedback):** hands turned palm-in; the neck seam;
   shoulder weights smoothed over the mesh (no skin stretch); a ground guard and
   a limb guard on every clip frame; the walk is now a **gorilla knuckle-walk**
   and the run a knuckle gallop; claws open for the lunge and a new **`rip`**
   clip (both hands, raking) used when he's within 2.2 m; neck look-at (yaw/pitch
   limits like a person); root motion; slope fitting and auto-crawl on steep
   ground. In-game look: shadow acne and his own flashlight shadow were
   blacking him out (the creature now skips the flashlight shadow lookup), hair
   is lit along the strand (normals carry the strand direction), skin tint 0.6.
   **The GLBs in assets/models/creature/ are a --quick export (1 K textures),
   not committed** (41 MB of binaries): ask the owner about Git LFS before
   committing models, or regenerate them with the pipeline.
   **Owner rules for this work:** no video renders until the animations, the
   texture bake and the hair are signed off; final renders at **1080p60**.
   **Next:** owner's review of wren_creature_ingame_v2.mp4 (sent 2026-12-05);
   the AO bake still comes out dark (mean 0.24, the fallback is used); the full
   (non-quick) build and export; the two kills (bite, pin-and-rip) with library
   squelches, then a sound download batch for approval.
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
