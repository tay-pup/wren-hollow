# Humanoid v2 — Character Technology

How we build people who survive a close-up in a WebGL horror game, plus the
creature. The design side (who people are and what they look like) is in
[CAST.md](CAST.md). The decision this depends on is
[ROADMAP D1](../../ROADMAP.md#2-decisions-needed-from-you).

---

## 1. Two paths, one rig
| | **Path B: hybrid (recommended for principals)** | **Path A: all-code** |
|---|---|---|
| Who | The ~20 voiced principals in CAST §1–4 | Background townspeople, and **the Neighbor** |
| Made in | Blender (base mesh → sculpt → texture → dress) → glTF | Our code (`src/entities/humanoid/`), like the current NPCs, much improved |
| Look | Stylized-real: PS3/PS4-era close-ups under fog and grain | Readable silhouettes, simple faces, seen at 5 m or more |
| Shares | **The same skeleton, face-shape names, animation library and materials** | |

Both paths use one skeleton and one set of face-shape names, so every animation,
lip-sync file and look-at rule works on everyone.

## 2. Path B pipeline (principals)
1. **Base mesh:** [MPFB2](https://static.makehumancommunity.org/mpfb.html) (MakeHuman for Blender). It sets age, weight, proportions and ethnicity from sliders and exports a clean, rigged, UV'd base. MakeHuman states that exported models are **CC0**; confirm the current wording before shipping. Match the heights in CAST.md exactly.
2. **Sculpt** in Blender: the face per the CAST spec (Abel's hollows, Carl's crow's feet, Walt's nose), hands, ears. Bake to normal maps; keep the base topology.
3. **Textures** (2K face, 1K body, KTX2 in the game): base color, roughness, normal, plus a **mask texture** (R = cheek/nose cold flush, G = lip wetness, B = cavity, A = sweat/oil). Paint in Blender, or use CC0 scan sources where available (ledger them like sounds).
4. **Eyes, teeth, tongue, hair, brows, lashes** as separate meshes (§4–6).
5. **Clothing:** model each layer (CAST wardrobe tables), cloth-sim in Blender for drape, then bake. Delete body faces hidden by clothes, per outfit.
6. **Face shapes:** author the shape set in §3 (MPFB2 can generate a starting set; fix by hand).
7. **Export** glTF 2.0 (`.glb`) with **meshopt** compression, KTX2 textures and named shape keys. One file per character per outfit: `assets/characters/<id>/<id>_<outfit>.glb`.
8. **In-engine review** in the *Porch Test* scene: the Pike porch at night with the porch light, a flashlight, the fog, and a turntable. Every character is approved under **our** lighting, not Blender's.

## 3. Skeleton (65 bones)
```
root
└ pelvis
  ├ spine_01 ─ spine_02 ─ spine_03 (chest; breathing)
  │   ├ neck_01 ─ neck_02 ─ head ─ jaw
  │   │                     ├ eye_L, eye_R
  │   │                     └ (face = shape keys, no face bones)
  │   ├ clavicle_L ─ upperarm_L (+ upperarm_twist_L) ─ forearm_L (+ forearm_twist_L) ─ hand_L
  │   │     └ thumb/index/middle/ring/pinky _01.._03_L   (15)
  │   │     └ prop_L
  │   └ (mirror for _R)                                    (incl. prop_R)
  ├ thigh_L ─ calf_L ─ foot_L ─ toe_L
  └ (mirror for _R)
```
**Count:** 11 core (root, pelvis, 3 spine, 2 neck, head, jaw, 2 eyes) + 2 × 7 arm (clavicle, upper, upper twist, fore, fore twist, hand, prop) + 2 × 15 fingers + 2 × 4 legs = **63**, plus `cam_attach` and `look_target` = **65**. Bone names are fixed; retargeting maps everything onto these.
**The Neighbor** adds `finger_04` on each finger (a 4th joint) and drops the thumbs: 4 fingers × 4 joints.

## 4. Face
### Shape keys: the ARKit-52 naming standard
We use the common 52-shape **ARKit naming** (eyeBlinkLeft, jawOpen, mouthFunnel,
browInnerUp, …) so faces can be driven by hand, by lip-sync, or later by a
phone face-capture app with no remapping. Plus **correctives** per character
where needed: `abel_dentures_out` (sunken mouth), `carl_smile_hold` (lets the
smile stay fixed while the eyes change), `kit_braces_lip` (lip clears the braces).

### Visemes (lip-sync from Rhubarb)
Voice lines ship with a `.lip.json` from **Rhubarb Lip Sync** (mouth shapes A–H plus X; VOICE.md §7). Each maps to a blend of ARKit shapes:

| Rhubarb | Sounds | Shape blend |
|---|---|---|
| **A** | M, B, P (closed) | mouthClose 1.0, mouthPressLeft/Right 0.4 |
| **B** | K, S, T, EE (slightly open, teeth) | jawOpen 0.12, mouthStretchLeft/Right 0.3 |
| **C** | EH, AE (open) | jawOpen 0.32, mouthStretch 0.15 |
| **D** | AA (wide) | jawOpen 0.6, mouthLowerDown 0.3 |
| **E** | AO, ER (rounded) | jawOpen 0.28, mouthFunnel 0.45 |
| **F** | UW, OO, W (pucker) | mouthPucker 0.8, jawOpen 0.1 |
| **G** | F, V (teeth on lip) | mouthRollLower 0.55, mouthUpperUpLeft/Right 0.2 |
| **H** | L (tongue up) | jawOpen 0.28, tongue_up 0.7 |
| **X** | Rest | All 0 (the expression layer shows through) |

**Smoothing:** 50 ms attack, 80 ms release, and co-articulation: the next shape
starts 30 ms early. A **loudness-driven jaw** layer adds ±0.05 jawOpen from the
audio envelope so it never looks robotic. **Phone and radio lines** drive only
the visible speaker's face; off-screen voices drive nothing.

### Expression layer
Per-line tags from the dialogue script (`#mood:worried`) blend expression
presets (worried, tired, lying, scared, kind, angry, lucid) under the visemes.
**Idle life:** micro brow movement, swallows, lip presses.

## 5. Eyes (this is what makes or breaks a close-up)
- **Separate meshes:** eyeball (sclera + iris + pupil) and a **cornea** shell with refraction-like parallax on the iris, plus a **tear-line / meniscus** strip where lid meets eye, and **eyelid AO** (the upper lid shadows the eye).
- **Look-at:** head, neck and eyes share the motion (eyes lead by 80 ms, head follows). **Saccades**: 2–4 per second when listening, smaller when talking. Eyelids follow eye pitch.
- **Blink:** 12–17 per minute, more under stress. Carl blinks **4 per minute** (CAST.md).
- **Pupils** respond to light: a flashlight in the face constricts them over 0.3 s. Abel's lens has a **cataract milkiness** parameter.
- **Catchlights:** the eye material gets the flashlight and the nearest lamp as specular sources, always. Dead-looking eyes are the uncanny valley.

## 6. Mouth interior, hair and skin
- **Teeth:** upper and lower meshes on `head` and `jaw`; gums; a 3-bone or shape-key **tongue**; a darkened mouth cavity (a vertex-color gradient). Variants per CAST: Abel's dentures (in or out), Kit's braces (a mesh with metal brackets that catch light), Rosa's crooked incisor, Gene's missing canine, Tim and June's gaps, Sorensen's too-white dentures, Carl's veneers.
- **Hair:** **hair cards** (strips with alpha), alpha-to-coverage plus a dithered fade, so no sorting problems in fog. A two-lobe anisotropic highlight (Kajiya-Kay style). Budget 2–6k triangles. **Hat variants:** hair is compressed under each hat. Brows, lashes and beards are cards too, with a short shell layer for stubble.
- **Skin:** an extension of our WorldMaterial:
  - **Wrap diffuse with a red-shifted terminator** (a cheap subsurface look).
  - **Roughness map:** oilier T-zone, wet lips.
  - **Detail normal** for pores (tiling, faded by distance).
  - **Cold mask:** red nose, cheeks and ears driven by time outdoors. Wet lips.
  - **Cavity AO.**
  - Skin receives **all 16 lamps + the flashlight + fog** exactly like the world, so people sit inside the atmosphere, not on top of it.

## 7. Clothing
- **Each layer is a separate skinned mesh** on the shared skeleton. Hidden body faces are deleted per outfit.
- **Wrinkles:** baked normal maps, plus 2–4 **corrective shapes** at elbows and knees driven by joint angle.
- **Secondary motion:** small verlet chains (1–3 bones) for coat tails, scarf ends, hood strings, the camcorder strap, the Polaroid strap and lantern swing. Computed on the CPU for at most 6 characters.
- **Weather:** shader params for **snow on shoulders and hats** (a top-facing mask) and **wetness** (darker, glossier) that build up over time outdoors.
- **Materials:** duck canvas, nylon (sheen), wool (fuzz rim), denim and down each have a preset with roughness, sheen and a small fabric normal.

## 8. LODs and budgets
| LOD | Triangles (all meshes) | Used at | Notes |
|---|---|---|---|
| LOD0 | ≤ 25k | Close-ups, under 3 m | Full face, eyes, mouth interior, hair cards |
| LOD1 | ≤ 8k | 3–12 m | Simplified hair, no tongue, merged teeth |
| LOD2 | ≤ 2k | 12–40 m | Body plus clothes merged, flat eyes |
| LOD3 | Impostor | 40 m+ | Billboard silhouette (fog hides it) |

**Per frame:** at most 2 characters at LOD0 and 6 skinned in total. **Draws per
character:** ~6 (body+clothes atlas, head, eyes, mouth, hair, accessories).
GPU skinning with a bone texture. Textures in KTX2 (Basis), 2K face, 1K the rest.

## 9. Animation
**Sources:** keyframed by us for signature moments; free libraries retargeted
to our rig for the basics. [Mixamo](https://www.mixamo.com/) is free and allows use
in commercial games; read its current FAQ, and never redistribute raw files.
The [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/) is free to use.

| Set | Clips |
|---|---|
| Locomotion | Walk, slow walk, **Abel's shuffle**, run, crouch-walk, stairs up and down, turn in place, walking on ice (careful steps, arms out) |
| Idles | Per character (Walt rocks heel-to-toe, Rosa leans on her elbows, Sorensen with hands folded, Carl leaning in a doorway) |
| Conversation | ~30 shared gestures plus ~5 signature gestures per principal |
| Phone | Pick up, hold, **receiver on shoulder**, cord twist, hang up, slam |
| Sitting | Recliner, porch glider, kitchen chair, Cloakroom bench, car seat, dispatch chair |
| Props | Carry a tray, hold a lantern (arm out, swaying), camcorder to the eye, **Polaroid raise → flash → eject → shake**, flashlight (§10), keys |
| Interactions | Knock, door push and pull, lean around a corner, a **wave** (yes, the truck), escort (hand on an arm), take a hat off a hook |
| Abel | Grip a wrist (an IK hold), steady a glass, count-knock on a wall |

**Procedural layers:** look-at; breathing (chest bone, faster when scared);
**foot IK** on stairs and uneven ground; **hand IK** for door handles,
receivers, wrists and the red wheel; cold shivers.

## 10. First-person body (the player)
- A full-body first-person rig: you see **your own legs, sleeves and gloves**. Morgan's sleeves are Dad's duck canvas, cuffs rolled once.
- **Hands are hero assets:** knuckles, chapped skin, a cheap digital watch on Morgan, Kit's camcorder grip, June's cut-off gloves.
- The flashlight is held **in the hand**, not the camera (§10 of ENGINE.md graphics v2: physics).

## 11. The Neighbor (Path A, procedural)
- **Rig:** the shared skeleton with stretched lengths (limbs +33%, head 80%), long four-joint fingers with claws, two short horns, three eye sockets, and an uneven clavicle offset. Built in code like the current LeaningMan, but on the shared rig.
- **Pose library:** ~24 hand-authored **lean poses** (around a corner left or right, through a doorway, from behind a tree, hanging past a pole, crouched in a hatch, standing straight). Each "jump" between looks picks a pose that fits the cover it's using. **It never animates between poses while seen.**
- **The unfold** (E3 hatch, E5): one long keyframed clip, the only time it moves on screen.
- **Material:** ashen grey skin (dry, low specular, roughness ~0.85) with hands darkening to near-black at the claws, a bristle-hair layer (alpha cards on Ultra/High, a noise-darkened albedo below), stitched seams and slashes in the normal map, and a wet mouth and drip (the only glossy part). Detail shows only under the flashlight; at range it stays a dark silhouette. **Light sink:** it registers a sphere (r ≈ 3 m) that the atmosphere pass uses to **subtract in-scatter**, so fog around it is darker than fog elsewhere.
- **Eyeshine:** three eyes, a pale near-white emissive scaled by the light hitting the eye position (flashlight and lamps) × facing. They're invisible in total darkness.
- **Silhouette check:** at any distance in fog it must read as *a person, wrong*. The lineup on the concept page is the reference.

## 12. Background people (Path A)
The procedural humanoid, upgraded: the shared rig, ~12 body morphs, ~10 face
morphs on a simple head with painted features, and a **1996 wardrobe kit**
(puffer, flannel, church coat, Co-op jacket, ball cap, earflap hat, hats for
Lamplighter extras). Seen at 5 m or more, mostly in windows, cars and crowds.

## 13. Build order (ROADMAP P2 → P3)
1. The shared rig, glTF loader (meshopt + KTX2 decoders vendored), skin shader and the Porch Test scene.
2. **Abel** first: he's the hardest (old skin, dentures, a close-up grip) and the most important. If Abel works, everyone works.
3. Morgan's first-person hands and sleeves.
4. Walt, Jen (phone only in E1, but she needs a face for E5/E6 photos), Carl, Sorensen.
5. The face controller: visemes, expressions, blink, look-at, saccades.
6. The Neighbor on the shared rig with the pose library.
