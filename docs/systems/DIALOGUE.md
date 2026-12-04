# Dialogue System v2

Replaces the current `Dialogue.play / say` (which stays as a thin wrapper).
Everything people say, and everything the player answers, runs through this.
Voice files: [VOICE.md](VOICE.md). Scripts: [docs/story/](../story/).

## 1. Goals
- **Conversations happen in the world.** You can walk around, look away, pick something up. Nobody freezes, and the camera never locks hard.
- **Every line has a stable ID** that ties text, voice file, lip-sync and subtitles together.
- **Choices can be silent, timed or spoken aloud** (V to Speak).
- **Many modes:** face-to-face, phone, radio, through a door, TV, answering machine, narration, thoughts, barks.
- **Writers never touch JavaScript.** Scripts are plain text files.

## 2. Script format: `.wren` files
A small Yarn-like language. One file per scene: `src/content/dialogue/e1/phone.wren`.

```wren
title: e1_phone
mode: phone(jen)          // phone mode; Jen is on the other end
---
<<objective "Answer the phone">>
<<wait event="phone:pickup">>

Morgan: Pike residence. #line:e1_phone_mor_001
Jen: Morgan? Hi, honey, it's me. #line:e1_phone_jen_001 #splice
Jen: I'm out front of the ER in the cold, I've got two minutes, so listen. #line:e1_phone_jen_002 #splice

-> Hey, Mom. #line:e1_phone_mor_002
-> Two minutes? That's generous. #line:e1_phone_mor_003
    <<set $e1.wry = true>>
-> [silence] #timeout:8
    Jen: ...Morgan? Did I lose you? Stupid phone. #line:e1_phone_jen_003

Jen: Grandpa needs dinner. Real dinner. Not cereal, I'm serious. #line:e1_phone_jen_004 #mood:tired
...
<<if $e1.wry>>
Jen: And less lip, mister. #line:e1_phone_jen_019
<<endif>>
<<emit "phone:hangup">>
<<objective "Make Grandpa's dinner" "Give Grandpa his pills" "Take out the trash">>
Morgan: Soup, sandwich, pills, trash. Easy. #line:e1_phone_mor_010 #thought
```

**Syntax**
| Element | Meaning |
|---|---|
| `Name: text #line:id` | A line. The speaker name maps to a cast ID (CAST.md); `#line:` is required |
| `-> text` | A choice option (indent the lines that follow it). `[silence]` is the "say nothing" option. |
| `#timeout:8` | A timed choice: after 8 s this option is picked |
| `#thought` `#narrator` `#whisper` `#offmic` | Delivery tags (subtitle style, audio filter) |
| `#mood:x` | Expression preset (CHARACTER_TECH §4) |
| `#splice` | This line is a Caller source: record it clean (VOICE.md §6) |
| `<<set $flag = v>>` `<<if>> <<elseif>> <<else>> <<endif>>` | Variables: `$e1.x` is episode-local, `$story.x` is cross-episode (§7) |
| `<<jump node>>` | Go to another node |
| `<<wait 2.5>>` `<<wait event="x">>` | Wait for time or a game event |
| `<<emit "event" {json}>>` | Fire a bus event (quests, sounds, lights) |
| `<<objective …>>` | Set the HUD objectives |
| `<<cam lookat="abel" soft>>` | A gentle look assist (never a hard lock) |
| `<<anim abel "grip_wrist">>` | Play an animation on a character |
| `<<once>> … <<endonce>>` | Content shown only the first time |

## 3. Compiler and runtime
- **`tools/dialogue/compile.mjs`** turns `.wren` into JSON (`assets/dialogue/e1.json`) and checks that every `#line` ID is unique, that every jump target exists, that every flag is declared (§7), and that every line has a voice file or is marked `#temp`.
- **Dev mode hot-reloads**: edit a `.wren` file, save, and the next line uses the new text.
- **Runtime** (`src/systems/DialogueRunner.js`) runs a node as a coroutine. It emits subtitle, voice and lip events, waits for audio to finish (or reading time when there's no audio: `1.0 s + 0.065 s × characters`), and handles choices.
- **Interruptions:** if the player walks away mid-conversation (outside the mode's range), the speaker reacts (a bark: "Morgan? Where're you going?") and the node pauses; walk back and it resumes. Scripts can mark a node `#nointerrupt`.

## 4. Conversation modes
| Mode | Range / rule | Audio | Subtitle style |
|---|---|---|---|
| `face(id)` | The speaker must be within 6 m and roughly in view; looking away is allowed | 3D at the speaker's mouth | Speaker name in their color |
| `phone(id)` | Player within the **cord radius** (2.5 m from the base) | Receiver: band-pass 300–3400 Hz, slight one-ear bias, line hiss | Name + ☎ |
| `radio(id)` | The player holds the handset; **PTT** (hold E to talk) | 400–3000 Hz, squelch tails, static bed | Name + 📻 |
| `door(id)` | Through a closed door | Muffled (low-pass 900 Hz), from the door position | Name in grey |
| `broadcast` | TV and radio sets: interruptible, continues off-screen | 3D at the set | Italic, no name, only within 5 m |
| `machine` | Answering-machine playback | Tinny speaker (500–4000 Hz) | Name + ▶ |
| `narrator` | Openings and endings | Clean, centered, `tape` mix | Italic, no name |
| `thought` | The protagonist's inner voice | Close, dry, centered | Italic name |
| `bark` | Ambient one-liners | 3D | Only if within 8 m; shorter display time |

## 5. Choices
- **Up to 4 options** at the bottom of the screen. Number keys, mouse or gamepad. Silence is a real option, shown as `[Say nothing]`.
- **Timed choices** show a thin bar that drains. The default (`#timeout`) is picked when it runs out. No timers in calm scenes; timers in pressure scenes (the Caller, the wave).
- **V to Speak** (optional; off until the player enables the mic in Settings):
  - Hold **V** and say one of the options (or something close).
  - Recognition uses the browser's **Web Speech API** where it exists (Chrome and Chromebooks). Note in Settings that Chrome may send audio to its speech service.
  - **Fallback** (no speech API, or no match): **voice activity**. If you spoke at all, the closest option by length and keywords wins. If you held V and said nothing, that's `[silence]`.
  - **Callers listen.** If the mic is enabled and you **speak out loud while a Caller is on the line**, that counts as answering it (`answered_caller`), even without pressing V. The Settings screen says so plainly. It's opt-in, and it's the scariest feature in the game.
- **Choice memory:** options you've already explored in a branching conversation are dimmed (Fears to Fathom-style chats).

## 6. Subtitles
- **On by default.** Size S/M/L/XL, background box opacity, speaker colors (from CAST; colorblind-safe palette option).
- Format: `Name: text`. Name colors: Morgan `#e8c872`, Abel `#d9a66b`, Jen `#9fc4e0`, Walt `#c9a27a`, Sorensen `#b8b8c8`, Carl `#e0d070`, Dot `#e88a6a`, Rosa `#e07a8a`, Kit `#7ad0c0`, June `#a0d080`, Gene `#c07050`.
- **Callers use the real person's name in a slightly wrong color** (desaturated 40%). A tell for players who notice; nobody is told.
- **Sound captions** for story-relevant sounds: *[four knocks]*, *[the wind stops]*, *[a phone rings upstairs]*.
- At most two lines on screen. Long lines are split at punctuation.

## 7. Story State (cross-episode memory)
What carries between episodes (BIBLE §8). Stored **separately from episode saves**, so replaying an episode can change it.

```json
{
  "version": 1,
  "episodes": { "e1": { "completed": true, "ending": null, "completedAt": "2026-12-04T21:10:00Z" } },
  "flags": {
    "meter_reader_inside": false, "lied_to_carl": false, "waved_at_walt": true,
    "listened_to_abel": true, "dads_notebook": true, "answered_caller": false,
    "tried_to_leave": false
  },
  "keepsakes": ["e1_k1", "e1_k2", "e1_k5"],
  "evidence": ["dads_notebook"]
}
```
- **Declared flags only.** `src/content/story_flags.js` lists every flag with its episode, default, type and description. The compiler rejects undeclared `$story.*` names.
- **Defaults for skipped episodes:** if a player starts E3 without E1/E2, a **"Previously…"** card lets them pick the key choices or accept the defaults (the default is the "canon-neutral" choice in each case; for example, `waved_at_walt = false`).
- **Tape codes:** the whole Story State fits in a ~12-character code (bit-packed flags + a checksum), shown on each episode's end screen as a **VHS tape label**. Type it into another device (your Chromebook, a friend's PC) to carry your story over. It's also the share format.
- **Storage:** `localStorage` key `wren.story.v1`, plus an export/import in Settings.

## 8. Memory and variety
- Every node counts its visits. `<<if visited("e1_walt") > 1>>` handles "we already talked."
- **Topic memory per NPC**: characters remember what you told them. Example: Walt knows Abel told you about the dam, and Sorensen's E5 lines change if you told Walt.
- **Bark pools** never repeat the last 3 picks, and each bark has a cooldown.

## 9. Barks
Short context lines that make the world react without a conversation:

| Trigger | Example | Speaker |
|---|---|---|
| Battery under 20% | *"Come on, not now."* | Protagonist (thought) |
| Outside more than 3 min in E1 | *"Can't feel my fingers."* | Morgan |
| Staring into a dark gap more than 5 s | *"...There's nothing there. There's nothing there."* | Protagonist |
| Hearing knocks | *"One... two..."* (counting under the breath) | Protagonist |
| Turning off a light at night | *"Why did I do that."* | Protagonist |
| Walking away from an NPC | *"Morgan? You listening?"* | NPC |

Barks have priorities (story > warning > flavor), and a bark never plays over a line.

## 10. API and events
```js
game.dialogue.run('e1_phone');                      // start a node
game.dialogue.say('e1_walt_walt_001');              // one line by ID
game.dialogue.bark('morgan', 'battery_low');        // pick from a pool
game.story.get('waved_at_walt'); game.story.set('dads_notebook', true);
// events
'dialogue:start' {node} · 'dialogue:line' {id, speaker, mode} · 'dialogue:choice' {node, options}
'dialogue:chose' {node, index, via: 'key'|'voice'|'timeout'} · 'dialogue:end' {node}
'subtitle' {text, speaker, style, duration} · 'lip' {speaker, cues}
```
**Quests** can wait on any of these (`on: 'dialogue:end', when: d => d.node === 'e1_phone'`).

## 11. Migration from v1
`Dialogue.play([{s, t}])` and `Dialogue.say(t, s, dur)` keep working; they
generate anonymous lines with no voice. The prologue moves to `.wren` in P3
with the new IDs from [E1_MAKE_DINNER.md](../story/E1_MAKE_DINNER.md) (S06–S11).

## 12. Localization (later)
The `.wren` text is the English source. `compile.mjs --export-strings` writes
`strings.en.csv` (id, speaker, text, context, max length). Translations come
back as `strings.<lang>.csv`. Voice stays English, with translated subtitles.
