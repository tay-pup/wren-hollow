# Wren Hollow — The Town

Everything that exists in the valley in December 1996 (and what changed by 2006),
where it is, what's inside, and which episodes use it. Story context is in
[BIBLE.md](../story/BIBLE.md).

---

## 1. Coordinates
- **Map coordinates** in this document are meters, **E** (east) and **N** (north), with the origin at the **Alder Street × Cedar Avenue** intersection, the same origin the current build uses.
- **Engine axes:** three.js is right-handed with +y up. The current build treats **+z as north** (the transformer is at the north end, z = 198). That makes **+x west**. So: `x = −E`, `z = N`.
- **Elevation:** the valley floor at the origin is **700 m** above sea level (2,300 ft). Heights below are relative to that.

## 2. The valley
The Wren River runs **west** out of the Cascades toward Ashby and the Willamette
Valley. Wren Hollow sits where the valley widens for about 2 km before it pinches
again at Cutter's Dam, 3.5 km upstream.

| Feature | Where | Notes |
|---|---|---|
| **North ridge** | N +250 → +900, rising to +520 m | Second-growth Douglas fir and hemlock; snags from the 1960s cuts. The existing forest region. |
| **South ridge** | N −1,100 → −1,700, rising to +600 m | Steeper and darker; SR-9 is cut into its toe |
| **Wren River** | ~N −900, flowing west | 40–60 m wide, fast, gray. Ice shelves on the banks in December. |
| **Valley floor** | N −1,000 → +250 | The town |
| **Cutter's Dam** | E +3,600, N −720 | Where the valley pinches to 300 m |
| **Lake Cutter** (reservoir) | E +3,700 → +6,500 | Off-map east, visible from the dam crest |

**Weather, December 1996:** freezing rain → glaze ice on everything (wires sag,
branches snap at random). Fog pools on the river after dark. Snow on the north
ridge above +150 m only. Atmospheres: `alder_fog`, `woods_night`, `snow_night`,
`rain`, `underpass_violet`, `alder_blackout` (in `src/content/atmospheres.js`),
plus new ones per district (§9).

---

## 3. Map

```
 N
 ▲                              NORTH RIDGE (forest, snags)                                   ╔═══════════════╗
 │   +250 ......................................................................              ║  LAKE CUTTER  ║
 │         ▒ transformer + barricade (N+198/208)                                              ║  (reservoir)  ║
 │   +120  ══ Elm St ═══════╬════════════════════════╗                                          ╚═══════╤═══════╝
 │         ║  Willow  ALDER ║  Juniper               ║                                                  │
 │      0  ══ Cedar Ave ════╬══ (ORIGIN) ════════════╣   ← existing build: the                 ┌──────┴──────┐
 │         ║          St    ║                        ║     "Alder grid", 250 × 420 m           │ CUTTER'S DAM│
 │   −120  ══ Birch Ln ═════╬════════════════════════╝                                          │  ▓▓▓ PH ▓▓▓  │ ← powerhouse,
 │                   ● PIKE (412 Alder) / ○ WALT (413)                                          └──────┬──────┘    Cloakroom,
 │   −250            ║                                                                               │           adit → THROAT
 │      ⛪ CHURCH HILL ║   [school]                                               DAM ROAD ══════════╛   (under the north
 │    (Sorensen)  ║    ║                                                ═══════ pole 14 ═══════            ridge, −80 m)
 │   −560 ⛪church ║    ║                                    ══════════
 │   −650 ═══════ MAIN STREET ══╬═[square]═[Co-op 140]═[Grange]═══════╗
 │               (diner, PO, sheriff, video, bank)                    ║ Mill Rd
 │   −860 ═════════════ RIVER ROAD ════════════════════  ╔══ MILL (closed 1991) ══╗
 │   −900 ≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈ WREN RIVER ≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈║≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈╝≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
 │      ▭ RIVERBEND                                         ║
 │        TRAILERS          ════════ SR-9 ══════════════════╩═[overpass]═ RIMROCK ══════ to the pass ▶
 │      (outside the Line)  ◀ to Ashby (40 min)                           (outside the Line)
 │   −1100                         SOUTH RIDGE
 └──────────────────────────────────────────────────────────────────────────────────────────────────────▶ E
       −800      −400        0        +400      +800     +1200    +1600 …  +2400 …  +3200   +3600
```

The concept page ([docs/concept/](../concept/)) has a clean, to-scale version of this map.

---

## 4. Districts

| # | District | Bounds (E, N) | In the Line? | Status in the build |
|---|---|---|---|---|
| D1 | **The Alder grid** | E −135…+135, N −212…+212 | ✅ | **Exists** (prologue). Needs interiors and a south extension. |
| D2 | **Lower Alder** (100–300 blocks) | E −40…+40, N −650…−212 | ✅ | New. Houses both sides; the school; the path up Church Hill. |
| D3 | **Main Street** (downtown) | E −500…+600, N −700…−600 | ✅ | New. Two-story brick and false fronts, 1900–1960. |
| D4 | **Church Hill** | E −480…−240, N −620…−420 | ✅ | New. The church, Sorensen's Victorian, Margit's cottage. |
| D5 | **River Road** | E −700…+900, N −880…−840 | ✅ | New. Old workers' cottages facing the river. |
| D6 | **Riverbend Mobile Home Park** | E −820…−620, N −930…−870 | ❌ | New. 24 trailers. Outside the Line, the "lot" most years. |
| D7 | **The mill** | E +650…+1000, N −900…−780 | Partly (the mill road lamps) | New. Closed 1991: log pond, wigwam burner, sheds. |
| D8 | **SR-9 and the overpass** | E −2000…+2000, N −1000…−940 | ❌ | New. A state highway; its own lights on a timer. |
| D9 | **Rimrock Mini Mart** | E +1060…+1140, N −960…−900 | ❌ | New. E2's whole episode. |
| D10 | **Dam Road** | E +600…+3500 along the north bank | ✅ (72 lamps) | New. A drive corridor; pole 14 at E +1800. |
| D11 | **Cutter's Dam and powerhouse** | E +3450…+3750, N −850…−600 | ✅ (the source) | New. E3, E5, E6. |
| D12 | **The Throat** | Under E +3500, N −560, from −40 to −120 m | — | New. Underground. E5, E6. |
| D13 | **Pioneer Cemetery** | E −650…−560, N −400…−320 | ❌ | New. Small; seen in E6 (A, B). |

---

## 5. Directory: every named place

| Place | Address / position (E, N) | Who | Episodes |
|---|---|---|---|
| **The Pike house** | **412 Alder**, E −12, N −180 | Abel, Jen, Morgan (Daniel †1995, Tim †1974) | E1, E5, E6 |
| **Walt's house** | **413 Alder**, E +12, N −172 | Walt Hesketh | E1, E5 |
| The Delacroix place (empty) | 411 Alder, E +12, N −150 | Vacant since 1993 | E1 (wrong porch light) |
| Pole 22 (Pike service drop) | Alder, E −6, N −186 | | E4, E5 |
| The A-4 streetlamp | Alder, E −5, N −165 | On the Line, segment A-4 | E1, E4, E5 |
| North-end transformer + recloser | E −10, N +198 | | E1 (exists) |
| Dot Ferris's house | 220 Cedar Ave, E +60, N 0 | Dot; June (visiting) | E4 |
| The Halvorsens' | 610 Birch Ln, E +80, N −120 | Ray, Annie, Kit | E3 (Tape 13), E5 |
| The Pruitts' | 612 Birch Ln, E +100, N −120 | Hal, Tommy | E3 (Tape 13) |
| Ines Imbert's house | 305 Willow St, E −125, N −60 | Ines, Rosa | E2 (phone), E5 |
| **Wren Hollow Community Church** | Church Hill, E −320, N −560 | Margit Lund (organist) | E1 (bulletin), E4, E6 |
| **Sorensen house** (1898 Victorian) | 1 Church Hill Rd, E −390, N −470 | Deacon Lyle Sorensen Jr. | E5 (seen), E6 |
| Margit Lund's cottage | E −280, N −530 | Margit, Lise (weekends) | E3 |
| Wren Hollow School (K–12) | 210 Alder, E −45, N −420 | | E6 (closed) |
| **Town square** + First Light plaque | Main × Alder, E 0, N −650 | | Opening, E4, E6 |
| Sheriff substation | 60 Main St, E +60, N −660 | Deputy Pruitt | E2 (phone) |
| **Hollow Electric Co-op, dispatch** | **140 Main St**, E +140, N −640 | Dot, June | E4, E5 (radio), E6 |
| Co-op yard + substation | Behind 140 Main, E +180, N −600 | Trucks, poles, reels | E4 |
| **Wren Valley Grange Hall No. 412** | 400 Main St, E +420, N −640 | The Lamplighters' meetings | E6 (A: funeral) |
| Hollow Grill (diner) | 20 Main St, E −80, N −660 | | Background |
| Post office + US Mail drop box | 90 Main St, E +90, N −660 | | E4 (mailing the book) |
| Reel Time Video | 240 Main St, E +240, N −640 | | Background (Kit's tapes) |
| Ashby County Bank (closed 1994) | 10 Main St, E −20, N −640 | | Background |
| River Road 18 (the Marsh house) | E −300, N −860 | 1959's name | E4 (book) |
| River Road 31 (Okafor-Reyes) | E −120, N −860 | 1995's name | E4 (caller) |
| Riverbend trailer 4 | E −740, N −900 | 1966's name | E4 (book) |
| **Hollow Lumber Co. mill** | E +650…+1000, N −840 | Closed 1991 | Background; E6 (B) |
| **Rimrock Mini Mart & Fuel** | SR-9 at the overpass, E +1100, N −930 | Lou Imbert | **E2**, E6 (B) |
| **Pole 14, Dam Road** | E +1800, N −840 | Daniel's memorial | E3, E5 |
| Dam overlook | E +3350, N −640 | Plaque and binoculars | E3, E5 epilogue |
| Gene's caretaker cottage | E +3420, N −700 | Gene and Duke | E3 |
| **Cutter's Dam powerhouse** | E +3560, N −760 | Unit 1 (1957) | **E3**, **E5**, E6 |
| **Tailrace Adit 2 → the Ledger Wall** | Entrance E +3540, N −740; wall 200 m NNW, down 18 m | | E3, E5 |
| **The Throat** | Beyond the hatch, centered E +3500, N −560, floor −80 m | | **E5**, **E6** |
| 1956 pilot tunnel (exposed 2006) | Reservoir bed, E +3800, N −640 | | E6 (C) |

---

## 6. Interiors
Built with the interiors kit ([ROADMAP P2](../../ROADMAP.md)): rooms, doors,
switches, lamps, furniture and room-and-portal culling. **Every room has a
working light switch,** because light is the game.

### 6.1 The Pike house (412 Alder) — the most important set in the game
A two-story 1928 farmhouse with a basement. Peeling white clapboard, green
trim and a deep front porch. About 9 × 12 m.

```
GROUND FLOOR                                   UPSTAIRS
┌──────────┬───────────┬────────┐              ┌──────────┬────────┬────────┐
│ KITCHEN  │  DINING   │ MUDRM  │← back door   │ MORGAN'S │  BATH  │ MOM'S  │
│ wall ☎   │           │ ↓coal  │  (nailed E5) │ ROOM     │        │ ROOM   │
│ stove,   │           │ chute  │              │ (DAD box,│        │        │
│ window▷street         │(outside)│             │ bed→★)   │        │        │
├──────┬───┴───────┬───┴────────┤              ├──────────┴──┬─────┴────────┤
│ ½BATH│  HALL     │   DEN      │              │  HALL  ▤linen│  ABEL'S ROOM │
│      │ ☎machine  │ recliner,  │              │   closet     │ (top of      │
│      │ ▤closet   │ TV, heater │              │   ↑ stairs   │  stairs)     │
├──────┤ (candles) │ Daniel     │              └──────────────┴──────────────┘
│ ↓BSMT│  ↑stairs  │ photo      │
│ door │ FRONT DOOR│            │              BASEMENT
└──────┴─────┬─────┴────────────┘              ┌───────────────────────────────┐
         ═ PORCH ═ (light, glider)             │ FURNACE (corner: it leans    │
                                               │ here in E1)  ·  PANEL (Carl's │
                                               │ tape)  ·  shelves (emergency  │
                                               │ box)  ·  washer  ·  coal chute│
                                               │ ↑stairs (pull-chain bulb)     │
                                               └───────────────────────────────┘
```
**Set dressing:** 1970s kitchen (yellow, wood grain), 1980s den paneling, a
Christmas tree half-decorated (nobody had the heart this year), the hall
answering machine, a family-photo wall on the stairs with **one pale rectangle**
where a photo was removed (Tim's).

### 6.2 Walt's house (413 Alder)
Ground floor only is playable: the kitchen (lantern, rye, hat on the table), the
front room with the CB base station, VCR and TV, and the back door. A 1979
Co-op pickup out front with a light bar and floods.

### 6.3 Rimrock Mini Mart (E2)
```
┌────────── forecourt: 2 pump islands · ice chest · PAYPHONE · air ─────────┐
│  ┌──────────────────────────── STORE (glass front) ────────────────────┐  │
│  │ aisles ×3 (batteries! candles!)   COUNTER/register    coffee        │  │
│  │ cooler wall ──────────────────────  hot case          magazines     │  │
│  ├──── BACK OFFICE (VCR, quad monitor, safe) ─── STOCKROOM ── back door ─┤  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  RESTROOM (outside, side wall, key on hubcap)        GENERATOR SHED (25 m) │
└──── overpass pillars · SR-9 above · the dark ──────────────────────────────┘
```

### 6.4 Co-op dispatch (140 Main, E4)
Lobby (glass doors) → **dispatch room** (console, 3+1 phone lines, radio, the
**mimic board** on the long wall) → **Dot's office** (the cabinet, the cactus) →
**switch room** (heavy door, brass key: the supervisory cabinet, the T-1 remote) →
break room → **records vault** → back hall (breakable glass door) → the yard.

### 6.5 The powerhouse (E3, E5, E6)
- **Generator hall:** 40 × 18 m, 14 m high, tall arched windows. Unit 1 (a vertical Francis, mint green). Traveling crane.
- **Gallery:** the governor and the **red wicket-gate wheel**.
- **Control room:** analog board, the strip chart, the 1979 supervisory cabinet, the feeder board (**3B "Solstice"**, **T-1** lockout).
- **The Cloakroom:** paneled anteroom, 9 hooks, the bench, the lanterns.
- **Tailrace Adit 2:** a 1956 construction tunnel, 5 m wide, 4.5 m high, 1:11 slope, caged T-1 bulbs every 10 m, 200 m to **the Ledger Wall** (a bulkhead with 38 inscriptions and the hatch).

### 6.6 The Throat (E5, E6)
A natural basalt cavern, roughly 70 m across and 60 m high, irregular: glassy
black columnar walls, terraced ledges down to a floor that holds black water in
places. Ring ledges at −40, −55 and −70 m are reachable by 1956 steel ladders
and catwalk stubs. **T-1's last run**: 22 temporary fixtures on rusted pipe. In
2006 (C), the pilot tunnel enters at the lowest terrace. **Design rule:** every
area of the Throat must be lightable from some reachable spot, so the hold in
E5 is fair.

### 6.7 Other interiors (smaller)
Dot's living room (E4 S02) · the church (E6) · the Grange hall (E6 A) · Gene's
powerhouse loft (E6 B) · Rimrock 2006 with bars on the windows (E6 B).

---

## 7. The Line (Feeder 3B "Solstice")
**312 lamps in 24 segments.** Fed only by Unit 1 at the powerhouse. The
mimic board in dispatch shows each segment as a row of amber lamps with a
toggle. Lamp spacing is ~30 m in town and ~45 m on Dam Road.

| Segment | Route | Lamps |
|---|---|---|
| A-1 | Alder 100–200 blocks (Main → school) | 11 |
| A-2 | Alder 300 block | 6 |
| A-3 | Birch Ln | 9 |
| **A-4** | **Alder 400–600 blocks (the Pike house)** | **11** |
| B-1 | Cedar Ave | 9 |
| B-2 | Elm St | 9 |
| B-3 | Juniper St | 9 |
| B-4 | Willow St | 9 |
| C-1 | Alder 700–800 blocks to the transformer | 10 |
| C-2 | Church Hill Rd | 10 |
| C-3 | Main St west (square → church foot) | 12 |
| C-4 | Main St east (square → Grange) | 16 |
| D-1 | Main St far east → mill road | 10 |
| D-2 | Mill road | 12 |
| D-3 | River Road west | 20 |
| D-4 | River Road east | 20 |
| E-1 | Dam Road 1 (town edge → pole 10) | 18 |
| E-2 | Dam Road 2 (→ pole 14 … 28) | 18 |
| E-3 | Dam Road 3 (→ overlook) | 18 |
| E-4 | Dam Road 4 (→ powerhouse) | 18 |
| F-1 | Powerhouse yard and access road | 16 |
| F-2 | School and park loop | 13 |
| F-3 | Church Hill upper loop | 14 |
| F-4 | Town square ring and the plaque lamp | 14 |
| | **Total** | **312** |

**Not on the Line:** the trailer park, SR-9 (state timers), Rimrock, the mill
yard (dark since 1991), and the houses themselves (grid since 1979).

**In the engine:** the Line is data: a list of lamps, each with
`{ id, segment, pos, pole }`, loaded per district. LightManager already culls to
the nearest 16. Segment on/off is a single call that animates the strike
(pink sodium → amber, with *tink* and buzz) or the death (flicker, pop) per lamp.

---

## 8. Episode usage

| Location | E1 | E2 | E3 | E4 | E5 | E6 |
|---|---|---|---|---|---|---|
| Pike house | ●●● | | | | ●●● | ● |
| Alder grid | ●● | | ○ | ○ (board) | ●● | ● |
| Walt's | ○ | | | | ●● | |
| Main St / square | ○ (opening) | | ○ | ●● (window) | ● | ●● |
| Co-op dispatch | | | | ●●● | ○ (radio) | ● |
| Church Hill | ○ (opening) | | | ○ | ○ | ● |
| Rimrock + SR-9 | | ●●● | | | ○ | ● (B) |
| Dam Road | | | ● | | ●● | ○ |
| Powerhouse | | | ●●● | | ●●● | ●● |
| Adit + Ledger Wall | | | ●● | | ●● | ● |
| The Throat | | | ○ (hatch) | | ●●● | ●● |
| Reservoir bed | | | | | | ●● (C) |

●●● = the main set · ●● = a major scene · ● = a scene · ○ = seen or heard

## 9. Atmospheres to add
| Profile | Where | Look |
|---|---|---|
| `main_street` | D3 | Brick, sodium, light fog, shop-window glow |
| `riverside` | D5, D6 | Dense river fog to 4 m, blue-black |
| `highway_overpass` | D8, D9 | The existing `underpass_violet` mixed with mercury-vapor green at the pumps |
| `dam_dusk` | D11 (E3) | Low gold sun on ice, spray haze |
| `powerhouse_hall` | Interior | Warm tungsten, oil haze, dust in shafts |
| `adit` | D11 underground | No fog, cold-blue, hard falloff |
| `throat` | D12 | Near-zero ambient. Light travels short; black absorbs. |
| `daybreak` | Exteriors, end of E5/E6 | Pink-gold, long shadows, steam |

## 10. Build order and budgets (ROADMAP P3 → P4)
1. **P3 (Episode 1):** the Pike house interior (all 3 floors) · Walt's porch and kitchen · the A-4 lamps · pole 22 · Delacroix porch light.
2. **P4 (wider town):** extend terrain from 1,536 m square to a **5,120 × 2,048 m** streamed heightfield (192 m chunks, which already exist), with distant LOD rings. Build Lower Alder, Main St, Church Hill, River Road and the mill as **building kits** (false front, brick two-story, cottage, Victorian, trailer). The Line as data.
3. **P5 (E2, E3):** Rimrock + SR-9 + overpass (a separate streamed cell) · Dam Road corridor · the dam, the powerhouse interior, the adit.
4. **P6 (E4):** the Co-op interior; the mimic-board UI.
5. **P7 (E5):** the Throat (a separate scene loaded through the hatch with a fade).
6. **P8 (E6):** 2006 dressing passes (closed school, solar lamps, boarded houses per variant), the reservoir bed.

**Budget:** any street view stays within ENGINE.md §1 (4.16 ms). Downtown is the
densest: target ≤ 120 draw calls via building-kit instancing and merged
façades per block.

## 11. 2006 changes (E6)
| | C (First Light) | A (Keep the Lights On) | B (Lights Out) |
|---|---|---|---|
| The Line | Retired; county LED lamps on the grid | Still on Unit 1; a new digital mimic board | Gone; solar lamps, mostly broken |
| Co-op | Dissolved 1998 | Thriving; new building | Dissolved 1999 |
| Dam | Being removed; reservoir drained | Running | Running, barely (Gene) |
| Main St | Half the shops reopened as galleries and a brewpub | Same as 1996, freshly painted | Mostly boarded |
| Rimrock | Rosa owns it, open 24 h | Closed; Lou sold it | A fortress: Rosa, bars, floodlights |
| Pike house | Rented to a young family | Morgan's, empty | Abandoned; the porch light still works |
