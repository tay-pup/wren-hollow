# The creature: full build (C1)

*Owner's order, 2026-12-04: the creature comes first and gets everything:
modeling, looks, animation, horrifying sound, terrifying jumpscares, brutal
kills and realistic blood, built **as close to the owner's concept sheets as
possible** (`docs/art/creature/`). Look and rules: [CAST.md §5](CAST.md).*

## 1. Pipeline
The model is **sculpted by script in Blender** (5.0, headless): signed-distance
shapes, each blended into or carved out of the surface, meshed with surface
nets and projected exactly onto the surface. It rebuilds from text in about
2 minutes (`--quick`) or 4 (full: 1.45M faces, 70k hairs).

```
blender -b --factory-startup --python tools/creature/build.py [-- --quick]   -> tools/creature/out/creature.blend
blender -b tools/creature/out/creature.blend --python tools/creature/anim.py -- <job> [--test]
   jobs: stills | sheets | tear | world | 01_turntable .. 09_world (videos)
tools/creature/out/render_all.sh      every video at 1080p60, encoded to out/videos/
```

- `sdf.py`: the sculpting library (ellipsoids, tapered capsules, smooth tube
  chains, boxes, custom fields; surface nets on a narrow band).
- `head.py`: head B in head-local metres. The lipless teeth window, two nose
  slits, three sockets, the skull seam, the ears, and **the tear**: a hollow
  behind the whole lower face and four cuts through the skin (the grin cut each
  side, the jaw cut under each cheek, two lines down the chin) so the face
  opens in **three flaps**: its left cheek, its right cheek and the chin. Behind
  them: raw bloody meat, small inner teeth, an open throat.
- `body.py`: body A measured off sheet 4 (1 px = 2.36 mm, 2.70 m to the
  crown). The trunk is one lofted form from measured sections: ribcage, the
  arched rib ledge, **a stomach caved in to the spine**, the pelvis. Ribs show
  only on the flanks (eight a side, more than it should have). Leg scratches
  wrap round the legs as on the sheet; no slashes on the torso.
- `build.py`: meshes, teeth, horns, claws, stitches, hair (combed down the
  limbs, densest on the arms, legs, shoulders and upper back), the 109-bone rig
  (fingers, toes, jaw/chin, flapL/flapR, tongue, eyes, ears, skull halves),
  weights, vertex colour and materials, the breathing shape key.
  Body weights: each bit of skin belongs to a part (torso, an arm, a leg),
  chosen by the part shapes and by which way the skin faces, so an arm hanging
  against the ribs never drags the ribs with it; parts only blend at the
  shoulder and the hip.
- `anim.py`: the pose library (bind, T, sheet A, sheet B, scream/tear, lurk),
  the grey studio, the woods-at-night set, the stills and the videos.
- **Still to do:** baked textures, GLB export and LODs for every tier, the
  game import (GLTFLoader needs the owner's OK to download).

## 2. Animation set (made in the Blender script, exported as clips)
Idle poses that fit "never seen moving in light": **lean** (around an edge),
**hunch** (folded double, head hanging, dripping), **crouch** (on its heels,
one hand down), **wide stance** (arms to the shins), **stand straight** (the
end, C). Moving clips for when it's unobserved or in the dark: slow jointed
**walk**, a fast low **crawl/scramble**, **reach**, **head tilt** and a slow
**head turn past human range**, **knock** (one claw on wood), and the catches
below. Twitches and finger curls layer on top, so it's never fully still.

## 3. Jumpscares
Built to hit hard because it's so patient the rest of the time:
- **The look-back:** you turn around and it's already right there, face filling
  the frame, the three eyes flaring. A hard sound hit with a few frames of
  camera shake, lights flickering.
- **The door frame:** a hand wraps the frame first, claws on the wood, then the
  head leans in sideways too far.
- **The flashlight failure:** the beam stutters out, and when it comes back the
  creature is close.
- **The grin tears:** at the catch, the stitches rip and the mouth opens for the
  first time (owner to confirm, see §6).
Every scare follows the no-pop rule: it gets placed off camera or under cover
(darkness, a flicker), never popped in plain view.

## 4. Catches and kills
Owner (2026-12-04): **the bite**: the face tears open in its three flaps onto the
bloody inside and the throat, and it bites the head off. **The pin**: it pushes
you down and rips you open, with wet squelches (library sounds, §5).

A catch is a **scripted, camera-held sequence** in first person (the player
loses control): it grabs, lifts, and the kill plays out close and lit.
Variants by place and episode: dragged into the dark, lifted by the throat,
torn open. **Realistic blood:** screen-space spatter on the lens, blood decals
on snow, walls and the floor, dripping particles, wet specular on the creature
afterwards, and dark pooled blood that spreads on the ground. Gore pieces are
separate meshes so the "gut ripping" moments read up close. Every tier
gets the sequence; lower tiers lose particle counts, not the moment.

## 5. Sound
Rules stay: no synthesized SFX, library sounds only (Sonniss GDC, Freesound
CC0/CC-BY, Kenney, Pixabay), each logged in `assets/audio/LICENSES.csv`, and the
owner approves each download. Needed: wet flesh tears and bone cracks for the
kills, blood drips and splatter, stitches tearing (cloth/leather rip), claws on
wood and metal, deep layered creature vocal hits for the scares (animal and
processed human screams from the libraries), a low sub "presence" drone, the
jumpscare stingers (team-made with the soundtrack, or library hits until then).

## 6. Owner decisions (2026-12-04)
- **The grin tears open** at the catch: the stitches rip and the face opens in
  three flaps, left, right and the chin (like petals), onto a bloody inside,
  small inner teeth and a visible throat.
- **Ribs, not slashes:** the ribs show over a caved-in stomach; no cuts across
  the body.
- **Renders:** 1080p 60 fps (4K if it can be afforded), hair where the sheet
  has it, several animations, and one shot in the world: lit, curled over,
  staring at you.
- **It screams/shrieks** at the scares (library vocal hits, layered; no AI
  voices, no synthesis). The silence stays the rest of the time.
- **The face has several seams that can open**, each stitched shut: the grin
  slit out to the ears, the skull seam, a slit on each cheek, two seams down
  the neck. Each gets bones so it can split open in the kills and scares.
- **Neon eyes:** the three eyes really glow (emissive plus bloom), white with a
  cold tint, and light the bruised sockets around them.
- **Insanely detailed:** real skin, not a smooth mannequin. Pores, wrinkles at
  every joint, mottled ashen color, faint veins, ribs pressing through, coarse
  bristles on the arms, legs, shoulders and back, wet gums and teeth. Reviews
  are done with **extreme close-up renders** (face, eyes, stitches, mouth,
  hands, skin), not just full-body shots.

## 7. Steps
1. Base mesh, body and head, previews against the sheets. *(done, in review)*
2. Hands, feet, claws, teeth, horns, ears, eyes. Owner review of the look. *(in review)*
3. Rig, weights, the pose set. *(done: 109 bones, the three-flap tear)* 4. Textures and bakes. 5. Game import (GLB,
   material, LODs, every tier). 6. Animation clips and the behaviour hookup.
7. Jumpscares. 8. Catches, kills, blood. 9. Sound (download batch for approval).

## 8. Owner direction (2026-12-06)
- **Fix first:** gaps on the arms and legs (sparse hair strips over pale skin
  read as holes), wet flesh still showing on the outside of the right cheek flap
  with the mouth shut, and his face and neck blowing out white in the flashlight
  up close.
- **Motion:** built from real reference (the owner can send gorilla and chimp
  video; frames get pulled with ffmpeg; never committed). Clips must blend: gait
  phases stay matched, plus start, stop and turn moves, a better run, **climbing**
  (fences, porch rails) and vaulting.
- **Interacting with the world:** knuckle and foot prints in the snow, claw
  gouges on wood and doors, snow kicked up on contact, a library sound for every
  contact.
- **The human disguise:** he first appears as a hyper-real person who is only a
  little wrong, built from a **3D scan of the owner** (SCAN_GUIDE.md; raw scans
  in the gitignored `private/`). He transforms by tearing out of the body
  entirely and leaves the corpse behind: bones, real body parts, heavy gore. The
  person needs everything: face, eyebrows, facial hair, eyes, skin, hands, clothes
  and accessories. This comes after ROADMAP ★★ items 1–3.
