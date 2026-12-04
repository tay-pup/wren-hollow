# Voice — Recording Real Lines with Your Cast

You and your friends voice every character. This document turns ~1,860 lines
into files the game can play with lip-sync, and keeps it manageable for people
recording in closets on USB mics.

## 1. The flow
```
script (.wren) ──export──▶ actor scripts (CSV per actor)
                                │ record (booth F8 for scratch, Audacity/Reaper for finals)
                                ▼
assets-src/voice/<speaker>/<id>__t<n>.wav   + takes.csv (circled takes)
                                │ tools/voice/build.mjs
                                ▼
assets/voice/en/<speaker>/<id>.ogg|.m4a|.lip.json   + voice-manifest.json
```

## 2. Line IDs
- **Format:** `e<episode>_<scene>_<speaker>_<nnn>`, e.g. `e1_phone_jen_006`. Episode 0 is the opening (`e0_open_nar_001`).
- **Barks:** `bark_<speaker>_<topic>_<nn>` (`bark_mor_battery_low_02`).
- **System:** `sys_<thing>` (the menu voice, if any).
- **Speaker codes** come from the episode docs (`mor`, `nar`, `jen`, `abel`, `walt`, `dot`, `carl`, `sor`, `gene`, `pru`, `ines`, `lou`, `mar`, `ray`, `kit`, `lise`, `tom`, `ros`, `jun`, `dan`, `tim`, `hec`, `mari`, `sofi`, `marv`, `kwrn`, `osp`, `caller`).
- **IDs never change after recording** (ROADMAP §8 rule 1). Text edits after the lock create a **re-record ticket**: the build compares a hash of the current text with the text that was recorded.

## 3. File layout
| Path | What |
|---|---|
| `assets-src/voice/<speaker>/<id>__t1.wav` | Raw takes, 48 kHz / 24-bit mono WAV (in the repo, or shared storage if large) |
| `assets-src/voice/takes.csv` | `id, take, circled, actor, date, notes` |
| `assets-src/voice/roomtone/<actor>.wav` | 10 s of each actor's silent room (for splices and edits) |
| `assets/voice/en/<speaker>/<id>.ogg` + `.m4a` | Shipped audio (Ogg Vorbis q5 + AAC fallback) |
| `assets/voice/en/<speaker>/<id>.lip.json` | Rhubarb mouth cues |
| `assets/voice/voice-manifest.json` | Index of everything (§4) |

## 4. `voice-manifest.json`
```json
{
  "version": 1,
  "lang": "en",
  "lines": {
    "e1_phone_jen_006": {
      "speaker": "jen",
      "text": "Turn off the burner when it bubbles, he doesn't like it scalding.",
      "textHash": "9f2c41",
      "file": "jen/e1_phone_jen_006",
      "duration": 3.41,
      "lip": true,
      "mode": "phone",
      "splice": true,
      "words": [ { "w": "Turn", "t": 0.06 }, { "w": "off", "t": 0.31 }, { "w": "the", "t": 0.52 } ]
    },
    "e1_caller_caller_003": {
      "speaker": "caller",
      "as": "jen",
      "text": "Turn off... the porch light.",
      "file": "caller/e1_caller_caller_003",
      "duration": 2.24,
      "lip": false,
      "edl": [
        { "src": "e1_phone_jen_006", "in": 0.00, "out": 0.48 },
        { "gap": 0.90, "roomtone": "jen" },
        { "src": "e1_phone_jen_011", "in": 1.62, "out": 2.31 }
      ],
      "fx": "caller_phone"
    }
  }
}
```
- `words` (optional) holds word timings from the aligner (§7). It makes EDL editing exact and lets subtitles reveal word by word if we want.
- A line with no file yet is still listed (`"file": null`), so the game can show the subtitle and mark it **(temp)**. There's no robot voice: real voices only.

## 5. Recording guide (for you and your friends)
**Gear that's good enough:** any USB microphone, or a phone's voice-memo app in
lossless or WAV mode. **The room matters more than the mic:** record in a
closet full of clothes, or under a duvet fort. Turn off fans, the fridge
(remember to turn it back on) and notifications.

**Settings:** 48 kHz, 24-bit (or 16-bit), mono WAV. Peaks around −12 to −6 dBFS,
**never clipping**. Mic 15–20 cm from the mouth, slightly off-axis. A sock
over the mic works as a pop filter.

**Every session:**
1. Record **10 seconds of silence** (room tone) first. It's needed for edits and Caller splices.
2. Use the actor script: read the **context** column before each line.
3. **3 takes per line**, a short pause between them. Say the line ID before each block (not each take), or use the booth (§9), which names files for you.
4. Drink water; no dairy before sessions. Stop after 45 minutes and rest your voice.

**Delivery notes by mode**
| Mode | Direction |
|---|---|
| Phone | **Don't project.** People talk quietly into phones. Hold something to your ear, because it changes how you talk. |
| Thought | Close to the mic, quiet, almost a mumble. Not a whisper. |
| Narration (2006) | Ten years later. Tired, plain, not "performing a story." Sit down to record it. |
| Radio | Clipped, a bit louder, end with "over" only where it's written |
| Screams / gasps | Rare. Back off the mic 50 cm. Record last in the session. |
| **✂ Splice sources** | **Clean and even.** No overlaps, no laughs mid-line, a full breath before and after. Keep the pace steady, because these get cut apart. |

**Kids:** child roles (Tim, Tommy, Sofi) are recorded with a parent or guardian
present, who signs the release (§10). Short sessions.

## 6. Callers: processing the voice of the dark
Callers are the creature speaking with other people's voices (BIBLE §4 rule 5).
**Rule: a Caller only says words the real person said somewhere,** so Callers
are **splices of recorded lines**, never new recordings. That keeps it fair:
attentive players can recognize the source line, and the seams are part of the horror.

**How a Caller is made**
1. In the episode script, the source lines are marked ✂ / `#splice`.
2. The Caller line gets an **EDL** (edit list) in the manifest (§4): segments of source lines with in/out times, plus gaps filled with that actor's room tone.
3. The build renders the EDL, then applies the **Caller chain**:
   - **Seams left in:** each cut gets a 6–10 ms micro-repeat (a "stutter") and an abrupt breath edge. **Never smooth them.**
   - **Pitch drift:** ±15 cents on a slow LFO (0.2 Hz).
   - **Space that doesn't fit:** a large-hall reverb (3.2 s, ~25% wet) **even through a phone**, so the voice sounds like it's coming from a huge room.
   - **The device band-pass** for the mode (phone 300–3400 Hz, radio 400–3000 Hz, door low-pass 900 Hz, answering machine 500–4000 Hz).
   - Level dips of −2 dB at random syllables.
4. The subtitle shows the real person's name in the **wrong color** (DIALOGUE §6).

**The player's own voice.** When a player answers a Caller (`answered_caller`),
the Caller can reuse *that choice line* in the protagonist's voice (it was
recorded, so the rule holds).

**The one exception:** **Tim** (E5 S14, E6 C). Two lines recorded by a child
actor, never heard anywhere else, because Abel's memory is the source. It's
the only Caller with new words, and it's the one moment the rule bends.

## 7. The build: `tools/voice/build.mjs`
Needs **ffmpeg** and **Rhubarb Lip Sync** (free, open source) on the PATH.
1. Read `takes.csv` and pick each line's circled take.
2. **Trim** leading and trailing silence (keep 120 ms of padding).
3. **Clean:** high-pass 80 Hz, gentle de-ess, and optional `afftdn` noise reduction for noisy rooms (be careful).
4. **Loudness:** two-pass `loudnorm` to **−18 LUFS-I, −1 dBTP**, so all actors sit at the same level.
5. **Render Caller EDLs** and apply the Caller chain (§6).
6. **Encode** `.ogg` (Vorbis q5) and `.m4a` (AAC 96k).
7. **Lip-sync:** `rhubarb -f json --dialogFile <line.txt> <file.wav>`. Feeding it the line text makes it much more accurate. Output goes to `.lip.json`.
8. **Word timings** (optional): a forced aligner fills `words`.
9. **Write** `voice-manifest.json` with durations and text hashes, and print a report: missing lines, clipped takes, text changed since recording, and lines longer than their subtitle can show.

The **phone, radio and door filters are applied live** in WebAudio (so the
same file can play through a phone or in person). Only Callers are baked.

## 8. Locking cast and names (decision D4)
Names, genders and ages in the scripts are **tokens until the cast is locked**.
1. **`src/content/cast.json`** maps each character to an actor, name, pronouns and age:
```json
{ "morgan": { "name": "Morgan", "pronouns": "he", "actor": "TBD", "range": "baritone, late teens" } }
```
2. Scripts can use tokens where it matters: `{morgan.name}`, `{morgan.they}`, `{morgan.their}`, `{morgan.kid}` (son/daughter). The compiler fills them in. Most lines never need them.
3. **Lock day:** each actor reads 5 sample lines in the booth; you assign roles, finalize `cast.json`, and run `compile.mjs --lock`, which freezes the text hashes. After that, any change is a re-record ticket.
4. If a friend reads Morgan as a young woman, change `cast.json` **before** lock day, and every script, subtitle and UI string follows.

## 9. The scratch booth (F8)
A dev-only in-game recorder for hearing lines in context before final sessions.
- **F8** during any scene opens the booth on **the current or next line**: the text, the direction, and the lines before and after.
- **Record** with your mic (MediaRecorder, Opus). The take is saved in the browser (IndexedDB) and **immediately replaces the line in-game**, with an approximate lip-sync from the audio envelope.
- **Play the scene** with scratch takes to feel the timing. Re-record anything.
- **Export** a ZIP of scratch takes named by ID. These work as references for final sessions, or as finals if they're good.
- **Hidden feature for the credits:** after E6, the booth asks if you want to record *your own account*, one sentence, which plays over the final credits (stays local).

## 10. Consent, credits and AI
- **Release form** (one page, plain language), signed by every actor (and a guardian for minors):
  - Permission to use their recorded voice **in this game, its trailers and its store pages**.
  - Their **credit name** (or "uncredited").
  - A **promise from us: no AI voice cloning, no training models on their voice**, and their recordings aren't used in other projects without asking.
  - A way to ask for removal before release.
- **Credits** list every actor by role. Field recordists get credited the same way (SOUND.md).
- Keep the signed forms with the masters.

## 11. Actor scripts
`tools/voice/export-scripts.mjs --actor <name>` writes a CSV/printable sheet per
actor, sorted by scene:

| ID | Character | Context (what just happened) | Direction | Line | ✂ | Takes |
|---|---|---|---|---|---|---|
| e1_phone_jen_006 | Jen | Rushing; on her break outside the ER | Quick, fond, practical | Turn off the burner when it bubbles, he doesn't like it scalding. | ✂ | 1 2 3 |

## 12. QA
- [ ] Every line in the episode has a circled take (or a scratch take for playtests)
- [ ] No clipping; loudness within ±1 LU
- [ ] Lip-sync looks right on 10 random lines per character
- [ ] Every Caller EDL renders, and the seams are audible
- [ ] Text hashes match (no unrecorded edits)
- [ ] Release forms on file for every voice heard in the build
