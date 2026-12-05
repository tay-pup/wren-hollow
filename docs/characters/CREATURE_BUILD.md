# The creature: full build (C1)

*Owner's order, 2026-12-04: the creature comes first and gets everything:
modeling, looks, animation, horrifying sound, terrifying jumpscares, brutal
kills and realistic blood, built **as close to the owner's concept sheets as
possible** (`docs/art/creature/`). Look and rules: [CAST.md §5](CAST.md).*

## 1. Pipeline
The model is **scripted in Blender** (5.0, headless), so it can be rebuilt
and tuned from text, like everything else here:

```
tools/creature/build.py  ->  assets/models/creature.glb  (+ preview renders)
"C:/Program Files/Blender Foundation/Blender 5.0/blender.exe" -b --factory-startup --python tools/creature/build.py
```

- **Body:** an edge skeleton with per-joint radii, skinned into a quad mesh
  (Skin modifier) and subdivided, then shaped by script: ribs, sunken belly,
  bony knees and elbows, the sloped uneven shoulders.
- **Head (variant B):** a dense sphere shaped by script: big cranium, the
  stitched seam groove, three eye sockets (two stacked on one side), skull-like
  nose slits, the ear-to-ear mouth slot, cheek slits. Separate parts: three eyes,
  crowded teeth, two short horns, large flared ears.
- **Hands and feet:** long fingers with an extra joint and long hooked black
  claws (separate meshes, bone-parented); long feet with clawed toes.
- **Rig:** one armature (about 60 bones with fingers), automatic weights, plus
  bones for the jaw, the stitches and the neck.
- **Textures** baked in Blender: ashen base color with the black-dipped hands and
  forearms, bruised sockets, stitches, slashes, the drip from the mouth;
  normal map for skin, ribs and bristles; roughness (matte skin, wet mouth).
- **LODs:** full detail on High/Ultra, decimated on Low/Medium, a light
  version for Chromebook. The silhouette must survive every tier.
- **Game side:** vendor three's `GLTFLoader` (needs the owner's OK to download
  it), and a textured, skinned path in `WorldMaterial` that keeps our lamps,
  flashlight, fog and shadows. Eyeshine stays a shader effect.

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

## 6. Open questions for the owner
- Does the grin **tear open** at the catch (the first and only time we see
  inside the mouth)? Or does it stay sewn even while it kills?
- Can it make a **sound of its own** at a scare (a vocal shriek), or does its
  silence stay, with the horror sound coming from what it does?

## 7. Steps
1. Base mesh, body and head, previews against the sheets. *(started)*
2. Hands, feet, claws, teeth, horns, ears, eyes. Owner review of the look.
3. Rig, weights, the pose set. 4. Textures and bakes. 5. Game import (GLB,
   material, LODs, every tier). 6. Animation clips and the behaviour hookup.
7. Jumpscares. 8. Catches, kills, blood. 9. Sound (download batch for approval).
