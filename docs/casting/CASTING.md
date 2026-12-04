# Wren Hollow: Casting Sheet

> Fill in the **Actor** column, then lock the cast (VOICE.md §8). Everything
> technical about voice (line IDs, file layout, the manifest, the build, Callers)
> lives in [VOICE.md](../systems/VOICE.md). This page is the practical side: **who
> plays whom, where their lines are, how each role should sound, and how to get a
> crisp recording with the gear we actually have.**

**Casting plan from the owner:** the owner voices whichever role has the most
lines. That's **Morgan Pike** (lead in E1, E5 and E6, plus the adult narrator).
Female roles go to other people, probably the owner's sister first.

---

## 1. The roles

**Size** means roughly how much a role records. **Lead** is several hundred
lines. **Large** is 100+, **Medium** is 30–100, **Small** is under 30, and **Tiny**
is a handful. Exact counts come from `tools/voice/export-scripts.mjs` once it's
built (P2). **Scripts** say where every line for the role is written. **✂** means
some of the role's lines are Caller splice sources, so read them clean and evenly
(VOICE.md §5).

### Protagonists
| Character | Code | As written | Size | Scripts | How they should sound | ✂ | Actor |
|---|---|---|---|---|---|---|---|
| **Morgan Pike** (17, and 27 as narrator) | `mor`, `nar` | M | **Lead** | [00_OPENING](../story/00_OPENING.md), [E1](../story/E1_MAKE_DINNER.md), [E5](../story/E5_LONGEST_NIGHT.md), [E6](../story/E6_TEN_YEARS.md) | Natural, under-projected, a slight Northwest flatness. Mutters when he thinks out loud (closer to the mic). Narrator: same person ten years on, lower, slower, plain. | ✂ | **Owner** |
| **Rosa Imbert** (19) | `ros` | F | Large | [E2](../story/E2_GRAVEYARD_SHIFT.md), cameos in E5 | Dry, quick, alto. Gets **quieter**, not louder, when scared. | | |
| **Kit Halvorsen** (16) | `kit` | M | Large | [E3](../story/E3_TAPE_14.md), cameos in E5 | Fast talker, a bit nasal, cracks under stress. Adult narrator: a wry documentary voice. | | |
| **June Ferris** (20) | `jun` | F | Large | [E4](../story/E4_DISPATCH.md), cameos in E5 | Clear and precise, like she's reading a report even when she isn't. Cracks badly once (E4 S05). | | |

### Principals
| Character | Code | As written | Size | Scripts | How they should sound | ✂ | Actor |
|---|---|---|---|---|---|---|---|
| **Abel Pike** (80) | `abel` | M | Medium | E1, E5, E6 | Gravel, slow, old rural Oregon. Two registers: drifting (soft, confused) and lucid (hard, fast, terrified). | | |
| **Jen Pike** (41) | `jen` | F | Medium | E1 (phone), E5 | Warm and fast, with a "work voice" when stressed. **Recorded for the phone:** every E1 line is a Caller source. | ✂ | |
| **Walt Hesketh** (74) | `walt` | M | Medium | E1, E5 | A rough tenor, folksy, clipped. Hard to hear when he mutters. | | |
| **Deacon Sorensen** (70) | `sor` | M | Medium | E1, E3, E5 | Soft baritone, educated, a pastor's cadence. His scariest line should sound like comfort. | | |
| **Carl Voss** (46) | `carl` | M | Medium | E1, E2, E5 | Friendly, chatty, rural, a salesman's warmth. Says your name too often. | | |
| **Gene Abernathy** (61) | `gene` | M | Medium | E3, E5 | Deep bass, few words, slurs a little when drinking. His confession has to break. | | |
| **Dot Ferris** (66) | `dot` | F | Medium | E4 (her letter is the longest single read in the game), E1 radio | A smoky alto, warm, a lifetime of calm on the radio. | | |
| **Ines Imbert** (79) | `ines` | F | Small | E2 | Late 70s, a light French-Canadian accent. **Every E2 line is a Caller source.** | ✂ | |
| **Lou Imbert** (52) | `lou` | M | Small | E2 | Nervous and fast; swallows the ends of sentences. | | |
| **Ray Halvorsen** (44) | `ray` | M | Small | E0 radio, E3, E4, E5 | Mostly on the radio: exhausted, kind, a flat Norwegian-Oregon voice. | | |
| **Deputy Hal Pruitt** (50) | `pru` | M | Small | E2, E4, E5 | A calm cop voice with a radio cadence. Soft with Tommy. | | |
| **Lise Lund** (16) | `lise` | F | Small | E3 | Higher, quick, says "Kit" a lot. | | |
| **Margit Lund** (68) | `mar` | F | Tiny + song | E5 | A thin, clear soprano. Sings *Lead, Kindly Light* (public domain), a cappella. | | |
| **Tommy Pruitt** (12) | `tom` | M | Small | E4, E5 | **Child actor, 10–13**, with a guardian present and signing (VOICE.md §10). | | |

### Small parts and extras
These can be doubled: one friend can voice two or three of them if the voices are
different enough and the characters never talk to each other.

| Character | Code | As written | Size | Scripts | How they should sound | Actor |
|---|---|---|---|---|---|---|
| Daniel Pike (36, answering machine) | `dan` | M | Tiny (1 line) | E1 | Mid-30s, warm, a bit embarrassed. **Ideally the owner, a little brighter**, so father and son sound related. | **Owner?** |
| Tim Pike (9) | `tim` | M | Tiny (2 lines) | E5 S14, E6 | **Child actor, 8–11**, with consent. The only Caller with new words. | |
| Hector Delgado (36) | `hec` | M | Small | E2 | Warm, apologizes constantly. | |
| Mari Delgado | `mari` | F | Small | E2 | (See CAST.md §4.) | |
| Sofi Delgado | `sofi` | F (child) | Tiny | E2 | **Child actor**, with consent. | |
| Marv Kettering (58) | `marv` | M | Small | E2 (CB) | 50s, gravelly, a big laugh, CB-radio talk. | |
| Ruth Halvorsen (81) | `ruth` | F | Tiny (3 lines) | E1 S11 | Old, dry, unafraid of Morgan and very afraid of the street. Through a door chain. | |
| Gary Lindqvist (KWRN) | `kwrn` | M | Small | E1, E4 radio | A warm small-town night DJ. | |
| State police dispatch | `osp` | any | Tiny | E4 | Flat, procedural. | |

**The creature never gets a voice actor.** Its "voice" is the Callers: splices of
the lines above (VOICE.md §6). **No AI voices, ever** (CLAUDE.md).

---

## 2. Recording with what we have

### The short answer
**Use the FIFINE mic for everyone, in the same spot, with the same settings.**
One mic in one quiet, padded spot makes every voice sound like it belongs in the
same game, and that matters more than how expensive the mic is. Bring the mic
and a laptop to your friends, or have them come over.

Only use a phone if someone can't get to the mic. A modern phone recording a
lossless file (iPhone Voice Memos with **Audio Quality: Lossless**, or an Android
recorder app set to **WAV**) in a closet is good enough for small parts. Don't
use phones for the big roles: mixing phone and mic for one character sounds wrong.

**Never record over Discord, Zoom or a call.** They squash and noise-suppress the
voice, and that can't be undone. If a friend records at their house, they record
locally into a file and send you the WAV (Google Drive or similar). You can be on
a call with them at the same time to direct, as long as the file comes from
their own recorder, not the call.

### What makes it crisp
1. **The room, not the mic.** Record in a closet full of hanging clothes, or
   under a thick blanket draped over you and the mic. Hard bare walls make the
   "bathroom" echo that ruins voice lines. Turn off fans, heaters, the fridge
   (turn it back on after!) and phone notifications.
2. **Distance:** about a hand-span (15–20 cm) from the mic, speaking slightly
   past it, not straight into it. Put a thin sock over the mic, or stretch
   tights over a bent coat hanger, as a pop filter for "p" and "b" sounds.
3. **Level:** set the mic gain so normal talking peaks around **−12 dB** on the
   meter and shouting never hits the top (clipping can't be fixed).
4. **Turn off every "enhancement".** In Windows sound settings, open the FIFINE
   mic's **Properties**, then turn off **Audio enhancements** / noise suppression
   / AGC. Most FIFINE USB mics also have a **gain knob** on the mic; use that
   instead of software boost.
5. **Free software:** **Audacity**. Set Project Rate **48000 Hz**, mono, and
   export **WAV (24-bit or 16-bit)**. Don't apply effects; the build does all
   cleanup the same way for everyone (VOICE.md §7).
6. **Start every session with 10 seconds of silence** (room tone). Splices need it.

### Every session
- Read the line's **context** first, then do **3 takes** with a short pause between.
- Say the line ID out loud before each block, or later use the booth (VOICE.md §9),
  which names the files for you.
- Rest your voice every 45 minutes; water, no dairy before.
- Screams and gasps go **last**, 50 cm back from the mic.

### Where the files go
Name each file by its line ID and take, in the speaker's folder:
`assets-src/voice/<code>/<line id>__t1.wav` (e.g. `assets-src/voice/jen/e1_phone_jen_006__t1.wav`).
Put room tone in `assets-src/voice/roomtone/<actor>.wav`. Big WAV files aren't
stored in plain git (see `.gitignore`), so keep the masters in a shared Google
Drive folder; the processed `.ogg` files go in the game.

---

## 3. The splice system (built later, in P2)
You don't need to do any splicing by hand. The plan (VOICE.md §6–§7):
1. You record clean takes, and the tool picks the circled take for each line.
2. A **build script** trims, cleans and evens out the volume of every line the
   same way, so all actors match.
3. For the **Callers**, the script cuts words out of real recorded lines,
   following an edit list in the voice manifest. It leaves the seams audible on
   purpose, then adds the phone or radio sound and a too-big room echo.
4. **Lip-sync** files are generated automatically from each line.

**Before anyone records:** scripts get locked (ROADMAP rule 1), each actor signs
the one-page release (VOICE.md §10), and each actor reads 5 sample lines so roles
can be assigned (VOICE.md §8).
