> **Superseded.** This was the foundation build's first story draft (Morgan as a lineworker, one long night). The canon is now [docs/story/BIBLE.md](story/BIBLE.md) and the episode scripts in [docs/story/](story/). Kept for history only.

# WREN HOLLOW — Story Bible

## Premise
**December 19, 1996. Wren Hollow, a mountain valley town of 900 people.**
A storm rolls off the mountain at dusk and the town's power begins to fail, street by street. In the dark, people go missing. You are **Morgan Pike**, a lineworker for the Hollow Electric Co-op, just home from a double shift. Dispatch calls every crew in. By midnight you understand the rule everyone old in this town already knows:

> **It cannot cross the light.**

The thing the locals call **the Leaning Man** walks only in darkness. Every streetlight you restore pushes it back. Every outage lets it closer. You have one truck, a toolbox, and a town full of frightened neighbors who need their lights back on.

## Structure (1 hour critical path → 10 hours with side content)

| Chapter | Region | Core goal | New tool / upgrade | Main threat |
|---|---|---|---|---|
| Prologue — *Make Dinner* | Alder Street (home) | Evening chores, the first outage, reach the transformer | Flashlight | First sighting |
| 1 — *All Hands* | Alder Street → Co-op yard | Restore the Alder feeder, get the bucket truck | Truck, floodlights | Leaning Man stalks |
| 2 — *Millrace* | Mill district + overpass | Reroute power past the flooded mill | Road flares, winch | **Old Hush** sleeps under the overpass |
| 3 — *Pine Ridge* | Woods, cabins | Find the missing survey crew | **Camcorder** (sees the Pale Ones) | The Pale Ones |
| 4 — *Kettle Lake* | Lake + dam | Restart the dam's generators in the rain | Generator, arc lamp | Callers at the doors |
| 5 — *Upper Hollow* | Snowed-in mining hamlet | Learn what happened in the winter of 1957 | Plow blade | **The Drift** under the snow |
| 6 — *Last Light* | Hollow Electric substation | Lure the Leaning Man into the yard and energize everything | Full truck | Leaning Man, final form |

### Endings
1. **Daybreak** — every region lit, the Leaning Man burned away in the substation floodlights.
2. **The Bargain** — you renew the 1957 bargain: the town keeps its lights, someone keeps the dark.
3. **Lights Out** — you fail to restore enough of the grid; the town goes dark and you drive away alone.

Ending depends on the **Grid %** (porch lights, streetlights and feeders restored) and two key choices.

## The lore (revealed slowly)
In the winter of 1957, the Hollow Electric dam was finished and the valley got power for the first time. During the first blackout that January, three miners disappeared from Upper Hollow. The town council made a quiet arrangement, written in the co-op's ledger: **the lights stay on, always**, and one house each winter is left dark. In 1996 the new co-op manager, who doesn't believe the old ledger, stops the practice. Then the storm comes.

## Creatures

| Name | Region | Look | Rules |
|---|---|---|---|
| **The Leaning Man** | Everywhere | 3.4 m, impossibly thin, arms to its knees, small round head, two red pinpoint eyes. Leans out from behind houses. | Moves only in darkness. Freezes when caught in strong light, retreats from floodlights. Hunts by sound. Fast when unseen. |
| **Old Hush** | Millrace overpass | Colossal hunched figure filling the space under the bridge, two amber ember eyes. | Sleeps. Wakes on loud noise (engine, sprinting on gravel, dropped items). Can't leave the underpass shadow. |
| **The Pale Ones** | Pine Ridge | Smoky pale human shapes. | Invisible except through the camcorder viewfinder. Drain flashlight batteries nearby. |
| **The Callers** | Kettle Lake | Never seen. They knock and speak in neighbors' voices. | Open the wrong door and the porch light dies. |
| **The Drift** | Upper Hollow | A ridge moving under the snow. | Tracks vibration. Stop moving and it loses you. |
| **The Hatmen** | Omens | Still silhouettes in hats under distant lamps. | Vanish when you get close. Mark where something will happen. |

## Cast (first wave)
- **Morgan Pike** (player) — co-op lineworker, practical, quiet sense of humor.
- **Dot Ferris** — night dispatcher, only heard over the radio. Your lifeline.
- **Walt Hesketh** — retired neighbor on Alder Street, knows the old rules and won't say them outright.
- **Rosa Imbert** — diner owner, runs the warming shelter; quest giver hub.
- **Deacon Lyle Sorensen** — keeps the church bell; knows about the ledger.
- **Kit Halvorsen** — teenager with a camcorder, filming "the tall man" for weeks.
- **Gene Abernathy** — the new co-op manager who ended the old arrangement.
- **The Survey Crew** (3) — lost in Pine Ridge.

## Side content
- **Porch lights (60)** — restore a neighbor's porch light, the house becomes a safe zone and adds Grid %.
- **Cassette tapes (24)** — 1957 recordings, radio shows, voicemail; build the lore.
- **Lost pets (12)** — bring them back to their houses.
- **NPC quests (40+)** — medicine runs, stuck cars, checking on relatives, finding a hearing aid, fixing a radio tower.
- **Copper** — salvaged wire; currency for truck upgrades.

## Prologue beat sheet (implemented in this build)
1. **Take Out the Trash** — grab the bag on your porch, carry it to the can at the curb.
2. **Check on Walt** — your neighbor is on his porch, uneasy, watching the end of the street.
3. **The lights go out** — the far lamps die one by one. A figure in a hat stands under the last lit one.
4. **Answer the Radio** — Dot calls all hands: the Alder Street transformer has tripped.
5. **Reach the Transformer** — walk the dark street to the pad-mount box at the end of Alder.
6. **Reset the Breaker** — while something leans out from behind a house. Lights come back. *Chapter 1: All Hands.*

## Achievements (first 20)
| ID | Name | How |
|---|---|---|
| `first_night` | First Night | Start a new game |
| `trash_day` | Trash Day | Take out the trash |
| `neighborly` | Neighborly | Talk to Walt |
| `dont_blink` | Don't Blink | Hold the Leaning Man in your flashlight for 3 s |
| `lights_on` | Lights On | Finish the prologue |
| `night_walker` | Night Walker | Walk 2 km |
| `chicken` | Chicken | Sprint for 60 s total |
| `caught` | It Was Behind You | Get caught for the first time |
| `untouchable` | Untouchable | Finish a chapter without being caught |
| `battery_saver` | Battery Saver | Finish the prologue without the flashlight |
| `curious` | Curious | Walk up to a Hatman |
| `tourist` | Tourist | Visit every street in Alder |
| `copper_king` | Copper King | Collect 500 copper |
| `upgrade_1` | Shop Talk | Buy your first truck upgrade |
| `shh` | Shh | Pass under the overpass without waking Old Hush |
| `found_footage` | Found Footage | See a Pale One through the camcorder |
| `dont_answer` | Don't Answer | Ignore every Caller |
| `stand_still` | Stand Still | Escape the Drift by not moving |
| `full_grid` | Full Grid | Reach 100% Grid |
| `daybreak` | Daybreak | See the Daybreak ending |
