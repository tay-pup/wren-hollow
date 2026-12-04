> The full plan (sources and licenses, the license ledger, buses, the silence system and the complete SFX list) is in [docs/audio/SOUND.md](../../docs/audio/SOUND.md). This file is the quick list of what the current build plays.

# Sound library

The game plays **real recorded audio only**. Nothing here is synthesized. Until a file exists, its sound is skipped silently (the console logs it once), so you can fill the library in any order.

## How to add a sound
1. Drop the file at the path listed in [`manifest.json`](manifest.json) (for example `sfx/footsteps/grass_01.ogg`).
2. Reload. That's it.

To add a **new** sound, add an entry to `manifest.json` and play it from code with `game.audio.play('my.id', { position })`, or hook it to an event in `src/content/sound_events.js`.

Manifest fields: `files` (random pick per play), `bus` (`sfx` · `ambience` · `music` · `voice` · `ui`), `volume`, `pitch` `[min,max]` random range, `loop`, `refDistance` / `rolloff` (3D falloff), `minGap` (seconds before it can retrigger).

## File format
- **OGG Vorbis, 44.1 or 48 kHz**, ~q5–q6. Mono for anything positional (footsteps, creature, objects). Stereo for ambience beds and music.
- Normalize one-shots to about −3 dBFS peak, loops to about −18 LUFS. Trim silence at the start.
- Loops must loop seamlessly (crossfade the ends in your editor).

## Where to get realistic sounds (check each license)
| Source | License notes | Good for |
|---|---|---|
| **Sonniss GameAudioGDC bundles** (free yearly) | Royalty-free, commercial use, no attribution | Everything: foley, ambience, weather, electrical |
| **Freesound.org** | Per-sound: filter to **CC0** to avoid attribution; CC-BY needs credit; avoid NC for commercial | Specific one-shots (lamp buzz, breaker, porch creaks) |
| **Pixabay Sound Effects** | Pixabay Content License: free commercial use, no attribution | Ambience, footsteps, UI |
| **ZapSplat** | Free tier requires attribution; paid removes it | Foley, creature layers |
| **BBC Sound Effects** | RemArc license: personal/educational/research only, **not commercial** | Reference only |
| **Record your own** | Yours | Footsteps on real surfaces, doors, trash cans, flashlight clicks |

Keep a `CREDITS.md` with source, author, license and URL for every file you use.

## The list (Phase 0 needs these)
**Footsteps** (3–4 variations each): grass, concrete/sidewalk, wood porch, dirt, snow, gravel/rock. Boots, medium pace.
**Player:** jump (cloth rustle), heavy landing, tired breathing ×2, heartbeat loop.
**Tools:** flashlight click on/off (a real metal 2-D cell flashlight), equip rustle.
**Objects:** trash bag pickup, metal trash can lid, breaker/transformer reset clunk, transformer hum loop, sodium street lamp buzz loop, lamp pop/die ×2, distant power-down, distant power-up, radio squelch ×2.
**The Leaning Man:** wood/bone creak "appear" ×2, heavy slow footsteps ×3 (layer a boot step with a pitched-down knee crack), wet slow breath, a soft "vanish" (cloth whoosh + air).
**Stingers:** sighting ×2 (low string swell or bowed metal), caught (sharp hit).
**Ambience beds (stereo loops, 1–3 min):** quiet night town (distant traffic, crickets off-season = none, faint hum), light wind, rain, night woods. One-shots: distant dog barks ×2.
**Music:** title theme loop, chase loop.
**UI:** select, objective chime, achievement.

## Coming in later phases
Truck (engine idle/rev, doors, hydraulics of the bucket lift, plow blade), radio voice lines for Dot (record with a friend through a cheap radio speaker), Old Hush breathing and stirring (layer slowed-down large-animal breaths), camcorder motor + tape hiss, door knocks for the Callers, snow creaks for the Drift, interior room tones, church bell, dam spillway, reverb impulse responses (`ir/outdoor_street.wav`, `ir/underpass.wav`, `ir/woods.wav`).
