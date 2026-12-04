# Episode 1 — "Make Dinner"

> *An account by Morgan Pike.*

| | |
|---|---|
| **Protagonist** | Morgan Pike, 17 (voiced; thinks out loud) |
| **When** | Thursday, December 19, 1996, 5:40 pm – 11:30 pm |
| **Where** | The Pike house (412 Alder St), Alder Street, Ruth Halvorsen's porch at the north end |
| **Runtime** | ~70 min (Act I 25 · Act II 20 · Act III 25) |
| **Human threat** | Carl Voss, the "meter reader" |
| **Creature stage** | Rumor → glimpse. It is never seen clearly. |
| **Real scares** | 5: the hat under the lamp, the lean at Ruth's door, the Caller's cut word, the basement knocks, the hand in the truck |
| **Voice lines** | ~250 recorded, plus Caller splices (no new recording) |
| **Story State set** | `listened_to_abel`, `answered_caller`, `meter_reader_inside`, `waved_at_walt`, ★`dads_notebook` |

The full script is below. Every recorded line has its ID; record against these.
Format and tools: [DIALOGUE.md](../systems/DIALOGUE.md),
[VOICE.md](../systems/VOICE.md).

### Speakers in this episode
| Code | Character | Notes |
|---|---|---|
| `mor` | Morgan Pike, 17 | Lines in *italics* are thoughts (same actor, closer mic, quieter) |
| `nar` | Morgan Pike, 27 | Narration only, recorded in 2006 |
| `jen` | Jen Pike, 41, Mom | Always on the phone in this episode; record with the phone filter in mind (don't project) |
| `abel` | Abel Pike, 80 | Grandpa. Dementia; drifts between 1996, 1974 and 1957. |
| `walt` | Walt Hesketh, 74 | Neighbor across the street |
| `dot` | Dot Ferris, 66 | On the CB radio. Processed. |
| `ruth` | Ruth Halvorsen, 81 | Ray's mother. Three lines through a chained door. Extras pool. |
| `carl` | Carl Voss, 46 | "Co-op meter reader" |
| `dan` | Daniel Pike | One line: the answering machine greeting. Dead 13 months. |
| `kwrn` | Gary Lindqvist, KWRN AM 1340 | Kitchen radio announcer (an extras-pool voice) |
| `caller` | — | **Not recorded.** Spliced from Jen's lines in S02, then processed (VOICE.md §6). |

**Line IDs** follow `e1_<scene>_<speaker>_<nnn>`. They never change once recorded.

### Episode-wide rules
- **Clocks.** The time shows on the microwave, the VCR and Abel's bedside clock. It advances on story beats, not in real time.
- **Light switches** work in every room. Each lit room counts as safe space ([BIBLE §4](BIBLE.md#4-the-thing-in-the-dark)). This episode teaches that without saying it.
- **Phone.** The kitchen wall phone has a curly cord, so the player can walk about 2.5 m while talking. Phone mode: [DIALOGUE.md §4](../systems/DIALOGUE.md).
- **V to Speak.** At marked choices, the player can hold **V** and say any of the shown options out loud (speech recognition) instead of clicking. Silence is also an answer.

---

## ACT I — DINNER (5:40 pm – 7:20 pm)

### S01 · Opening cutscene
See [00_OPENING.md](00_OPENING.md). Hands control to S02, with the phone ringing.

---

### S02 · The phone (5:40 pm)
**Kitchen.** A yellow 1970s kitchen with wood-grain cabinets. A pot on the stove, a
radio on the windowsill, frost on the glass. The wall phone is ringing.
**Objective:** *Answer the phone*

> The Caller later (S13) is spliced from this call. **Lines marked ✂ must be
> recorded clean, with no overlap, no music and a full breath before and after**,
> so they can be cut apart. Splice map: VOICE.md §6.

`[e1_phone_mor_001]` **MORGAN:** Pike residence.

`[e1_phone_jen_001]` ✂ **JEN:** Morgan? Hi, honey, it's me.

`[e1_phone_jen_002]` ✂ **JEN:** I'm out front of the ER in the cold, I've got two minutes, so listen.

> **CHOICE** (no timer)
> 1. `[e1_phone_mor_002]` "Hey, Mom." → plain
> 2. `[e1_phone_mor_003]` "Two minutes? That's generous." → wry
> 3. *[Say nothing]* → Jen: `[e1_phone_jen_003]` "...Morgan? Did I lose you? Stupid phone."

`[e1_phone_jen_004]` **JEN:** Grandpa needs dinner. Real dinner. Not cereal, I'm serious.

`[e1_phone_jen_005]` **JEN:** There's tomato soup in the cupboard and the good cheese in the drawer. Grilled cheese. He'll eat grilled cheese.

`[e1_phone_jen_006]` ✂ **JEN:** Turn off the burner when it bubbles, he doesn't like it scalding.

`[e1_phone_jen_007]` **JEN:** His pills are on the windowsill. Thursday night, the little white one and the half of the yellow. Make sure he swallows.

`[e1_phone_jen_008]` **JEN:** Trash goes out tonight. It's Thursday.

> **CHOICE** (no timer)
> 1. `[e1_phone_mor_004]` "I know it's Thursday." → Jen: `[e1_phone_jen_009]` "I know you know. Humor me."
> 2. `[e1_phone_mor_005]` "Can't it wait till you're home?" → Jen: `[e1_phone_jen_010]` "Bears, Morgan. You want bears?"

`[e1_phone_jen_011]` ✂ **JEN:** And leave the porch light on. All of them, actually. It's supposed to get bad tonight.

`[e1_phone_jen_012]` **JEN:** If the power goes, the flashlight's in the drawer by the back door. Candles are in the hall closet.

`[e1_phone_jen_013]` ✂ **JEN:** And don't go outside after dark, okay? Walt's right across the street if you need anything.

> **CHOICE** (no timer)
> 1. `[e1_phone_mor_006]` "I have to take the trash out. That's outside." → Jen: `[e1_phone_jen_014]` "Smart. You know what I mean. Curb and back."
> 2. `[e1_phone_mor_007]` "Mom. I'm seventeen." → Jen: `[e1_phone_jen_015]` "And I'd like you to be eighteen. Indulge me."
> 3. `[e1_phone_mor_008]` "Is it the storm, or something else?" → Jen: `[e1_phone_jen_016]` "It's... it's the storm. Everybody's on edge. It's the time of year."

`[e1_phone_jen_017]` **JEN:** *(off-mic, to someone)* Coming! *(back)* That's me. Trauma one.

`[e1_phone_jen_018]` ✂ **JEN:** Make dinner. Love you. I'll call on my break.

`[e1_phone_mor_009]` **MORGAN:** Love you too.

*(Click. Dial tone. The objective list fills in.)*

**Objectives:** *Make Grandpa's dinner* · *Give Grandpa his pills* · *Take out the trash*

`[e1_phone_mor_010]` **MORGAN:** *Soup, sandwich, pills, trash. Easy.*

---

### S03 · The kitchen (5:45 pm)
A small cooking task, Fears to Fathom style: physical, slow and satisfying.

| Step | Interaction | Notes |
|---|---|---|
| 1 | Cupboard → **tomato soup can** | The cupboard holds 11 cans of the same soup. Mom buys in bulk. |
| 2 | Drawer → **can opener**, open the can | A crank, with a sound for every turn |
| 3 | **Pot** onto the front burner, pour | |
| 4 | **Burner knob** to medium | The coil glows orange in 6 s. Real-time. |
| 5 | Fridge → **cheese**, **butter**; bread box → **bread** | The fridge light is the brightest thing in the house |
| 6 | **Skillet**, butter, sandwich in | Sizzle loop |
| 7 | **Flip** after 20–40 s | Flip at 60+ s and it burns: smoke, the detector chirps, and Morgan: `[e1_kitchen_mor_006]` |
| 8 | Soup **bubbles**, burner **off** | Leave it on and it scorches after 50 s: `[e1_kitchen_mor_007]` |
| 9 | Plate, bowl, spoon onto the **tray** | Achievement **Comfort Food** if nothing burned |

**Kitchen radio** (KWRN AM 1340). Plays on a loop and can be switched off. Each
segment plays once, in order. Note the details: they're all clues.

`[e1_kitchen_kwrn_001]` **KWRN:** ...KWRN AM thirteen-forty, Ashby, it's five forty-six. Gary Lindqvist with you till nine.

`[e1_kitchen_kwrn_002]` **KWRN:** National Weather Service has an ice storm warning for the upper Wren Valley through Sunday morning. Freezing rain, a quarter to a half inch of ice. If you don't have to drive, don't.

`[e1_kitchen_kwrn_003]` **KWRN:** Hollow Electric Co-op asks members to report outages to the dispatch line, not to nine-one-one. And they remind Alder Street residents of the scheduled maintenance outage this Saturday night, the four hundred block through the six hundred block.

`[e1_kitchen_kwrn_004]` **KWRN:** Ashby County Sheriff's office is still asking for anyone who's seen Brandon Kyle, twenty-three, of Salem. His car was found at the Cutter's Dam trailhead Sunday.

`[e1_kitchen_kwrn_005]` **KWRN:** And for the folks up in the Hollow, solstice service is Saturday at seven at Wren Hollow Community Church. Lanterns lit at dusk, same as every year. Here's a little Patsy to warm you up.
*(Music. A public-domain or original 1950s-style country ballad, not a licensed track.)*

**Morgan's thoughts** (triggered by interactions):

`[e1_kitchen_mor_001]` *(cupboard)* **MORGAN:** *Tomato. Tomato. Tomato. Mom, you are a woman of commitment.*

`[e1_kitchen_mor_002]` *(the back-door drawer; optional, but the camera nudges toward it)* **MORGAN:** *Flashlight's here. ...No batteries. Again.*

`[e1_kitchen_mor_003]` **MORGAN:** *Grandpa's been taking them. He's got a whole drawer of them somewhere, like a squirrel.*

`[e1_kitchen_mor_004]` *(the radio's "Alder Street" line)* **MORGAN:** *That's us. Four hundred block.*

`[e1_kitchen_mor_005]` *(fridge: Mom's note, keepsake K1)* **MORGAN:** *"Lights ON tonight. Porch too. Don't let Grandpa near the basement." ...Okay?*

`[e1_kitchen_mor_006]` *(burned sandwich)* **MORGAN:** Oh, come on. *(cough)* Okay. He likes it crispy. He's said that. Once.

`[e1_kitchen_mor_007]` *(scorched soup)* **MORGAN:** Great. Smells like a tire.

`[e1_kitchen_mor_008]` *(tray done)* **MORGAN:** *Dinner is served. Pills.*

**Wrong detail #1:** the kitchen window faces the street. Each time you pass it,
the porch light of the house to the right of Walt's, 411, the empty Delacroix
place, is on. On the third pass, it's off. On the fourth it's on again. There's
no comment and no music sting.

---

### S04 · Pills (6:05 pm)
The windowsill pill organizer (S M T W T F S, AM/PM). **Thursday PM is already empty.**

`[e1_pills_mor_001]` **MORGAN:** *Thursday night's... empty?*

`[e1_pills_mor_002]` **MORGAN:** *Wednesday night's still full. He did them backwards again. Okay. Wednesday's, then.*

Pick up the pills. **Objective:** *Bring Grandpa his dinner*

---

### S05 · Dinner with Abel (6:10 pm – 6:40 pm)
**The den.** Wood paneling, a recliner, a rabbit-ear TV on a black-and-white
western with the sound low. A space heater ticks. Abel is under an afghan and
looks smaller than his clothes. On the wall: Abel's Co-op 25-year plaque, a
framed photo of Daniel in lineman's gear, and an empty nail where a photo used
to hang (a pale rectangle in the paneling).

Put the tray on the TV table.

`[e1_dinner_abel_001]` **ABEL:** There he is.

`[e1_dinner_abel_002]` **ABEL:** You wash your hands, Tim? You've been in the creek, I can smell it.

> **CHOICE**
> 1. `[e1_dinner_mor_001]` "It's Morgan, Grandpa." → `[e1_dinner_abel_003]` **ABEL:** "...Morgan. Sure. I know that." *(He doesn't.)*
> 2. `[e1_dinner_mor_002]` "Hands are clean." *(play along)* → `[e1_dinner_abel_004]` **ABEL:** "Good boy."

`[e1_dinner_mor_003]` **MORGAN:** Tomato soup and grilled cheese. And your pills, first.

`[e1_dinner_abel_005]` **ABEL:** Pills. Your mother and her pills.

*(He takes them. Hand on his wrist, the player holds **E** to steady the glass of water. A small, tender interaction.)*

`[e1_dinner_abel_006]` **ABEL:** *(eating)* Hm. That's good. That's real good.

`[e1_dinner_abel_007]` **ABEL:** *(looking at the window)* They've got the lights on. Good. Good.

`[e1_dinner_abel_008]` **ABEL:** You want to hear about the dam?

#### Abel's story: the `listened_to_abel` branch
Three parts. After each one the player chooses to **stay** or **go**. Going ends
the scene kindly; nothing is lost except the story. Hearing all three sets
`listened_to_abel` (achievement **Old Stories**). The story is the key to Ending C.

> **CHOICE**
> 1. `[e1_dinner_mor_004]` "Sure, Grandpa. Tell me about the dam." → Part 1
> 2. `[e1_dinner_mor_005]` "Maybe later. I've got the trash." → **[Leave]**

**Part 1: the Throat (1956)**

`[e1_abel1_abel_001]` **ABEL:** Summer of fifty-six. We were cutting the tailrace through the ridge. Dynamite, every morning at six.

`[e1_abel1_abel_002]` **ABEL:** And one morning the face just... opened. Like a mouth. Cold came out of it, Tim. Cold in August.

`[e1_abel1_abel_003]` **ABEL:** It went down further than our lights. We dropped a lantern on a rope. Two hundred feet of rope. Never touched bottom.

`[e1_abel1_abel_004]` **ABEL:** Swede Halloran and the Ochoa boy went in on night shift to set the bracing. I was the last one that saw them.

`[e1_abel1_abel_005]` **ABEL:** They said drowned. Weren't any water in there. *(beat)* Eat your soup.

> **CHOICE**
> 1. `[e1_abel1_mor_001]` "What happened to them?" → Part 2
> 2. `[e1_abel1_mor_002]` "That's awful, Grandpa. I should get the trash." → **[Leave]**

**Part 2: the Dark Winter (1957)**

`[e1_abel2_abel_001]` **ABEL:** The power wasn't on yet. Whole valley on kerosene. And people started going.

`[e1_abel2_abel_002]` **ABEL:** Edie Strand's girl. The Novak brothers out at the camp. A schoolteacher. Six that winter. Six.

`[e1_abel2_abel_003]` **ABEL:** And I'm the only one who noticed. Every one of them, the lamp had gone out. Ran out of oil, or the wind got it.

`[e1_abel2_abel_004]` **ABEL:** Never from a lit room. Not once. Not one time.

`[e1_abel2_abel_005]` **ABEL:** Then February second, we threw the big switch. First Light. Every lamp on Main Street. We stood in the road and cried like babies. Walt, Lyle, all of us.

`[e1_abel2_abel_006]` **ABEL:** Nobody went missing again. *(long beat)* Not till the storm.

> **CHOICE**
> 1. `[e1_abel2_mor_001]` "What storm?" → Part 3
> 2. `[e1_abel2_mor_002]` "I'll be back in a minute, okay?" → **[Leave]**

**Part 3: the wheel**
*(Abel's voice changes. He's somewhere else: the powerhouse in 1957. He grips Morgan's wrist. If the camera is on his face, his eyes are clear.)*

`[e1_abel3_abel_001]` **ABEL:** Listen to me now. You listen, because Lyle never would.

`[e1_abel3_abel_002]` **ABEL:** If she ever stops, the big wheel down at the powerhouse, you don't just throw the switch. You'll tear her up.

`[e1_abel3_abel_003]` **ABEL:** You crack the wicket gates first. The hand wheel on the gallery, left of the governor. Painted red.

`[e1_abel3_abel_004]` **ABEL:** Quarter turn. Count sixty. Quarter more. Count sixty. You let the water wake her up slow.

`[e1_abel3_abel_005]` **ABEL:** Then the field breaker. Then you've got light. All the light you want. Enough to fill a hole.

`[e1_abel3_abel_006]` **ABEL:** That's what I told them. Light it where it lives. *(his grip loosens)* They took the easy way. Lyle always took the easy way.

`[e1_abel3_mor_001]` **MORGAN:** Grandpa? What lives there?

`[e1_abel3_abel_007]` **ABEL:** *(gone again, gentle)* ...Is your brother home yet? Danny's late. He's always late off the line.

> **CHOICE**
> 1. `[e1_abel3_mor_002]` "...Not yet, Grandpa." → `[e1_abel3_abel_008]` **ABEL:** "Leave the porch light on for him."
> 2. `[e1_abel3_mor_003]` "Grandpa. Dad died. Last year." → `[e1_abel3_abel_009]` **ABEL:** *(a long silence; then quietly)* "...I know it. I know it. I just forget I know it."

`[e1_abel3_mor_004]` **MORGAN:** *Who the hell is Lyle?*
*(If the player has already met Sorensen in Act II, this line doesn't exist. Act I always comes first, so it always plays.)*

→ **Sets `listened_to_abel`.** Achievement **Old Stories**.

**[Leave]** (any point):
`[e1_dinner_abel_010]` **ABEL:** Go on, then. Your mother'll be home. *(to the TV)* ...That fella's gonna get shot.

#### Abel's room (optional; open now or any time in Act I)
Upstairs, at the top of the stairs. Things to look at:
- **Bedside drawer:** about 40 D-cell batteries, loose, rolling. `[e1_abelroom_mor_001]` **MORGAN:** *There they are. Grandpa. You absolute magpie.* The player can take **2** (they'll fit Walt's flashlight later; it sets an inventory count). The rest stay, and in E5 they're gone.
- **Keepsake K2:** in the nightstand, under the Bible, a *Wren Hollow Courier* clipping from December 23, 1974: **"LOCAL BOY, 9, MISSING IN STORM — Search Called Off."** A school photo of Tim. `[e1_abelroom_mor_002]` **MORGAN:** *Timothy Pike. ...Dad never said he had a brother. Not once.*
- **The hat shelf** in his closet: a **round pale shape in the dust** where a hat sat for years. The hat isn't there. (It hangs empty-hooked in the powerhouse, which you'll see in E3; Abel took it back there in 1974 and never touched it again.) `[e1_abelroom_mor_003]` **MORGAN:** *Something used to sit here. Something round.*

---

## ACT II — THE LINE (7:20 pm – 8:20 pm)
This is the existing prologue (`src/content/quests/prologue.js`), recut as Act II.
Changes owed are marked 🔧 and listed in [ROADMAP §6](../../ROADMAP.md#6-changes-owed-to-the-current-build).

### S06 · Trash (7:20 pm)
**Objective:** *Take out the trash* (bag by the front door → can at the curb).

`[e1_trash_mor_001]` *(opening the front door: freezing rain and wind)* **MORGAN:** *Oh, that's nasty.*

`[e1_trash_mor_002]` *(at the curb, looking down Alder at the lamps)* **MORGAN:** *Every porch on the street. Lit up like Christmas.*

`[e1_trash_mor_003]` *(seeing Walt on his porch across the street)* **MORGAN:** *Walt's out. In this. Course he is.*

Achievement **Trash Day**.

### S07 · Walt (7:25 pm)
**Objective:** *Check on Walt across the street*
Walt sits on his porch glider in a wool coat and a brown fedora, with a CB radio on the rail and a thermos.

`[e1_walt_walt_001]` **WALT:** Morgan. Didn't think you'd come out in this.

`[e1_walt_mor_001]` **MORGAN:** Mom says you're my emergency contact. I'm checking you're alive.

`[e1_walt_walt_002]` **WALT:** *(a dry laugh)* Barely. How's your grandad?

> **CHOICE**
> 1. `[e1_walt_mor_002]` "He called me Tim again." → `[e1_walt_walt_003]` **WALT:** *(a beat too long)* "...Did he. Well. He's got a lot of years rattling around in there."
> 2. `[e1_walt_mor_003]` "He ate. That's a win." → `[e1_walt_walt_004]` **WALT:** "That's a win."
> 3. *(only if `listened_to_abel`)* `[e1_walt_mor_004]` "He told me about the dam. About people going missing." → `[e1_walt_walt_005]` **WALT:** *(he stops rocking)* "Abel tells a lot of stories. Not all of 'em to the right people." → `[e1_walt_walt_006]` "Don't go repeating that one in town, hear?"

`[e1_walt_walt_007]` **WALT:** Hear that hum? Transformer up at the north end's been singing all evening.

`[e1_walt_walt_008]` **WALT:** Your dad used to say when it sings like that, something is pulling on the line.

`[e1_walt_walt_009]` **WALT:** You got a flashlight in that house?

`[e1_walt_mor_005]` **MORGAN:** Got a flashlight. Grandpa ate the batteries.

`[e1_walt_walt_010]` **WALT:** *(he hands his over)* Here. Take mine. New batteries.

`[e1_walt_walt_011]` **WALT:** And if the lights go... you stay where it's lit. You hear me?

→ Flashlight given (existing `walt` step).

### S08 · Blackout (7:32 pm) — 🔧 the hat figure is Sorensen
Existing timings in `prologue.js` `blackout` step. Every light on Alder dies
except **one streetlamp**, halfway down. Under it stands a tall man in a long
dark coat and a **wide-brimmed black hat**, facing the Pike house. He doesn't
move. **Real scare #1.**

`[e1_blackout_mor_001]` *(as the lights die)* **MORGAN:** Whoa. Whoa, whoa.

`[e1_blackout_walt_001]` **WALT:** ...Morgan? You seeing this?

`[e1_blackout_walt_002]` *(whispered, only audible within 6 m of Walt)* **WALT:** ...Go home, Lyle.

`[e1_blackout_mor_002]` *(if the player looks at the hat man for 2 s)* **MORGAN:** *Who is that? Hey— *

*(The lamp flickers and dies. When it comes back he's gone. Radio squelch.)*

### S09 · The radio (7:34 pm)
**Objective:** *Answer the radio on Walt's porch*
*(Walt has gone inside "for the lantern." In E5 we learn he went in to phone Sorensen.)*

**Why Morgan goes out (rewritten 2026-12-04).** Nobody asks a teenager to fix
the grid. Dot asks for what a real dispatcher asks a neighbor for in an outage:
a **welfare check**. Co-ops keep a medical-priority list of members on home
oxygen; when a feeder drops, the dispatcher calls each one. **Ruth Halvorsen**
(81, Ray's mother, 790 Alder, the last house before the barricade) is on that
list. Her phone is a **cordless**, and in 1996 a cordless phone dies with the
power, so Dot can't raise her. Ray, her son, is stuck on Route 9. Morgan is the
closest pair of legs.

`[e1_radio_dot_001]` **DOT:** Alder Street, this is Dot at the Co-op. Anybody on this channel?

`[e1_radio_mor_001]` *(PTT, automatic)* **MORGAN:** Uh. Hi. This is Morgan. Pike. Walt's... inside.

`[e1_radio_dot_002]` **DOT:** Morgan? Thank God. The whole Alder line just dropped off my board.

`[e1_radio_dot_003]` **DOT:** Hon, I need a favor. Ruth Halvorsen, top of Alder, last house before the barricade. She's on oxygen. The machine kind.

`[e1_radio_dot_009]` **DOT:** Machine's off with the power, and her phone's one of those cordless ones. Dies right along with it. I can't raise her.

`[e1_radio_dot_010]` **DOT:** Ray's stuck out on Route 9 with a tree across his truck. He's been on me every five minutes about his mom.

`[e1_radio_mor_002]` **MORGAN:** You want me to go *up there*? Now?

`[e1_radio_dot_004]` **DOT:** She's got a backup tank by the bed. She just has to switch over, and she's eighty-one, hon. Knock. Make sure she's breathing. Then go home.

`[e1_radio_dot_005]` **DOT:** I wouldn't ask. You know I wouldn't ask. Take Walt's handheld off the rail. Channel nine.

`[e1_radio_dot_006]` **DOT:** Keep your light on. Stay on the road. And if somebody's standing out there...

`[e1_radio_dot_007]` **DOT:** ...don't wave.

`[e1_radio_mor_003]` **MORGAN:** Don't— what? Dot? Dot!

`[e1_radio_dot_008]` **DOT:** *(static; a fragment)* —God forgive— *(squelch out)*

→ Morgan takes **Walt's handheld CB** (clipped to his jacket for the rest of
Act II; `tool.cb_handheld.*` sounds). Retired IDs: the old breaker-reset text of
`e1_radio_dot_003`/`_004`/`_005` and `e1_radio_mor_002` is replaced above.
Nothing has been recorded yet, so the IDs are reused.

### S10 · North on Alder (7:40 pm)
**Objective:** *Check on Ruth Halvorsen at the north end of Alder*
Existing walk (now the `welfare` step): peeks from corners, approach from behind. Thoughts:

`[e1_north_mor_001]` **MORGAN:** *Don't wave. Who waves at people in a blackout?*

`[e1_north_mor_002]` *(after the first peek)* **MORGAN:** *Okay. Okay, that was a tree. That was a tree.*

`[e1_north_mor_003]` *(passing the singing transformer pole)* **MORGAN:** *Dad used to bring me up here. Sit in the truck with a cocoa while he climbed.*

`[e1_north_mor_004]` *(if the player turns back toward home)* **MORGAN:** *No. She's eighty-one. Knock, then home.*

**Knock beat:** at the halfway lamp, four slow knocks on a wooden utility pole
somewhere ahead in the dark. *Tok. Tok. Tok. Tok.* That's rule 4 being taught.

`[e1_north_mor_005]` **MORGAN:** *...Somebody's knocking on a pole.*

### S11 · Ruth's door (8:05 pm)
**Objective:** *Knock on Ruth's door*
Ruth's house is dark except for a weak **battery lantern** moving behind the
front curtains. The transformer pole stands at the edge of her yard, 6 m from
the porch.

The player knocks (three knocks, the player's own rhythm). **No answer.** Then,
from the dark beside the porch, **four knocks answer on the pole.** It leans out
from behind the transformer pole, half lit by the flashlight. **Real scare #2.**
The game gives no instruction, but while the player keeps the light on it, it
stays perfectly still (rule 2).

`[e1_ruth_mor_001]` *(knocking)* **MORGAN:** Mrs. Halvorsen? It's Morgan Pike. Dot sent me.

`[e1_ruth_mor_002]` *(seeing it)* **MORGAN:** *(barely breathing)* Nope. No. No no no.

After about 6 seconds of holding the light on it, the chain rattles and the
door opens a hand's width. **Ruth** speaks through the gap: a nasal cannula,
a hand-knit cardigan, the lantern held low. She never looks at the pole.

> **Build note (2026-12-04):** until the interiors and character kit exist, the
> door stays shut in the game: Ruth's lines play through the door, the chain
> sound and her lantern light do the work. Swap in the real door gap and Ruth's
> model in P3.

`[e1_ruth_ruth_001]` **RUTH:** I heard you the first time. I'm on the tank. I'm not deaf, I'm slow.

`[e1_ruth_ruth_002]` **RUTH:** *(she looks past Morgan, at the street, not at the pole)* You shouldn't be out in it. Not this week.

*(The lights come back, rolling down Alder pole by pole from the north end. The
porch light above Morgan blazes on. It's gone. Ruth's concentrator hums back to
life inside.)*

`[e1_ruth_ruth_003]` **RUTH:** There. Go on home, Morgan. Straight home. Don't you stop for anybody.

*(The door shuts. The chain goes back on.)*

`[e1_ruth_mor_003]` **MORGAN:** *(shaky laugh)* Okay. Okay. I'm going home now.

`[e1_ruth_dot_001]` *(on Walt's handheld)* **DOT:** Alder's back on my board. *(exhale)* Is Ruth all right?

`[e1_ruth_mor_004]` **MORGAN:** She's on the tank. She's fine. She's... fine.

`[e1_ruth_dot_002]` **DOT:** Good. Good boy. Go home, Morgan. Lock up.

**Walk home.** Every porch light is on. Walt's porch is empty. His **truck**
is gone from the driveway.

---

## ACT III — THE HOUSE (8:20 pm – 11:30 pm)

### S12 · Home (8:20 pm)
**The front door is standing open.** Morgan left it shut. Snow has blown onto
the hall runner, and on the linoleum there are **wet boot prints**: men's
size 12, a lug sole, heading in and toward the hall, then the stairs. They're
already half evaporated.
**Objectives:** *Check on Grandpa* · *Lock the front door* (optional but tracked; see S15)

`[e1_home_mor_001]` **MORGAN:** *I closed that. I know I closed that.*

`[e1_home_mor_002]` **MORGAN:** Grandpa?

**Abel** is in the den, asleep in the recliner. The TV is a dead channel and the
soup is cold. The western's over.

`[e1_home_abel_001]` *(waking slightly)* **ABEL:** ...Your brother came by.

`[e1_home_mor_003]` **MORGAN:** What? Who came by, Grandpa?

`[e1_home_abel_002]` **ABEL:** Tall fella. Wiped his feet. *(asleep again)*

**Check the house** (open exploration). The boot prints lead upstairs.
- **Upstairs, Morgan's room:** the door, which Morgan always keeps shut, is open. The **bedside lamp bulb is unscrewed** half a turn. `[e1_home_mor_004]` **MORGAN:** *...Somebody unscrewed it. Who unscrews a light bulb?*
- **Mom's room:** the same. The bulb is loose. Tighten it (an interaction).
- **The bathroom:** same.
- **Abel's room:** the bulb is **gone** from the ceiling fixture. The batteries in the drawer are untouched.
- **Hall closet:** *the candle box is empty.* `[e1_home_mor_005]` **MORGAN:** *Candles are in the hall closet. Mom said. ...Not anymore.*

After 3 or more loosened bulbs:
`[e1_home_mor_006]` **MORGAN:** *Somebody walked through our house and made it so the rooms could go dark.*

`[e1_home_mor_007]` **MORGAN:** *Call the cops. Call... Pruitt? Pruitt's a joke. Call Mom.*

**Lock the front door** (the deadbolt; a satisfying clunk). Sets `door_locked` (episode-local).

`[e1_home_mor_008]` *(if the player locks it)* **MORGAN:** *Locked. Should've done that two hours ago.*

---

### S13 · The Caller (8:45 pm) — real scare #3
Before Morgan can reach the phone to call Mom, **it rings.**
**Objective:** *Answer the phone* (optional: the answering machine picks up after 6 rings).

**The Caller is Jen's own recorded lines from S02, cut apart and re-joined.**
No new recording. Seams are deliberate: identical breaths, the same tiny
traffic noise from "out front of the ER", one word visibly missing.

#### If the player answers
`[e1_caller_mor_001]` **MORGAN:** Mom? Somebody was in the house—

`[e1_caller_caller_001]` **CALLER:** ✂ *"Morgan? Hi, honey, it's me."* ← `e1_phone_jen_001`, unchanged. Exactly as before, *word for word, breath for breath*.

`[e1_caller_mor_002]` **MORGAN:** Mom, did you hear me? Someone came in. They unscrewed the—

`[e1_caller_caller_002]` **CALLER:** ✂ *"I'm out front."* ← `e1_phone_jen_002` [0.00–0.71 s]

`[e1_caller_mor_003]` **MORGAN:** Out front of... here? You're at work.

`[e1_caller_caller_003]` **CALLER:** ✂ *"Turn off... the porch light."* ← `e1_phone_jen_006` "Turn off" + 0.9 s room tone + `e1_phone_jen_011` "the porch light"

> **CHOICE** (timer 10 s; default = silence)
> 1. `[e1_caller_mor_004]` "Why would I turn off the porch light?" → **sets `answered_caller`**
> 2. `[e1_caller_mor_005]` "Mom, you're freaking me out. Say something normal." → **sets `answered_caller`**
> 3. *[Say nothing]* — or **V**, and actually say nothing
> 4. *[Hang up]*

**If silence:**
`[e1_caller_caller_004]` **CALLER:** ✂ *"...go outside."* ← `e1_phone_jen_013` with **"don't" removed**. The splice is audible: a tiny click and a breath that cuts off mid-intake.

*(Click. Dial tone.)*

`[e1_caller_mor_006]` **MORGAN:** *"Don't go outside." She said "don't go outside." That's what she said earlier. She said* don't.

**If answered_caller:**
*(Silence on the line for 3 s. Then Morgan's own voice comes back down the
line: the line the player just chose, pitched down 2 semitones, in a room far
too big.)*

`[e1_caller_caller_005]` **CALLER:** ✂ *(Morgan's chosen line, `e1_caller_mor_004` or `_005`, processed)*

`[e1_caller_caller_006]` **CALLER:** ✂ *"...go outside."*

*(Click. Dial tone.)*

`[e1_caller_mor_007]` **MORGAN:** That was me. That was my— that was *me*.

**If hung up** before the third Caller line:
`[e1_caller_mor_008]` **MORGAN:** *No. No. That wasn't her. That wasn't her.*

#### If the player doesn't answer: the answering machine
The machine on the hall table clicks on.

`[e1_caller_dan_001]` **DANIEL** *(the outgoing message; warm, a little embarrassed to be recording it)*: Hey, you've reached Dan, Jen, Morgan... and Abel. We're probably out on a line somewhere. Leave it at the beep. *(off-mic)* Is it on? *(click)*

`[e1_caller_mor_009]` **MORGAN:** *(barely)* ...Dad.

*(Beep. The Caller lines play through the machine's tiny speaker: 001, 002, 003, then 004. The red light blinks: **1**.)*

**Keepsake K3:** eject the micro-cassette. *"Dad's voice. Mom never changed the message."*

**Achievement** for not answering is deferred to E4's **Don't Answer**; nothing here.

---

### S14 · Mom (8:52 pm)
The phone rings again. It's the real Jen, from the nurses' station: real
hospital ambience, a pager going off and an overhead page.

`[e1_mom2_jen_001]` **JEN:** Hey, it's me, I got a sec. Did he eat?

> **CHOICE**
> 1. `[e1_mom2_mor_001]` "Did you just call?" → `[e1_mom2_jen_002]` **JEN:** "Did I— no? I've been in a trauma since eight. Why?"
> 2. `[e1_mom2_mor_002]` "Somebody was in the house." → `[e1_mom2_jen_003]` **JEN:** "What? Morgan, what do you mean in the house?"

`[e1_mom2_mor_003]` **MORGAN:** The door was open when I got back from Mrs. Halvorsen's. There were boot prints. Somebody unscrewed the light bulbs. And the candles are gone.

`[e1_mom2_jen_004]` **JEN:** Back from— what were you doing at *Ruth Halvorsen's*? In the dark?

`[e1_mom2_mor_004]` **MORGAN:** Dot asked me! Her oxygen machine was off and her phone was dead and Ray was stuck, and—

`[e1_mom2_jen_005]` **JEN:** *(a long breath; she makes herself calm)* Okay. Okay. Was it Grandpa? He takes the bulbs out sometimes. He thinks they're listening. And he did the candles at Thanksgiving, remember?

> **CHOICE**
> 1. `[e1_mom2_mor_005]` "He can't do the stairs without help, Mom." → `[e1_mom2_jen_006]` **JEN:** "...No. No, he can't."
> 2. `[e1_mom2_mor_006]` "Maybe. I don't know." → `[e1_mom2_jen_007]` **JEN:** "It was probably him, sweetheart."

`[e1_mom2_jen_008]` **JEN:** Listen. Walt called the station before. The Co-op's sending somebody around Alder to check panels after the surge. If they come by, let them look, okay? Walt says they're good people.

`[e1_mom2_jen_009]` **JEN:** Lock the door. I'll call Hal Pruitt and have him drive by.

`[e1_mom2_mor_007]` **MORGAN:** Mom, Pruitt is—

`[e1_mom2_jen_010]` **JEN:** *(off-mic: an overhead page)* —that's me. I love you. Lock the door.

*(Click.)*

`[e1_mom2_mor_008]` **MORGAN:** *"They're good people."*

---

### S15 · The meter reader (9:15 pm)
**Three knocks** at the front door: brisk, ordinary, human. Through the door's
little window: a man in a **Co-op parka** (orange reflective stripes, name tape
**R. HALVORSEN**), with a clipboard, a headlamp and a **Polaroid camera** on a
strap around his neck. He smiles at the glass like he can see you.

`[e1_door_carl_001]` **CARL:** Evening! Hollow Electric. Sorry about the hour.

`[e1_door_carl_002]` **CARL:** We had a surge on Alder when it came back on. I'm checking panels for scorching. Five minutes, I'm out of your hair.

> **CHOICE** (no timer)
> 1. **[Open the door]** → S15a
> 2. `[e1_door_mor_001]` **[Talk through the door]** "Can you come back tomorrow?" → S15b
> 3. **[Don't answer]** → S15c

#### S15a · Door open
`[e1_door_carl_003]` **CARL:** There we go. Cold one. *(stamps his boots; they're a lug sole)*

`[e1_door_carl_004]` **CARL:** You the man of the house?

> **CHOICE**
> 1. `[e1_door_mor_002]` "I'm Morgan. My mom's at work." → `[e1_door_carl_005]` **CARL:** "Morgan. Huh. Okay, Morgan."
> 2. `[e1_door_mor_003]` "You're Ray? Ray Halvorsen?" *(reading the name tape)* → `[e1_door_carl_006]` **CARL:** *(a glance down at the tape; smiles)* "...Sure. Ray. Borrowed coat. Panel in the basement?"

`[e1_door_carl_007]` **CARL:** Panel in the basement?

> **CHOICE**
> 1. **[Let him in]** → S15d, **sets `meter_reader_inside`**
> 2. `[e1_door_mor_004]` "Actually, my mom said to wait till she's home. Sorry." → `[e1_door_carl_008]` **CARL:** *(the smile stays exactly the same)* "No problem. No problem at all." → S15b's walkaround

#### S15b · Through the door, or refused
`[e1_door_carl_009]` **CARL:** Sure, sure. Hey, I'll just take a look at your meter on the side, then. Don't mind me.

`[e1_door_carl_010]` **CARL:** You have a good night, Morgan.
*(He never asked your name. Unless he did in S15a.)*

**The walkaround.** He walks slowly around the house in the snow. At each
window, from outside, a **Polaroid flash** lights the room: the kitchen, then
the den (Abel stirs), the dining room, the back door. Then a long pause. Then a
flash fills **the upstairs hall** from below, the angle impossible for a man on
the ground. He's standing on something. Five flashes, five rooms. He's
counting them.

`[e1_door_mor_005]` **MORGAN:** *He's taking pictures of the house. Of the rooms.*

`[e1_door_mor_006]` *(at the upstairs flash)* **MORGAN:** *How is he— that's the second floor—*

Then a crunch of footsteps going away. On the front knob, a **door hanger**
(keepsake K4): *HOLLOW ELECTRIC COOPERATIVE — We were unable to access your
service. Please contact dispatch.* Handwritten on the back in ballpoint:
**"See you Saturday."**

→ If the player never opens the door at all and S15c doesn't trigger, achievement **No Soliciting**.

#### S15c · Don't answer
He knocks again. Waits. Then **tries the knob.**
- **If `door_locked`:** the knob turns and stops. `[e1_door_carl_011]` **CARL:** *(through the door, friendly)* "Morgan? I know you're in there, bud. Saw you in the window." → the S15b walkaround.
- **If not locked:** the door opens. `[e1_door_carl_012]` **CARL:** "Door was open! Co-op! Anybody home?" He walks in and goes **straight to the basement door without asking where it is.** → S15d, **sets `meter_reader_inside`**. Morgan follows. `[e1_door_mor_007]` **MORGAN:** *He knows where the basement is.*

#### S15d · Carl in the basement
The basement: concrete walls, a furnace, Mom's shelves, a washer and the breaker
panel. One bare bulb on a pull chain. Carl opens the panel, taps each breaker
with a pen, and **writes on masking tape** beside each one. The player can
read them over his shoulder: **"2 – KITCH," "4 – DEN/OLD MAN," "6 – UP HALL," "8 – KID," "10 – MOM."**

`[e1_carl_carl_001]` **CARL:** Somebody did a number on this panel. None of it's labeled. Your dad do this?

> **CHOICE**
> 1. `[e1_carl_mor_001]` "My dad was a lineman. He'd know." → `[e1_carl_carl_002]` **CARL:** "Was. Yeah. I heard about that. Pole fourteen. Rough." *(He never says how he heard.)*
> 2. `[e1_carl_mor_002]` "Why are you labeling them?" → `[e1_carl_carl_003]` **CARL:** "Safety. If there's a fire you want to know what to kill."

`[e1_carl_carl_004]` **CARL:** So who sleeps where? For the load calc. Grandpa's top of the stairs?

> **CHOICE** (this matters for E5; no indication that it does)
> 1. `[e1_carl_mor_003]` "Yeah. Then me, then Mom at the end." → Carl writes it down. (`meter_reader_inside` +layout)
> 2. `[e1_carl_mor_004]` "Why do you need that for a panel?" → `[e1_carl_carl_005]` **CARL:** *(not looking up)* "I don't, I guess." He writes something anyway.
> 3. `[e1_carl_mor_005]` "Grandpa's downstairs." *(a lie)* → `[e1_carl_carl_006]` **CARL:** "Downstairs. Okay." *(sets `lied_to_carl`; in E5, Carl goes to the den first)*

`[e1_carl_carl_007]` **CARL:** These yours? *(He picks up Mom's emergency box from the shelf: D-cells, a radio, matches.)* Co-op's collecting old cells. Recall. They leak.

> **CHOICE**
> 1. `[e1_carl_mor_006]` "Uh... okay?" → he takes the box.
> 2. `[e1_carl_mor_007]` "Leave those." → `[e1_carl_carl_008]` **CARL:** *(he sets it down very gently)* "Sure. Sure." *(He took the matches anyway. The player notices only if they look later.)*

`[e1_carl_carl_009]` **CARL:** *(at the pull chain)* Bulb's going on this one. I'll swap it. *(He unscrews the basement bulb and pockets it. Darkness except your flashlight and his headlamp.)* Oop. Don't have a spare on me. I'll leave it.

On the way out, at the front door, he turns and raises the Polaroid.

`[e1_carl_carl_010]` **CARL:** Smile.

*(FLASH. The screen whites out for 0.6 s. The Polaroid ejects with a whirr; he waves it to dry.)*

`[e1_carl_carl_011]` **CARL:** For the file. Night, Morgan.

`[e1_carl_mor_008]` **MORGAN:** *I'm going to throw up.*

---

### S16 · The basement (10:05 pm) — real scare #4
Morgan checks the den. **The recliner is empty.** The afghan is on the floor.
The **basement door is open** and cold air comes up the stairs.
**Objective:** *Find Grandpa*

`[e1_base_mor_001]` **MORGAN:** Grandpa? Grandpa!

The basement switch at the top of the stairs: *click, click.* Nothing. (If
Carl was inside, he took the bulb. If not, the bulb pops with a flash when the
player flips the switch: the filament was already broken.)

`[e1_base_mor_002]` **MORGAN:** *Of course. Of course it is.*

Down the stairs with only the flashlight. Abel is at the far wall in his
pajamas, his hand flat on the concrete foundation. He is **knocking**, slowly,
with one knuckle, and **counting under his breath.**

`[e1_base_abel_001]` **ABEL:** One. *(knock)* Two. *(knock)* Three. *(knock)* Four. *(knock)*

`[e1_base_abel_002]` **ABEL:** That's four of us, Tim. Your mother. Your brother. You. Me.

`[e1_base_mor_003]` **MORGAN:** Grandpa, it's freezing. Come on. Come upstairs.

`[e1_base_abel_003]` **ABEL:** *(turning; for the first time he looks right at Morgan, lucid and terrified)* ...Morgan.

`[e1_base_abel_004]` **ABEL:** He's measuring the house, Morgan. He measured it in seventy-four.

`[e1_base_mor_004]` **MORGAN:** Who? The Co-op guy? Grandpa, who?

`[e1_base_abel_005]` **ABEL:** Shh. Listen.

**Silence.** Then, from **above**, inside the house, on the ground floor:
knocks on wood, slow, one per room, moving.
*Tok* (kitchen) … *Tok* (den) … *Tok* (hall) …

`[e1_base_abel_006]` **ABEL:** *(whispering along)* ...one... two... three...

Then the knocks are on the **basement stairs**, coming down one step at a time.
*Tok. Tok. Tok.* They stop at the bottom step, in the dark behind the furnace,
outside the flashlight.

**The escort.** **Objective:** *Get Grandpa upstairs.* Abel walks slowly (0.6 m/s)
toward the stairs only while the flashlight is on him. If the beam leaves him, he
stops and starts counting again. **Behind the furnace,** in the corner, something
tall is leaning out. It appears **only when the beam passes over that corner**:
three pale points of eyeshine at ~2.6 m, a crooked shoulder, then gone the next time. Each
time the player looks away from the corner for more than 4 s, it is **closer**
next time (rule 2). Three visits at most. It never touches anyone in E1. This is
a glimpse, not an attack.

`[e1_base_mor_005]` *(first sight)* **MORGAN:** *(a strangled sound)* —

`[e1_base_abel_007]` **ABEL:** Don't look at it in the dark. Look at it in the light. Light, Morgan.

`[e1_base_abel_008]` **ABEL:** *(on the stairs, almost a child)* Don't wave at it. Whatever you do. Don't you wave.

At the top, Morgan slams the basement door. **One knock** from the other side.
Then a **second.** Then nothing.

`[e1_base_mor_006]` **MORGAN:** What is that? Grandpa, *what is that?*

`[e1_base_abel_009]` **ABEL:** *(already drifting)* The tall fella. *(beat)* Is your brother home yet?

**Objective:** *Put Grandpa to bed.* Walk him upstairs. Every light on. In his
room he lies down and holds Morgan's sleeve.

`[e1_base_abel_010]` **ABEL:** Leave the light on, Tim.

`[e1_base_mor_007]` **MORGAN:** ...I will, Dad— Grandpa. I will.

---

### S17 · Mom on her break (10:40 pm)
The phone rings. Morgan grabs it hard.

`[e1_mom3_mor_001]` **MORGAN:** *(fast)* Say something only you would know.

`[e1_mom3_jen_001]` **JEN:** *(thrown)* ...What? Morgan, it's me. What's going on?

> **CHOICE**
> 1. `[e1_mom3_mor_002]` "What did I get for my tenth birthday?" → `[e1_mom3_jen_002]` **JEN:** "That stupid ferret. Gus. Who bit your father. Morgan, *what's going on?*"
> 2. `[e1_mom3_mor_003]` "Never mind. Sorry. It's been a night." → `[e1_mom3_jen_003]` **JEN:** "...Okay."

`[e1_mom3_mor_004]` **MORGAN:** Grandpa was in the basement. In the dark. He was counting, Mom.

`[e1_mom3_jen_004]` **JEN:** *(a pause she can't hide)* ...He used to do that. After your uncle. Your dad told me. He'd go down and count.

`[e1_mom3_mor_005]` **MORGAN:** My uncle. The one nobody ever told me about.

`[e1_mom3_jen_005]` **JEN:** *(quietly)* Not on the phone, sweetheart. Not tonight. I promise. I'll tell you everything.

`[e1_mom3_jen_006]` **JEN:** Walt called again. He's going to sit out front in his truck till I'm home. Says there's been a prowler on Alder. So you're not alone, okay? Walt's right there.

`[e1_mom3_jen_007]` **JEN:** I'm off at six. Lock up. Leave everything on. I love you.

`[e1_mom3_mor_006]` **MORGAN:** Love you.

---

### S18 · The truck (10:45 pm) — real scare #5
**Objective:** *Check the front door*
The front window looks across Alder Street. **Walt's pickup** is parked at
the curb across the street, engine idling, exhaust rising in the lamplight.
**The headlights are off. The dome light is off.** The cab is fully black. The
streetlamp beside it is *out*: the one bulb on Alder that's out tonight.

`[e1_truck_mor_001]` **MORGAN:** *Walt. Sitting in the dark. Why's he sitting in the dark?*

Hold the gaze on the truck for 3 s. In the black cab, **a hand rises** and is
pressed flat to the glass, palm out, fingers spread. Then it moves slowly side
to side. **A wave.** The fingers are hard to count. Too long? It's dark. It's Walt. Probably.

> **CHOICE** (timer 6 s; default = don't wave)
> 1. **[Wave back]** → **sets `waved_at_walt`** (the player is **counted**). Achievement **Counted** (hidden), unlocked silently, shown only at the end of the episode.
> 2. **[Don't wave]** → achievement **Don't Wave**
> 3. **[Close the curtain]** → same as 2

**If waved:** the hand stops. It stays pressed to the glass. From somewhere in
the house (not the door, *inside*), **one knock.** Then the truck's engine
turns over and idles on as if nothing happened.

`[e1_truck_mor_002]` *(if waved)* **MORGAN:** *...Why did I do that. Dot said— Grandpa said—*

`[e1_truck_mor_003]` *(if not)* **MORGAN:** *Adults in Wren Hollow don't wave at night. I never thought about that till right now.*

---

### S19 · The notebook (11:00 pm)
**Objective:** *Go to bed*
Morgan's room: posters (a band, a skate company, all invented), a cassette
deck, a Discman, and a box marked **DAD** on the closet shelf that Morgan has
never opened.

`[e1_bed_mor_001]` *(at the DAD box)* **MORGAN:** *Not tonight.*

**★ Dad's notebook** (missable). If the player crouches and shines the
flashlight under the bed, something glints: a **pencil clip** on a lineman's
field notebook, green, waterproof, rubber-banded. It must have fallen out of the
DAD box when Carl's flash went off, or when someone moved it.
`[e1_bed_mor_002]` **MORGAN:** *Dad's field book. How'd this get under here?*

**Readable pages** (lineman shorthand; meaning is clear only by E4/E5):
1. A grid sketch of the valley with one loop drawn heavy in red pencil: **"3B — 'SOLSTICE'?? not on state map"**
2. **"312 lamps. Fed off the OLD HOUSE only. Why? Tie-in since '79 — makes no sense."**
3. **"Board voted 6–0 keep 3B on old house. (Dad abstained 1979.)"**
4. **"Ask Dot — green book in the cabinet. She looked scared."**
5. **"T.P. 1974. ????"**, pressed so hard the pencil tore the paper.
6. **"Talked to Dad. He cried. Said 'it counts, Danny. It counts.'"**
7. **"Pole 14, Dam Rd, Nov 3. Rework the 3B tap so no single house can be cut. Gene on the switch. Don't tell Walt yet."**
8. Last page, a different pen, rushed: **"Jen — if anything happens, the copy is in"** …and the rest is torn off.

`[e1_bed_mor_003]` *(after page 7)* **MORGAN:** *November third. That's the day he died.*

`[e1_bed_mor_004]` *(after page 8)* **MORGAN:** *"If anything happens." He knew. Dad knew something was going to happen.*

→ **Sets ★`dads_notebook`.**

**Keepsake K5:** in the DAD box (if opened after the notebook): a **photo of
Daniel at 15 with a little boy on his shoulders**. On the back, Abel's
handwriting: *"Danny & Tim, Cutter's Dam, summer '73."*

---

### S20 · Ending (11:30 pm)
Morgan lies down with all the lights on. Camera: Morgan's POV toward the
window. Across the street, the dark truck idles. The porch lights burn up and
down Alder. Fade to Tape mode.

`[e1_end_nar_001]` **NAR:** I didn't sleep. I lay there and listened to the house.

`[e1_end_nar_002]` **NAR:** Every hour or so, Walt's truck would turn over to keep the heater going.

`[e1_end_nar_003]` **NAR:** I thought he was looking after us.

*(If `waved_at_walt`)*
`[e1_end_nar_004]` **NAR:** And I'd waved at him. I didn't know what that meant yet. I learned.

*(Always)*
`[e1_end_nar_005]` **NAR:** Walt wasn't watching us. He was watching for us.

`[e1_end_nar_006]` **NAR:** Two nights later, they turned our lights out.

**END OF EPISODE ONE.** The VHS deck sound: *stop*, *rewind*.

**Choices screen** (shown as a tape label, handwritten):
- You listened to Grandpa's story. / You didn't stay for Grandpa's story.
- You answered the voice on the phone. / You let it ring. / You hung up on it.
- You let the meter reader in. / You kept the door shut.
- You waved. / You didn't wave.
- You found Dad's field book. / *Something is still under the bed.*

**Next:** *Episode Two — Graveyard Shift. An account by Rosa Imbert.*

---

## Keepsakes (5)
| # | Item | Where | What it tells you |
|---|---|---|---|
| K1 | Mom's fridge note | Kitchen | "Don't let Grandpa near the basement." Jen knows something. |
| K2 | *Courier* clipping, Dec 23, 1974 | Abel's nightstand | Tim existed and vanished in a storm |
| K3 | The answering machine tape | Hall table (only if S13 went to the machine) | Daniel's voice. In E5, the Caller can use it. |
| K4 | Co-op door hanger, "See you Saturday." | Front knob (only if Carl was refused) | Carl will be back on the solstice |
| K5 | "Danny & Tim, Cutter's Dam, summer '73" | DAD box | The brothers. Tim's face for E6. |

If S13 was answered, K3 is the **church bulletin** on the hall table instead: the
solstice service, "lanterns at dusk," and the maintenance outage for
"Alder 400–600," circled in pen in Walt's handwriting.

## Achievements in this episode
Comfort Food · Old Stories · Trash Day · Don't Wave · No Soliciting · Counted (hidden) · Make Dinner (episode complete)

## Playtest notes to check
- Does anyone miss the Thursday-pill wrong detail? (Fine if most do.)
- Does the Caller's cut "don't" land? If under half the testers notice, make the seam louder.
- Does the basement escort feel unfair? It must never kill or end in failure in E1. If the player abandons Abel, he follows Morgan's voice upstairs after 60 s.
- Is the wave choice too obvious? We *want* about 30–40% of players to wave.
