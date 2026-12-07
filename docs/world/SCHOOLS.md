# The schools

The campus off 6th Ave and Pontaluna Rd, built so a local recognises it from any
angle (owner, 2026-12-06): the high school, the middle school and Edgewood Elementary,
their lots, the bus yard and garage, the stadium and the ball fields. No real names or
logos: the high school is **Wren Hollow High**; the tower reads **WHHS**.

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
| High school | `builders/school.js` `buildHighSchool` | One-storey brick wings on the OSM outline; the two-storey commons with the blue clerestory band; the gym (brick, a thin blue band); the auxiliary gym, the performing arts centre and the stage house. The entrance faces the drop-off loop: a buff stone tower with a pointed cap and WHHS down its face, a glass lobby, a blue canopy, three flags and a sign. |
| Front lot | `regions/campus.js`, `campusTrace.js` | Paved in `MapData.paveCampus`. Islands are curbed snow beds with young maples. Stalls run every 2.75 m along the traced aisles, rows parallel to the diagonal walk. |
| Lot lights | `campus_props.js` `buildLotLight` | 9.5 m poles. On at night as security lighting (the buildings are dark). By day the lens is unlit, like the street lamps. |
| Stadium | `campusTrace.js` `STADIUM`, `campus.js` | A standard 400 m asphalt track with eight lanes around the OSM football pitch; a snowed-over infield; home stands with a press box; four light towers; goalposts. |
| Bus yard and garage | `campus.js`, `school.js` `buildBusGarage` | About 30 buses nose-in along the stadium fence. The garage is a metal hall with six overhead doors on its yard face, plus the lower wing on the OSM outline. Containers sit to its west. |
| Ball fields | `campus.js` | Baseball and softball each get a backstop, foul fences, dugouts, an outfield fence and small bleachers. Tennis courts are fenced, and soccer has its goals. |
| Back field | `campusTrace.js` `BACK_FENCE` | A four-foot chain-link fence across the open field, between the middle school playground and the high school practice fields. |

## Checked angles (2026-12-06, Chromebook tier)
- From 6th Ave, against the Street View front, and from the front lot.
- The front lot from above, against NAIP.
- The whole campus from above, against NAIP.
- The stadium from above the home stands.
- The bus yard and the garage doors.
- From behind the high school toward the middle school.
- The front lot at night.

## Still to do
- The middle school and Edgewood Elementary, to the same standard: their own
  references, buildings, playgrounds and lots.
- The middle school playground: wood-chip beds with play structures and swings, a
  basketball court, and a shed pad (`back.png` area, x −470..−290, z −330..−250).
