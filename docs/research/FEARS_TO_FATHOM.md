# What we take from Fears to Fathom (and what we don't)

*Fears to Fathom* (Rayll / RayllStudios) is our main reference for the
sub-genre: short, first-person, episodic, grounded horror told as survivor
accounts. This page records what's known about the series, what we learned
from it, and the **concrete changes** we're adopting. It's a study, not a
template. [ROADMAP §1](../../ROADMAP.md) has the originality rule we hold to.

## 1. The series (facts, with sources)
| Episode | Year | Premise (one line) |
|---|---|---|
| Home Alone | 2021 | A boy home alone at night is threatened by an intruder. Free. |
| Norwood Hitchhike | 2022 | A stranded driver is stalked at a motel while staff deny the threat. |
| Carson House | 2023 | A house-sitter's weekend turns dangerous. |
| Ironbark Lookout | 2023 | A fire lookout gets pulled into an unseen cult's activity. |
| Woodbury Getaway | 2024 | A cabin weekend with friends; the host and a hitchhiker are connected to an impostor. |
| *[Together]* Scratch Creek | 2026 | A co-op spinoff: a couple driving to a new job finds a town with a secret. |

- Made by **Mukul Negi ("Rayll")**, who started solo; the composer is **Nathan Hall**. Episodes are framed as allegedly real stories submitted by players. Episodes start around 20 minutes and grow to about two hours. Priced at roughly $5–10 each, with the first free. The score is described as **"downtempo and chill-hop"**: calm, not horror. ([Wikipedia](https://en.wikipedia.org/wiki/Fears_to_Fathom))
- Critics praised the **real-survival-story framing**. The most common criticism is **pacing**, mainly slow starts. (same source)
- Woodbury Getaway added **mini-game tasks**, more dialogue, and an **early alternate ending**: you can turn the car around before reaching the cabin. ([Steam](https://store.steampowered.com/app/2961530/), [Dot Esports](https://dotesports.com/indies/news/fears-to-fathom-woodbury-getaway-voice-actors-full-cast-list))
- Its retro VHS look is widely admired, and developers try to recreate it ([Unreal forum thread](https://forums.unrealengine.com/t/how-i-can-create-an-atmosphere-in-the-style-of-fears-to-fathom/2105593)). There are no official notes on how it's lit or post-processed, so section 2 is **our own observations as players**, not documented technique.
- **Literary ancestor we should name openly:** Shirley Jackson's *The Lottery* (1948), a town that chooses one of its own each year. Our Bargain descends from it, and we twist it: the lot is never random, and the thing that's paid is real.

## 2. What we learned → what we change

### Pacing
| Lesson | Our change |
|---|---|
| Chores are the genre's heartbeat, but slow starts are the #1 complaint. | **A hook every 3–5 minutes** in the chore section of every episode: a wrong detail, a sound, a phone call. E1 already has the porch light, the pills and the radio. Each episode doc gets a **"hook clock"** row checked at playtest. |
| Episodes grow longer and bigger over the series. | It's already our shape (70 → 60 → 65 → 60 → 100 → 45 min). Keep E1 tight: if playtests run over 75 minutes, cut Act I chores, not scares. |
| Mini-game tasks (cooking, cleaning, register) are memorable. | Every episode has **one signature task** with real physicality: E1 cooking, E2 the register and making change, E3 the camcorder, E4 typing the log and the mimic board, E5 the wicket-gate count, E6 the tape recorder. |
| An early bail-out ending (turn the car around) rewards players who listen to their gut. | **Add a "leave" ending to E1–E4**, each a short, sad, valid ending that also sets a Story State flag. E1: take Abel and drive to Ashby at S14 (Jen's car is there) → the roadblock, Pruitt, home again in disgrace (`tried_to_leave`). E2: walk off the shift at the payphone. E3: leave at S04. E4: leave the chair at S04. These are written into the episode docs at script lock. |

### Framing and lore
| Lesson | Our change |
|---|---|
| The "real account" frame is what people praise most. | We keep our own frame: each episode is **a VHS account recorded in 2006 by an adult survivor**. The game never claims to be true. The in-fiction 2006 recordings are the *why* of E6. |
| Ordinary human threats land harder than monsters. | Already our rule. Each episode's **first** threat is human, and the creature is never the first scare. |
| Ambiguous people (is he dangerous or just weird?) carry whole episodes. | Carl is friendly; Walt is kind and complicit; Sorensen is gentle. **No character's menace is announced** by music or lighting. |
| Lore through objects, radio and TV, not exposition. | **Five keepsakes per episode**, plus diegetic broadcasts (KWRN radio, a TV channel). New: the **Courier archive**, newspaper front pages from 1956–1996 collected as keepsakes and readable in the menu. |

### Lighting (our observations, turned into rules for our engine)
| Observation | Rule for Wren Hollow |
|---|---|
| Interiors are lit only by **practical lights**: lamps, the TV, the fridge, a stove coil. You can always see *why* a room is lit. | Every light in a level has a visible source. No fill lights. Ambient goes near zero indoors at night; the interiors kit enforces a **practical-only light budget** of 3–6 per room. |
| Night exteriors are **pools of light separated by true black**. | Already our look (lamp in-scatter, the Line). Add one rule: **gaps between lamps must read as black on a calibrated screen** (the brightness slider calibrates so the gap logo is *just* invisible). |
| The **TV's flicker** and **window light** make a room feel alive. | Add light types: `tv` (color-cycling flicker driven by the broadcast), `fridge` (on while open), `stove_coil` (orange, slow ramp), `dash` (vehicle), `phone_led` (the answering machine's blinking red). |
| A heavy video-tape filter sells "it really happened." | The **Tape filter** is a setting with 3 strengths. Off in gameplay by default, **on for openings, endings and E3's viewfinder**. Elements: grain, slight chroma bleed, head-switch noise at the bottom, a tracking wobble on cuts, the date/time stamp. |
| The **flashlight** is the player's only control over fear. | Already central (rule 1). Add: the **battery as a visible, physical thing** (swap D-cells by hand in an animation), flicker only from story or low battery, never at random. |
| Faces are rarely shown close and bright. | It matches CAST rule 4. Conversations frame faces in **half-light**: lamp on one side, dark on the other. |

### Sound (see [SOUND.md](../audio/SOUND.md))
| Lesson | Our change |
|---|---|
| A calm, non-horror score works *because* it contrasts with the dread. | Our soundtrack (made by you) leans the same way: warm, quiet, small-town. Diegetic music (KWRN, the church organ, the hymn) carries much of it. **No horror stingers on human threats.** |
| Silence is the scariest sound in the genre. | The **silence system** (SOUND.md §5): the wind and ambience can be pulled to near-zero on cue, and a Director rule makes silence a warning. |
| The world should be **dense** with small, real sounds. | Every interaction has a sound (SOUND.md §7). The target is that you never touch anything in silence. |

### Structure and business
| Lesson | Our change |
|---|---|
| A free first episode works as a funnel. | **E1 free**, E2–E6 paid (ROADMAP D3). |
| A co-op spinoff exists (2026). | Out of scope. We stay single-player; noted for later. |
| Streamers carry the genre. | **Streamer-friendly by design**: no licensed music anywhere (every sound is CC0 or royalty-free, and the music is yours), large-subtitle presets, and an optional on-screen "choice recap" so chat can follow the branches. |

## 3. The line we don't cross
We don't use its names, stories, characters, art, UI layout, title-screen
composition, fonts or music. Our yellow speaker names are a common subtitle
convention; our speaker colors are per-character and come from CAST.md. Our
menu is our own (ROADMAP P2 "Shell"). If a playtester says "this is just
Fears to Fathom," that scene gets redesigned.
