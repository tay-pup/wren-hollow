# Art references

*Started 2026-12-04. Links and our own written notes only. **Never commit other
games' images, video or audio** (copyright). Originality rule: CLAUDE.md and
`docs/research/FEARS_TO_FATHOM.md` §3. A reference teaches us how a feeling is
made; we never copy a composition, layout, logo, scene or asset.*

## 1. Sources to look at
- **Fears to Fathom** (Rearing Sun): the official Steam store pages for each
  episode (search "Fears to Fathom" on store.steampowered.com) and their press
  material. Screenshots and trailers there are the official reference.
- **Real places, real nights:** street-level photos of small Pacific Northwest
  towns in winter (sodium and mercury-vapor lamps, porch bulbs, snow under
  lamps, wet asphalt). Flickr and Wikimedia Commons searches like "sodium
  streetlight snow night", "mercury vapor streetlight", "rural Oregon night
  street". These drive V2's lamp colors (the owner dislikes the bright yellow).
- **1990s home video:** VHS camcorder footage and VCR on-screen displays (blue
  "PLAY" screens, monospace date stamps, tracking noise). This is the source of
  our title cards, not any game.

## 1b. The owner's own photos (2026-12-04)
Four phone photos and a 4-second clip the owner took on a rural road on a wet,
foggy December afternoon (flat farmland, tree lines, a farmstead, a two-lane road
with poles and a pole-mount transformer, a car with headlights on in the rain).
They're the owner's own, so they could be committed later if the owner wants
(ask first); for now only these notes are in the repo. **For later steps
(V2 light, V6 weather and wet surfaces).**

- **Fog eats contrast, not just distance.** Tree lines 300–500 m away are
  mid-grey silhouettes with no dark values left; the nearest trees keep their
  near-black branches. The sky and the far ground meet in one pale grey band.
  Our fog should flatten *value* with distance, keep a slight cool tint, and
  never turn the sky blue-black in daytime scenes.
- **Bare deciduous trees read as fine branch lace** against the sky (dense
  twig tips, a few thick limbs), plus some dark conifers. Good target for V3.
- **Winter ground isn't one color:** muddy brown tilled rows, short bright
  green winter grass, straw-colored dead verge grass and weed stalks along the
  road edge, with a pale salt/sand line on the asphalt edge.
- **Wet road + headlights (the clip):** each headlight makes a long vertical
  **streak reflection** down the road toward the camera, broken up by the road's
  roughness, much longer than it is wide. The asphalt goes dark and glossy,
  puddles and tire tracks show as brighter smears, and the painted lines read
  brighter wet. Headlights are cool white with a slightly green-yellow cast in
  the haze, and bloom softly. This is V6's wet-road target (stretched specular
  reflections, not mirror reflections).
- **Rain on the lens:** out-of-focus droplet bokeh on the windshield at the
  bottom of the frame. A possible camera-only effect for in-car scenes (V9).
- **Poles and wires:** wooden poles with a crossarm, **two can transformers**
  mounted high, a fan of sagging wires at different heights crossing the road,
  a guy wire. Wires are thin dark lines that almost vanish against bright fog.
- **The farmstead at dusk:** white barns and sheds go grey-blue in fog, with
  **one or two small warm yard lights** already on. A tiny warm point in a big
  cold grey scene is the whole mood.
- The car in the clip is modern; we take only how the light behaves, never the
  vehicle (the game is 1996).

## 1c. Creature concept sheets from the owner (2026-12-04)
Four sheets, not committed yet (ask the owner before adding images). Notes:

1. **Painted sheet (signed "GH"):** a tall, gaunt grey humanoid. Long arms
   ending in **black-dipped hands** with long hooked fingers, a starved torso,
   bent knees. Poses: standing wide, **crouched on its heels** with a hand on
   the ground, from behind (hunched back, sloped shoulders), and **bent forward
   almost double**, head hanging, dripping. Face: a dark smeared mask, two small
   pale eyes in black sockets, long thin fangs, black fluid running down the
   chin and chest.
2. **Face studies (line art):** a split, peeled-back nose over bare teeth,
   white eyeless sockets; a plain human head with **two black-ringed glowing
   eyes**; a hairless figure with a too-wide stitched mouth and long clawed arms.
3. **Head variants A–D:** a bald head with small horns, a **vertical stitched
   seam** down the skull, **three eyes** (two on one side), a **stitched
   ear-to-ear grin** (open teeth in A, B, D; sewn shut in C; white glowing
   eyes and dripping in B).
4. **Full bodies A and B:** that head on a very long, hairy, emaciated body;
   **arms reaching the knees or lower**, long claws on hands and feet, dark
   slashes and stitches on the torso and legs. A: wide crouched stance facing
   the camera. B: hunched, one hand to its face, leaning.

**Against the current bible (CAST.md §5, the Neighbor):** the *body* matches it
well (stretched limbs, crooked lean, starved waist, long dark hands, never
standing straight). The *face* doesn't: §5 forbids teeth, a mouth, claws,
visible ribs and any face ("a person-shaped absence"). The owner decides how to
reconcile them (see HANDOFF).

## 2. What the owner's clips show (2026-12-04)
The owner sent five screen recordings of a Fears to Fathom menu and episode
start (with a streamer's face cam, ignored) plus one in-game screenshot. Our
notes on **why it works**, not what it looks like:

| What happens | Why it works | What we do with it |
|---|---|---|
| The menu is a **living 3D scene**, not a picture: snow falling, trees and wires moving in the wind, lit windows | The game's world is the menu; you feel the place before you play | Title v2 is a live Alder Street at night in light snow, with wind, wire sway and porch lamps (`ui/TitleScreen.js`) |
| The camera **glides** to a new framing for each menu page | Menus feel like moving through the place, not switching screens | Each page has its own shot on Alder; a smooth 2.8 s glide between them |
| **A car passes** on the menu, headlights sweeping the scene | One moving light source makes a still scene feel inhabited and a bit watched | A seeded car passes every 16–34 s with real headlight lamps that cast shadows |
| **Black title cards** in plain monospace: episode number, title, then a big date, before fading in | Sober, documentary feel: "this happened" | Ours are **VHS on-screen displays**: a blue PLAY ▶ screen, tracking noise, VT323 OSD text, our own order and wording. Same purpose, different object |
| The episode opens on a **desk lit by one lamp** with a CRT | One warm practical light in a dark room reads as real and lonely | Interiors (P3) are lit by practical lamps that cast shadows (V1 lamp atlas, V2 fixtures) |
| **Centered prompts and small serif subtitles** | Quiet, readable, never shouts | Our subtitles and prompts stay small and calm; our own fonts and colors |

## 3. What stays ours
- The town, the street, the houses and their layout: Wren Hollow, Alder Street.
- The VHS / home-video frame (tapes on the episode page, OSD cards), not black
  slates.
- Snow and the December 1996 setting, the co-op and the outage story.
- Our own fonts, colors, menu items and wording. Never their title layout,
  menu layout, logo treatment or episode-card wording.

## 4. 3D models: sourcing policy
The owner approved real 3D models (2026-12-04) for houses, interiors, decor and
small props, where a good model fits.
- **Licenses:** **CC0 first.** CC-BY only with the credit logged. **Never NC
  (non-commercial), ND (no derivatives) or "editorial only"**, and never models
  ripped from other games.
- **Sources:** Poly Haven (polyhaven.com/models, CC0), Kenney (kenney.nl/assets,
  CC0), Quaternius (quaternius.com, CC0), ambientCG (ambientcg.com, CC0
  textures). Sketchfab only with its license filter set to CC0 or CC-BY.
- **Format:** glTF/GLB, loaded with three's `GLTFLoader` (to be vendored into
  `vendor/three/`, no build step). Keep each prop small (Chromebook tier), and
  bake textures down to 1K or 512 where possible.
- **Ledger:** every model goes in the table below *before* it is committed.
- `assets/models/` is local only for now (Git LFS is full); `world/Models.js` lists
  the same models and the game falls back to data-built houses without them. Credits
  for these must also appear in the game's credits screen.

| File | Source (URL) | Author | License | Changes made | Added |
|---|---|---|---|---|---|
| `assets/models/american_house/` | https://sketchfab.com/3d-models/798ffaeadacf4e08a2665785422fb45d | AleixoAlonso | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/mayflower_371/` | https://sketchfab.com/3d-models/9784bb9cec634ccb911b889ef5cb1c57 | AleixoAlonso | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/mayflower_39/` | https://sketchfab.com/3d-models/1ff9aaa72bc24037ac3e3e08c9a35e33 | AleixoAlonso | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/glenwood_45/` | https://sketchfab.com/3d-models/686f14daaeef42fe82420890813002fd | AleixoAlonso | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/glenwood_45r3/` | https://sketchfab.com/3d-models/11938985da024a64b3d927c8ef9b8abe | AleixoAlonso | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/fleetwood_50/` | https://sketchfab.com/3d-models/bd4f4d5b7fca476cb7d260a605192bc2 | AleixoAlonso | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/ranch_style/` | https://sketchfab.com/3d-models/020c8c23a4f845c1852a89b089d0bcaa | rcfranklin | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/ranch_house_1/` | https://sketchfab.com/3d-models/b571a6ca64744add8ae09111e33ebfa2 | DLM (DLM96) | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/countryside_home/` | https://sketchfab.com/3d-models/6b456f3c136a462ba1b4147dde93df2a | deerdesign.vn | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/suburban_v2/` | https://sketchfab.com/3d-models/92b305cf37ad4b0daec1630028e4499c | Bogdan Strielecki (strielecki) | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/old_wooden_enterable/` | https://sketchfab.com/3d-models/7f496b3002d24341a618408cb8221e8c | YadroGames (yadrogames) | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/abandoned_house/` | https://sketchfab.com/3d-models/a0c01ce35a474545b805c0739806aace | Sengchor | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/old_wooden_house/` | https://sketchfab.com/3d-models/46a06fe6dbbe4be6999c5c51dde9ec4b | Major_Nasya | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint | 2026-12-06 |
| `assets/models/old_gas_station/` | https://sketchfab.com/3d-models/ad5f6816d35a4944a034b80443a62cfa | Wardster (WardsterSAW) | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint; sign lettering removed | 2026-12-06 |
| `assets/models/gas_station_e/` | https://sketchfab.com/3d-models/eeb913b90b4344ddbd7852f82a7ef160 | Elbolillo (Elbolilloduro) | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint; cropped to the station; parody store logo, pylon sign, backdrops, road and trees removed | 2026-12-06 |
| `assets/models/gas_station_d/` | https://sketchfab.com/3d-models/e8110747d251423f97c2f6c2f32e8ca4 | drcrazzie | CC-BY 4.0 | Textures shrunk (1024/512, JPEG), baked into one mesh per material, scaled to the real footprint; canopy lettering removed | 2026-12-06 |

## 5. Surface textures (CC0)

Scanned material maps for the buildings made from the map data
(`assets/textures/surfaces/`, loaded by `src/render/SurfaceTextures.js`). All from
ambientCG, CC0 1.0 (public domain, no credit required; credited anyway). Downloaded at
1K, resized to 512 px; colour and NormalGL maps only.

| File | Source | Licence |
|---|---|---|
| siding_col.jpg, siding_nrm.jpg | ambientCG Wood Siding 008, https://ambientcg.com/view?id=WoodSiding008 | CC0 1.0 |
| shingles_col.jpg, shingles_nrm.jpg | ambientCG Roofing Tiles 003, https://ambientcg.com/view?id=RoofingTiles003 | CC0 1.0 |
| brick_col.jpg, brick_nrm.jpg | ambientCG Bricks 105, https://ambientcg.com/view?id=Bricks105 | CC0 1.0 |
| planks_col.jpg, planks_nrm.jpg | ambientCG Planks 037 A, https://ambientcg.com/view?id=Planks037A | CC0 1.0 |
