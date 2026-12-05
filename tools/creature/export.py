# Game export for the creature (after build.py and clips.py).
#
#   blender -b tools/creature/out/creature_anim.blend --python tools/creature/export.py [-- --res 4096 --quick]
#
# 1. Splits the sculpt into skin, teeth, claws, horns, stitches, eyes, hair.
# 2. Game skin: decimated to the LOD0 budget, unwrapped, the breathing shape
#    key rebuilt (shape keys block modifiers, so it's recomputed after).
# 3. Bakes from the full 1.45M-face sculpt (Cycles, selected to active):
#    base colour, tangent normal, and a mask (r wetness, g cavity, b glow).
# 4. LOD1-4 decimated from LOD0 (same UVs), maps scaled per tier, hair kept
#    only on the top two; every clip exported as a glTF animation.
# Output: assets/models/creature/creature_lod{0..4}.glb, clips.json, and the
# baked maps in tools/creature/out/bake/.
import bpy, bmesh, os, sys, json, math, shutil, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, 'out')
BAKE = os.path.join(OUT, 'bake')
DEST = os.path.join(ROOT, 'assets', 'models', 'creature')
os.makedirs(BAKE, exist_ok=True)
os.makedirs(DEST, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RES = int(ARGS[ARGS.index('--res') + 1]) if '--res' in ARGS else 4096
QUICK = '--quick' in ARGS
T0 = time.time()
def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)

# triangles per LOD (skin), teeth/claws/etc scale with it; hair strands
LODS = [dict(tris=70000, parts=1.0, hair=9000, tex=4096),       # more strands only glitter
        dict(tris=36000, parts=0.6, hair=6000, tex=2048),
        dict(tris=18000, parts=0.35, hair=0, tex=1024),
        dict(tris=9000, parts=0.2, hair=0, tex=1024),
        dict(tris=4500, parts=0.12, hair=0, tex=512)]
if QUICK:
    for L in LODS:
        L['tex'] = min(L['tex'], 1024)

sc = bpy.context.scene
rig = bpy.data.objects['rig']
src = bpy.data.objects['creature']
for m in src.modifiers:
    m.show_viewport = True

def select_only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)

# ---- 1. split by material ------------------------------------------------------
def split():
    select_only(src)
    rig.data.pose_position = 'REST'
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    me = src.data
    if me.shape_keys:
        src.active_shape_key_index = 0
        bpy.ops.object.shape_key_remove(all=True)
    bpy.ops.mesh.separate(type='MATERIAL')
    parts = {}
    for o in bpy.context.selected_objects:
        name = o.data.materials[0].name if o.data.materials else 'x'
        o.name = 'src_' + name
        parts[name] = o
    log('split', {k: tri_count(v) for k, v in parts.items()})
    return parts

# ---- 2. the game skin ------------------------------------------------------------
def decimate(o, tris, name):
    c = o.copy(); c.data = o.data.copy(); c.name = name
    sc.collection.objects.link(c)
    t = tri_count(c)
    if tris < t:
        md = c.modifiers.new('dec', 'DECIMATE')
        md.decimate_type = 'COLLAPSE'
        md.ratio = tris / t
        md.use_collapse_triangulate = True
        # keep the armature modifier after the decimate
        select_only(c)
        bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
        bpy.ops.object.modifier_apply(modifier='dec')
    return c

def unwrap(o):
    select_only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.6)
    bpy.ops.object.mode_set(mode='OBJECT')

def breath_key(o):
    """the ribcage swells (same as build.py): an offset along the normal"""
    me = o.data
    n = len(me.vertices)
    V = np.zeros(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    N = np.zeros(n * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    def sm(a, b, x):
        t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    k = sm(1.6, 1.75, V[:, 2]) * sm(2.15, 2.0, V[:, 2]) * (np.abs(V[:, 0]) < 0.24)
    o.shape_key_add(name='Basis')
    kb = o.shape_key_add(name='breath')
    kb.data.foreach_set('co', (V + N * 0.012 * k[:, None]).ravel())

# ---- 3. bakes ------------------------------------------------------------------------
def image(name, res, alpha=False, data=False):
    im = bpy.data.images.get(name) or bpy.data.images.new(name, res, res, alpha=alpha, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    return im

def bake_target(o, im):
    """put an image node, active, into every material of the low mesh"""
    for m in o.data.materials:
        nt = m.node_tree
        n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage')
        n.name = 'BAKE'
        n.image = im
        nt.nodes.active = n

def bake(o, high, kind, im, samples=1, **kw):
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'GPU' if kw.pop('gpu', False) else 'CPU'
    sc.cycles.samples = samples
    bake_target(o, im)
    select_only(o)
    for h in high:
        h.hide_render = False
        h.select_set(True)
    bpy.context.view_layer.objects.active = o
    bs = sc.render.bake
    bs.use_selected_to_active = True
    bs.cage_extrusion = 0.012
    bs.max_ray_distance = 0.03
    bs.margin = 8
    bs.target = 'IMAGE_TEXTURES'
    # The low mesh wraps the high one a few mm out: its own rays must not hit
    # it, or every AO ray is blocked straight away (the bake came out black).
    vis = ('visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission', 'visible_volume_scatter')
    was = {a: getattr(o, a) for a in vis}
    for a in vis:
        setattr(o, a, False)
    t = time.time()
    try:
        bpy.ops.object.bake(type=kind, **kw)
    finally:
        for a, v in was.items():
            setattr(o, a, v)
    log('baked', kind, im.name, f'{time.time() - t:.0f}s')

def emit_material(o, expr):
    """temporarily swap every high-poly material for an emission of an attribute"""
    saved = [list(x.data.materials) for x in o]
    for x in o:
        m = bpy.data.materials.new('emit_' + expr)
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.type != 'OUTPUT_MATERIAL':
                nt.nodes.remove(n)
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        em = nt.nodes.new('ShaderNodeEmission')
        if expr == 'wet':
            at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Wet'
            nt.links.new(at.outputs['Fac'], em.inputs['Color'])
        else:
            em.inputs['Color'].default_value = (0, 0, 0, 1)
        nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
        for i in range(len(x.data.materials)):
            x.data.materials[i] = m
    return saved

def restore(objs, saved):
    for x, mats in zip(objs, saved):
        for i, m in enumerate(mats):
            x.data.materials[i] = m

def save(im, path):
    im.filepath_raw = path
    im.file_format = 'PNG'
    im.save()

def pixels(im):
    a = np.zeros(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)

def bakes(low, high, res):
    log('bake at', res)
    col = image('creature_color', res)
    bake(low, high, 'DIFFUSE', col, pass_filter={'COLOR'})
    save(col, os.path.join(BAKE, 'color.png'))
    nrm = image('creature_normal', res, data=True)
    bake(low, high, 'NORMAL', nrm, normal_space='TANGENT')
    save(nrm, os.path.join(BAKE, 'normal.png'))
    ao = image('creature_ao', res, data=True)
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 0.06      # cavities and creases, not whole-body shadowing
    bake(low, high, 'AO', ao, samples=12 if QUICK else 32)
    wet = image('creature_wet', res, data=True)
    saved = emit_material(high, 'wet')
    bake(low, high, 'EMIT', wet)
    restore(high, saved)
    A, W = pixels(ao), pixels(wet)
    M = np.zeros_like(A)
    M[..., 0] = W[..., 0]
    ao_mean = float(A[..., 0][A[..., 3] > 0.5].mean()) if (A[..., 3] > 0.5).any() else float(A[..., 0].mean())
    log('ao mean', round(ao_mean, 3))
    # A failed AO bake (black) would turn the whole creature black in the game.
    M[..., 1] = np.clip(A[..., 0] * 1.1, 0, 1) if ao_mean > 0.35 else 1.0
    M[..., 2] = 0
    M[..., 3] = 1
    mask = image('creature_mask', res, data=True)
    mask.pixels.foreach_set(M.ravel())
    save(mask, os.path.join(BAKE, 'mask.png'))
    return col, nrm, mask

# ---- 4. game materials, LODs, export ------------------------------------------------
def game_skin_material(col, nrm, mask, tex):
    m = bpy.data.materials.new('skin')
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    def tex_node(im, data):
        n = nt.nodes.new('ShaderNodeTexImage')
        if tex < im.size[0]:
            im = scaled(im, tex)
        n.image = im
        return n
    c = tex_node(col, False)
    nt.links.new(c.outputs['Color'], b.inputs['Base Color'])
    nn = tex_node(nrm, True)
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(nn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    mk = tex_node(mask, True)
    # glTF occlusion slot carries the whole mask image (r wet, g cavity, b glow)
    g = bpy.data.node_groups.get('glTF Material Output')
    if not g:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = g
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(mk.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])
    b.inputs['Roughness'].default_value = 0.6
    return m

_scaled = {}
def scaled(im, res):
    key = (im.name, res)
    if key in _scaled:
        return _scaled[key]
    c = im.copy()
    c.name = f'{im.name}_{res}'
    c.scale(res, res)
    c.filepath_raw = os.path.join(BAKE, f'{c.name}.png')
    c.file_format = 'PNG'
    c.save()
    _scaled[key] = c
    return c

def hair_subset(hair, strands):
    """keep every k-th strand (each strand is 9 vertices, 3 rings of 3)"""
    c = hair.copy(); c.data = hair.data.copy(); c.name = f'hair_{strands}'
    sc.collection.objects.link(c)
    total = len(c.data.vertices) // 9
    if strands < total:
        keep = np.zeros(total, bool)
        keep[np.linspace(0, total - 1, strands).astype(int)] = True
        drop = np.repeat(~keep, 9)
        bm = bmesh.new(); bm.from_mesh(c.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[v for v, d in zip(bm.verts, drop) if d], context='VERTS')
        bm.to_mesh(c.data); bm.free()
    # Each strand's normals carry its direction (root ring -> tip): the game
    # lights hair as fibres along it, not as tiny tubes (those sparkled).
    V = np.zeros(len(c.data.vertices) * 3); c.data.vertices.foreach_get('co', V)
    V = V.reshape(-1, 9, 3)
    d = V[:, 6:9].mean(1) - V[:, 0:3].mean(1)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    c.data.normals_split_custom_set_from_vertices([tuple(x) for x in np.repeat(d, 9, axis=0)])
    return c

def export_lod(i, objs):
    for o in bpy.data.objects:
        o.select_set(False)
    rig.select_set(True)
    for o in objs:
        # Only the teeth colour by vertex ('Col'); the skin's colour and wetness
        # are baked, the rest are flat. Anything else would land in COLOR_0 and
        # be multiplied over the maps in the game.
        keep = 'Col' if o.name.startswith('tooth') else None
        for at in list(o.data.color_attributes):
            if at.name != keep:
                try:
                    o.data.color_attributes.remove(at)
                except RuntimeError:
                    pass                # a required one: the game ignores it
        if keep and keep in o.data.color_attributes:
            o.data.color_attributes.active_color = o.data.color_attributes[keep]
        o.data.validate(clean_customdata=False)
        o.select_set(True)
        o.parent = rig
        if not any(m.type == 'ARMATURE' for m in o.modifiers):
            md = o.modifiers.new('rig', 'ARMATURE'); md.object = rig
    bpy.context.view_layer.objects.active = rig
    rig.data.pose_position = 'POSE'
    path = os.path.join(DEST, f'creature_lod{i}.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB',
                              export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                              export_frame_step=1, export_skins=True, export_morph=True, export_morph_normal=False,
                              export_apply=False, export_image_format='AUTO', export_jpeg_quality=88,
                              export_texcoords=True, export_normals=True, export_tangents=False,
                              export_vertex_color='MATERIAL', export_all_influences=False, export_influence_nb=4,
                              export_anim_single_armature=True, export_yup=True)
    log('exported', os.path.basename(path), f'{os.path.getsize(path) / 1e6:.1f} MB')

def main():
    parts = split()
    skin_hi = parts['skin']
    hair = parts.get('bristle')
    lod0 = decimate(skin_hi, LODS[0]['tris'], 'skin_lod0')
    lod0.data.materials[0] = lod0.data.materials[0].copy()      # bake into its own copy
    unwrap(lod0)
    log('lod0', tri_count(lod0))
    # Skin only: baked-in hair strands come out as specks in the normal map,
    # and as occluders they black out the AO. The hair is real geometry on the
    # top tiers instead.
    col, nrm, mask = bakes(lod0, [skin_hi], RES)
    lods = [lod0]
    for i in range(1, len(LODS)):
        lods.append(decimate(lod0, LODS[i]['tris'], f'skin_lod{i}'))
    for i, L in enumerate(LODS):
        o = lods[i]
        o.data.materials.clear()
        o.data.materials.append(game_skin_material(col, nrm, mask, L['tex']))
        breath_key(o)
        objs = [o]
        for name in ('tooth', 'claw', 'horn', 'thread', 'eye_neon'):
            p = parts.get(name)
            if not p:
                continue
            q = decimate(p, max(300, int(tri_count(p) * L['parts'])), f'{name}_lod{i}')
            objs.append(q)
        if L['hair'] and hair:
            objs.append(hair_subset(hair, L['hair']))
        log('lod', i, sum(tri_count(x) for x in objs), 'tris')
        export_lod(i, objs)
        for q in objs:
            q.hide_set(True)
            q.hide_render = True
    clips = os.path.join(OUT, 'clips.json')
    if os.path.exists(clips):
        meta = json.load(open(clips))
        meta['_restAnkle'] = 0.095
        json.dump(meta, open(os.path.join(DEST, 'clips.json'), 'w'), indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'creature_export.blend'))
    log('done')

main()
