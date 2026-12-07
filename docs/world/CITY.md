# Wren Hollow on Fruitport's map (the city build)

*Owner order, 2026-12-06 (ROADMAP ★★ step 2). This replaces the invented valley
in TOWN.md as the game's map. TOWN.md's story places (the Pike house, the Line,
the powerhouse) get re-homed onto this map as the story rewrite reaches them.*

## The idea
The whole game world is **Fruitport Charter Township, Michigan, on its real
map**, plus a ring of the surrounding townships, where the closures begin (the
roads out, the woods, the creature's ground). It is still called **Wren Hollow**
in the game. Every road, the lake, the forest, the schools and the shops sit
where they really are, at their real size.

## Rules for this build
- **Geometry comes from open data only:** OpenStreetMap (roads, building
  outlines, land use, water, forest) and USGS 3DEP (terrain). Credit in the game
  and docs: "© OpenStreetMap contributors" (ODbL) and "USGS 3DEP". The school
  campus also uses USDA NAIP aerials (public domain) for hand tracing; see SCHOOLS.md.
- **Google Maps, satellite and Street View are visual reference only:** what a
  house looks like, its siding, porch, roof colour, how a store front reads,
  interiors. Never trace their geometry or copy their images into the game.
- **No real business names or logos.** Every store gets a Wren Hollow name and
  its own sign (the Wesco becomes, say, a "Lakeshore Fuel"; Speedway a
  different made-up brand). Schools and churches keep their role, not their
  name: "Wren Hollow High", "Calvary" → an invented church name.
- **Private homes are generic.** Houses match the real ones' shape, size,
  roof and colour, but no house numbers or names on the real addresses beyond
  the street layout itself. 211 5th Ave is used only as the start point.
- Raw data stays in `tools/map/source/` (gitignored). Only the converted game
  tiles ship.
- Every quality tier must still run it (Chromebook → Ultra): the city streams
  in tiles, and all loading happens out of view (the no-pop-in rule).

## The data we have (downloaded 2026-12-06)
| File | What | Box |
|---|---|---|
| `tools/map/source/fruitport_osm.json` | Overpass extract, every node/way/relation | 43.112–43.210 N, 86.212–86.060 W (≈12.3 × 10.9 km) |
| `tools/map/source/fruitport_dem.tif` | USGS 3DEP elevation, float32, 1240 × 1090 (≈10 m) | same box |

Counts in the extract: 4,594 road ways, 669 buildings, 209 amenities, 69 shops,
130 waterways, 202 natural features, 90 land use areas, 9 railway ways.

**Gaps:** OSM maps only 669 buildings, mostly the commercial strips; most
houses are missing. Homes are placed from the address points along each road
and filled in procedurally where there's no outline, sized and styled from
Street View reference. The box's south edge (43.112 N) cuts off the bottom of
the township; a second extract is needed for it and for the outer ring.

## The importer (done 2026-12-06)
`node tools/map/import.mjs` (0.7 s, no packages) turns the raw data into
`assets/map/fruitport/`:
- `height.bin`: Int16 decimetres above the start point's ground (187.0 m), 10 m
  grid, 1234 × 1483 cells (x −4270..8070, z −11000..3830). Relief is gentle: the
  lake sits 10.5 m below the start, the highest ground 26 m above.
- `cover.bin`: one NLCD 2021 land-cover class per cell, OSM water burned in.
  Mix: 29% deciduous forest, 14% woody wetland, 7% mixed, 4.5% evergreen, 31%
  developed, 7% farm fields, 1.6% water.
- `map.json`: 9,352 roads (kind, width, lanes, street names), 1,569 building
  outlines, water, forest and land-use outlines, 182 places (kind only, no brands),
  and the named places above in game metres.

Sources added: **USGS NLCD 2021 land cover** (public domain, 30 m, from MRLC's WCS,
`tools/map/source/nlcd.tif`) and a second OSM extract for the south strip
(43.090–43.1125 N, `fruitport_osm_south.json`). Previews:
[whole map](fruitport_map_preview.jpg), [the village](fruitport_village_preview.png)
(map data © OpenStreetMap contributors, USGS).

**Still missing:** the area west of 86.212 W (the rest of Spring Lake toward
Grand Haven) and the outer ring of townships; one more extract each.

**Microsoft footprints (added 2026-12-06):** OSM was missing most houses, so the
importer also reads Microsoft's GlobalMLBuildingFootprints (ODbL, quadkeys
030222123 and 030222301, `tools/map/source/ms_*.geojsonl.gz`): 15,081 added, 873
skipped as already in OSM, **16,650 buildings** in all. Each becomes its real
minimum-area rectangle (size and rotation), facing its nearest street.

## The 1 m lidar core (done 2026-12-06)
The owner: the hills, curves, ups and downs must all match. The 10 m grid
smeared them, so the 4 × 4 km around 211 5th Ave (x, z −2048..2048: the village,
the schools, the ravines, Pomona Park, the lake shore) now uses **USGS 3DEP 1 m
lidar** (bare earth, project MI_Muskegon_2015, flown April 2016, public domain).
- `node tools/map/fetch_lidar.mjs` downloads it from the 3DEP ImageServer in
  1024 m blocks to `tools/map/source/lidar/` (gitignored). The server keeps pixels
  square in degrees, so blocks are asked for as 1400 × 1024 pixels (0.73 × 1 m);
  a 1024 × 1024 request comes back stretched and 188 m off.
- `import.mjs` resamples them onto the game's 1 m grid and writes
  `detail.i16.gz` (4.2 MB): 5 cm steps, plane-predicted residuals, gzip.
- Checked against USGS's own point lookups: 186.80 vs 186.79 m at the house,
  within 16 cm everywhere tested (the 16 cm on a slope).
- In the game, `MapData.rawHeight` uses it and fades into the 10 m grid over its
  last 150 m; the terrain's nearest tiles drop to 32 m (1 m vertex spacing) so the
  ground you see is the ground you walk on. Chromebook: fine (115 MB heap).
- Compare: [10 m vs lidar around the house](fruitport_relief_compare.png). The ravines
  behind 5th Ave, the rail bed, road crowns and ditches are now there.

## In the game (done 2026-12-06)
`world/MapData.js` loads the files; `Terrain` takes heights, cover and canopy from
it; `world/regions/fruitport.js` builds roads (ribbons by kind, centre dashes,
sidewalks in developed areas, straight bridges), water, every building (full
`buildHouse` near the player by tier, simple blocks beyond), street lamps (sparse,
like the real village), power poles and the forest scattered by NLCD class.
Home = the house at 211 5th Ave (checked against satellite imagery). Colliders
are rotated boxes. Ultra: 327 full houses, 16,223 buildings; Chromebook: 29 and
761. The old valley (`alder.js`) is the fallback if the map fails to load.

## Play area (owner, 2026-12-06)
The game is **relative Fruitport**: the village and its surroundings, not the whole
township we imported. Past that, roads lead on toward the highways, and every edge
is closed in the world itself: roadblocks on the roads, deep forest (the creature
takes you there: `story/Wilderness.js`, never any text), water. The imported map
stays larger so there's real scenery past the closures; the player can't reach it.
The boundary line is drawn with the owner on the dev map (M) before more of the
township gets detailed, so detail goes only where the player can go.

**The line: `assets/map/fruitport/play_area.json`** (`outline`, game metres). Proposal
v1 (2026-12-06): the official village limits (OSM relation 134763, 2.6 km², kept as
`village` and drawn dotted) plus 180 m around Calvary, the middle school, the north
gas stations, Pomona Park and the library: 3.67 km², about 2.1 × 2.2 km. The south
edge runs into Spring Lake (water closes it); I-96 passes the north-east corner.
It crosses 22 roads (South St, Brooks Rd, East/West/North Fruitport Rd, Farr Rd,
Pontaluna, Airline, the I-96 ramps…) and 15 driveways: each gets a closure.
**Editing it:** dev mode (F8), M, then **B**: drag a point, drag a small dot to add one,
right-click a point to remove it, R resets. Edits are saved in that browser
(`localStorage['wren.playArea']`) and shown in place of the file; to make them
official, read that key (the browser pane, or ask the owner to paste
`localStorage.getItem('wren.playArea')` from the console) into `outline`.
The game doesn't enforce the line yet: closures come with the next steps.

## Accuracy plan (owner, 2026-12-06)
The owner's friends know every place in Fruitport, so placement has to be right:
- **Ground:** done for the core (lidar). Next: the rest of the township at 1 m,
  streamed in chunks out of sight.
- **Houses and buildings:** placement and footprint size are real (OSM +
  Microsoft). Heights, roof shapes and colours come next, from the owner's photos
  and Street View as visual reference (never traced).
- **Forest (done for the core, 2026-12-06):** Meta/WRI's 1 m canopy height map
  (Tolan et al. 2024, CC BY 4.0; `tools/map/fetch_chm.mjs` reads only the rows it
  needs from the 578 MB cloud GeoTIFF). `import.mjs` finds 23,506 crown peaks in the
  core (position, height, crown radius; none on roads, buildings or water) →
  `trees.bin.gz`, and the canopy at 2 m → `canopy.u8.gz`. The game plants each at
  its real height (species mix from NLCD), fills the woods under the measured
  canopy with smaller seeded trees (never taller than the canopy there; thinned
  on small tiers) and paints the forest floor from it.
  **Now from the 2016 lidar point cloud itself (owner OK'd LASzip, 2026-12-06):**
  `fetch_lpc.mjs` downloads the 36 LAZ tiles of MI_16CountiesFEMA2015 over the core
  (~400 MB, gitignored); `import_lpc.mjs` unpacks each with LASzip
  (`tools/map/source/lastools/laszip64.exe`, LAStools v2.0.5 release, free to use),
  converts Michigan South State Plane feet to game metres (Lambert conformal conic,
  checked: ground points sit 6.6 cm from the lidar DEM on average) and writes the
  highest hit above the bare earth per 1 m cell, plus first-return hit counts.
  `import.mjs` masks building roofs by footprint, finds **91,965 crowns** (median
  22 m tall; wires and poles rejected by hit count) and an evergreen measure per
  crown: leaf-off, pines stop most pulses (land-cover medians: evergreen 0.86,
  mixed 0.81, deciduous 0.65; 0.8 is the line). The game plants each crown at its
  real spot, height and kind, with only young understory seeded under them.
  Meta's canopy map stays as the fallback when the point cloud isn't there.
- **Wildlife:** no data source places individual animals; they'll be placed by
  real habitat (deer in the woods and field edges, geese and ducks on the lake,
  owls in the ravines, crows in town), sounds from the libraries only.
  **Owner: real animal models, fully animated (downloaded, rigged), never shapes
  made in code.** Licenses in the model ledger; never NC.
- **Everything on the ground (owner, 2026-12-06):** fences, guardrails, parking lots,
  driveways (and what they're made of), sidewalks, trails, road surfaces, lane lines,
  street lights, power lines, stop signs, mailboxes, trash and recycling bins,
  sheds, hoops, flower beds, neighbourhoods. Sources, in order:
  1. **OSM** (geometry): `amenity=parking` outlines, `barrier=fence|guard_rail|wall`,
     `power=line|pole` (real pole spots), `highway=street_lamp|stop`, footways and
     trails, `service=driveway`, `surface=*`, `lanes`, `place=neighbourhood`.
  2. **Big buildings as their real outlines** (OSM polygons), not one rectangle:
     the schools and churches are drawn as tilted boxes now.
  3. **Street View and the owner's photos (look only, never traced):** a survey file
     per street (`docs/world/survey/`), one row per house: siding and roof colour,
     stories, garage side, porch, driveway material, fence, mailbox, bins, sheds,
     yard things. The builder reads it; houses not surveyed yet stay seeded.
     First: the home block. Street View (Jul 2024) of the house on 5th Ave at West
     Beech: blue-grey two-storey, attached garage on the left, long seamed-concrete
     driveway, split-rail fence along the right yard, two post mailboxes at the road,
     blue bins at the garage, flower-bed island, small shed left of the drive,
     basketball hoop; 5th Ave is narrow asphalt, no sidewalk on that side, stop sign
     and yellow guardrail at West Beech.
- **Dev mode** (`ui/DevMode.js`, `ui/MiniMap.js`) is for checking all of this: F8,
  type tay_pup; V fly, T time, G weather, H home, N places, M the full map.

## Real outlines, roofs and driveways (done 2026-12-06)
- **Every building on its real outline.** `tools/map/import.mjs` writes each OSM or
  Microsoft footprint, simplified to 25 cm, to `buildings.bin.gz` (0.24 MB).
  - Non-house buildings (schools, stores, churches, barns, sheds) and L- or T-shaped
    houses go up on that outline (`world/builders/footprint.js`): a wall per edge, a
    collider per wall, and windows per floor on every wall.
  - Flat roofs get a parapet; boxy pitched ones get a gable.
  - This fixes the schools reaching into the road: before, each building was its
    bounding rectangle, so the high school's 7,300 m² became 18,000.
  - `MapData.buildingAt` keeps trees and shrubs out of the outlines.
- **Roof heights from the 2016 lidar.** Eave and ridge come from the laser hits on each
  footprint, for 1,841 buildings in the core.
  - Ridge ≈ 2 × median − eave, which ignores trees hanging over the roof.
  - House ridges: median 5.6 m, 90th percentile 8.6 m.
  - Houses take their storeys from the eave.
- **Paved ground from USDA NAIP aerial imagery** (August 2022, 0.6 m, near-infrared;
  public domain; Microsoft Planetary Computer mirror, `tools/map/import_naip.mjs`).
  - Pavement = grey, not dark, low NDVI.
  - Buildings and drawn roads are cut out, the mask is cleaned, and patches under
    10 m² are dropped.
  - The result is `pave.u8.gz` (1 m coverage, 0.5 MB); the terrain shader draws it
    as shovelled packed snow over concrete (`PAVE`).
  - That gives real driveways, lots and pads. OSM service ways inside the core are
    no longer drawn as 4 m strips.
- **Mailboxes and bins** go at each house's real driveway mouth: where paving runs in
  from the curb at least 5 m, found for 733 of 1,425 houses.
  - The other houses get a mailbox at the curb and no bins.
  - Bins are out at about half the houses.
  - Most misses are driveways hidden under tree canopy in the summer photo.
- **Closed at night (owner):** schools, stores, churches and offices have no lit
  windows; only homes do.

## House models: wings, real roofs, garages (done 2026-12-06)
The data-driven half of the owner's "both" answer: every house within house range is
built from its own data (`world/builders/house2.js`). Hand-picked downloaded models for
the story houses and landmarks come later (Sketchfab needs an account: ask the owner).
- **Wings** (`world/wings.js`, shared by the importer and the game): the outline, turned
  to face its street, is split into up to 4 rectangles: main block, attached garage, side
  wings. Each gets its own walls, roof and collider. Outlines more than 15° off square
  fall back to their bounding rectangle.
- **Roof shape from the lidar** (`import.mjs` "house roofs"): the hits over the main wing are
  fitted to flat, gable along, gable across and hip (least squares, outliers over 1.5 m
  dropped, a hip must win by 8%, a fit that sinks toward its ridge is rejected).
  Result: flat 130, gable 969, hip 170, gable across 324. Field `roof` (0 unknown).
  Side wings follow the main roof's kind and pitch, and never rise above it.
- **Roof colour** from the NAIP photo (`roofc`), darkened for night; tree-green
  readings fall back to a stock colour.
- **Garage:** the small wing (22–85 m²) nearest the real driveway mouth, one storey,
  with a panelled door on the wall facing the driveway. A long house with no garage wing
  and the driveway in front gets the door at that end of its front wall. 76 garages
  near home.
- **Detail:** framed windows on every outside wall, one row per storey, skipped where
  another wing covers the wall; front door and a shed-roofed porch on the main wing's
  front; gutters, downspouts, rake boards, chimney (about half).
- **Glass** (`SURF.glass` 12): dark windows reflect the sky (Fresnel) and catch the moon.
  Lit windows still glow. Only 6 lit windows per house also light the yard.
- **Later (owner, 2026-12-06):** the three schools (Fruitport High, Edgewood Elementary,
  Fruitport Middle) need full detail: recognisable entrances and facades, fields, soccer
  goals, sheds. For now they're flat-roofed outlines.

## Downloaded models, shovelled pavement, junctions (done 2026-12-06)
- **Models** (`world/Models.js`, `MODELS`): each is baked to one mesh per material,
  centred on its building, turned to face the nearest street, scaled to the real
  footprint (0.8–1.25, or fitted; at most 11 m tall). Glass becomes SURF.glass, and a few
  whole windows light up at night. Options per model: `yaw`, `fit`, `crop`, `ground`,
  `dark`, `drop` and `scrub` (remove brand text). Files stay local
  (`assets/models/`, gitignored); credits are in REFERENCES.md §4.
- **Pavement is shovelled** (`WorldMaterial.js` `shovelled()`): driveways and lots
  (aerial pave map, id 2), concrete (sidewalks, steps) and the models' low up-facing
  faces show bare pavement with a dusting and leftover patches.
- **Junctions:** `band()` writes how far each road corner is into a crossing road
  (0..1) as a negative surf.x; `roadSnow` fades berms and tracks by it.

## Game coordinates
Origin **(0, 0) is 211 5th Ave** (43.12875 N, 86.15942 W). +x is east, +z is
south, 1 unit = 1 m. Near the origin: 1° latitude ≈ 111,070 m, 1° longitude
≈ 81,240 m.

## The places the owner named
| Place | Real position | Game x, z (m) | In the game | Notes |
|---|---|---|---|---|
| **Start: 211 5th Ave** | 43.12875, −86.15942 | 0, 0 | the player's house | a house on a village street, one block from the high school |
| **Fruitport High School** | 357 N 6th Ave; campus 43.12996, −86.16387 | −362, −134 | Wren Hollow High, enterable | OSM way 31006585 (unnamed in OSM). Fruitport Community Schools' directory gives 357 N. Sixth Ave |
| **Calvary Church** | 43.13262, −86.16570 | −510, −430 | the town church | across Pontaluna from Fruitport High (owner confirmed 2026-12-06). OSM way 1011031652, unnamed in OSM |
| Fruitport Middle School | 43.13118, −86.16984 | −847, −270 | middle school | same campus row along Pontaluna |
| Edgewood Elementary | 43.13161, −86.16289 | −282, −318 | elementary | |
| **Pomona Park** | 43.12231, −86.15624 | 258, 715 | the lakeside park | on Spring Lake's east end; boat launch beside it |
| District library | 43.12417, −86.15575 | 298, 509 | library | |
| **Wesco (village)** | 43.13536, −86.15560 and 43.13480, −86.15490 | 310, −734 / 367, −672 | gas station + store | OSM has two stations 90 m apart here; check Street View which is real |
| **Wesco (north)** | 43.19013, −86.16411 | −381, −6817 | second station | toward Sternberg / Mount Garfield; there's a third at 43.20079, −86.18795 |
| **Speedway** | 43.12877, −86.15493 | 365, −2 | gas station | on the main road, 365 m east of the start |
| **Police station** | 5825 Airline Hwy (township) | to pin | police station, enterable | not in OSM by address; place from the township hall on Airline Hwy |
| Farr Park | 43.13768, −86.14224 | 1396, −992 | park | |
| **The highways** | I-96 and US-31 run through the box's west side | — | real highways, cars | I-96 ends at US-31 near the mall |
| The Lakes Mall strip | 43.15059, −86.20219 | −3475, −2426 | the big-box strip | dozens of stores; all renamed |
| **Spring Lake** | relation "Spring Lake" | west/south of the village | **the eerie lake** | see below |

## The lake
Spring Lake runs from the village west toward Grand Haven. It must be
**eerie**: still black water, mist sitting on it at night, docks and boat
lifts out of the water for winter, thin ice at the edges in December, the far
shore's lights reflected and wobbling, a sound bed of lapping, ice ticks and
distant dogs (library sounds only). Pomona Park and the boat launch are the
player's way down to it.

## The forest
The township is mostly **mixed second-growth forest** between the roads:
oak, maple, beech and white pine, with hemlock in the ravines and cedar in the
wet ground by the creeks. In December the hardwoods are bare and the pines and
hemlocks are full and dark: that contrast is what the owner means by "full
forest, not dead trees". Forest areas come from OSM `landuse=forest` and
`natural=wood`; every tree is placed by seeded scatter inside them, with
undergrowth, deadfall and snow.

## Build order (each step finished before the next)
1. **Importer** (`tools/map/`): OSM + DEM → game tiles (terrain height, road
   ribbons with sidewalks and curbs, building footprints, land use, water,
   forest masks). One-time node script; output to `assets/map/`.
2. **The start slice:** about 1 km around 211 5th Ave (the village, the
   schools, Calvary, Pomona Park, the lake edge, the Speedway and the Wescos)
   at full detail, the rest of the township as low-detail terrain and roads.
3. **Houses:** footprint-matched homes on the start slice, styled from Street
   View reference, with working lights, doors that open, and furnished
   interiors for the ones the player can enter.
4. **Stores, the school, the church, the police station:** enterable, real size.
5. **The whole township**, then the outer ring and the closures.
6. **Cars** (real 3D models, download approval needed per batch) and, later,
   people, commotion in houses, and traffic AI.

## Sources
- OpenStreetMap contributors, via the Overpass API and Nominatim (ODbL).
- USGS 3D Elevation Program, 1/3 arc-second DEM.
- Fruitport Community Schools building directory (high school at 357 N. Sixth Ave).
- Calvary Church's own description (meeting in Fruitport across from the high school since 2019).
- Fruitport Charter Township website (police at 5825 Airline Hwy).
