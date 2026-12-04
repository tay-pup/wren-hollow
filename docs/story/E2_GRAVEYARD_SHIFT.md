# Episode 2 — "Graveyard Shift"

> *An account by Rosa Imbert.*

| | |
|---|---|
| **Protagonist** | Rosa Imbert, 19. Dropped out of Lane Community College after one term; lives with her grandmother Ines; works nights at her uncle's store. Dry, quick, kind to strangers, bad at being told what to do. |
| **When** | Friday, December 20, 1996, 9:00 pm – 5:00 am |
| **Where** | Rimrock Mini Mart & Fuel, under the SR-9 overpass at the east edge of town. **Outside the Line.** |
| **Runtime** | ~60 min |
| **Human threat** | Carl Voss, in the store. Gene Abernathy, buying every battery. Deputy Pruitt. |
| **Creature stage** | Glimpse → rule. It stands at the edge of the forecourt light for 40 minutes, and the CCTV catches it. |
| **Real scares** | 4: the restroom, the payphone, the generator shed, the CCTV playback |
| **Voice lines** | ~300 |
| **Story State set** | `delgados_safe`, `hid_batteries`, ★`cctv_tape`, `told_pruitt` |
| **Reads from E1** | `meter_reader_inside` (which Polaroid Carl shows), `waved_at_walt` (a line from Marv) |

Script depth: every scene, objective, choice and scare, with the key dialogue
written and given IDs. Fill-in lines (customer small talk, barks) are noted as
`[+n barks]` and get written at script lock ([ROADMAP P3/P5](../../ROADMAP.md)).

### Speakers
`ros` Rosa (19) · `nar` Rosa (29, 2006) · `lou` Lou Imbert · `ines` Ines Imbert ·
`carl` Carl Voss · `gene` Gene Abernathy · `pru` Deputy Hal Pruitt · `kit` Kit
Halvorsen · `lise` Lise Lund · `tom` Tommy Pruitt · `marv` Marv Kettering
(trucker) · `hec` Hector Delgado · `mari` Marisol Delgado · `sofi` Sofi Delgado
(8) · `kwrn` Gary Lindqvist · `caller` (spliced from Ines)

### The core loop
A Fears to Fathom-style shift job. Every customer is a small scene, the
chores fill the quiet, and the dread comes from people.
- **Register:** scan or key in items, take cash, make change (real coins and bills, as a mini-game; short-changing someone is possible and noticed).
- **Chores** (on a clipboard behind the counter): restock the cooler, brew coffee, mop, check the restroom, log the fuel tanks at midnight, take the 2 am bread delivery, empty the outside trash, pull the CCTV tape at 5 am and label it.
- **The store** is a bright box in the dark. Through its glass walls you see the forecourt (two pumps, an ice chest, a payphone), the overpass pillars, and black beyond. Everything outside the forecourt lights is the creature's.

---

## S01 · Cold open
VHS card: *An account by Rosa Imbert.* Then 1996 footage of the store, empty pumps, snow.

`[e2_open_nar_001]` **NAR:** My uncle's store was the last lit thing before the highway climbed out of the valley.

`[e2_open_nar_002]` **NAR:** Truckers loved it. Locals didn't come after dark. I thought that was because it was under the overpass and the overpass was ugly.

`[e2_open_nar_003]` **NAR:** I worked Fridays, nine to five. That Friday was the twentieth.

## S02 · Handover (9:00 pm)
**Lou Imbert** is counting the drawer and in a hurry to leave. He's sweating in a cold store.

`[e2_hand_lou_001]` **LOU:** You're late. Doesn't matter. Drawer's two hundred even. Coffee's fresh-ish.

`[e2_hand_lou_002]` **LOU:** Listen. Gene Abernathy's coming by tonight. Late. Co-op order.

`[e2_hand_lou_003]` **LOU:** Whatever he wants, you sell it to him. All of it. Ring it as one line, "Co-op account." Don't ask him questions.

`[e2_hand_ros_001]` **ROSA:** What's he buying, the store?

`[e2_hand_lou_004]` **LOU:** *(not laughing)* Batteries. Candles. Lamp oil. Whatever's on the shelf.

`[e2_hand_lou_005]` **LOU:** And the tape. Leave the CCTV tape in the deck at five. Don't pull it. I'll do it.

> **CHOICE**
> 1. `[e2_hand_ros_002]` "You never pull the tape. I pull the tape." → `[e2_hand_lou_006]` **LOU:** "And tonight I'll pull it. Rosa. Please."
> 2. `[e2_hand_ros_003]` "Okay." → (Lou's relief is the tell)

`[e2_hand_lou_007]` **LOU:** And your grandmother says call her at eleven. She worries.

He goes. Through the glass, his truck pulls out, and he **sits at the
stop sign for ten seconds** with his head on the wheel before he drives off.

**Objective:** *Start your shift* (clipboard). **Hint, if the player thinks to look:** the battery shelf has 38 packs of D-cells, 20 of AA and 14 boxes of candles.

## S03 · Marv (9:20 pm)
**Marv Kettering**, a regular trucker (Spokane–Medford, flatbed). Coffee, jerky, and he talks.

`[e2_marv_marv_001]` **MARV:** Rosie. The light in the wilderness.

`[e2_marv_marv_002]` **MARV:** Ice all the way down from the pass. Saw a fella walking the shoulder up by mile thirty-one. No coat. Tall drink of water. In this.

`[e2_marv_marv_003]` **MARV:** Thought about stopping. Didn't. Something about how he was standing. Kinda... *(he tilts his head)* ...off plumb.

`[e2_marv_ros_001]` **ROSA:** You should call Pruitt.

`[e2_marv_marv_004]` **MARV:** Called it in on channel nine. Nobody answered. Nobody ever answers up here.

`[+6 barks]` small talk. If `waved_at_walt` is set from E1: `[e2_marv_marv_005]` **MARV:** "Funny thing. Up by the Alder turnoff, some truck sitting dark with a hand on the glass. Waved at me. I didn't wave back. My mother raised me right." (an echo the player may catch)

## S04 · The kids (9:50 pm) — E3 setup
**Kit Halvorsen** (16, camcorder bag), **Lise Lund** (16, her grandmother's Buick
keys), **Tommy Pruitt** (12, uninvited).

`[e2_kids_kit_001]` **KIT:** Do you have Hi8 tapes? The good ones, not the gas-station ones. No offense.

`[e2_kids_ros_001]` **ROSA:** This is a gas station.

`[e2_kids_kit_002]` **KIT:** None taken, then. I'll take four. And the nine-volts.

`[e2_kids_lise_001]` **LISE:** He's making a documentary about the dam. For the Oregon Student Film thing.

`[e2_kids_kit_003]` **KIT:** About *First Light.* The night the town got power. Nobody's ever filmed inside the old powerhouse. Lise's gran has keys.

`[e2_kids_lise_002]` **LISE:** Gran doesn't *know* she has keys.

`[e2_kids_tom_001]` **TOMMY:** I'm the boom operator.

`[e2_kids_kit_004]` **KIT:** You're the kid whose dad can arrest us.

`[e2_kids_kit_005]` **KIT:** *(to Rosa)* Your grandma's one of the founders, right? Imbert. Would she do an interview?

> **CHOICE**
> 1. `[e2_kids_ros_002]` "She'd hit you with a rosary." → laughter
> 2. `[e2_kids_ros_003]` "She doesn't talk about it. Nobody does. You noticed that?" → `[e2_kids_kit_006]` **KIT:** "That's literally why I'm making it."

`[e2_kids_kit_007]` **KIT:** Dad says buy batteries now. He says there's gonna be a run. He's been on the lines thirty hours. *(beat)* He got his truck out of the ditch on Route 9 last night. Some kid had to reset Alder for him.

**Keepsake K1:** Kit leaves a flyer on the counter, photocopied: *"LIGHTS ON: A WREN HOLLOW STORY — a documentary by Kit Halvorsen. Got a First Light story? Call 555-0147."*

## S05 · Grandma (11:00 pm)
**Objective:** *Call your grandmother.* The counter phone.

> Several of Ines's lines are marked ✂: the payphone Caller in S09 is built from them.

`[e2_gma_ines_001]` ✂ **INES:** Rosa, mija. It's Grandma.

`[e2_gma_ines_002]` **INES:** Are the lights on? All of them? The outside ones, the sign?

`[e2_gma_ros_001]` **ROSA:** Everything's on, Grandma. It's a gas station. It's basically the sun.

`[e2_gma_ines_003]` ✂ **INES:** I brought you soup Tuesday. In the blue pot. Did you eat it?

`[e2_gma_ines_004]` **INES:** Tomorrow night you stay home with me. You don't work, you don't go out. We leave the lights on and we pray.

`[e2_gma_ros_002]` **ROSA:** For what?

`[e2_gma_ines_005]` **INES:** *(a pause)* For the family.

`[e2_gma_ros_003]` **ROSA:** Which family?

`[e2_gma_ines_006]` **INES:** Every year, some family. ...You eat something.

`[e2_gma_ines_007]` ✂ **INES:** And don't you come outside to the car if anybody calls you. You stay in the light. Promise me.

`[e2_gma_ines_008]` ✂ **INES:** I'm right here. I love you. Go back to work.

## S06 · The Delgados (11:40 pm)
Headlights spin in the dark beyond the overpass. A minivan has slid into the
ditch on SR-9, 300 m east, **outside the lights.** **Hector** and **Marisol Delgado**
come in on foot with **Sofi** (8) and a baby in a car seat. They're from Bend,
driving to Marisol's mother's in Eugene. Their dog is still in the van.

`[e2_del_hec_001]` **HECTOR:** Hi. Sorry. Sorry. We went in the ditch. Is there a tow? Is there anybody?

`[e2_del_ros_001]` **ROSA:** Not till morning. Not in this. You can wait in here. It's warm.

`[e2_del_mari_001]` **MARISOL:** Thank you. Thank you. Sofi, say thank you.

`[e2_del_sofi_001]` **SOFI:** Why is there a man standing on the bridge?

*(Rosa looks. The SR-9 bridge is a dark line beyond the light. Nothing.)*

`[e2_del_ros_002]` **ROSA:** That's probably a sign, honey.

The Delgados stay. The baby fusses. Sofi draws on receipt paper, and her drawings
can be picked up (one shows a tall figure with three eyes and a big sewn-up smile, standing crooked by a pump).

**The dilemma (midnight):** the baby's formula and the dog are in the van.
`[e2_del_hec_002]` **HECTOR:** I'll run out to the van. Ten minutes. The formula's in the diaper bag.

> **CHOICE** (this sets `delgados_safe`)
> 1. `[e2_del_ros_003]` "Don't. Take a can off the shelf. It's on me." → Hector stays. **`delgados_safe`.** Rosa pays from her own money ($8.49; the register mini-game makes you do it).
> 2. `[e2_del_ros_004]` "I'll come with you. I've got a flashlight." → **S06a**, an escort outside the Line. Both come back if you keep the light moving. **`delgados_safe`.**
> 3. `[e2_del_ros_005]` "Be careful. It's icy." → Hector goes alone. He doesn't come back. His flashlight beam is visible on the van... then not. The dog barks for an hour, then stops. Marisol is told he "must have walked for help." No `delgados_safe`; the E5 epilogue names him.

**S06a · The van (escort).** Real outdoor creature time. The van is dark; its
dome light is dead. Hector digs for the bag. **The knocks:** something walks
around the outside of the van, knocking on each panel, *one, two, three, four*:
four people in the family. Keep the light moving, get Hector and the dog back
under the overpass lights. If Rosa's light is off for more than 3 s, Hector is taken
and Rosa is put back at the store door (no death screen; the loss is the punishment).

## S07 · The restroom (12:20 am) — real scare #1
**Chore:** *Check the restroom.* It's outside, round the side of the building, with
a key on a hubcap. The restroom light is **out.** The bulb has been unscrewed.
Screwing it back in lights the room: on the mirror, someone has stuck **a
Polaroid** with a wad of gum. It's **a photo of the store, from outside, of
Rosa behind the counter, taken tonight.**

`[e2_rest_ros_001]` **ROSA:** ...That's me. That's me *tonight*.

When you turn around, the door you came through has swung most of the way shut.
Behind it, nothing. Just the dark beyond the corner of the building, and a
**long, slow creak** of the overpass expansion joint above.

## S08 · Carl (1:00 am)
The door chime. **Carl Voss**, in his own clothes this time: a quilted flannel
jacket, a ball cap that says *CASCADE PROPANE*, and the Polaroid on its strap.
He buys **three packs of Polaroid 600 film**, beef jerky and a road map of
Oregon. He pays with a **crisp $100 bill.**

`[e2_carl_carl_001]` **CARL:** Evening. Film's behind the counter, yeah? Three packs. The color stuff.

`[e2_carl_carl_002]` **CARL:** You're the Imbert girl. I can tell. You got the Imbert chin.

`[e2_carl_ros_001]` **ROSA:** Do I know you?

`[e2_carl_carl_003]` **CARL:** I do some work for folks in town. Surveying. *(He fans out Polaroids on the counter, like a man showing off his grandkids.)* Know these people?

**The Polaroids:**
- Always: **the Pike house at night**, every window lit, Walt's truck across the street.
- If `meter_reader_inside`: **Morgan in the doorway, flash-lit**, half-turned, mouth open. *"For the file."*
- Else: **an upstairs window of the Pike house, from below**, an impossible angle.
- Always: **a breaker panel** with masking-tape labels (if he was inside) or **a utility meter** (if not).

`[e2_carl_ros_002]` **ROSA:** That's the Pike house. Morgan Pike. Their dad was the lineman who—

`[e2_carl_carl_004]` **CARL:** Got cooked. Yeah. *(He gathers the photos.)* Shame. Big old house for three people.

`[e2_carl_carl_005]` **CARL:** What time's your uncle close up tomorrow? Saturday?

> **CHOICE**
> 1. `[e2_carl_ros_003]` "We don't close. Twenty-four hours." → `[e2_carl_carl_006]` **CARL:** "Not tomorrow you won't." (He smiles. He's right: Lou closes at 6 pm Saturday for the solstice.)
> 2. `[e2_carl_ros_004]` "Why?" → `[e2_carl_carl_007]` **CARL:** "Don't want you working. Not tomorrow. That's all. I'm thoughtful."

He asks for the **restroom key** and is gone **eleven minutes.** The CCTV
shows only the outside of the door. When he hands the key back, it's warm.
Then he **raises the Polaroid at Rosa.** FLASH.

`[e2_carl_carl_008]` **CARL:** For the file. Night, Imbert.

**After Carl:** the counter phone. Call the sheriff substation?
> **CHOICE** (sets `told_pruitt` if called)
> 1. **[Call the sheriff]** → Pruitt picks up himself at 1:15 am. `[e2_carl_pru_001]` **PRUITT:** "Pruitt. ...Polaroids. Uh-huh. Flannel, ball cap. Uh-huh." *(a pause too long)* "I'll swing by. Don't call anybody else, Rosa, you'll just tie up the line." **`told_pruitt`.**
> 2. **[Don't]**

## S09 · The payphone (2:10 am) — real scare #2
The **outside payphone** at the edge of the forecourt light **rings.** And rings.
And rings. The store phone is silent.

`[e2_pay_ros_001]` **ROSA:** *Nobody calls the payphone. Nobody has ever called the payphone.*

If Rosa goes out and answers (it's within the light, just):
`[e2_pay_caller_001]` **CALLER:** ✂ *"Rosa, mija. It's Grandma."* ← `e2_gma_ines_001`
`[e2_pay_caller_002]` **CALLER:** ✂ *"I brought you soup... In the blue pot."* ← `e2_gma_ines_003`
`[e2_pay_caller_003]` **CALLER:** ✂ *"...come outside to the car."* ← `e2_gma_ines_007` with "don't you" removed
`[e2_pay_caller_004]` **CALLER:** ✂ *"I'm right here."* ← `e2_gma_ines_008`

*(Rosa turns. In the dark beyond the light, at the far pump island, **Ines's blue pot
sits on the concrete**, steaming. It's a prop the creature can't have made. Is it
real? We never explain. When the light flickers, it's gone.)*

Leave the payphone off the hook and it **keeps talking** quietly all night.
Hanging up is a choice; walking into the dark toward the pot is death (the only
fail state in E2: fade, reload at S09).

## S10 · Gene (2:40 am)
**Gene Abernathy** backs his pickup to the door. **Duke**, a German shepherd, is in
the cab; he barks at the dark the whole time Gene's inside. Gene is big, quiet,
drinks from a thermos that isn't coffee. He **takes a cart.**

**The battery window (the `hid_batteries` mechanic).** When Gene's headlights
swing into the lot, the player has ~25 s before he reaches the shelf. If Rosa
**moves two boxes of D-cells under the counter** (from S02's hint, Kit's "there's
gonna be a run," or plain suspicion), she keeps them. It's a physical action and
easy to miss.

`[e2_gene_gene_001]` **GENE:** Co-op order. Lou said.

`[e2_gene_ros_001]` **ROSA:** You're... taking all of it?

`[e2_gene_gene_002]` **GENE:** Storm.

He fills two carts: batteries, candles, lamp oil, lighters, flashlights, even
the cheap kids' glow sticks. At the counter:

`[e2_gene_gene_003]` **GENE:** That all of 'em? You got more in back?

> **CHOICE** (only if `hid_batteries`)
> 1. `[e2_gene_ros_002]` "That's all of it." *(a lie)* → Gene looks at her for 4 s, then the counter, then the door. `[e2_gene_gene_004]` "...Okay." **`hid_batteries` holds.**
> 2. `[e2_gene_ros_003]` "There's two more boxes under here." → he takes them. `hid_batteries` cleared.

`[e2_gene_gene_005]` **GENE:** *(at the door, not turning)* You're Ines's girl. You go home tomorrow, you stay home. Hear?

`[e2_gene_gene_006]` **GENE:** *(to Duke, as the door closes)* Hush. Hush. It ain't for us.

## S11 · The generator (3:30 am) — real scare #3
The **overpass lights go out.** Then the **store goes dark**: the grid feed
at the end of the line has dropped. Emergency lights (two battery bulkheads) give
90 seconds. The Delgados (if inside) huddle by the counter. Sofi starts counting
quietly: she can hear knocking on the glass, moving around the building.

**Objective:** *Start the generator.* It's in the **shed out back, 25 m across
dark gravel.** Rosa has a store flashlight (or two if she pocketed one before
Gene's run; the shelf is empty after).

- Out the back door. The shed padlock code is on a sticky note (`0457`; Lou's birthday).
- Inside: a pull-start generator. Choke, fuel valve, pull ×3 (a rhythm mini-game; each fail is loud).
- **While pulling**, the flashlight is set on the shelf pointing at the door, so the player can't look and pull at once. On the first fail, the shed door creaks a few centimeters. On the second, it's open a hand's width, and in the gap, **at the edge of the flashlight's cone, a long gray hand curls round the frame.** It's held there by the light and can't come in. On the third pull the generator **roars**, and the shed bulb and floodlights blaze. The hand is gone.

`[e2_gen_ros_001]` **ROSA:** Come on, come on, *come on—*

`[e2_gen_ros_002]` *(after)* **ROSA:** *(laughing, shaking)* Okay. Okay. Lou, I want a raise.

From the store: Sofi's voice, small: `[e2_gen_sofi_001]` **SOFI:** "It stopped knocking."

## S12 · Pruitt (4:10 am)
The cruiser pulls in. **Deputy Hal Pruitt**, coffee, sugar, and a lot of questions
in a very calm voice.

`[e2_pru_pru_001]` **PRUITT:** Rosa. Busy night?

`[e2_pru_pru_002]` **PRUITT:** That fella with the camera. He say anything about tomorrow?

- If `told_pruitt`: `[e2_pru_pru_003]` "I talked to the folks who need to know. You did right." **(He means the Lamplighters.)**
- If `delgados_safe` is **not** set: `[e2_pru_pru_004]` "Mrs. Delgado. Your husband probably walked for help. We'll find him in the morning." *(He doesn't write anything down.)*
- If the Delgados are safe: he offers them a ride to the Ashby motel at dawn. Hector thanks Rosa: `[e2_pru_hec_001]` **HECTOR:** "You didn't have to do any of that."

`[e2_pru_pru_005]` **PRUITT:** Your uncle's coming at five for the tape. Leave it in.

## S13 · The tape (4:30 am) — real scare #4
**Objective:** *Pull the CCTV tape* (chore). The back office: a VCR, a quad-split
monitor and a stack of T-120s labeled by date. Rosa can **rewind and play back
the night** (a VCR scrub mini-game). On the tape:
- **01:04–01:15:** Carl at the restroom door. He goes in, and the restroom's light goes out under the door. He comes out at 01:15 smiling at the camera. He knew it was there.
- **02:41:** Gene loading the truck. Duke stares into the dark past the pumps.
- **03:31 onward, outside cam 3** (the pump islands), after the power loss, on the battery-backed camera's infrared: **something standing at the edge of the light, by the ice chest, leaning around it.** Tall, crooked. It stands there **forty minutes**, watching the glass, the Delgados and Rosa. At 03:58 it **turns its head** toward the camera.

`[e2_tape_ros_001]` **ROSA:** *(very quiet)* No. No. No.

> **CHOICE**
> 1. **[Eject and keep the tape]** (swap in a blank from the stack) → **★`cctv_tape`**, achievement **Be Kind, Rewind**
> 2. **[Leave it in]**

## S14 · Five o'clock
**Lou** arrives with **Ines.** Lou goes straight to the back office. Ines takes
Rosa's face in her cold hands.

`[e2_end_ines_001]` **INES:** You saw something.

> **CHOICE**
> 1. `[e2_end_ros_001]` "What is it, Grandma? What's out there?" → `[e2_end_ines_002]` **INES:** "It's the price, mija. It's always been the price."
> 2. `[e2_end_ros_002]` "Who's the family? Which family is it this year?" → `[e2_end_ines_003]` **INES:** *(crying, very quietly)* "...The Pikes. God forgive us. The Pikes."

Through the front glass at the pumps: **Lou, Gene and Pruitt** talking low.
Gene's truck bed is full of the store's batteries under a tarp. On his
dashboard, crown-down, sits a **wide-brimmed black hat.**

`[e2_end_nar_001]` **NAR:** Everybody in town knew Morgan Pike's dad had died. Everybody brought casseroles.

`[e2_end_nar_002]` **NAR:** I thought "pray for the family" meant pray.

`[e2_end_nar_003]` **NAR:** It meant *instead of.*

**END OF EPISODE TWO.**
Choices screen. **Next:** *Episode Three — Tape 14. An account by Kit Halvorsen.*

---

## Keepsakes
| # | Item | Where |
|---|---|---|
| K1 | Kit's documentary flyer | Counter, after S04 |
| K2 | Sofi's drawing of "the man on the bridge" | Counter, after S06 |
| K3 | Lou's ledger: *"Dec 20 — Co-op acct — batt/cndl/oil — PAID L.S. — $1,140.00"* | Back office, under the VCR |
| K4 | Missing poster: **Brandon Kyle**, the hiker from E1's radio | Corkboard by the door |
| K5 | Ines's rosary, a tiny brass **lantern** charm on it | Left on the counter at S14 |

## Achievements
Graveyard Shift (serve every customer) · Room at the Inn (`delgados_safe`) · Be Kind, Rewind (`cctv_tape`)

## Playtest notes
- The battery window must be fair: Lou's line, the shelf count and Kit's line are three separate hints.
- Ines's payphone pot: if testers find it confusing rather than creepy, cut it and keep just the voice.
