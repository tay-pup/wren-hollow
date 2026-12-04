# Sound — Sourcing, Mix and the Complete SFX List

**The rule:** we make two kinds of audio ourselves: **voice lines**
([VOICE.md](../systems/VOICE.md)) and **the soundtrack** (title, menus, the
few score cues, diegetic songs such as the hymn). **Everything else**
(footsteps, cloth, doors, wind, ice, rain, electrical hum, phones, cars,
dogs, the creature's knocks) comes from **free, commercially licensed sound
libraries**, edited and layered by us. Nothing is synthesized in code.

The target feel is **dense and eerie**: the world is full of small, real
sounds, so when the game takes them away (§5), the silence is enormous.

---

## 1. Where the sounds come from
Checked **2026-12-04** against the publishers' own pages. Licenses change, so
re-check before release. This is not legal advice.

### Tier 1: the core library
| Source | What | License (as published) | Use for |
|---|---|---|---|
| **[Sonniss #GameAudioGDC archive](https://sonniss.com/gameaudiogdc/)** | Free yearly bundles from professional SFX publishers. **2015 (9.0 GB), 2016 (12.9), 2017 (19.2), 2018 (29.3), 2019 (26.2), 2020 (48.2), 2021–23 (38.7), 2024 (23.5)**: about **207 GB**. There was no 2025 bundle; the **[GDC 2026 bundle](https://bedroomproducersblog.com/2026/03/16/sonniss-gdc-2026-bundle/)** (~7.5 GB) has its own page. | "Royalty free and commercially usable. **No attribution is required**… unlimited number of projects." Licensed for media production; **AI/ML training prohibited**. Don't republish the raw files unchanged. | **The backbone.** Foley, footsteps, doors, ambiences, weather, electrical, vehicles, impacts. Pro-quality 24-bit/96k WAVs. |
| **[Freesound.org](https://freesound.org/help/faq/)** | A huge community library. License is **per sound**. | **CC0:** no credit needed. **CC-BY:** credit required. **CC-BY-NC: never** (it can't be used in a sold game). | Specific, odd things: a 1970s wall-phone bell, a Polaroid eject, a CB squelch, a particular dog. |
| **[Kenney.nl](https://www.kenney.nl/support)** | Free game audio packs (UI, impacts, foley; RPG Audio includes footsteps and cloth). | "All game assets… are public domain licensed (**CC0**)." Attribution not required. | UI clicks and menu sounds; filler foley. |
| **[Pixabay Sound Effects](https://pixabay.com/service/license-summary/)** | A large free library. | Free commercial use, **no attribution**. You may not sell or distribute files **"on a Standalone basis"** (raw, unchanged). Items published before Jan 9, 2019 are CC0. | Ambience beds, extra variations. |

### Tier 2: allowed, but verify each file
| Source | Notes |
|---|---|
| [Mixkit](https://mixkit.co/free-sound-effects/) | Has a free SFX license that allows commercial use. We couldn't load the full license text, so read it on the download page before using anything. |
| [OpenGameArt](https://opengameart.org/) | Mixed licenses. **CC0 only**, or CC-BY with credit. |
| Field recordings by friends | Yours, if the recordist signs the same release as the voice cast (VOICE.md §10). Great for things no library has: *your* porch, *your* fridge. |

### Excluded
- **[BBC Sound Effects](https://sound-effects.bbcrewind.co.uk/)**: RemArc license, personal, educational or research use only. A sold game needs a paid license. **Don't use.**
- Anything **NC** (non-commercial), "personal use only", ripped from games, films or YouTube, or with no license stated.

### Finding things in 200 GB
Most Sonniss files (2019 onward especially) follow the **Universal Category
System** (UCS), a free naming standard: `CATsub_Description_Creator_Source.wav`.
We'll write a one-off **indexer** (`tools/audio/index-library.mjs`) that walks
the library folder and builds `library-index.csv`: path, UCS category, duration,
channels, sample rate and bundle. Then "find me wooden door creaks under 3 s"
is a spreadsheet filter, not an afternoon.

---

## 2. The license ledger (required)
Every shipped sound file has a row in **`assets/audio/LICENSES.csv`**:

```csv
id,file,source,original,url,author,license,attribution,notes
footstep.snow_fresh,sfx/footsteps/snow_fresh_03.ogg,Sonniss GDC 2019,FOOTSnow_Boots Fresh Walk 03_XYZ.wav,https://sonniss.com/gameaudiogdc/,(publisher),Sonniss GDC,no,trimmed + EQ
phone.wall_ring,sfx/devices/wall_phone_ring.ogg,Freesound,old_bell_phone.wav,https://freesound.org/s/123456/,someuser,CC-BY 4.0,yes,layered with 2 others
```
- **The build fails** if any file in `manifest.json` has no ledger row, or if a row says `CC-BY-NC`.
- **Credits are generated** from the ledger: every `attribution=yes` row goes onto the credits screen in Freesound's suggested format: *"name" by author (url), licensed under CC-BY 4.0*.
- Keep `original` exact, so any file can be traced back years later.

---

## 3. Pipeline
```
library/                (raw downloads: NOT in the repo, never shipped)
   └─ indexed → library-index.csv
assets-src/audio/sfx/   (our edited WAV masters, 48 kHz / 24-bit, in the repo)
   └─ tools/audio/build.mjs
assets/audio/sfx/       (shipped: .ogg + .m4a, normalized, trimmed, sprites)
assets/audio/manifest.json   (ids → files, bus, volume, pitch, loop, 3D)
assets/audio/LICENSES.csv
```
1. **Pick** from the index. Audition in context with the scratch tool (§9).
2. **Edit** in a free editor (Audacity, ocenaudio) or Reaper: trim, fade, de-noise, EQ, **layer**. Most good game sounds are 2–3 library sounds layered. Layering also turns them into our own derivative work, which is what the licenses expect.
3. **Master** WAVs go in `assets-src/audio/sfx/<category>/`.
4. **`tools/audio/build.mjs`** (a sibling of the voice build; it needs ffmpeg):
   - Loudness: one-shots peak at −3 dBFS, loops at −20 LUFS-I (ambience beds −24), with no clipping.
   - Encodes **Ogg Vorbis q5** and **AAC .m4a** (Safari fallback); the AudioManager picks by `canPlayType`.
   - Packs **short one-shots into audio sprites** per category (fewer requests, faster loads, and raw files never ship standalone).
   - Checks loops for clicks at the seam (crossfade check).
   - Verifies the ledger.
5. **Manifest** entries: the existing format (`files`, `bus`, `volume`, `pitch`, `loop`, `refDistance`, `minGap`), plus new fields `layer` (§5), `occlusion` and `surface`.

---

## 4. The mix
### Buses
```
master
├─ music        (yours)
├─ voice        (yours) ── phone / radio / door processing (VOICE.md)
├─ ui
├─ sfx
│   ├─ foley      the player's body: steps, cloth, breath, hands
│   ├─ interact   things the player touches
│   ├─ world      positional emitters: lamps, fridges, TVs, cars
│   ├─ devices    phones, radios, machines (often also a dialogue source)
│   └─ creature   knocks, creaks, presence
└─ ambience
    ├─ bed        room tone / exterior tone (never fully off, except dead air)
    ├─ wind       base · gusts · whistle · trees
    ├─ weather    freezing rain · ice ticks · drips · sleet on glass
    └─ distant    dogs · owls · cars on SR-9 · branch cracks · transformer pops
```

### Snapshots (mix states)
| Snapshot | When | What changes |
|---|---|---|
| `exterior_night` | Outdoors | Full beds; the wind is up |
| `interior` | Indoors | The outside comes through walls (low-pass 2.5 kHz, −8 dB; windows −4 dB) plus room tone and house creaks |
| `dialogue` | Face-to-face | Ambience −4 dB, distant −8 |
| `phone` | On a call | Everything −6 dB except the receiver; slight one-ear bias |
| `dread` | Director fear above 0.6 | Distant layer thins, wind lower, foley +2 dB (you hear yourself) |
| `silence` | Scripted (§5) | See below |
| `tape` | Openings, endings, E3 viewfinder | A VHS chain on master: 60 Hz–12 kHz band, light wow and flutter, hiss |

### Space
- **HRTF panning** (it already exists in AudioManager) for everything positional.
- **Occlusion** by portals: a sound in another room is filtered by the doors between, so a closed door muffles it and an open door doesn't.
- **Reverb zones** per room type: small wood room, tiled bath, basement concrete, store, powerhouse hall (huge), adit (long and metallic), the Throat (vast, dark, with a long pre-delay). Impulse responses come from free IR sets under CC0/CC-BY (ledgered like SFX), or an algorithmic reverb.

---

## 5. The silence system (turning off the wind)
Ambience is built from **independent layers**, each with its own level and fade.
Scripts and the Director can pull any of them, so a scene can go from a howling
storm to **dead quiet** and back.

```js
// in a quest step or Director rule
audio.ambience.set('wind', 0, { fade: 3 });            // just the wind
audio.silence('hush', { fade: 2.5, hold: 12 });        // preset
audio.silence('dead_air', { fade: 4, keep: ['hum'] }); // keep the transformer
audio.silence(null, { fade: 6 });                      // bring it all back
```

| Preset | What's left | Use |
|---|---|---|
| `quiet` | Everything at −10 dB | A calm moment, a conversation outdoors |
| `hush` | Room tone, the player's foley, near emitters. **Wind, weather and distant: out.** | "The storm's lull." Something is near. |
| `dead_air` | **Only the player**: breath, steps, cloth, plus one kept emitter (e.g. the hum). The bed goes to a −60 dB noise floor. | Right before a reveal. The player hears their own breathing. |
| `vacuum` | Even the player's foley is muffled (low-pass 800 Hz) | Once per episode at most: standing in the open near the creature |

**Rules**
1. **Silence is motivated.** Storms really lull. The wind drops as a front passes, so the world explains the quiet even when the player knows better.
2. **At most three `dead_air` moments per episode,** 4–20 s each. They're expensive. Spend them.
3. **The creature thins the world.** Within ~20 m in the dark, layers drop off in order (distant → wind → weather) in proportion to distance. Players learn to fear quiet before they've seen anything. That matches its rule: it drinks light, and the world seems to hold its breath near it.
4. **Coming back is gradual** (4–8 s): the wind returns first, then the rest.
5. **The player gets louder** in silence (foley +3 dB) so the quiet feels close, not broken.
6. **Accessibility:** a "Storm intensity" slider scales the wind and weather layers only (never silence events). Subtitles caption important silences: *[the wind stops]*.

---

## 6. Systems that pick sounds
### Footsteps (surface-aware)
The surface comes from the ground under the player (the zone or material ID).
Each surface has **walk ×6, run ×6, crouch ×4, scuff ×3, land ×2**, with random
pitch ±6%, random volume ±2 dB, and no immediate repeats. Two shoe classes:
**sneaker** (Morgan, Kit) and **boot** (Rosa, June, adults). Ice and snow
crunch loudness scales with speed. Running on ice adds occasional **slip
scuffs**.

| Surface ID | Where |
|---|---|
| `snow_fresh`, `snow_packed`, `slush` | Yards, roadsides, the dam deck |
| `ice_glaze` | Everything outside in E1–E5 (crisp crunch over the base surface) |
| `asphalt_wet`, `concrete`, `sidewalk` | Streets, forecourt, powerhouse yard |
| `gravel` | Driveways, Dam Road shoulders, the generator-shed path |
| `wood_porch`, `wood_floor`, `wood_stairs` (creaky variants) | Every house |
| `linoleum`, `tile`, `carpet` | The Pike kitchen and bath, Rimrock, the Co-op |
| `metal_grate`, `metal_stairs` | Powerhouse gallery, catwalks |
| `concrete_wet` | Basement, adit |
| `basalt`, `water_shallow` | The Throat |
| `leaves_frozen`, `grass_frozen`, `mud` | Woods edges, the reservoir bed (E6) |

### Body and cloth
- **Clothing movement loops** per outer layer: duck canvas (Morgan), nylon windbreaker (Kit), down puffer (Rosa's vest), wool (June). These play under steps, and rustle on turns and crouches.
- **Breath:** calm (inaudible) → cold exhale (visible-breath puffs, outdoors) → nervous → scared → **held breath** (E3 stealth: release gasps) → sprint recovery.
- Heartbeat (exists), swallow, teeth chattering after 3+ minutes outdoors.

### Distant-event scheduler
One-shots placed randomly 60–400 m away, by zone and episode, with a minimum gap
between them: **ice-laden branch cracks and falls** (the signature sound of the
storm), a distant **transformer pop** with a blue flash on the horizon (visual
too), dog barks (1–3 dogs, call and answer), **great horned owls** (they
really do court in December), coyotes yipping far up-valley, a car hissing past
on SR-9, a plow truck's scrape and beacon, snow sliding off a roof, wind chimes
on a porch (one specific house on Alder, always the same chime, so players learn it).

### Creature (no breathing, no footsteps; CAST.md)
- **Knocks** per material: wood siding, interior door, floorboard, pole, metal van panel, steel hatch, glass. Single knuckle, dry. 4–6 variations each, all very close-miked.
- **Ice creak** where it stands (a frozen-rope or lake-ice creak, pitched).
- **The lean:** a slow wooden creak with a soft tendon-stretch under it, very quiet.
- **Presence:** no sound, only the thinning of the world (§5 rule 3).
- **Callers:** voice, processed (VOICE.md §6).

---

## 7. The complete SFX list
IDs use the manifest's dotted style. `{a,b}` means separate IDs. **Var** is
the number of variations needed. **Ep** is the first episode that needs it.
The **search** column gives index terms and Freesound queries.

### 7.1 Player
| ID | Var | Type | Ep | Search |
|---|---|---|---|---|
| `footstep.<surface>.<walk/run/crouch/scuff/land>.<sneaker/boot>` | per §6 | 1-shot mono | E1 | FOOTSTEPS snow, ice crunch, wood porch, linoleum |
| `cloth.<duck/nylon/puffer/wool>.{move_loop,rustle}` | 1 loop + 6 | loop / 1-shot | E1 | CLOTH canvas jacket movement |
| `player.breath.{cold_exhale,nervous,scared,hold,release_gasp,sprint_recover}` | 4–6 each | 1-shot | E1 | BREATH (or record these with the voice cast) |
| `player.{heartbeat_loop,swallow,teeth_chatter,crouch,stand,jump,land_heavy}` | 2–4 | mixed | E1 | |
| `player.hands.{pocket,glove_rub,blow_on_hands}` | 3 | 1-shot | E1 | |

### 7.2 Light and tools
| ID | Var | Ep | Search |
|---|---|---|---|
| `tool.flashlight.{click_on,click_off,shake,tap_palm,flicker_buzz}` | 3 | E1 | metal D-cell flashlight switch |
| `tool.flashlight.{cap_unscrew,cells_out,cells_in,cap_screw}` | 2 | E1 | battery insert, screw cap |
| `tool.camcorder.{power_on,eject,tape_in,tape_out,door_close,rec_beep,stop_beep,zoom_motor_loop,light_on,light_off,battery_click,battery_low_beep}` | 1–2 | E3 | camcorder, cassette mechanism, servo motor |
| `tool.polaroid.{flash_charge_whine,shutter,flash_pop,eject_motor,shake_photo}` | 2 | E1 | instant camera, flash recharge |
| `tool.lantern.{lift,set_down,glass_rattle,wick_turn,match_strike,burn_loop,gutter_out}` | 2 | E3 | kerosene lantern, hurricane lamp |
| `tool.matches.{strike,flare,burn_loop,blow_out,box_rattle}` | 3 | E5 | match strike |
| `tool.candle.{light,burn_loop,blow_out}` | 2 | E5 | |
| `tool.cb_handheld.{ptt_down,ptt_up,squelch,static_loop}` | 3 | E1 | walkie-talkie, CB radio |

### 7.3 Doors, windows, house
| ID | Var | Ep | Notes |
|---|---|---|---|
| `door.ext_wood.{open,close,creak,knock,locked_rattle,slam}` | 3 | E1 | The Pike front door |
| `door.screen.{open,spring,slap}` | 3 | E1 | A storm/screen door spring: an iconic sound |
| `door.int_hollow.{open,close,creak}` | 3 | E1 | Bedrooms |
| `door.basement.{open,close,creak_long}` | 2 | E1 | The stairs door; make it the scariest door |
| `door.metal.{open,close,chain,padlock}` | 2 | E3 | Powerhouse, adit, switch room |
| `door.glass_shop.{open,close,bell_chime}` | 2 | E2 | Rimrock entry chime |
| `lock.{deadbolt_turn,chain_slide,knob_turn,key_insert,key_turn}` | 3 | E1 | |
| `window.{slide_up,slide_down,rattle_wind,tap,frost_creak}` | 2 | E1 | |
| `curtain.{open,close}` · `blind.{pull,release}` | 2 | E1 | |
| `drawer.{open,close,rattle_contents}` · `cabinet.{open,close}` · `closet.bifold.{open,close}` | 3 | E1 | |
| `stairs.wood.{creak_step}` | 8 | E1 | A per-step creak map, so the same step always creaks |
| `house.settle.{creak,tick,groan}` | 10 | E1 | Random, quiet, interior only |
| `house.pipes.{knock,bang,hiss}` | 6 | E1 | **A red herring for the creature's knocks.** Different rhythm (irregular). |
| `house.furnace.{kick_on,run_loop,shut_off}` · `house.fridge.{hum_loop,compressor_on,off,door_open_suction,door_close,bottle_rattle}` | 1–2 | E1 | |
| `house.clock.{tick_loop,chime}` · `house.space_heater.{tick_loop,click}` | 1 | E1 | Abel's den |

### 7.4 Kitchen (E1 cooking)
`kitchen.{can_opener_crank (×6 steps),can_lid_pop,pour_soup,pot_set_on_coil,burner_knob,coil_tick_loop,simmer_loop,boil_loop,sizzle_loop,butter_knife,bread_bag,skillet_set,spatula_flip,plate_set,bowl_set,spoon_clink,tray_lift,tray_set,smoke_alarm_chirp,burn_hiss,faucet_on_loop,faucet_off,glass_fill,glass_set}`: 2–3 variations each. Search: KITCHEN, COOKING, SIZZLE.

### 7.5 Devices (1996)
| ID | Ep | Notes |
|---|---|---|
| `phone.wall.{ring_bell,pickup,hangup,dial_tone_loop,busy_loop,offhook_howler,cord_rattle,dead_line}` | E1 | A **real electromechanical bell**, not a beep |
| `phone.keyset.{ring,line_button,hold_tone,line_blink_click}` | E4 | Multi-line office phone |
| `phone.payphone.{ring,pickup,coin_drop,coin_return,hangup}` | E2 | |
| `answering_machine.{click_on,beep,cassette_run_loop,rewind,stop,message_light_tick}` | E1 | Micro-cassette machine |
| `radio.cb_base.{squelch,static_loop,ptt,channel_knob}` · `radio.am.{tune_sweep,static_loop,switch}` | E1 | |
| `tv.crt.{power_on_whine,power_off_zap,static_loop,channel_click,hum_loop}` | E1 | The 15.7 kHz whine at low level (kids hear it, adults don't: on purpose) |
| `vcr.{insert,eject,play,rewind_loop,ff_loop,stop,tracking_noise_loop}` | E2 | |
| `register.{drawer_open,drawer_close,key_press,receipt_print,coin_drop,bill_snap}` · `scanner.beep` (1996 store: pricing gun / keyed entry) | E2 | |
| `mimic_board.{toggle_flip_cover,toggle_switch,relay_click,lamp_tick}` · `typewriter_or_keyboard.{key,carriage}` | E4 | |
| `pager.beep` · `walkman.{play,stop,eject}` · `microwave.{door,run_loop,beep}` | E1 | |
| `smoke_detector.chirp` · `doorbell.{ding_dong}` | E1 | |

### 7.6 Electrical and the Line
| ID | Ep | Notes |
|---|---|---|
| `lamp.sodium.{strike,warmup_loop,buzz_loop,flicker,pop_die,tink}` | E1 | **The opening's money sound**: the *tink* plus buzz as each lamp strikes |
| `lamp.incandescent.{pull_chain,switch,filament_pop,bulb_unscrew,bulb_screw}` | E1 | The unscrewed bulbs |
| `switch.wall.{on,off}` (3 house styles) | E1 | Every room's switch |
| `power.house.{down_thunk,fridge_wind_down,furnace_wind_down,up_surge}` · `power.town.{down_distant,up_distant}` | E1 | |
| `transformer.{hum_loop,sing_loop,arc_crack,pop_distant}` | E1 | Walt: "when it sings like that" |
| `breaker.{reset_clunk,trip,panel_open,panel_close,tap_with_pen}` | E1 | |
| `generator.{pull_start_fail,pull_start_catch,run_loop,choke,shutoff}` | E2 | |
| `powerhouse.{unit1_run_loop,unit1_spinup,unit1_spindown,governor_tick,wicket_wheel_turn,water_rush_loop,relay_bank,crane_creak}` | E3 | |
| `substation.hum_loop` · `wire.ice_singing_loop` (iced lines in wind) | E1 | |

### 7.7 Weather and ambience (stereo beds and layers)
| ID | Ep | Notes |
|---|---|---|
| `amb.bed.{exterior_town_night,exterior_woods_night,interior_house_night,store_fluorescent,dispatch_room,powerhouse_hall,adit,throat}` | E1→ | 2–3 min seamless loops |
| `amb.wind.{base_light,base_strong,gusts,whistle_gap,through_pines,through_bare_trees,around_house}` | E1 | **Independent layers** (§5) |
| `amb.weather.{freezing_rain_on_roof,freezing_rain_on_snow,sleet_on_glass,ice_ticks,drips_eaves,gutter_trickle}` | E1 | |
| `amb.trees.{ice_creak,branch_crack_fall,limb_snap_near}` | E1 | The storm's signature |
| `amb.river.{distant,near}` · `amb.spillway.{roar_distant,roar_near}` | E2 / E3 | |
| `amb.distant.{dog_bark,dog_howl,owl_horned,coyotes,car_pass_wet,plow_scrape,church_bell,wind_chime}` | E1 | Scheduler one-shots |
| `amb.highway.{overpass_rumble,truck_pass,expansion_joint_creak}` | E2 | |
| `amb.store.{fluorescent_buzz_loop,cooler_compressor,coffee_maker_gurgle,ice_machine_drop}` | E2 | |

### 7.8 Vehicles
`vehicle.pickup.{door_open,door_close,engine_start,idle_loop,heater_fan_loop,rev,drive_loop_snow,chains_loop,wipers_loop,turn_signal_loop,shutoff}` (E1 Walt's truck idling, E5 driving) · `vehicle.sedan.{…same}` (E3 Lise) · `vehicle.cruiser.{door,idle,radio_chatter_loop}` (E2) · `vehicle.minivan.{door_slide,alarm_chirp}` (E2) · `vehicle.bucket_truck.{boom_hydraulics,outrigger}` (E5).

### 7.9 Objects and interactions (everything you can pick up)
`obj.{trash_bag_pickup,trash_bag_drop,trash_can_lid,trash_can_drag}` · `obj.paper.{pickup,unfold,page_turn,rip,newspaper}` · `obj.notebook.{open,rubber_band,page}` · `obj.book_ledger.{open_heavy,page_turn}` · `obj.photo.{pickup,frame_set}` · `obj.keys.{jingle,pickup,ring}` · `obj.pill_organizer.{open,rattle}` · `obj.pill_bottle.{rattle,cap}` · `obj.battery.{pickup,drop_roll,pocket}` · `obj.box.{cardboard_open,slide}` · `obj.cassette.{case_open,pickup}` · `obj.tape_hi8.{case,pocket_swap}` · `obj.coins.{pocket,counter}` · `obj.mop.{bucket_wring,swish_loop}` · `obj.cart.{roll_loop,squeak}` (E2) · `obj.bolt_cutters.{cut_chain}` (E5) · `obj.hat.{lift_off_hook,brush}` (E3) · `obj.glass.{bottle_set,flask_cap}` · `obj.afghan.{rustle}` · `obj.dog_bowl` (Duke). 2–3 variations each.

### 7.10 Animals and people (non-voice)
`dog.duke.{bark_alert,growl,sniff_loop,whine,collar_jingle,paws_concrete}` (E3) · `dog.van.{bark_muffled,whimper}` (E2) · `baby.{fuss,cry_loop}` (E2; library, never a recorded child) · `crowd.church.{murmur_loop,hymn_far}` (the hymn itself is yours) · `people.distant.{shout,door_slam}`.

### 7.11 Creature
`creature.knock.{wood_siding,door_interior,floorboard,pole,metal_panel,steel_hatch,glass,concrete}` (5 each) · `creature.ice_creak` (6) · `creature.lean_creak` (4) · `creature.unfold` (2; E3 hatch, E5) · `creature.gone` (1; E5 ending: a reversed air-pressure swell into nothing).
**Remove:** the current build's `stalker.breath` and `stalker.step` (the creature has no breath and no footsteps; CAST.md §5). Rename `stalker.*` → `creature.*`. These are ROADMAP §6 changes owed.

### 7.12 UI (mostly diegetic)
`ui.{select,back,objective_new,objective_done,achievement,keepsake_found,save_tick,tape_label_write}`. Kenney CC0 is fine for the basics, but tie them to the world: the objective chime is a soft **typewriter bell**, and keepsakes are a **cassette-case click**.

**Totals (estimate):** ~420 IDs and ~1,500 files. E1 alone needs ~180 IDs.

---

## 8. Production order
1. **P2 (core systems):** the indexer, the build script, the ledger check, the silence API, the surface footstep system, and **20 test sounds** that prove every bus and snapshot.
2. **P3 (Episode 1):** everything tagged E1 above (~180 IDs). Then a mix pass with headphones **and** laptop speakers.
3. **P5–P8:** each episode adds its own section. Reuse first; only source what's new.

## 9. Tools we'll build
- **`index-library.mjs`**: the searchable CSV of your downloaded libraries.
- **Sound audition overlay (F9, dev only):** shows every sound playing (ID, bus, distance, layer), with mute/solo per layer and a **"play this ID here"** box, so you can try a candidate file in the actual scene before committing it.
- **Silence preview:** a dev hotkey cycles `quiet` → `hush` → `dead_air` → back, so you can feel the moments while building them.

## 10. QA checklist
- [ ] Every interaction in the episode makes a sound (play through touching everything)
- [ ] No sound repeats identically twice in a row
- [ ] Loops are seamless (listen to 3 cycles)
- [ ] Ledger complete; no NC; credits generated
- [ ] Mix checked on headphones, laptop speakers and a phone
- [ ] Dead-air moments land (playtest note: did they lean in?)
- [ ] Integrated loudness of a 10-minute gameplay capture is −16 to −18 LUFS
