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

| File | Source (URL) | Author | License | Changes made | Added |
|---|---|---|---|---|---|
| *(none yet)* | | | | | |
