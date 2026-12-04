# To do: rewrite the start of the game (owner's request, 2026-12-04)

**The owner wants the start of the game changed to something much more realistic.**

Right now, Episode 1 has Morgan (17) walk up Alder Street in a blackout and reset
the breaker at the town transformer, because Dot radios and asks him to. The
owner's reaction: "a kid going out to fix a breaker in his town? makes no sense."
The script's in-story reason (the lineman is stuck, "your dad showed you the
reset") doesn't fix that. A real power co-op would never send a teenager to a
transformer.

**What to do:** propose a more believable reason for Morgan to be out on the
street in the dark (or a different opening beat altogether), and **show the
owner the idea before rewriting**. Keep what the scene does for the story:
the walk north in the dark, the first real scare (it leaning out), the hint
"don't wave", Dot on the radio, and the lights coming back.

**Where it lives:**
- Script: `docs/story/E1_MAKE_DINNER.md` scenes **S09–S11** (the radio, north
  on Alder, the breaker)
- Code: `src/content/quests/prologue.js` (the `transformer` and `breaker` steps)
  and `src/content/npcs/alder_street.js` (Walt's "transformer" line)
- Lines that mention the trip and need small edits after: Abel's "field
  breaker" line (`e1_abel3_abel_005`), Jen's "what were you doing at the
  transformer?" (`e1_mom2_*`), and the Episode 1 row in `docs/story/BIBLE.md`

When it's done, delete this file and remove its `@` line from `CLAUDE.md`.
