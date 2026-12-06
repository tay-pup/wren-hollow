# Scanning the owner (the creature's human disguise)

*2026-12-06. The creature's human body is built from a 3D scan of the owner,
done with a phone, with the owner's sister holding it. Raw photos and video stay
on this PC in `private/scan/` (gitignored). Only the finished game model ships.*

## The one rule
**You stay still. The phone moves.** Don't turn in place: the scanner reads
the room behind you, and if you spin, the room "moves" and the scan breaks.

## Before you start
- **Light:** even and soft. Use a bright room with the lights on and no direct
  sun, or outside under clouds. **No flash.**
- **Phone camera:** set it to the highest resolution, 1× lens (no zoom), and
  turn off portrait mode, beauty filters and HDR. Lock focus and exposure: hold a
  finger on your chest on the screen until it says AE/AF LOCK, then start.
- **Your look:** glasses off, and I'll model the glasses separately. Take off
  shiny jewelry for the body pass (photograph it separately up close).
  No hat for the head pass.
- **Pose:** an A-pose: stand with feet shoulder width apart, arms out at about
  45° and palms facing your legs, fingers a little apart. Look straight ahead at
  one spot and keep a neutral face, mouth closed. You'll hold this for 2–3
  minutes, so lean on nothing and breathe slowly.

## Pass 1: the whole body (in the outfit the disguise will wear)
Your sister walks a full circle around you **three times**, about 1.5–2 m away:
1. **Low:** phone at knee height, tilted a little up.
2. **Middle:** phone at chest height, straight on.
3. **High:** phone above her head, tilted down at you.

She takes a photo every small step, about **one every 10°, so 36+ per circle and
110+ in total**. Each photo should overlap most of the one before it. Fill the
frame with you (head to feet) without cutting anything off.

**Video works too:** 4K if the phone has it, a slow steady walk, one minute per
circle. I'll pull the frames out myself. Burst photos also work.

## Pass 2: a second body pass in fitted clothes
Repeat pass 1 in plain, close-fitting clothes (a T-shirt and leggings or sweats
that don't hang). This gives me your real body shape under the outfit, so the
clothes can move over it.

## Pass 3: the head and face (the most important one)
Glasses off, hair as you'd wear it in the game.
- **Two circles** around your head at **arm's length** (about 50 cm): one at eye
  level, one from a little above. Take **60+ photos**, one every small step,
  with your head filling the frame.
- Then extra shots straight on: the face, each ear, under the chin, the top of
  the head.
- Keep the face completely neutral: eyes open, looking at one fixed spot, no
  blinking while she's in front of you.
- **Optional, for the transformation:** a few straight-on photos of a wide-open
  mouth, a scream and clenched teeth (5–10 photos each).

## Pass 4: hands
Each hand flat on a table, fingers spread. Take a circle of photos from above
(30+), then palm up. Then a few photos of the hand in a loose fist.

## Pass 5: the details
Close-ups (one photo each, sharp, straight on):
- the glasses, folded and open
- any jewelry and accessories you want him to have
- the outfit's fabrics, laid flat
- the shoes from all sides
- each eye (very close, in good light, for the iris color)
- the skin on your forearm and cheek (for the skin texture)

## Sending it
Copy everything into one folder on this PC (for example a `scan` folder on the
Desktop) and tell me where it is. I'll move it into the private folder.

## What happens next (on my side)
- This PC has an AMD card, so the usual scan tool (Meshroom) is out: it needs
  NVIDIA. I'd use COLMAP + OpenMVS instead, both free and open source, running
  on the processor. That's slower (a few hours per pass) but fine. I'll ask
  before downloading them.
- From the scans: a clean game mesh, skin textures, hair and eyebrows as strands,
  eyes, teeth, and the outfit as its own layer. Then a rig shared with the
  creature, so it can tear out of the body.
