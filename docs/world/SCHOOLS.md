# The schools

The campus off 6th Ave and Pontaluna Rd, built so a local recognises it from any
angle (owner, 2026-12-06): the high school, the middle school and Edgewood Elementary,
their lots, the bus yard and garage, the stadium and the ball fields. No real names or
logos: the high school is **Wren Hollow High**; the tower reads **FHS** (the owner's call, 2026-12-06: plain letters as on the real tower).

## Sources (and what each is allowed to be)
- **OpenStreetMap** (ODbL, "© OpenStreetMap contributors"): building outlines, the
  pitches, OSM parking lots and aisles, fences, bleachers.
  `tools/map/campus.mjs` → `assets/map/fruitport/campus.json`.
- **USDA NAIP aerials** (public domain), fetched per area with a small script
  (`node naip.mjs X0 Z0 SIZE out.png`, the game square to a 1000 px image). Traced by hand
  into `src/world/regions/campusTrace.js`: the front plaza, drop-off loop and east lot,
  its islands, the diagonal walk, the lot aisles, the back-field fence, the stadium
  track and the bus garage hall.
- **Google Street View**: visual reference only (colours, heights, what's on the
  facade). Never copied or traced.
- The 2016 lidar predates the new high school, so its heights come from the photos and
  `campusClear()` keeps lidar trees off ground that was built over since.

## What's where (game metres; x east, z south, origin 211 5th Ave)
| Piece | Code | Notes |
|---|---|---|
| High school | `builders/school.js` `buildHighSchool` | One-storey brick wings on the OSM outline (tan along Beech St). The middle is layered as the aerial shadows and the 6th Ave Street View show: the commons (11.5 m, brick under a blue clerestory storey) set back behind a curved two-storey brick band that runs both ways from the tower; the stage block behind it (as tall, five smoke hatches); a two-storey classroom block beside the diagonal corridor wing; the 7 m east block. South: the tall tan gym, the gable block with its glass entrance, the loading dock. The entrance: a buff stone tower about 14 m to the cap, FHS in big dark letters down its east face, a crest, the glass bay and blue box canopy, three flags and a sign. |
| Front lot | `regions/campus.js`, `campusTrace.js` | Paved in `MapData.paveCampus`. Islands are curbed snow beds with young maples. Stalls run every 2.75 m along the traced aisles, rows parallel to the diagonal walk. |
| Lot lights | `campus_props.js` `buildLotLight` | 9.5 m poles. On at night as security lighting (the buildings are dark). By day the lens is unlit, like the street lamps. |
| Stadium | `campusTrace.js` `STADIUM`, `campus.js` | A standard 400 m asphalt track with eight lanes around the OSM football pitch; a snowed-over infield; home stands with a press box; four light towers; goalposts. |
| Bus yard and garage | `campus.js`, `school.js` `buildBusGarage` | About 30 buses nose-in along the stadium fence. The garage is a metal hall with six overhead doors on its yard face, plus the lower wing on the OSM outline. Containers sit to its west. |
| Ball fields | `campus.js` | Baseball and softball each get a backstop, foul fences, dugouts, an outfield fence and small bleachers. Tennis courts are fenced, and soccer has its goals. |
| Back field | `campusTrace.js` `BACK_FENCE`, `CAMPUS_DRIVES` | A four-foot chain-link fence across the open field, between Edgewood's playground and the high school practice fields. The service drive (not in OSM) curves up past it to a turnaround loop, with a spur to Edgewood. |
| Edgewood Elementary | `school.js` `buildElementary` | (−282, −318) on Pontaluna, right behind the high school's back field. A long one-storey building in buff brick under a brown fascia, with a window ribbon. The gym and multipurpose room rise as two taller brick masses. An entrance canopy, a flag and a sign face the Pontaluna lot. The playground behind it (`ELEM_PLAY`) has five play structures and six swing sets in the wood-chip beds from the aerial. |
| Middle school | `school.js` `buildMiddleSchool` | (−845, −263), west along Pontaluna, with the baseball field between it and the high school. A comb of one-storey orange-tan brick wings under a deep blue fascia, with three tall brick masses. A blue-framed glass entrance sits at the west end of the front block, under a blank name panel, with a flag beside it. A sign stands in a planted island in the front lot, and five buses are parked in the east lot. |

## Checked angles (2026-12-06, Chromebook tier)
- From 6th Ave, against the Street View front, and from the front lot.
- The front lot from above, against NAIP.
- The whole campus from above, against NAIP.
- The stadium from above the home stands.
- The bus yard and the garage doors.
- From behind the high school toward Edgewood, over the fence and the playground.
- Edgewood and the middle school from Pontaluna, against their Street Views.
- The front lot at night.

- The whole high school from straight above (an orthographic top view with the NAIP
  photo laid over it), then its massing against the 6th Ave Street View by angle: the
  blue ends at the same bearings as in the photo.

- The north (Edgewood playground, the cul-de-sac, the diagonal drive) and the west
  (the walk to the stadium, the concrete lot, the drive to Beech St) against NAIP.

- Piece by piece from above with NAIP over it: the high school front (plaza, beds,
  stalls, south lot), the stadium, the bus row and garage (and its staff stalls),
  Edgewood's playground (beds, gaga pit, walks, fence), the middle school and its
  play structure, and the trees and roads round the campus.

## Winter and wear (`render/shaders/weather.js`)
- Walls: water streaks under every ledge, dull patches, rust on steel, flaking paint on
  siding and planks. Walls only; `wearUniform` (0..1) scales it.
- Glass: frost blooms, close up only (far panes stay dark).
- Flat school roofs are a membrane (metal surface), so they hold their snow; icicles
  hang from every parapet, the gable eaves and the door canopies (seeded by position).

## Still to do
- The drop-off loop's crossings have no ramp pads yet (only the front walk ends and
  the 6th Ave walk at both lot entrances do).
- The south lot's curb returns at its exits, and the Beech St walk's setback (the
  real one is about 10 m from the road's centre).
- The middle school's back (the practice field) from the ground, against Street View.
- Farther angles at night.
