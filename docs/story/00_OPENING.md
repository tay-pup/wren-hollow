# Opening Cutscene — "First Light"

Plays the first time Episode 1 starts. It can be skipped after that. Runtime is
about 2:40. It establishes the frame (an adult telling his story), the town, the
lamps, the hats, the house, and the gap between two streetlights.

**How to read this:** `[id]` is the voice-line ID, which is the file name
you'll record ([VOICE.md](../systems/VOICE.md)). **NAR** is Morgan Pike at 27,
recorded in 2006: tired, plain-spoken, not performing. Shots use the cutscene
timeline ([ROADMAP P2](../../ROADMAP.md)). All in-world camera moves are slow:
nothing faster than a walk.

---

### Shot 0 — Black (0:00–0:12)
- **SFX:** a VHS cassette pushed into a deck. Motor whir. Tracking hiss, then a hum.
- **Text,** typed on one character at a time in the VCR font, white on black:
  > The following is an account recorded by Morgan Pike in December 2006.
- Hold 2 s. Clear. Then:
  > It concerns the week of December 19, 1996, in Wren Hollow, Oregon.
- Hold 2 s. **Tape-blue screen** with `PLAY ▶` top-left. The picture rolls up into:

### Shot 1 — The valley at dusk (0:12–0:30)
- A slow crane down over snow-dusted pines toward the river. Fog sits in the valley floor; the town's lights are a faint amber smear in it.
- **Look:** Tape mode, heavy grain, slight tracking wobble for the first 2 s.
- **Ambience:** wind in the trees, distant river.

`[e0_open_nar_001]` **NAR:** Everybody in Wren Hollow leaves their porch light on. Not just at Christmas. All year.

`[e0_open_nar_002]` **NAR:** If you grew up there, you don't even think about it. It's like locking the door.

### Shot 2 — Cutter's Dam (0:30–0:46)
- Low angle on the dam face. White water over the spillway. The powerhouse windows glow at its foot. A single sodium lamp on the access road.
- **SFX:** the roar of the spillway, muffled by distance; a deep electrical hum.

`[e0_open_nar_003]` **NAR:** My grandpa helped build the dam that powers it. Nineteen fifty-seven. "First Light," they called it.

`[e0_open_nar_004]` **NAR:** There's a plaque.

### Shot 3 — The plaque and the photograph (0:46–1:04)
- Close on a bronze plaque bolted to a lamppost in the town square: *FIRST LIGHT · FEBRUARY 2, 1957 · HOLLOW ELECTRIC COOPERATIVE · "THAT NO HOME IN THIS VALLEY SHALL STAND IN DARKNESS."* Ice on the letters.
- **Dissolve** to a black-and-white photograph: seven men and women in long coats and wide-brimmed black hats, standing in front of the powerhouse, squinting. One young man at the end isn't smiling (Abel Pike, 41). The camera drifts slowly across the faces and stops on the hats.

`[e0_open_nar_005]` **NAR:** Seven families. Seven hats. I used to think that photo was the most boring thing in town.

### Shot 4 — Alder Street at blue hour (1:04–1:30)
- Street level, looking down Alder Street. Every lamp is dark. Then, **one by one, away from the camera,** the lamps strike: a pink sodium glow warming to amber, each with a soft *tink* and buzz. Twelve lamps, 0.8 s apart. The fog catches each new cone.
- **SFX:** freezing rain ticking on everything.

`[e0_open_nar_006]` **NAR:** That winter it rained ice for a week straight. Every night the lights went out.

`[e0_open_nar_007]` **NAR:** And every night, somebody turned them back on.

### Shot 5 — The Pike house (1:30–1:52)
- From across the street (Walt's porch POV), the Pike house: two stories, peeling white siding, a porch light flickering on. Through the kitchen window, a teenager in a beanie moves between the stove and the counter. Upstairs, one window has a weak bedside-lamp glow.

`[e0_open_nar_008]` **NAR:** I was seventeen. My dad had been dead thirteen months. My mom worked nights at the hospital in Ashby.

`[e0_open_nar_009]` **NAR:** So it was me, and Grandpa, and the house.

### Shot 6 — The gap (1:52–2:14)
- The camera pans slowly off the house to the dark stretch of sidewalk **between two lamps** across the street, and holds. Ten seconds. The near lamp flickers once (0.2 s). In that flicker something *might* be standing at the edge of a hedge, too tall and leaning. Then nothing.
- **Do not** make it clear. Half of playtesters should miss it.
- **SFX:** at the flicker, one muffled knock, as if on wood. Nothing else.

`[e0_open_nar_010]` **NAR:** People ask me when it started. I think it started a long time before me.

`[e0_open_nar_011]` **NAR:** But for me? It started with dinner.

### Shot 7 — Title (2:14–2:30)
- Cut to black. The title fades in: **WREN HOLLOW** (IM Fell English SC, warm off-white, slight bloom), and under it **Episode One — Make Dinner**.
- **SFX:** under the title, a 1990s wall phone starts ringing, close and dry.

### Shot 8 — Into play (2:30–2:40)
- Hard cut to first person: the Pike kitchen, 5:40 pm. A pot is on the stove, cold. The wall phone by the fridge is ringing, its coiled cord swinging slightly. The VHS-style time stamp `PM 5:40 DEC.19 1996` fades in at the bottom-left for 3 s, then out.
- **Objective appears:** *Answer the phone*
- Control is handed to the player. **Episode 1, scene S02** begins ([E1_MAKE_DINNER.md](E1_MAKE_DINNER.md)).

---

### Production notes
- **Music:** none until the title. Under the title, a single low organ note (the church organ, Margit Lund's) that decays into the phone ring.
- **Shot 4** is the money shot. Tune the lamp ignition timing until it feels like a held breath.
- **Shot 3:** the photograph is made in-engine with the 1957 versions of the founders (CAST.md), rendered black-and-white with film grain, then shown as a texture.
- **Subtitles:** narration uses the narrator style (italic, no speaker name).
- **Total NAR lines: 11.** Record them all in one session for a consistent voice.
