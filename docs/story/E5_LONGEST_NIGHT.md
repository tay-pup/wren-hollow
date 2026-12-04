# Episode 5 — "Longest Night"

> *An account by Morgan Pike.*

| | |
|---|---|
| **Protagonist** | Morgan Pike, 17 |
| **When** | Saturday, December 21, 1996, 11:20 pm → Sunday, December 22, 7:43 am (sunrise) |
| **Where** | The dark Pike house, Walt's house, Alder Street and Main Street, Dam Road, the powerhouse, the Cloakroom, the adit, **the Throat** |
| **Runtime** | ~100 min (Act I 35 · Act II 35 · Act III 30) |
| **Human threat** | Carl inside the house; the Lamplighters walking the Line; Gene at the powerhouse; Sorensen at the end |
| **Creature stage** | Face to face. Every rule in [BIBLE §4](BIBLE.md#4-the-thing-in-the-dark) is in play. |
| **Voice lines** | ~460 |
| **Endings** | A · B · C ([BIBLE §9](BIBLE.md#9-endings)) |

This episode is where every earlier choice pays off. It's written as a
branching scene list with key dialogue. The **flag matrix** at the bottom is
the source of truth for what changes.

### Speakers
`mor` Morgan · `nar` Morgan (27) · `abel` · `walt` · `rosa` · `kit` · `lise` ·
`june` (radio) · `ray` (radio / in person) · `gene` · `sor` Sorensen · `carl` ·
`pru` · `jen` · `caller` (spliced from everyone, including E1–E4 lines)

---

## ACT I — THE DARK HOUSE (11:20 pm – 1:00 am)

### S01 · Cold open
VHS card: *An account by Morgan Pike. Part two.* Black screen, house sounds.

`[e5_open_nar_001]` **NAR:** Mom got called in at nine. A pileup on Route 9 at the Ashby end. She stood in the kitchen with her coat on for five minutes. She almost didn't go.

`[e5_open_nar_002]` **NAR:** By ten the state had closed the highway. Nobody in, nobody out.

`[e5_open_nar_003]` **NAR:** I found out later that's how it always went. There was always a reason the family ended up alone.

### S02 · Before (11:20 pm)
The Pike house, every light on. Abel in the den in his good cardigan, combed,
shaved, **dressed as if for church.** He's calm.

**Discoveries** (the player can check):
- Abel's battery drawer: **empty.** `[e5_pre_abel_001]` **ABEL:** "A nice man from the Co-op took them. For recycling." (Carl came back Saturday afternoon: "See you Saturday.")
- The hall closet: no candles. The kitchen drawer: **no matches** if `meter_reader_inside`, or one book of matches (6) if not.
- **Walt's flashlight** (from E1): battery at 40%. **+2 D-cells** if Morgan took them from Abel's drawer in E1.
- The phone works. The dial tone is there. (For now.)

`[e5_pre_abel_002]` **ABEL:** Sit with me, Morgan.

`[e5_pre_mor_001]` **MORGAN:** You know my name tonight.

`[e5_pre_abel_003]` **ABEL:** I know everything tonight. That's how it goes. It gives you the one night clear. *(beat)* It's a kindness. Or it wants you to watch.

### S03 · Eleven-thirty
Every light in the house dies at once: a deep *thunk* from the basement panel,
the fridge going silent, the furnace fan winding down. **Through the front
window, every other house on Alder is lit.** Porch lights. Christmas lights.
The Pike house is the only dark thing on the street.

- **The streetlamp outside (A-4):**
  - If June switched it down (E4): it goes out too. Eleven lamps die down the block.
  - If `refused_3b`: **it stays on.** A circle of amber at the curb, 25 m from the porch. It's the only safe light outside the house.
- **The phone:** dead. (Carl cut the drop at the box when Gene cut power.)

`[e5_dark_mor_001]` **MORGAN:** No. No no. Not ours. Why is it just *ours?*

`[e5_dark_abel_001]` **ABEL:** Because they chose us. Get your light.

### S04 · Counting
The **knocks** start outside: on the siding, one per room, slowly circling the
house. Abel counts along under his breath. When they finish the outside, they
start **inside.**

`[e5_count_abel_001]` **ABEL:** When it's done counting, it chooses. If you hear it count *you*, you'll know.

- **If `waved_at_walt`** (counted): the knocks **follow Morgan** room to room. It's done choosing. `[e5_count_abel_002]` **ABEL:** *(stricken)* "...It's on you. It's already on you. Morgan, what did you do?" → `[e5_count_mor_001]` **MORGAN:** "I waved. Thursday. At Walt's truck. I thought it was Walt."
- **Else:** the knocks count both of them, back and forth. `[e5_count_abel_003]` **ABEL:** "It's deciding. Good. Deciding takes time. Time's light."

**The Callers start** (Caller rules: VOICE.md §6). From the dark kitchen, Jen's voice:

`[e5_count_caller_001]` **CALLER:** ✂ *"Make dinner."* ← `e1_phone_jen_018` [0.0–0.6 s]
`[e5_count_caller_002]` **CALLER:** ✂ *"Morgan? Hi, honey, it's me."* ← `e1_phone_jen_001`
`[e5_count_caller_003]` **CALLER:** ✂ *"...go outside."* ← `e1_phone_jen_013` (the E1 splice; players who heard it then *know* it now)

If K3 (the answering-machine tape) is in the house, the machine on the hall
table **plays itself**: *"Hey, you've reached Dan, Jen, Morgan... and Abel."*
Then, re-cut: *"...Leave it... out on a line somewhere."*

### S05 · Carl
**Carl is in the house.** He came in through the cellar door during the cut,
with a kerosene **lantern** and his camera. His job is to *survey* the
dark house: confirm who's in it, pull any light he finds and keep them inside.
- If `meter_reader_inside`, he goes straight to the rooms he labeled, and he
  knows the basement. If Morgan lied about Abel's room (`lied_to_carl`), he searches the den first. That buys time.
- **His flash** is a weapon *for Morgan*: each Polaroid flash lights the room for 0.3 s, and it freezes the creature. Carl doesn't know that. He keeps using it.
- **He wants Morgan's flashlight.**

`[e5_carl_carl_001]` **CARL:** Morgan. Hey, Morgan. Little Morgan Pike. Give me the light, bud. You don't need it. It's not for you tonight.

`[e5_carl_carl_002]` **CARL:** It's for Grandpa. You know that, right? It's just the old man. Then it's over and you go back to school.

**The turn:** Carl, for the first time in nine years of doing this, **sees it**:
inside, in the upstairs hall, leaning out of Abel's doorway at the edge of his
lantern light. He has always left before 11:30.

`[e5_carl_carl_003]` **CARL:** *(the voice of a man finding out the story was true)* Oh. Oh, no. No, no, they said— they said you only—

It **doesn't touch him.** It doesn't even turn its head. It **ignores** him.

`[e5_carl_abel_001]` **ABEL:** It doesn't want you. You're not ours. It only takes what it's counted.

Carl runs: out the front door, past Gene and Pruitt at the curb, down Alder.
His Polaroids fall on the porch steps. **Keepsake K1:** nine years of dark
houses, one photo each year, each with a date in Sharpie on the white strip.

### S06 · Getting out (12:30 – 1:00 am)
**Objective:** *Get Grandpa out of the house.*
- **The front door:** on the sidewalk under the lit lamps (or the dark, if A-4 is down) stand **Gene and Pruitt in hats with lanterns.** They're not threatening. Just there.
`[e5_out_pru_001]` **PRUITT:** Go back inside, son. It's only one night. Abel knows.
`[e5_out_gene_001]` **GENE:** *(not looking at Morgan)* Go on in, Morgan.
  - If `refused_3b` and A-4 is lit, Morgan can **cross into that light circle with Abel**. Gene and Pruitt won't touch them in the light, in front of the street. That's a stalemate that buys a minute, and June comes on the CB ("Walt's radio"; see S07).
- **The back door:** Carl nailed it shut from outside.
- **The basement:** the **coal chute** to the backyard. Get Abel through it (a slow, careful escort), then cross **the dark backyard** to the alley behind Walt's. This is the act's set piece: the yard is fully dark, it's out there, and the light has to cover two people and the dark ahead.

---

## ACT II — THE LINE (1:00 am – 4:30 am)

### S07 · Walt's kitchen (1:00 am)
Walt's back door. Walt is at his kitchen table with a kerosene lantern, a bottle
of rye and **his hat on the table, crown down.** He didn't go on the walk.

**If NOT `waved_at_walt`: Walt's redemption scene** (it sets `walt_redeemed`,
which the ending table checks).
`[e5_walt_walt_001]` **WALT:** Get in. Get in, get in. *(He bolts the door.)*

`[e5_walt_walt_002]` **WALT:** I called Lyle on Thursday. When the lights went. I told him you'd gone up to the transformer alone. I told him who was home.

`[e5_walt_walt_003]` **WALT:** I've been sitting in that truck every night since, telling myself I was watching over you. *(beat)* I was making sure you stayed put.

`[e5_walt_walt_004]` **WALT:** I loved your daddy, Morgan. I held him when he was born. And I sat at that table in November and I didn't say a word.

> **CHOICE**
> 1. `[e5_walt_mor_001]` "Then say one now. Help us." → `[e5_walt_walt_005]` **WALT:** *(he picks up the hat and puts it on, like armor)* "Truck's got the floods on the bar. Let's go wake up the powerhouse."
> 2. `[e5_walt_mor_002]` "You did this." → `[e5_walt_walt_006]` **WALT:** "I did. *(stands)* And I'll undo what I can. Truck's out front."

**If `waved_at_walt`:** Walt opens the door a crack and sees Morgan. He backs away.
`[e5_walt_walt_007]` **WALT:** You waved. Lord God, Morgan, you *waved* at it.
`[e5_walt_walt_008]` **WALT:** I can't. I can't be near you, son. It's on you. *(He throws the truck keys onto the porch.)* Take the truck. Take Abel. I'm sorry. I'm sorry.
*(Walt stays behind. He may appear at the powerhouse late; see S10.)*

**Walt's CB** (always reachable here). Channel 19:
- **June** (if `refused_3b` or `kept_switch_key`, or if she answered Morgan's call in E4 S09):
`[e5_cb_june_001]` **JUNE:** Morgan Pike? This is June Ferris at the Co-op. Dot's granddaughter. I've got the Line Book in my lap. Your name's in it in pencil.
  - She can light Line segments on cue (`refused_3b`). She has the **switch-room key** (`kept_switch_key`): the supervisory cabinet can remote-start Unit 1 and energize **T-1**, the adit lights.
- **Ray** (if June radioed him in E4, or Kit is with Morgan): `[e5_cb_ray_001]` **RAY:** "Morgan, Ray Halvorsen. My boy's on his way to you. Don't you let him out of your sight."

### S08 · Allies arrive (1:10 – 2:30 am)
- **Kit (+ Lise)**, out the bedroom window at 11 (E3), on foot to Alder.
  - If ★`tape14`: they play it on Walt's VCR. Morgan sees **the Ledger Wall: TIMOTHY PIKE · 9**, and the chalk **1996 —**.
  - If ★`gene_confession`: Gene's voice: *"I closed that switch with my own hand, Danny."* **Morgan learns his father was murdered.** `[e5_tape_mor_001]` **MORGAN:** *(nothing at first; then very quietly)* "He heard him. On the line. He *heard* him."
  - If no tape: Kit tells it. `[e5_kit_kit_001]` **KIT:** "There's a wall with names on it. Your uncle's. There's a blank with chalk. I'm so sorry, man."
  - If `tommy_safe`: Kit got Tommy out; Tommy's at home with his dad. Pruitt's conscience: in S11, Pruitt **lets them pass** the roadblock. (Else Pruitt is still in the adit or in shock.)
- **Rosa** (always comes, because of what Ines said):
  - If `hid_batteries`: **two boxes of D-cells.** All lights to full, and everyone's battery is doubled for the night. `[e5_rosa_rosa_001]` **ROSA:** "I stole these from my uncle. Merry Christmas."
  - If `told_pruitt`: her car's tires were cut. She arrives **on foot at 2:30**, half-frozen, and the group has to wait or leave a note. (Leaving the note means she reaches the dam at 4:20.)
  - If ★`cctv_tape`: she has it. Watching it on Walt's VCR shows the creature **watching the Delgados through the glass for forty minutes.** It also shows Carl, and that it's real to people who don't believe Kit's tape.
- **Abel** (if `listened_to_abel`): **lucid.** `[e5_ally_abel_001]` **ABEL:** "Light it where it lives. I told Lyle in fifty-eight. Unit One can drive every lamp in this valley and the old adit string besides. You'd need her running and the T-1 lockout off."
  - `[e5_ally_abel_002]` **ABEL:** "And I know how to wake her. You remember what I told you, Tim. Morgan. Quarter turn, count sixty."

**The plan** forms from what the group has. The game shows it as a
handwritten list on Walt's notepad (the UI), with crossed-out lines for what
you lack.

### S09 · The Line falls (3:10 am)
On Walt's porch, the radio: Gene at the dam, panicking.
`[e5_fall_gene_001]` **GENE:** *(radio)* Ice on the racks. She's laboring. She's— Lyle, she's going—

All 312 lamps go out. **Rolling up the valley**, pole by pole, the opening
shot in reverse. The houses stay lit (grid power), but every street, every
sidewalk, every yard between them is black. **1957 again.**

`[e5_fall_abel_001]` **ABEL:** It's pulling on the line. It's been given a dark house and the house is empty. So it's taking the line.

**The set piece: the procession in the dark.** The Lamplighters are out on
Main and Alder with lanterns. Their lanterns are now the only lights in the
street. From Walt's porch: down the block, Margit Lund's lantern **gutters.**
Her hymn stops mid-word. The lantern is still swinging on the ground when the
light reaches it.

`[e5_fall_mor_001]` **MORGAN:** *They're out there. They're all out there in the dark.*

> **CHOICE**
> 1. **[Go get them]** → a short rescue on Alder: Lou and Ines Imbert (Rosa's family), pulled into Walt's truck's headlights. Rosa: `[e5_fall_rosa_001]` "Grandma! *Grandma!*" (Ines is saved; she becomes a witness in the epilogue.)
> 2. **[Go to the dam]** → no rescue. The epilogue lists who was taken.

### S10 · Dam Road (3:30 am)
Walt's truck (Walt driving if `walt_redeemed`; else Morgan, which he's never
done on ice) or **Ray's bucket truck** (if Ray came). The floods on the light
bar sweep the road. **Pole 14** passes in the floods, with its hard hat.

- **If counted (`waved_at_walt`):** it rides **on the truck.** Knocks on the roof, counting. A long gray hand on the windshield at the edge of the dash glow. Floods can't reach the roof. Kit's camera light can: lean out of the window and light the roof (it holds still) while the driver keeps going.
- **Else:** it leans from poles along the road, keeping pace in the dark between the flood beams.

`[e5_road_mor_001]` **MORGAN:** *(passing pole 14)* Hey, Dad.

### S11 · The powerhouse (3:45 am)
The generator hall is dark. Unit 1 has stopped, the hall lights are out
(station service is gone), and only the truck's floods come through the big
doors. **Gene** is on the gallery with a lantern and Duke, wrenching at the
controls. He's not getting her up.

`[e5_ph_gene_001]` **GENE:** She won't come. She won't come up. I hit her hard, I always hit her hard and she comes— she *won't come.*

`[e5_ph_abel_001]` **ABEL:** You tore her runner, Gene. You always did go at things like a mule.

**Confronting Gene** (the **B lever**; see the ending table).
- If ★`gene_confession` was played at Walt's, or Abel says it (`listened_to_abel`): Morgan knows.
`[e5_ph_mor_001]` **MORGAN:** You closed the switch. Pole fourteen. You heard him on the line.
`[e5_ph_gene_002]` **GENE:** *(no denial; a ruined man)* ...I did. Every night since.

> **CHOICE**
> 1. `[e5_ph_mor_002]` "Help us. Then you can tell it to a judge." → Gene helps; he has the **T-1 lockout key** on his ring.
> 2. `[e5_ph_mor_003]` "Get out of my way." → Gene sits down on the gallery stairs. Morgan does it without him (bolt cutters from the truck for the T-1 chain).
> 3. **[Walk to the 3B main breaker]**: the fury option. The game lets you hold the big handle. See **Ending B**.

**The restart** (the hinge of Ending C):
- **Path 1, `listened_to_abel`:** Abel at the **red wheel** on the gallery. *"Quarter turn. Count sixty."* A tense, rhythmic sequence. Morgan turns and Abel counts, while the creature works its way in through the dark hall. The floods hold the doors, but not the side windows. Kit and Rosa keep the windows lit. Battery management for everyone.
- **Path 2, `kept_switch_key`:** June at dispatch opens the switch room and the **supervisory cabinet**. Over the CB she walks Morgan through the gauges while she brings the unit up remotely. It's slower, and the radio cuts out whenever it's near.
- **Neither:** no restart is possible. `[e5_ph_abel_002]` **ABEL:** *(gently)* "Then there's only the old way, Morgan." → **Ending A**, unless the player takes B.

**On success:** Unit 1 spins up, the hum rises through the floor, the hall lights
flicker on, and **the whole Line relights down the valley**, a river of amber
running back toward town (the opening's Shot 4, from above). In town, every
surviving Lamplighter is suddenly standing in light.

### S12 · Sorensen (4:20 am)
Deacon Sorensen walks into the lit generator hall with his lantern. He's alone.
His hat is dusted with snow.

`[e5_sor_sor_001]` **SORENSEN:** Abel.

`[e5_sor_abel_001]` **ABEL:** Lyle.

`[e5_sor_sor_002]` **SORENSEN:** *(to Morgan)* Thank you for that, son. You saved a lot of people tonight. Your grandfather taught you well.

`[e5_sor_sor_003]` **SORENSEN:** But it's still hungry. And it still has a dark house it was promised, and nobody in it. You know what that means. It'll come back for the edges of the light every night until it's paid. 1957 every night.

`[e5_sor_sor_004]` **SORENSEN:** Thirty-eight people in thirty-eight years, Morgan. The storm took nine in one night. Do the arithmetic. I've done it every winter of my life.

`[e5_sor_mor_001]` **MORGAN:** You did the arithmetic on my uncle. On my dad.

`[e5_sor_sor_005]` **SORENSEN:** *(no flinch)* Yes. And I'd show you the sum again.

`[e5_sor_abel_002]` **ABEL:** You always took the easy way, Lyle.

`[e5_sor_sor_006]` **SORENSEN:** There *is* no other way, Abel. You went down there. You came back saying light it, light it. Light *what?* It isn't a man. You can't shoot it, you can't burn it—

`[e5_sor_abel_003]` **ABEL:** You can hold it. In its own house. Till the sun comes up and it's got nowhere to go home to. *(beat)* We never had the power before. We've had it since fifty-seven. You just never wanted to spend it on the ones who didn't count.

**The decision** (the player chooses; availability depends on flags):
> 1. **[Light the Throat]**: available if Unit 1 is running **and** T-1 can be energized (Gene's key or bolt cutters, or June remote) **and** a truck with floods **and** ≥2 allies with lights. → **Act III, toward Ending C**
> 2. **[Let Grandpa go]** → **Ending A**
> 3. **[Throw the main]** → **Ending B**

---

## ACT III — THE THROAT (4:30 am – 7:43 am)

### S13 · Down
Through the Cloakroom. **Seven hats are gone from the hooks** (they're on the
heads of the people in town). FERRIS hangs alone. PIKE is empty.

> **CHOICE** (optional) **[Take the Ferris hat]**: Morgan carries it down. In the epilogue, June hangs it on the Ledger Wall for Dot.

The **adit**: T-1 energized, with the caged 1957 bulbs coming on one after
another down the tunnel, warm and buzzing, for the first time since January 1958.
**The truck drives down the adit**, floods blazing, as far as the Ledger Wall.

**The Ledger Wall:** 38 names and the chalk **1996 —**. Morgan can touch
**TIMOTHY PIKE · 9**. Abel does, if present: `[e5_wall_abel_001]` **ABEL:** "Hi, son."

**The hatch** is open. Beyond it: **the Throat.** A natural basalt cavern, black
and glassy, bigger than the light. The ceiling is out of sight and the floor
drops in terraces. **T-1's last run** strings down into it: the 1957 crew's
temporary lights, hung on rusted pipe and never finished. Energized, they
light a ring of ledges around a black center.

### S14 · The hold (4:50 → 7:43 am; ~14 minutes of play)
**Goal:** keep it pinned in light, in its home, until sunrise. Then it has
nowhere dark to go home to.

**How it plays:**
- **Positions:** the truck floods at the hatch, the T-1 ring, and each ally on a ledge with a light. Morgan moves between ledges.
- **It is in the center, in light, frozen.** Every gap in the light is a path. It moves only through darkness, and only when unwatched.
- **The Callers come in waves.** Each one targets **one ally** with the voice of someone they love, built from lines the player has heard across the series:
  - Rosa ← Ines (E2: *"Rosa, mija... I'm right here."*)
  - Kit ← Ray (E4: *"Kit's... not answering..."*) or Tommy (E3: *"He says it's so dark down there."*)
  - June (on the radio, keeping T-1 up) ← Dot (E4: *"It's all right. Switch off..."*)
  - Walt ← Daniel (the answering machine: *"Leave it at the beep"*)
  - Abel ← **Tim**. A child's voice. The only lines in the game that were never on screen. They come from Abel's own memory of 1974, and they're recorded by a child actor (VOICE.md §6, "the one exception").
  - Morgan ← **Dad**, and if `answered_caller`, Morgan's **own** voice.
- Each Caller tries to get its target to **turn their light toward it, off, or step off their ledge into the dark**. Morgan stops it by **getting to them** (move), **lighting them** (it can't speak into lit faces; the voice fades), or **talking them back** (a quick choice; V to Speak works and feels right here).
- **Batteries** drain. `hid_batteries` doubles the reserve. The truck's floods drain the truck's battery unless someone revs the engine (a second job).
- **If counted:** a wave every 90 s instead of 120, and its own Caller always targets Morgan.

**Time skips** compress the night in five waves: 5:00, 5:40, 6:20, 7:00, 7:30.
Between waves, short quiet conversations happen on the ledges: Rosa and Kit,
Abel and Morgan, Walt's apology. **This is where Abel tells Morgan about Tim's
last night** (if `listened_to_abel`; otherwise Walt tells a shorter version).

**Failure:** if three lights go dark at once, or one ally steps into the dark,
it **escapes the light into the deep Throat.** The hold has failed, and the
game goes to Ending A (Abel walks after it).

**7:43.** Far above, the sun clears the east ridge. Down here, nothing visible
changes, **except it.** It begins to **lean**: away from the light, toward a
dark that isn't there anymore. Every surface is lit. It folds, and it can't
find an edge to hide behind. It stands up straight for the first time in the
game, in full light. And it is gone: **like a light going out, in reverse.**

**No music. The hum of Unit 1.** Then all the Callers, at once, saying nothing:
breaths, in every voice, fading out.

---

## Endings

### A — "Keep the Lights On"
**When:** chosen at S12, or no restart was possible, or the hold failed.
- **Default: Abel goes.** He takes off his cardigan, folds it, hands Morgan his watch. `[e5_A_abel_001]` **ABEL:** "Tim's been waiting long enough." He walks through the hatch into the black, with no light, and doesn't look back. He counts as he goes: *one, two, three...*
- **If `walt_redeemed` and NOT `waved_at_walt`: Walt goes instead.** He puts his hand on Abel's chest and stops him. `[e5_A_walt_001]` **WALT:** "I've been paying it in pieces for forty years, Abel. Let me pay it once." Abel lives.
- **If `waved_at_walt`:** it wants Morgan. Abel walks forward anyway. `[e5_A_abel_002]` **ABEL:** "Take an old man instead. You took my boy. You can take his father." It accepts. (Nobody knows why. It's the cruelest beat in the game.)
- Sunrise outside. Sorensen inks the 39th name in the Line Book (if June didn't take it; otherwise he writes it in chalk on the wall). The Bargain holds.

### B — "Lights Out"
**When:** the player throws the 3B main at the powerhouse (S11 or S12).
Morgan wrenches the big handle down and snaps it off. **Every lamp in the valley
dies, for good**, and the T-1 string with them. `[e5_B_mor_001]` **MORGAN:**
"There. Now everybody pays." Twenty minutes later the ice brings down the
regional tie line on the pass. Without the Line holding it back, it pulls on
everything, and **every house in the valley goes dark too**. Then **survival until sunrise**: the group gets
out to the road in the truck, back to town, and through the dark streets to the
church, the only building with its own generator. The player keeps whoever
they can in light. Many are taken in the streets and the houses at the edges.
Sunrise finds the church full and the town half-empty.
- Narration: `[e5_B_nar_001]` **NAR:** "Nineteen people. In one night. Twice what the storm took in fifty-seven. And every one of them was on my hands, and none of them was on the Line Book."

### C — "First Light" *(true ending)*
**When:** the hold succeeds. Everyone climbs out of the adit into the sun on the
dam. The valley is white and gold. Unit 1 hums. Down in town, every lamp on
the Line **clicks off on its timer**, as if it were any other morning.
- **Jen** arrives if `warned_jen` (a snowplow driver brought her up Dam Road) and runs across the dam deck. Otherwise she's at home at nine, finding the note Morgan left on the fridge, under Mom's note from E1.
- **Sorensen** is found sitting in the Cloakroom with his hat in his lap.

### Epilogue cards (all endings; narration over 2006 footage, text on tape)
Assembled from Story State:

| Condition | Card |
|---|---|
| Evidence ★ ≥ 3 (C only) | *"In March 1997, the Oregon Attorney General opened an investigation into the Hollow Electric Cooperative. Lyle Sorensen Jr. was convicted of conspiracy in the death of Daniel Pike. Gene Abernathy pleaded guilty. The thirty-eight names were read aloud on the courthouse steps in Ashby."* |
| Evidence ★ < 3 (C) | *"Nobody was ever charged. The Co-op paid for a new memorial. Lyle Sorensen Jr. died in 2003, a deacon."* |
| `called_state_police` | *"The state police were on Alder Street by Monday afternoon. It was the first time anyone had asked."* |
| NOT `delgados_safe` | *"Hector Delgado, 36, of Bend, was never found."* |
| NOT `tommy_safe` | *"Tommy Pruitt was found at dawn on the dam overlook, sitting in the snow. He has never said what he saw."* |
| `delgados_safe` | *"The Delgados send a Christmas card to Rimrock Mini Mart every year. It's addressed to Rosa."* |
| Carl's Polaroids (K1) taken | *"Carl Voss was arrested in Klamath Falls in 1998. Police found 61 Polaroids in his car."* |
| B | *"Wren Hollow lost half its population within a year. The Co-op dissolved in 1999."* |

**END OF EPISODE FIVE.**
**Next:** *Episode Six — Ten Years.*

---

## Flag matrix (source of truth)
| Flag | Where it bites in E5 |
|---|---|
| `meter_reader_inside` | No matches; Carl knows the layout (S02, S05) |
| `lied_to_carl` | Carl searches the den first (S05) |
| `waved_at_walt` | Counted: knocks follow Morgan; Walt refuses; it rides the truck; faster waves; A variant (S04, S07, S10, S14, A) |
| `listened_to_abel` | Abel lucid; restart Path 1 (S08, S11) |
| ★`dads_notebook` | Evidence; Abel reads page 5 aloud in the Throat (S14 quiet beat) |
| `answered_caller` | Its Caller uses Morgan's own voice (S14) |
| `delgados_safe` | Epilogue |
| `hid_batteries` | Double battery for the night (S08) |
| ★`cctv_tape` | Evidence; the Walt's VCR scene (S08) |
| `told_pruitt` | Rosa arrives late, on foot (S08) |
| ★`tape14` / ★`gene_confession` | Evidence; Morgan learns about Dad (S08, S11) |
| `tommy_safe` | Pruitt lets them pass (S11); epilogue |
| `refused_3b` | A-4 stays lit (S03, S06); June lights segments |
| `kept_switch_key` | Restart Path 2; June can energize T-1 remotely (S11) |
| ★`line_book` / ★`dots_letter` | Evidence; June reads names over the radio during the hold |
| `called_state_police` | Epilogue |
| `warned_jen` | Jen at sunrise (C) |
| `walt_redeemed` *(E5)* | Walt can take Abel's place (A) |

## Keepsakes
K1 Carl's Polaroids · K2 Abel's watch (given in A, or in C as a gift) · K3 the T-1 lockout tag, cut · K4 Margit's lantern (from the street) · K5 the chalk from the Ledger Wall

## Achievements
Stand Still · Keep the Lights On · Lights Out · First Light · Thirty-Eight Names (all 6 ★ by the end of E5)
