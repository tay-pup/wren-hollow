# Horror games study: what to learn, what to leave

A design study of first-person, story-driven and "old-style" horror games, written
to inform Wren Hollow's game loop, interiors, pacing, dialogue and credits. It sits
next to [FEARS_TO_FATHOM.md](FEARS_TO_FATHOM.md), and the same rule applies to all
of it: **these games are references for the genre, never templates.** We take
principles (why something works), never content (names, scenes, layouts, art,
music, UI). If a playtester says "this is just X," that part gets redesigned.

**How to read it.** Each game gets a short entry under six headings:
**Loop** (chores vs. dread, scare pacing), **Rooms** (interiors and environmental
storytelling), **Structure** (story and episode format), **Talk** (dialogue,
subtitles, phones, radio), **End** (credits and endings) and **HUD** (UI minimalism).
Headings with nothing worth learning are left out. Where a point comes from a
developer interview or review, the source is listed at the end of the entry.
Points marked *(obs.)* are our own observations as players and should be checked
against the game before anyone cites them as fact. Quotes are kept to one short
line per source.

Part 4 is the synthesis: concrete, original recommendations for Wren Hollow.
Part 5 lists pitfalls.

---

## Part 1. The direct genre: short, grounded, first-person

### 1.1 Fears to Fathom (Rayll, 2021–2026)
Already covered in depth in [FEARS_TO_FATHOM.md](FEARS_TO_FATHOM.md); only additions here.
- **Loop.** Each episode front-loads ordinary errands (groceries, feeding a dog,
  fixing a computer, driving, fishing in *Woodbury Getaway*), then lets small wrong
  details pile up until the episode turns. The errands are the clock: you can feel
  the night arriving because you have been doing things, not waiting. The most
  common complaint is slow starts, so the lesson is to keep the errands but keep
  them short and keep something wrong in each one.
- **Rooms.** Rooms are lived-in but sparse enough to read at a glance: practical
  lamps, a TV, a kitchen with one or two things you can use. Interactables are few
  and obvious *(obs.)*. The house works because you learn it during the chores,
  then it is the same house in the dark.
- **Structure.** Standalone stories, each framed as a survivor's account, growing
  from about 20 minutes to about two hours. Later episodes add branching endings,
  including an early "leave" ending in *Woodbury Getaway*.
- **Talk.** Text messages and phone calls from people who are elsewhere carry a lot
  of the story; face-to-face talk uses short two-or-three-option replies. *Woodbury
  Getaway* lists texts from NPCs and "player voice activity" as features. Endings
  in *Carson House* reportedly depend partly on how you handle messages.
- **End.** A narrated epilogue closes the account before the credits *(obs.)*,
  which lands the "this happened to someone" frame.
- **HUD.** One line of objective text, a dot crosshair, an interaction prompt only
  when looking at something. Nothing else on screen most of the time *(obs.)*.

Sources: https://en.wikipedia.org/wiki/Fears_to_Fathom ·
https://store.steampowered.com/app/2961530/ ·
https://gamerjournalist.com/fears-to-fathom-carson-house-story-and-ending-explained/ ·
https://www.sportskeeda.com/esports/news-rayll-creating-fears-fathom-series

### 1.2 Chilla's Art: The Convenience Store, The Night Watchman, Parasocial
- **Loop.** A night shift as the whole game: restock shelves, throw out expired
  food, serve the odd customer, take out the trash. Reviewers single out the
  chores as what makes it frightening, because placing real tasks next to the
  ghosts keeps the supernatural from ever feeling normal. A Steam reviewer notes
  you can rush a night by doing every task fast, which shows the danger of chores
  that are only a gate: players speedrun them. PC Gamer praised the studio's sense
  of when to hold back before a scare.
- **Rooms.** Small, believable workplaces (a shop, a guard booth, an apartment)
  built from a handful of reused props. The smallness is the point: you learn the
  whole space in one shift, so any change is noticeable *(obs.)*.
- **Structure.** Short (about 40 minutes for *The Convenience Store*), cheap, one
  location, a few nights. A clear "night 1, night 2, night 3" ladder.
- **Talk.** Subtitled dialogue in plain boxes; a coworker character who tells you
  what to do (and, in one case, that you forgot to punch in) doubles as the tutorial.
- **End.** A VHS-style "this footage" coda appears in several titles *(obs.)*.
- **HUD.** Task list on a key press, otherwise clean.

Sources: https://store.steampowered.com/app/1228520/The_Convenience_Store/ ·
https://www.dreadcentral.com/editorials/475159/ultra-indie-spotlight-sundays-the-convenience-store-%E5%A4%9C%E5%8B%A4%E4%BA%8B%E4%BB%B6-2/ ·
https://www.pcgamer.com/this-dollar2-japanese-horror-game-about-a-haunted-convenience-store-really-got-under-my-skin ·
https://steamcommunity.com/id/DeadeGuard98/recommended/1228520

### 1.3 The Mortuary Assistant (DarkStone Digital, 2022)
- **Loop.** A real procedure (log the body, embalm, fill in forms, cremate) is the
  loop, and the haunting interferes with it. Reviewers call the embalming oddly
  satisfying and the loop "incredibly effective" (CGM). Its best scares are quiet
  ones: a half-seen silhouette, movement at a window, a body that is no longer on
  the table. The main criticism is that scares tied to the loop repeat on replays.
- **Rooms.** A small, plausible workplace with exact, clinical objects. The detail
  of the tools sells the reality before anything strange happens.
- **Structure.** One night, but with randomised hauntings and multiple endings
  determined by how well you investigate. Short and replayable.
- **HUD.** Clipboards and paperwork are diegetic UI *(obs.)*.

Sources: https://pcgamer.com/embalming-corpses-in-the-mortuary-assistant-is-oddly-satisfying ·
https://www.cgmagonline.com/review/game/the-mortuary-assistant-ps5-review ·
https://www.gamesradar.com/the-mortuary-assistant-has-me-sweating-embalming-fluid-and-i-keep-coming-back ·
https://bloody-disgusting.com/video-games/3726393/the-mortuary-assistant-review-narratively-involving-mechanically-inventive-and-technically-flawed/

### 1.4 That's Not My Neighbor (Nacho Sama, 2024)
- **Loop.** A doorman job: check visitors against documents and decide who gets in.
  The horror is a decision loop under time pressure, borrowed in shape from
  *Papers, Please*. Players praise replayability; the common complaint is
  repetitive dialogue.
- **Rooms.** One booth, one window; everything the player needs is on the desk.
- **Lesson for us.** "Is this person really who they say they are?" is a strong
  mechanic for a creature that wears likenesses, but the checking must be
  *observational* (does Grandpa know the dog's name?), never paperwork. See §4.3.

Sources: https://nachogames.itch.io/thats-not-my-neighbor/devlog/899230/steam-release-date ·
https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/ThatsNotMyNeighbor

### 1.5 Home Safety Hotline (Night Signal Entertainment, 2024)
A 90s-styled game where you answer calls to a household-hazard hotline.
- **Loop.** Each call is a small puzzle: listen, look it up, give the right answer.
  It shows how much tension a phone call alone can carry when the player must
  *act* on what they hear.
- **Rooms.** None to speak of: deliberately degraded 90s desktop art.
- **Talk.** Voiced callers, a reference database, and lore hidden in the entries.
  Critics: linear, light on replay, rich in lore.
- **Lesson.** Phone calls work as gameplay when the player must remember,
  check or decide something during or after them.

Sources: https://en.wikipedia.org/wiki/Home_Safety_Hotline ·
https://bloody-disgusting.com/video-games/3798051/home-safety-hotline-video-game-review-customer-service-meets-analog-horror/ ·
https://www.destructoid.com/reviews/review-home-safety-hotline/

### 1.6 No One Lives Under the Lighthouse (Marevo Collective, 2023)
- **Loop.** A keeper's routine (keep the light running, chores around the island),
  with the routine itself turning wrong over days. PS1-style visuals.
- **Structure.** About two hours, multiple endings.
- **Pitfall it shows.** Reviewers' main complaint is that it is often unclear what
  to do. A routine game must always make the next chore findable.

Sources: https://bloody-disgusting.com/video-games/3763143/no-one-lives-under-the-lighthouse-review-a-well-crafted-2-hour-horror-experience/ ·
https://playday.one/2023/05/31/review-no-one-lives-under-the-lighthouse/ ·
https://rawg.io/reviews/2050652

### 1.7 Iron Lung (David Szymanski, 2022)
- **Loop.** You steer a tiny submarine with no window, navigating by a map and
  coordinates and taking photographs to see outside. Every photo is a small
  gamble: you have to ask to see, and you never know what the picture will show.
- **Rooms.** One cramped cabin. Every object in it is an instrument; there is no
  decoration, and that bareness is the mood.
- **Structure.** Under an hour, one continuous run, one ending.
- **HUD.** None: all information is on the cabin's own dials and screens.
- **Lesson.** Restricting the senses (seeing only through a device, with a delay)
  creates more dread than any monster model. Bloody Disgusting called the
  minimalist play one of its smartest decisions.

Sources: https://en.wikipedia.org/wiki/Iron_Lung_(video_game) ·
https://bloody-disgusting.com/video-games/3707036/iron-lung-review/ ·
https://www.vice.com/en/article/iron-lung-is-a-terrifying-horror-game-about-your-inevitable-demise

### 1.8 Mouthwashing (Wrong Organ, 2024)
- **Loop.** Light chores and walking-sim interaction on a stranded ship; the
  "gameplay" is mostly moving between conversations and small jobs. Horror comes
  from people, guilt and responsibility rather than a monster.
- **Rooms.** A small crew ship whose rooms record who these people were; posters,
  personal effects and a recurring product (the mouthwash of the title) become
  story objects *(obs.)*.
- **Structure.** Non-linear: time jumps between before and after the disaster, and
  the writer has said the fragmented order mirrors the protagonist's mind. Short.
- **Talk.** Unvoiced text dialogue with strong per-character writing; repeated
  scenes replay with small, sickening differences *(obs.)*.
- **HUD.** The developer kept inventory and interaction deliberately minimal to keep
  attention on story and space.
- **Lesson.** A short game can carry a heavy story if every room is a scene and
  the timeline itself is the mystery.

Sources: https://pcgamer.com/games/horror/mouthwashing-review ·
https://opencritic.com/news/5418/in-mouthwashing-you-re-cursed-to-live-and-forced-to-think-discussion-with-producer-kai-moore ·
https://pcgamer.com/games/horror/following-the-success-of-mouthwashing-developer-wrong-organ-wasnt-ready-to-make-a-better-story-game-so-its-making-a-gameplay-game-instead/ ·
https://www.gamespark.jp/article/2025/07/21/155218.html

### 1.9 Puppet Combo: Murder House, Nun Massacre, Night at the Gates of Hell
- **Loop.** Slasher-film structure as a game: explore, hide, be hunted by one
  relentless human (or human-shaped) killer. Ben Cocuzza has said the goal was to
  see what a slasher film would look and play like as a game.
- **Rooms.** Low-poly, low-res textures, heavy dithering; the crudeness hides as
  much as it shows, and the player's imagination fills the gap. Rooms are dressed
  with genre-signalling props (a holiday decoration in a murder house) *(obs.)*.
- **Structure.** Short, one location per game, often wrapped in a fake VHS
  presentation (tape menus, warnings, trailers).
- **Pitfall.** *Night at the Gates of Hell* drew criticism for drifting into humour
  that undercut its horror. Tone discipline matters.
- **HUD.** Almost nothing; health shown through the character or not at all *(obs.)*.

Sources: https://bloody-disgusting.com/interviews/3639670/interview-love-slashers-vhs-survival-horror-fuels-work-developer-puppet-combo/ ·
https://www.gamespew.com/2018/04/puppet-combo-interview/ ·
https://nichegamer.com/reviews/night-at-the-gates-of-hell-review ·
https://www.destructoid.com/reviews/review-nun-massacre-pc-switch-mobile-lo-fi-horror/ ·
https://www.dreadcentral.com/editorials/492858/monster-mania-the-iconography-of-puppet-combo-games/

### 1.10 Anatomy (Kitty Horrorshow, 2016)
- **Loop.** Walk a dark, empty suburban house, find cassette tapes, bring each one
  back to a player in the kitchen and listen. That's the whole game, and it is
  terrifying because the act of fetching and listening is a ritual the player
  chooses to repeat.
- **Rooms.** An ordinary house that the game reads as a body (the kitchen as
  stomach, and so on). No music, no footsteps; only tape crackle and creaking
  doors. Reviewers note the house and even the software degrade the longer you play.
- **Structure.** It "ends," then restarts itself changed. PC Gamer's piece on that
  restart is a good read on how a fake ending can be the real scare.
- **Lesson.** One fixed listening spot in the house (our answering machine, our
  kitchen radio) can become a ritual the player dreads returning to.

Sources: https://www.pcgamer.com/why-i-love-the-subtle-domestic-dread-of-anatomy ·
https://www.pcgamer.com/great-moments-in-pc-gaming-restarting-anatomy ·
https://bloody-disgusting.com/video-games/3936847/anatomy-game-still-has-teeth/ ·
https://gamestudies.org/2403/articles/leblanc

---

## Part 2. The classics

### 2.1 Silent Hill 1–2 (Konami / Team Silent, 1999, 2001)
- **Loop.** Exploration and puzzles in a town wrapped in fog and darkness, with a
  pocket radio that hisses when something is near. The radio is the masterstroke:
  a warning sound that players do not already associate with danger, so it trains
  a fresh fear. The fog began partly as a way around hardware limits and became
  the identity.
- **Rooms.** Apartments, a hospital, a hotel: ordinary buildings made unbearable
  by small changes (rust, missing floors, notes left by others). Objects carry
  guilt (a letter, a videotape) *(obs.)*.
- **Structure.** A single long night of escalation, with the town reshaping itself
  around the protagonist's guilt (SH2). The truth is delivered by a tape near the
  end, not by exposition.
- **Talk.** Sparse, stilted, slightly wrong conversations with strangers; the
  awkwardness became part of the uncanny tone.
- **End.** Multiple endings decided by quiet behaviour across the whole game (how
  often you heal, what you look at), plus a famous joke ending *(obs.)*. Behaviour
  as an ending input is worth copying in spirit.
- **HUD.** No on-screen health; condition shown by the character and controller.

Sources: https://en.wikipedia.org/wiki/Silent_Hill_2 ·
https://www.gamespot.com/articles/gdc-session-the-dark-spirit-of-silent-hill/1100-6120347/ ·
https://www.silenthillmemories.net/creators/interviews/2001.05.17_yamaoka_sato_imamura_ign_en.htm ·
https://www.gamesradar.com/the-making-of-silent-hill-2-the-wavelength-of-fear-is-actually-the-same-wavelength-you-have-when-you-are-relaxed

### 2.2 P.T. (Kojima Productions, 2014)
- **Loop.** One L-shaped hallway in a suburban home, walked again and again; each
  completed loop changes something. Every change is small at first (a door, a
  radio broadcast, a light), which trains the player to scan the familiar for
  differences. *The Exit 8* (2023) later built a whole game on this.
- **Rooms.** A domestic hallway dressed with family photos, a calendar, bottles,
  a radio, a clock. Because it is so ordinary, every change reads instantly.
- **Talk.** A radio broadcast that grows more wrong each loop delivers the backstory.
- **Lesson.** Repetition plus change is the cheapest, strongest horror tool we have.
  Our player sees the same house every episode; we should use that.

Sources: https://en.wikipedia.org/wiki/P.T._(video_game) ·
https://en.wikipedia.org/wiki/The_Exit_8

### 2.3 Fatal Frame / Project Zero (Tecmo, 2001–)
- **Loop.** The only weapon is a camera, and it works best when the ghost is close
  and you are looking straight at it. Series creator Makoto Shibata has said the
  camera exists to force players to look at the scary thing.
- **Rooms.** A traditional Japanese house in which every room has a ritual purpose;
  notes and diaries left in rooms piece together what happened.
- **Lesson.** Our creature freezes when watched in light, which is the opposite of
  Fatal Frame's "get close to win." Both make *looking* the core verb; that is the
  shared principle, not the camera.

Sources: https://www.gamesradar.com/games/survival-horror/fatal-frames-iconic-camera-exists-to-force-players-to-look-straight-at-something-scary-says-series-creator-we-thought-it-would-really-bring-out-the-scariness-of-the-ghosts ·
https://en.wikipedia.org/wiki/Fatal_Frame_(video_game) ·
https://www.siliconera.com/how-fatal-frames-creator-scares-players-and-his-real-life-ghost-stories/

### 2.4 Resident Evil (1996) and Resident Evil 7 (2017)
- **Loop.** RE1: a mansion you slowly unlock, with scarce resources and safe rooms
  with a typewriter and calm music. RE7: a first-person return to a single house,
  deliberately smaller than RE4's castle, with a family of stalkers.
- **Rooms.** The Baker house is the most useful interior study here: it is filthy,
  but filthy in a specific, domestic way (a family that stopped cleaning, food left
  out, a TV room, a kitchen table set for dinner). The dinner-table scene shows how
  a family meal can be the most frightening room in the game. GamesRadar reports
  the grime was Capcom's attempt at an authentic rural American home.
- **Structure.** RE7 includes found VHS tapes you play as other people, earlier in
  time, inside the same house. Tapes let a single location carry several stories.
- **Talk.** RE1's live-action opening introduced each character with their actor
  *(obs.)*, a charming, low-budget way of crediting cast up front.
- **HUD.** RE7 hides health on a wrist watch.

Sources: https://en.wikipedia.org/wiki/Resident_Evil_7 ·
https://gamedeveloper.com/design/how-i-resident-evil-7-i-s-devs-cultivated-horror-from-reality ·
https://www.gamesradar.com/games/resident-evil/oh-resident-evil-7s-notoriously-disgusting-setting-was-actually-just-capcom-trying-to-create-a-more-authentic-american-experience ·
https://www.pcgamer.com/uk/how-a-dirty-house-turns-resident-evil-7s-jack-baker-in-a-true-monster/

### 2.5 Amnesia: The Dark Descent (Frictional Games, 2010)
- **Loop.** No combat: hide, run, avoid looking. Darkness and seeing monsters drain
  sanity; light is a resource (tinderboxes, lamp oil). Thomas Grip has said the
  sanity meter had far less real consequence than players believed, and the team
  worked to hide that, so the fear was mostly in players' heads.
- **Rooms.** Castle rooms with physics objects you can open, drag and stack; a
  door you open by pushing the mouse feels like *your* door.
- **Talk.** Diary pages and flashback voices that play when you enter a place.
- **HUD.** Inventory and sanity are off-screen until opened.
- **Lessons.** (1) Physical interaction (dragging a door, turning a crank) beats
  pressing E. (2) A player's belief in a rule can matter more than the rule's actual
  severity. (3) Grip's general advice: put horror before fun, and test by playing
  as a first-time player.

Sources: https://www.gamedeveloper.com/design/game-design-deep-dive-i-amnesia-i-s-sanity-meter- ·
https://gamedeveloper.com/design/four-ways-to-design-for-horror-from-i-amnesia-i-dev-frictional-games ·
https://www.engadget.com/2012-05-01-amnesia-dev-shares-secrets-of-evolving-the-horror-genre.html ·
https://www.pcgamer.com/amnesia-the-dark-descent-interview

### 2.6 Outlast (Red Barrels, 2013)
- **Loop.** Run and hide, seeing the dark only through a camcorder's night vision,
  which drains batteries you must scavenge.
- **Rooms.** An asylum that escalates fast and stays at full volume.
- **Lesson.** The camcorder as both sight and resource is excellent. The pacing is
  the warning: when the intensity never drops, players go numb. Our "about four
  real scares per episode" rule is the right counterweight.

Sources: https://gamedeveloper.com/production/creating-suspense-in-video-games-an-outlast-case-study ·
https://gamedeveloper.com/design/horror-in-the-making-how-red-barrels-outlasted-i-outlast-i- ·
https://en.wikipedia.org/wiki/Outlast

### 2.7 Condemned: Criminal Origins (Monolith, 2005)
- **Loop.** First-person melee in condemned buildings, with forensic tools for clue
  scenes. Reviewers praise the sound and claustrophobia and note it avoids overusing
  jump scares; criticism goes to the plot and repetitive combat.
- **Rooms.** Derelict public buildings (a school, a department store) where the
  familiar function of the space makes its ruin worse.
- **Lesson.** Sound design and the sense of a real place do more than monster
  design. Melee is not for us.

Sources: https://www.gamespot.com/reviews/condemned-criminal-origins-review/1900-6147467/ ·
https://bloody-disgusting.com/video-games/3692964/claustrophobic-horror-condemned-criminal-origins/ ·
https://www.gamerevolution.com/review/36235-condemned-review

### 2.8 Clock Tower (Human Entertainment, 1995)
- **Loop.** A point-and-click mansion with a stalker you cannot fight. You only
  run or hide, and the stalker's appearances are unpredictable. One of the first
  horror games built on evasion.
- **Rooms.** Hiding places are part of the furniture: a closet, a loft, a bathtub
  curtain. The player learns which ordinary objects are safe.
- **End.** Multiple endings (nine) shaped by what you found and did *(obs.)*.
- **Lesson.** In GamesRadar's making-of, the director names stillness as the priority:
  quiet stretches make the stalker's arrival work.

Sources: https://gamesradar.com/the-making-of-clock-tower-1995-snes ·
https://en.wikipedia.org/wiki/Clock_Tower_(1995_video_game) ·
https://kotaku.com/the-helplessness-of-clock-tower-1785833879

### 2.9 Alan Wake (Remedy, 2010)
- **Structure.** Six "episodes" with a TV-style "Previously on…" recap before each,
  and each episode ends on a cliffhanger and a song. Sam Lake has said a TV season
  is much closer to a game's pacing than a film. This is the most direct model for
  our episodic format.
- **Loop.** Light as weapon: weaken enemies with the flashlight, then finish them.
  Safe havens under streetlights.
- **Talk.** Narration by the protagonist over gameplay, and manuscript pages that
  sometimes tell you what is about to happen, building dread through foreknowledge.
- **End.** The episode-ending song over a closing montage acts like a mini credits
  sequence and lets each episode breathe before the next.

Sources: https://www.engadget.com/2009-06-08-alan-wake-levels-structured-like-episodes-of-a-television-seri.html ·
https://gamedeveloper.com/design/want-to-write-a-better-game-try-watching-some-tv ·
https://gameranx.com/features/id/5510/article/previously-on-alan-wake-what-can-video-games-learn-from-television/

---

## Part 3. Story games we learn interiors and dialogue from

### 3.1 Gone Home (The Fullbright Company, 2013)
- **Loop.** Explore an empty family house on a stormy night in 1995; pick up and
  read things. No threat, yet players feel dread because the setup (empty house,
  storm, flickering lights) primes them for horror, and the game gently refuses it.
- **Rooms.** The best reference we have for our house. The team's principle was
  that a home lived in for years has layers: the parents' marriage, the daughter's
  zines and tapes, the father's failing writing career, all told through objects in
  drawers, bins, under beds. Steve Gaynor and Kate Craig's GDC 2015 talk covers
  researching and building believable spaces. The house also gates progress
  naturally (locked doors, a combination found elsewhere) so a linear story feels
  explored.
- **Talk.** Voiced journal entries trigger when you find certain objects: one
  voice, one listener, perfect for a small cast.
- **HUD.** Nothing but a reticle; a map you find in the house.

Sources: https://gdcvault.com/play/1022112/Level-Design-in-a-Day ·
https://gamedeveloper.com/design/video-making-linear-level-design-feel-non-linear-in-i-gone-home-i- ·
https://www.pcgamer.com/the-making-of-gone-home ·
https://www.gamedeveloper.com/design/how-i-gone-home-i-s-design-constraints-lead-to-a-powerful-story

### 3.2 What Remains of Edith Finch (Giant Sparrow, 2017)
- **Rooms.** A family house where each dead relative's room is sealed as a shrine,
  dressed entirely to that person: their hobbies, their age, their era. The house
  grew upward over generations, and you can read the family's history in the
  architecture. Ian Dallas aimed for "sublime, intimate and murky."
- **Structure.** Each room opens a short, mechanically distinct vignette about one
  death. One house, many stories, each with its own play style.
- **Talk.** The narrator's text is written into the world itself (on walls, in the
  air), so reading never pulls you out of the space.
- **Lesson.** A room can be a person. For us: Daniel's things, Grandpa's hat hook,
  the brother who isn't talked about.

Sources: https://www.redbull.com/us-en/what-remains-of-edith-finch-interview ·
https://www.pcgamer.com/the-making-of-what-remains-of-edith-finch/ ·
https://media.gdcvault.com/gdc2019/GameNarrativeReview/Kate%20Olguin-Paper.pdf ·
https://www.godisageek.com/2017/04/interview-with-ian-dallas-creative-director-on-what-remains-of-edith-finch/

### 3.3 Firewatch (Campo Santo, 2016)
- **Talk.** The model for remote dialogue. Almost the whole story is a radio
  relationship between two people who never meet. You hold a button to raise the
  radio and choose a reply; you can report things you find or say nothing, and
  silence is a valid choice the other character notices. Responses are timed: wait
  too long and the moment passes. The team describes a "yes, and" approach in which
  every choice is acknowledged. GDC 2017 talk: "Do You Copy? Dialog Systems and
  Tools in Firewatch."
- **Structure.** Day-by-day chapters with a title card per day; long jumps in time.
- **Rooms.** One lookout tower that slowly fills with your things over the summer.
- **HUD.** A paper map and compass, held in hand.

Sources: https://gdcvault.com/play/1024000/Do-You-Copy-Dialog-System ·
https://gamesbeat.com/?p=114178 ·
https://www.inverse.com/article/11478-firewatch-showcases-the-power-of-dialogue-in-video-games ·
https://media.gdcvault.com/gdc2018/GameNarrativeReview/Laks_GNR-James-Laks-Firewatch.pdf

### 3.4 Oxenfree (Night School Studio, 2016)
- **Talk.** Walk-and-talk dialogue: conversations never stop the player. Reply
  bubbles appear over the player's head while others are still speaking; you can
  interrupt, wait, or say nothing, and characters react to being cut off or ignored.
  Sean Krankel's GDC 2017 talk covers it. Radio static and tuning are the
  supernatural interface.
- **End.** A post-credits scene that reframes the ending as part of a loop *(obs.)*.
- **Lesson.** Dialogue that keeps moving and can be interrupted feels like real
  people, which suits our family scenes (people talk over each other at dinner).

Sources: https://gamesradar.com/interrupt-dialogue-in-oxenfree-makes-conversations-feel-natural ·
https://gamedeveloper.com/design/video-building-game-mechanics-to-elevate-narrative-in-i-oxenfree-i- ·
https://www.inklestudios.com/2016/03/04/oxenfree ·
https://media.gdcvault.com/gdc2017/GameNarrativeReview/KeltieWright%20Narrative%20Review_Oxenfree.pdf

### 3.5 Night in the Woods (Infinite Fall, 2017)
- **Loop.** A daily routine in a declining small town: wake up, walk the same
  streets, choose who to hang out with tonight. The repetition makes the town feel
  known, and changes in it hurt.
- **Talk.** Unvoiced speech bubbles with natural, funny, sad writing; reviewers
  praise how small-town gossip and folklore sound right. Optional chats with
  townspeople change day to day.
- **Structure.** Chapters built from days; the mystery runs underneath a story
  about a town losing its work.
- **Lesson.** A dying industrial town (our closed plants, the lake shore in winter)
  gives the horror a social backbone. Slow pacing is the main criticism.

Sources: https://gameinformer.com/games/night_in_the_woods/b/playstation4/archive/2017/02/23/night-in-the-woods-game-informer-review ·
https://destructoid.com/?p=218650 ·
https://kotaku.com/night-in-the-woods-the-kotaku-review-1792726026 ·
https://media.gdcvault.com/GDC+2021/Chevis_McMillin-Brockway_NarrativeReview.pdf

### 3.6 Dredge (Black Salt Games, 2023)
- **Loop.** Fishing by day, dread by night. The brighter and more open the day,
  the more claustrophobic the foggy night feels. Time passes only when you act, so
  night "sneaks up" while you work. At night, music drops out entirely. Co-founder
  Joel Mason said the horror grew out of atmosphere rather than being the goal.
- **Lesson.** Our chores should spend time: each task advances the clock and the
  light changes because the player was busy. Silence at night is a cue, not an
  absence.

Sources: https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge ·
https://unity.com/resources/crafting-dredge-cozy-atmospheric-horror ·
https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i- ·
https://en.wikipedia.org/wiki/Dredge_(video_game)

### 3.7 The PS1-revival look (Dread Delusion, Haunted PS1 scene, and friends)
*Dread Delusion* (Lovely Hellplace, 2024) is an open-world RPG rather than a horror
game, but it sits in the same low-poly revival as Puppet Combo and the Haunted PS1
collective. What the movement teaches: limited fidelity (affine texture wobble, low
draw distance, fog, dithering) hides seams and lets imagination work, and a
consistent constraint reads as style. **For us:** we are not PS1-style, but the
same principle applies to our VHS Tape filter and Chromebook tier. A lower tier
should look *intentionally* lo-fi (more grain, closer fog) rather than broken.

Sources: https://superjumpmagazine.com/retro-horror-has-returned-to-scare-a-new-generation ·
https://mancunion.com/2025/12/17/puppet-combo-and-the-resurgence-of-retro-horror-games/

---

## Part 4. Synthesis: recommendations for Wren Hollow

Everything below is written for our story: a small Michigan town in winter, a
family house, the 1990s seen through VHS, and a creature that wears the faces of
people we know. None of it reuses another game's scenes, names or layouts.

### 4.1 The opening: waking to a phone ringing

The phone is our best opening because it is both ordinary (someone always calls)
and the creature's own instrument (the Callers). The first call must be **real**,
so the player learns to trust the phone before the game teaches them not to.

1. **Start in the dark, in bed, with sound first.** Black screen; the ring comes in
   before the picture, muffled through a wall (the phone is in the kitchen or
   hallway, not the bedroom). The first image is the ceiling, lit only by the
   alarm clock's red digits and the snow-light from the window. The player's first
   act is to get up. *Why:* sound-first openings (Anatomy, Silent Hill's radio)
   give the ear a job before the eye.
2. **Make the walk to the phone the tutorial.** Bedroom → hallway → stairs →
   kitchen. The player learns to move, open a door, turn on a light (pull-chain in
   the hall, wall switch in the kitchen) and finds the house on the way. Keep it
   under 60 seconds. The phone keeps ringing the whole time (real phones ring
   10–15 times before callers give up; let ours ring patiently, and if the player
   dawdles, it stops and rings again a minute later, the same caller trying again).
3. **The first caller is a family member, and they are fine.** Mom from work,
   tired, ordinary, asking for one small thing that becomes the first chore. The
   call establishes the family, the time and the weather in under 40 seconds of
   speech. It must not foreshadow heavily. One small, deniable oddity is allowed
   at most (a second of line noise, a click like someone picking up another
   extension).
4. **Hand over the first objective from the call itself.** The objective text is
   what the player just agreed to do, in the player's words, not a quest title.
5. **Plant the phone rules quietly.** The wall phone has a cord that limits where
   you can stand; while you're on it, your back is to the room. That's the
   vulnerability every later call can use without saying so.
6. **Pay off the opening late.** The phone that woke you should ring at the same
   hour in a later episode, with the same opening words from a voice that is not
   quite Mom (a Caller splice of her line from the opening, per VOICE.md §6). The
   player who remembers the first call will hear the seam.

### 4.2 The mundane-task loop that builds dread

Our principle: **chores are the clock, the house is the instrument, and every
chore teaches the player something they'll need in the dark.**

- **Chores spend time, and the light changes because of them.** A chore moves the
  in-game clock forward (Dredge's rule). The player looks up from washing dishes
  and the window is darker than when they started. No real-time timer; time is
  what the player did.
- **Each chore teaches a space or a rule.** Shovelling the drive teaches the yard
  and the streetlight's reach; taking out the trash teaches the dark side yard and
  the garage door; fixing the furnace pilot teaches the basement; checking on
  Grandpa teaches the upstairs at night. Later scares happen in places the player
  already worked in.
- **A hook every 3–5 minutes**, already our rule (FEARS_TO_FATHOM.md §2). The hook
  should *interrupt* a chore rather than wait for it to finish: the dryer buzzer
  goes off in an empty basement, a neighbour's porch light goes out while you're
  shovelling.
- **Use repetition with change (the P.T. principle) across episodes.** The family
  house returns in several episodes. Keep a list of "house constants" (the clock
  that runs two minutes fast, the fridge magnet arrangement, the dog's bowl, the
  calendar page) and change one per episode, never announced. Players who notice
  will feel watched.
- **Let chores be physical and imperfect.** Amnesia's dragged doors and the
  Mortuary Assistant's procedures show that doing a task with your hands is more
  absorbing than pressing a key. Scraping a windshield, salting the steps, sorting
  mail, setting the table with the right number of plates (and noticing when there
  is one too many, which is how the counting creature would show up in a kitchen).
- **Don't gate everything behind chores.** Chilla's Art players speedrun
  chore-gates. Make some chores optional with small payoffs (a keepsake, a line
  of dialogue, an easier later scene), so attentive players are rewarded and
  impatient ones still progress.
- **Escalation curve per episode:** routine (learn the house) → wrong detail →
  human threat → first glimpse → rule learned → the house at its worst → dawn or
  escape. Four real scares, spaced, each followed by a stretch of quiet work.
- **Silence is a cue.** When the ambient bed fades (SOUND.md §5), the player
  should learn it means *stop and look*. Never use silence without consequence,
  or it stops working.

### 4.3 Decorating the 1970s-built family house so it tells the family's story

A house built in the 1970s and still lived in during the late 1990s is two eras
at once: the original fittings (wood panelling, avocado or harvest-gold appliances,
shag in the den, globe ceiling lights, a wall phone in the kitchen) under twenty
years of later things (a 90s TV and VCR, a cordless phone that lives on a charger
nobody puts it back on, an exercise bike used as a clothes rack). That layering is
the Gone Home principle; it is how a house shows time.

**Rules for dressing it:**
1. **Every room belongs to someone.** Decide whose room it "is" emotionally, even
   shared rooms. The kitchen is Mom's even when she's at work (her shift schedule
   on the fridge, her coffee mug by the pot). The den is Dad's and has been left
   alone since he died: his chair, his reading glasses still on the side table,
   the TV remote no one moves. This is the Edith Finch idea at small scale: one
   room can stand for one person.
2. **Tell the story in three layers.** *Glance* (big readable things: the family
   photos up the stairs, a missing photo leaving a pale rectangle on the panelling),
   *look* (things you notice when you stop: a sympathy card still on the mantel
   in March, the outline where a gun rack used to hang), *search* (drawers, under
   the bed, in the garage: the letters, receipts, the tape you shouldn't play).
   Most players see layer one; the story must work with layer one alone.
3. **Signs of absence beat signs of presence.** An extra coat hook with no coat, a
   bedroom with the door always shut, a chore chart with a name taped over. Our
   family has a missing person in its past; the house should hold that gap.
4. **Winter and work dress the house too.** Boots on newspaper by the door, wet
   mittens on the radiator, a space heater in the coldest bedroom, plastic film
   over a drafty window, a box of road salt in the entry. Shift-worker details:
   blackout curtains in a daytime sleeper's room, a note on the counter.
5. **Practical light only, and lights belong to people.** Mom leaves the stove-hood
   light on for whoever comes home; Grandpa sleeps with a lamp on. Those habits
   become story when the creature's rule is light.
6. **Dirt that is specific, not generic.** RE7's grime works because it is a family
   that stopped coping in specific ways. Ours is coping, barely: a stack of unopened
   mail, a sink with today's dishes, not last month's. Mess tells you how the family
   is doing this week.
7. **Readable text is rare and short.** A note on the fridge, a calendar square, a
   name on a tape label. Nothing longer than a postcard on the walls. Longer documents
   are keepsakes read from the menu.
8. **One room is the "listening spot."** The answering machine on the kitchen
   counter (red LED blinking when there are messages) is our ritual object, as the
   tape player is in Anatomy. The player returns to it after each outing. Its
   message count is a quiet dread meter: one new message is normal, four is not.
9. **Don't overfill.** Fears to Fathom and Chilla's Art keep rooms legible. Aim for
   3–5 interactable objects per room and a lot of non-interactive dressing; make
   interactables readable by shape and placement, not by a glow.

### 4.4 A dialogue and phone-call system

Building on DIALOGUE.md and VOICE.md, these are the behaviours worth adding:

- **Calls are scenes, not menus.** The player picks up the receiver in the world;
  the camera stays in first person; the player can look around (their back to the
  room) but not walk farther than the cord. Cordless phones later in the timeline
  remove that limit, which is a nice escalation: you're no longer anchored, so you
  can walk into dark rooms while talking.
- **Replies are short, few, and timed.** Two or three options, each a few words.
  If the player says nothing for a few seconds, that is a choice (Firewatch), and
  the other person reacts to it ("You there?"). Silence on the phone is something
  the Callers can use: a Caller waits *longer* than a person would.
- **Interruption in person.** At the family table, let reply options appear while
  someone is still talking (Oxenfree). Cutting off Grandpa vs. letting him finish
  is a small, characterful choice that can feed a hidden relationship value.
- **Choices remember, briefly.** "Yes, and": every choice gets at least one later
  acknowledgement, even a single line. Players notice when nothing follows.
- **Answering machine messages** are a separate channel: they play automatically
  when you press the button, can be replayed, and are where Callers first appear
  (a message from a family member that was "left" at a time they were with you).
- **Callers betray themselves in the edit.** Per our rules they are splices of
  real lines. Make the seams findable: wrong room tone, a word with different
  emphasis, a line the real person said in another episode. A player who listens
  carefully should be able to tell, which makes listening a skill.
- **Never answer the dark, as a mechanic.** If the player speaks back to a Caller
  (picks a reply option on a Caller call), it should have a cost later, since our
  Rule 6 says acknowledging it makes you counted. The cost must be fair and
  traceable, so the player can work out why.
- **Subtitles:** speaker name only for people you know; "Unknown" for anyone else,
  and a Caller using a familiar voice shows *the familiar name*. The UI shouldn't
  give the trick away. Offer large-subtitle presets and a background box.
- **Pacing in calls:** let the other person breathe. Real calls have pauses,
  "uh-huh"s and talking over. Record a few filler reactions from each actor
  ("Mm-hm," "Yeah," "Hang on") so calls aren't line-ping-pong.

### 4.5 The credits: honouring the friends who voiced the characters

Our cast is the owner and friends, recorded on home gear. That is a feature, and
the credits are where we say so. Ideas, all original to us:

1. **In-fiction cast card first, real names second.** Over the last shot of the
   episode, a short "home video" style cast list rolls: each character's name, then
   the friend who played them. Then the standard full credits.
2. **Photographs instead of a list.** Each voice actor is credited beside an
   in-world family-album photo of their character (the in-engine portrait), with
   the real person's name handwritten on the back as you flip it, as if labelling
   a family album. It honours them inside the game's own language. Only use real
   photos of friends if they opt in.
3. **Outtakes, carefully.** A short post-credit audio of real recording-session
   flubs and laughter (friends cracking up mid-line) is a lovely, human touch. It
   must be *after* the horror has fully closed (after the credits, behind a
   "keep watching" fade), opt-in per actor, and never in a Caller voice. It's a
   gift to the cast, not part of the story.
4. **The answering machine as credits device.** The final "message" on the machine
   after the episode ends is the cast saying thank you in their own voices, or
   saying the character's last line out of character. Again: opt-in, and after
   the story closes.
5. **Credit the libraries properly.** Every sound from SOUND.md's ledger gets a
   line (author, licence). It is required for CC-BY and a sign of respect.
6. **Special thanks that means something.** "Recorded in [owner's] bedroom closet,
   winter 2026" kind of lines are warm and true. Thank the testers by name.
7. **Episode credits are short; the finale credits are long.** Per Alan Wake's
   format, each episode ends with a brief credits roll over music (the
   soundtrack, not licensed songs), and the last episode gets the full, slow,
   everyone-by-name sequence.
8. **A post-credits sting only when earned.** A ten-second scene after credits
   that adds one new piece of information (the phone rings in the empty house; a
   porch light comes on that shouldn't) can bridge to the next episode. Not every
   episode; it loses force if routine.
9. **Let players skip but reward staying.** Credits are skippable after the first
   viewing; a keepsake or a Courier front page is unlocked only by watching to
   the end.

### 4.6 UI minimalism

- **One objective line, in plain words**, top-left or bottom-left, fades after a few
  seconds and comes back on a key press. Phrase it as the character would think it:
  "Get the mail before Mom's home," not "QUEST: Retrieve Mail."
- **No health bar, no sanity bar, no stamina bar.** Breathing, vision and sound
  communicate state (Silent Hill, Amnesia). If a meter is ever needed, make it an
  object (the flashlight's beam, the battery's weight).
- **Interaction prompts only when the player is looking at the thing**, small and
  centred, the verb only ("Answer," "Open," "Pick up"). No glowing outlines.
- **Diegetic information wherever possible:** the answering machine's LED, the
  clock on the stove, the calendar, the porch-light switch. Iron Lung proves an
  entire game can run on in-world instruments.
- **The menu is in-world where cheap:** keepsakes in a shoebox, the Courier
  archive as a stack of newspapers.
- **Respect the no-woods-text rule:** nothing on screen ever says the player is out
  of bounds; the world says it.
- **Accessibility is not clutter.** Subtitles, colour-blind safe speaker colours,
  hold-to-toggle options and a "choice recap" for streamers can all be on, and
  still be invisible to someone who turns them off.

### 4.7 Using the creature's disguise fairly

Since our creature wears human likenesses, borrow the *principle* behind
"spot the impostor" games without their format:
- Give the player **true knowledge** about family members during chores (Grandpa
  always calls the dog by a nickname; Mom always says goodbye the same way on the
  phone). Then let an impostor get one of those wrong.
- Never require a test the player had no chance to learn. Every tell must be
  established on screen earlier in the same episode or a previous one.
- The tells are behavioural or vocal, never visual pop (no face flicker in view;
  the no-pop-in rule applies to disguises too).

---

## Part 5. Pitfalls

1. **Cheap jumpscares.** A loud sting on a cat or a falling object spends the
   player's trust. Our rule: no music stingers on human threats, about four real
   scares per episode, and every startle must have a real, in-world sound source.
   A scare that teaches a rule is good; a scare that only makes noise is bad.
2. **Never-ending intensity (Outlast's risk).** If the threat never lets up, the
   player goes numb. Follow each real scare with quiet work.
3. **Slow, unclear starts.** The genre's top complaint. A hook in the first three
   minutes (the phone is it), and always a findable next task (Lighthouse's flaw).
4. **Chores as padding.** If a chore teaches nothing and hides nothing, cut it.
5. **Cluttered HUD.** Quest markers, minimaps, glowing interactables and
   achievement pop-ups all break the tape-recorded illusion. Turn off any platform
   notifications we control during scenes.
6. **Text walls.** Long letters pinned to walls. Keep in-world text short and
   move long documents to the keepsake menu.
7. **Tone drift.** Jokes are fine from characters (people joke when scared), never
   from the game itself (Night at the Gates of Hell's criticism). No winking 90s
   nostalgia; the BIBLE's "played straight" rule.
8. **Unfair tells.** An impostor the player couldn't possibly spot feels like a
   cheat, not a twist.
9. **Repetition without change.** The Mortuary Assistant's complaint: the same
   scare on replay. Seed variety by Story State, not randomness in front of the
   player.
10. **Copying the reference.** The biggest risk for a game in Fears to Fathom's
    shadow. If any scene, room layout or UI element reads as "from" a specific
    game, redesign it. Ask in every playtest.

---

## Source list by section (extra)
General credits references used for §4.5:
https://kotaku.com/the-15-best-end-credits-sequences-1630978212 ·
https://gameinformer.com/b/features/archive/2016/11/10/where-credit-is-due-video-game-credits-that-innovate.aspx ·
https://www.nintendolife.com/features/18-best-credits-sequences-and-loading-screens-that-let-you-do-stuff
