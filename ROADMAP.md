# WREN HOLLOW — Production Roadmap (v2)

> *Keep the lights on.*

This is the master plan. It says what the game is, the order we build it in, and
what "done" means at each step. Nothing new goes into the game until the step
before it is finished. The engine's technical roadmap (renderer, performance
budget, extension contract) now lives in [docs/engine/ENGINE.md](docs/engine/ENGINE.md).

---

## 1. Where this is going

**Wren Hollow is an episodic first-person horror anthology.** One small Oregon
mountain town, one week before Christmas 1996, plus an epilogue ten years later.
There are **six episodes**, each about an hour long. Each one follows a different
ordinary resident through one night of a job or a chore that slowly goes wrong.
That's about **6–7 hours** of story and **8–10 hours** with every choice, ending
and secret.

Every episode has two layers of fear:
1. **People.** A stranger at the door, a man in a utility jacket who photographs
   houses at night, neighbors who know more than they say. These threats are
   grounded and human, and they come first.
2. **The thing in the dark.** Something that only moves where there is no light,
   and that this town has been quietly feeding since 1957. It stays ambiguous
   until Episode 3 and is undeniable by Episode 5.

The episodes interlock. They happen across the same five nights, characters
cross paths, and later episodes reveal what was happening off-screen earlier.
Choices and evidence carry from episode to episode and decide which of the three
endings you reach.

### What we take from Fears to Fathom
- **Episodes, not chapters.** Each one is self-contained, about an hour long, and
  stars a new protagonist. We can release them one at a time.
- **An "account" framing.** Each episode opens and closes with the protagonist,
  years later, narrating what happened to them.
- **Mundane work as gameplay:** making dinner, mopping a store, answering a
  switchboard. Horror leaks into routine.
- **Human threats first,** with a slow burn and few, well-placed scares.
- **Spoken choices.** You pick a reply and press **V** to say it out loud in the
  protagonist's recorded voice. Subtitles carry a colored speaker name.
- **Phones as a stage.** In 1996 that means landlines, answering machines,
  pagers, CB radios, payphones and talking through a closed door.
- **Believable people in close-up,** lit by warm interior lamps against a dark,
  grainy exterior.
- **A plain menu:** an episode list over a slow shot of a house at night.

### What is ours
- One shared town and one mystery across every episode.
- A creature with strict **rules** (light, looking, counting) that you play with.
- A human conspiracy, the **Lamplighters**, built around a 1957 bargain.
- The violet-fog, amber-lamp look of the foundation build.
- Persistent evidence across episodes and a true ending you have to earn.

**Originality rule:** we borrow structure and feel, never characters, plots,
names, places or dialogue. Our premises are our own: a teen caring for a
grandfather during an outage, a gas-station night shift, a camcorder film shoot,
a utility dispatcher's shift, a siege, and a return home.

---

## 2. Decisions needed before production

Each decision comes with a recommendation. Production phase P2 can't start until
D1–D3 are made.

| # | Decision | Options | Recommendation |
|---|---|---|---|
| **D1** | **How we make realistic humans** | **A.** All-code characters (current approach, much improved). Stylized realism, roughly PS2/PS3 era. **B.** Hybrid: principal humans authored as glTF models (MakeHuman/MPFB2 base meshes export as CC0), sculpted, dressed and textured in Blender, then driven by our engine's rig, animation, lip-sync and materials. Creature and background figures stay procedural. | **B.** Close-up conversations are the core of this genre. Faces, mouths, hair and cloth need sculpted and textured detail that code alone won't reach. See [CHARACTER_TECH.md](docs/characters/CHARACTER_TECH.md). |
| **D2** | **Voice scope** | Full VO for everyone / VO for principals with barks for extras / subtitles only | **Full VO for principals and protagonists**, a shared pool of 3–4 voices for extras, and narration in every episode. About 1,900 lines in total (§5). |
| **D3** | **Release model** | All six at once / episodic | **Episodic.** Ship Episode 1, gather feedback, then follow with each next episode. Every episode must stand alone. |
| D4 | Cast genders and names | As written / adjust to who's recording | Lock the script to your actual voice cast **before** recording (see [VOICE.md](docs/systems/VOICE.md) §8). Names and pronouns are tokens until then. |
| D5 | Content limits | — | No on-screen gore. Disappearances, implied violence and one implied murder. Target rating around "Teen". |
| D6 | Platform | Web only / web plus desktop wrapper | Web (itch.io) first. Desktop builds can come later; nothing in the engine prevents them. |

---

## 3. The documents

| Doc | What it holds |
|---|---|
| [docs/story/BIBLE.md](docs/story/BIBLE.md) | Tone, the full truth behind everything (1957–2006), the creature's rules, the Lamplighters, how the episodes connect, endings and the choice/flag map |
| [docs/story/00_OPENING.md](docs/story/00_OPENING.md) | The game's opening cutscene, shot by shot, with every line |
| [docs/story/E1_MAKE_DINNER.md](docs/story/E1_MAKE_DINNER.md) | Episode 1, fully scripted |
| [E2 Graveyard Shift](docs/story/E2_GRAVEYARD_SHIFT.md) · [E3 Tape 14](docs/story/E3_TAPE_14.md) · [E4 Dispatch](docs/story/E4_DISPATCH.md) · [E5 Longest Night](docs/story/E5_LONGEST_NIGHT.md) · [E6 Ten Years](docs/story/E6_TEN_YEARS.md) | Episodes 2–6: every scene, objective, choice and scare, with key dialogue |
| [docs/world/TOWN.md](docs/world/TOWN.md) | The whole town: map, districts, coordinates, every location and interior, which episode uses what |
| [docs/characters/CAST.md](docs/characters/CAST.md) | Every character: biography, face, hair, mouth, body, full wardrobe, posture, voice, plus a concept-art brief |
| [docs/characters/CHARACTER_TECH.md](docs/characters/CHARACTER_TECH.md) | Humanoid v2: skeleton, face rig, visemes, eyes, hair, clothing layers, materials, LODs, animation list |
| [docs/systems/DIALOGUE.md](docs/systems/DIALOGUE.md) | Dialogue system v2: script format, conversation modes, choices, subtitles, barks, memory |
| [docs/systems/VOICE.md](docs/systems/VOICE.md) | Real voice lines: IDs, file layout, manifest schema, recording guide for you and your friends, processing, lip-sync, consent |
| [docs/casting/CASTING.md](docs/casting/CASTING.md) | **Casting sheet:** every voiced role with a slot for the actor's name, where their lines are, how they should sound, and how to record crisp audio with our gear |
| [HANDOFF.md](HANDOFF.md) | Where the work stopped last and what to do next (read first in a new session) |
| [docs/concept/index.html](docs/concept/index.html) | Concept sheet: the cast to scale in wardrobe colors, palettes, the Neighbor, graphics v2 captures |
| [docs/audio/SOUND.md](docs/audio/SOUND.md) | The sound library: free sources and their licenses (Sonniss, Freesound CC0/CC-BY, Kenney, Pixabay), the license ledger, buses, the silence system, footsteps, the full SFX list |
| [docs/research/FEARS_TO_FATHOM.md](docs/research/FEARS_TO_FATHOM.md) | What we learn from the genre's main reference, and the line we don't cross |
| [docs/engine/ENGINE.md](docs/engine/ENGINE.md) | Engine roadmap and performance budget; **§6 Graphics v2** (quality tiers, far town lights, the flashlight, the mountain range, the woods hunt) |

---

## 4. Production phases

Sizes: **S** is a few sessions, **M** about a week of focused work, **L** two to
three weeks, **XL** a month or more. Each phase ends with an exit test that must
pass before the next one starts.

### P0 — Engine foundation ✅
Renderer, world, lamps, fog, rigged procedural humans, the Leaning Man, quests,
achievements, audio, title screen and the prologue. Details in
[ENGINE.md](docs/engine/ENGINE.md).

### P0.5 — Graphics v2 ✅ *(requested mid pre-production; [ENGINE.md §6](docs/engine/ENGINE.md))*
Five quality tiers from Chromebook to Ultra with auto-detect and dynamic
resolution. The town visible from the ridge (far lights, town glow, aerial haze,
fog culling). A photometric handheld flashlight. Quadtree terrain with a
procedural mountain range. The woods take you (an out-of-bounds hunt with no
UI).

### ★★ The owner's newest order (2026-12-06) — this comes before the 2026-12-04 list below
1. **The title screen, rebuilt** much closer to the owner's reference clips (the
   owner is resending them; match their quality and feel, **not** their layout:
   FEARS_TO_FATHOM.md §3). Transitions and the VHS opening are part of it.
   *Done 2026-12-06:* menu pages fade with the camera glide; the opening plays as
   a VHS tape through the game's own picture (`ui/TapeSequence.js`, post.js
   `uTape`), and the duplicate in-game title card is gone.
2. **A whole city on Fruitport Township's real map**, still named **Wren Hollow**:
   OpenStreetMap roads and building outlines plus USGS terrain (raw data in
   `tools/map/source/`, gitignored; credit "© OpenStreetMap contributors"). Real
   roads, sidewalks, downtown stores and shops, a police station, a school, real
   houses with working lights and doors you can open, people. No real business
   names or logos. Every tier must still run it. Only 669 buildings are mapped
   in OSM, so homes along the roads are filled in procedurally. Scope, places and
   build order: [docs/world/CITY.md](docs/world/CITY.md). Start: 211 5th Ave.
3. **Lighting by real-life rules:** inverse-square falloff, occlusion (AO and
   contact shadows), and how things read up close vs far (exposure adaptation;
   no blown-out white up close, like the creature's face in the flashlight).
4. **Then C1 continues** (CREATURE_BUILD.md §8): the reported bugs, motion from
   real reference, environment interaction, and the **human disguise** built
   from a 3D scan of the owner (docs/characters/SCAN_GUIDE.md), which it tears
   out of, leaving the corpse.

### ★ The owner's order from here (2026-12-04) — this overrides the phase order below
1. **C1, the creature: everything about it.** Model built as close to the
   owner's concept sheets as possible, materials, rig, animation, behaviour,
   terrifying jumpscares, brutal kills, realistic blood, horrifying sound. Spec:
   [CREATURE_BUILD.md](docs/characters/CREATURE_BUILD.md). Nothing else until
   it's done.
2. **C2, the people.** Models, voices, animation, eyes, hair, hats and
   accessories (this is V8 and decision D1).
3. **C3, camera, acting and the world's look.** The rest of Engine v3 (V2's
   remaining steps, V3–V6, V9).
4. **Then the game.** The current opening is **scrapped** and much of the story
   rewritten. The new start: **inside our small house, waking to a phone that
   rings until we pick it up**; that's where the game begins. Mom reminds us to
   take out the trash, and we do it, with realistic bag grabbing, a can with a
   removable lid and decent physics (V7). The rewrite of E1 and the bible comes
   with this step.

### P1.5 — Engine v3 *(requested 2026-12-04; [ENGINE.md §7](docs/engine/ENGINE.md); V1 and V2 step 1 done, the rest now runs inside C2–C3 above)*
A real engine to build every episode on: shadows, real lamps and bounce light,
wind with moving branches and grass, power lines, particles, weather, movement
and prop physics, and the character/face builder with clothes and accessories.
Nine steps, V1–V9, each passing on every tier. Art direction comes from actual
reference images first (`docs/art/REFERENCES.md`). P1's writing and casting
work continues alongside it.

### P1 — Pre-production 🔶 *(this document set)*
- Story bible, all six episodes, the opening, the town, the cast, and the system specs
- **Exit:** D1–D3 decided, Episode 1 script locked, voice cast assigned to roles

### P2 — Core systems v2 · **L**
No new story content in this phase; only the tools every episode needs.

| System | Why | Spec |
|---|---|---|
| Dialogue v2: script compiler, choices, **V to speak**, phone/radio/door/TV modes, barks, memory | Everything in the genre runs through it | DIALOGUE.md |
| Voice pipeline: manifest, build script (loudness, encoding, Rhubarb lip-sync), and an **in-game scratch recording booth** (F8 records a temp take for any line from your mic) | Lets you and your friends hear lines in context before final takes | VOICE.md |
| Cutscene timeline: camera rails, holds, fades, title cards, scripted NPC moves | Opening, episode intros, endings | 00_OPENING.md |
| Interiors kit: rooms, doors, light switches, lamps, furniture builder, room-and-portal culling | Five of the six episodes take place mostly indoors | TOWN.md §6 |
| Shadows: a lamp shadow atlas, plus the **"Tape" look** (grain, sharpening, chroma bleed, slight posterize) as a fourth style mode | Warm interior pools of light with deep shadows | ENGINE.md Phase 1 |
| Props: pick up, inspect and rotate, read notes, use phones, switch TVs and radios | Mundane-task gameplay | E1 script |
| Characters v2 (per D1): 65-bone rig, face rig, eyes, visemes, hair, layered clothing | Believable people | CHARACTER_TECH.md |
| Episode framework: episode-select menu, per-episode saves, a cross-episode **Story State**, end-of-episode choice summary | Anthology structure | BIBLE.md §7 |

**Exit:** a test room where a voiced NPC lip-syncs a three-choice conversation
under a shadowed lamp, at 240 fps on the reference machine.

### P3 — Episode 1 vertical slice: *Make Dinner* · **L**
- The Pike house: kitchen, living room, stairs, two bedrooms, bathroom, basement, garage
- Exteriors: Walt's porch and Ruth Halvorsen's porch at the north end; Alder Street gets its full prop pass
- Cast at full quality: Morgan (arms and hands), Abel, Walt, Carl Voss, Deacon (silhouette), the Leaning Man v2; Mom and Dot as voice only
- All Episode 1 voice lines recorded and processed
- **Exit:** five outside playtesters finish it in 60–80 minutes with no blockers, and at least three say it scared them. Then **release Episode 1.**

### P4 — The wider town · **L**
- Main Street downtown, SR-9 and the overpass, the river, the mill, the dam and powerhouse ([TOWN.md](docs/world/TOWN.md))
- World streaming by district; terrain generation moved to a Web Worker
- Ice-storm weather: freezing rain, iced wires, falling branches
- The Co-op bucket truck, drivable, with floodlights and a beacon

### P5 — Episodes 2 & 3 · **L**
- **E2 *Graveyard Shift*:** the Rimrock Mini Mart interior, register and stocking tasks, CCTV monitors, the generator, intruder stealth
- **E3 *Tape 14*:** camcorder mode (REC overlay, tape counter, zoom, video light), the powerhouse interior, tunnels and the Ledger Wall, a guard dog

### P6 — Episode 4: *Dispatch* · **M**
- The Co-op dispatch office, a multi-line switchboard, the wall "mimic board" of feeder lamps, CB radio, and stealth in the dark office

### P7 — Episode 5: *Longest Night* + endings · **XL**
- Survival in the dark Pike house with limited light sources
- Ally arrivals driven by earlier choices
- Driving the truck through the town while the Lamplighters walk the Line
- The Throat (the cave beneath the dam), three endings, and the credits

### P8 — Episode 6: *Ten Years* · **M**
- The 2006 town: a decay pass, the drained reservoir, the final descent and epilogues

### P9 — Polish & ship · **M**
- Accessibility (subtitle size and background, colorblind-safe speaker names, hold-to-skip), settings, performance and QA passes, store page, trailer and credits

### P10 — Co-op (owner's wish, 2026-12-04: "for wayyyy later") · **XL**, not scheduled
- 4–6 player co-op with lobbies and built-in voice chat
- A mode where one player plays the creature
- Several player characters (variations of our characters, each modelled and rigged)
- Until then, nothing is built for it. New systems just avoid blocking it: creature behaviour driven by intents a player could also give, no single-player assumptions baked into entity state, and character tech that supports variants.

### Milestones
| M | Contents | Gate |
|---|---|---|
| M1 | P1 done | Decisions made, scripts locked |
| M2 | P2 done | Systems test room passes |
| **M3** | **Episode 1 released** | Playtest gate |
| M4 | P4 done | The whole town is walkable at budget |
| M5 | Episodes 2 + 3 released | |
| M6 | Episode 4 released | |
| M7 | Episode 5 released | All three endings reachable |
| M8 | Episode 6 + the complete edition | |

---

## 5. Content budget

### Episodes
| Ep | Title | Protagonist | Night | Length | New locations | Voice lines |
|---|---|---|---|---|---|---|
| 1 | Make Dinner | Morgan Pike, 17 | Thu Dec 19 | 70 min | Pike house, Alder Street | ~260 |
| 2 | Graveyard Shift | Rosa Imbert, 19 | Fri Dec 20 | 60 min | Rimrock Mini Mart, overpass | ~300 |
| 3 | Tape 14 | Kit Halvorsen, 16 | Sat Dec 21 (day→dusk) | 65 min | Cutter's Dam powerhouse, tunnels | ~280 |
| 4 | Dispatch | June Ferris, 20 | Sat Dec 21 (night) | 60 min | Co-op dispatch office | ~340 |
| 5 | Longest Night | Morgan Pike | Dec 21 → sunrise Dec 22 | 100 min | Dark Pike house, the town, the Throat | ~460 |
| 6 | Ten Years | Morgan Pike, 27 | Dec 2006 | 45 min | 2006 town, drained reservoir | ~220 |
| | | | | **~6.7 h** | | **~1,860** |

### Characters needing voice (details in CAST.md)
**Protagonists:** Morgan (teen and adult narrator), Rosa, Kit, June.
**Principals:** Abel, Walt, Dot, Deacon Sorensen, Carl Voss, Gene Abernathy, Jen Pike, Ines Imbert, Lou Imbert, Ray Halvorsen, Tommy, Lise, Deputy Pruitt.
**Extras pool:** 3–4 voices covering truckers, the Delgados, callers and radio.
**Creature:** no voice of its own. The *Callers* reuse other characters' lines, processed (VOICE.md §6).

---

## 6. Changes owed to the current build
These get done in P2/P3, not now.
- [x] Prologue radio line: "Kit's stuck out on Route 9" → "Ray's stuck out on Route 9" (Kit is now a 16-year-old)
- [ ] The prologue's **hat figure** becomes **Deacon Sorensen** (a Lamplighter), not an anonymous NPC
- [ ] The prologue becomes Act II of Episode 1. The new Act I (kitchen, Grandpa, phone call) comes before it.
- [ ] The Leaning Man follows the rules in BIBLE.md §4, including *counting* and *don't wave*
- [ ] Achievements are replaced by the v2 list in BIBLE.md §9
- [ ] [docs/STORY.md](docs/STORY.md) is superseded by docs/story/

---

## 7. Risks
| Risk | Mitigation |
|---|---|
| Realistic humans in WebGL look uncanny | D1-B with a stylized-real target: grain, fog and warm light forgive a lot. Faces stay in shadow until a scene earns a close-up. |
| Voice quality varies between friends | The recording guide, one processing chain, a scratch booth to rehearse with, and a re-record budget of 10% |
| Six episodes is a lot | Episodic release; every episode reuses the town; Episode 1 proves the pipeline before any other content starts |
| Interiors cost performance | Room-and-portal culling, baked light where it never changes, shadow atlas limits (ENGINE.md budget) |
| Drifting too close to the inspiration | §1 originality rule: review every episode premise and character against it |

## 8. Working rules
1. **Script lock before recording.** Line IDs never change after recording; text edits after lock require a re-record ticket.
2. Every episode is playable start to finish with placeholder voice before final audio goes in.
3. Every scare gets a playtest note. If three playtesters don't react, cut it or move it.
4. Budgets are law: 240 fps target, 4.16 ms per frame (ENGINE.md §1).
5. Content goes in content files; the engine never names story things.
