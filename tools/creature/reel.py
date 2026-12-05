# Preview reel of the game clips (after clips.py): each baked action played on
# the grey studio backdrop from a three-quarter side view, 1080p, 60 fps.
#
#   blender -b tools/creature/out/creature_anim.blend --python tools/creature/reel.py [-- reel --only walk,jump]
#
# Frames go to out/reel/<clip>/f_####.png; reel.sh fades and joins them.
# Loops are rendered for one cycle (they're seamless) and repeated in ffmpeg.
import bpy, math, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
if '--' not in sys.argv:
    sys.argv += ['--', 'reel']
_src = open(os.path.join(HERE, 'anim.py'), encoding='utf8').read()
exec(compile(_src[:_src.index('\ncam = studio()')], os.path.join(HERE, 'anim.py'), 'exec'), globals())
from mathutils import Vector

ONLY = set(ARGS[ARGS.index('--only') + 1].split(',')) if '--only' in ARGS else None
META = json.load(open(os.path.join(HERE, 'out', 'clips.json')))
TRAVEL = {'jump': 3.4, 'scare_lunge': 2.2}
CLOSE = {'tear_open', 'head_turn', 'scare_lookback'}   # framed tighter on the head

cam = studio()
for m in cr.modifiers:
    m.show_viewport = True
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 50 if TEST else 100
sc.render.image_settings.file_format = 'PNG'
sc.render.frame_map_old, sc.render.frame_map_new = 24, 60
sc.render.fps = 60
sc.eevee.taa_render_samples = 12 if TEST else 28
for tr in rig.animation_data.nla_tracks:
    tr.mute = True

for name, m in META.items():
    if name.startswith('_') or (ONLY and name not in ONLY):
        continue
    act = bpy.data.actions[name]
    rig.animation_data.action = act
    n = m['frames']
    # One cycle for loops (frame n+1 repeats frame 1), the whole clip otherwise.
    last = n if m['loop'] else n + 1
    sc.frame_start, sc.frame_end = 1, int(last * 60 / 24)
    if TEST:
        sc.frame_end = min(sc.frame_end, 24)
    t = TRAVEL.get(name, 0)
    if name in CLOSE:
        tgt = Vector((0, -0.15, 1.75))
        look(cam, tgt + Vector((1.5, -2.1, 0.15)), tgt, 50)
    else:
        tgt = Vector((0, -0.25 - t / 2, 1.2 + (0.25 if name == 'jump' else 0)))
        look(cam, tgt + Vector((4.1, -3.7, 0.35)) * (1.12 if t else 1.0), tgt, 35)
    out = os.path.join(HERE, 'out', 'reel', name)
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))
    sc.render.filepath = os.path.join(out, 'f_')
    bpy.ops.render.render(animation=True)
    print('reel clip done', name, sc.frame_end, flush=True)
print('reel done', flush=True)
