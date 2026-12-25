"""Ghép cast_<tên>.blend + motion.npz thành cảnh, rồi render một phần khung hình.

Lưu cảnh : blender -b --python stage.py -- setup  <build> <stage.json>
Render   : blender -b <build>/scene.blend --python stage.py -- render <build> <thư mục ra> <khung> <tỉ lệ> [mẫu]
           <khung> = "0,12,40" hoặc "a-b" hoặc "a-b/bước+lệch"
"""
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).parent))
import toon  # noqa: E402

A = sys.argv[sys.argv.index('--') + 1:]
MODE, BUILD = A[0], Path(A[1])


def fcurves(act, idb, path, arr):
    arr = np.asarray(arr, 'f4')
    arr = arr[:, None] if arr.ndim == 1 else arr
    n = len(arr)
    fr = np.arange(n, dtype='f4')
    for i in range(arr.shape[1]):
        kw = {'index': i} if arr.shape[1] > 1 else {}
        fc = act.fcurve_ensure_for_datablock(idb, path, **kw)
        fc.keyframe_points.add(n)
        co = np.empty(n * 2, 'f4'); co[0::2] = fr; co[1::2] = arr[:, i]
        fc.keyframe_points.foreach_set('co', co)
        fc.keyframe_points.foreach_set('interpolation', np.full(n, 1, 'i4'))   # LINEAR
        fc.update()


def action_for(idb):
    ad = idb.animation_data_create()
    ad.action = bpy.data.actions.new(idb.name)
    return ad.action


def cyl(name, a, b, r, mat, seg=16):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=(b - a).length, location=(a + b) / 2)
    o = bpy.context.object
    o.name = name
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(b - a)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    o.data.materials.append(mat)
    return o


def ring(cfg):
    H = cfg['ring_half']
    bpy.ops.mesh.primitive_plane_add(size=2 * H + 1.2)
    f = bpy.context.object; f.name = 'floor'; f.data.materials.append(toon.floor_mat(cfg))
    for v in f.data.vertices:                                 # phía máy quay thảm kéo dài, không lộ mép
        if v.co.y < 0 and 2 in cfg.get('open_sides', [2]):
            v.co.y -= 5
    wm = toon.wall_mat(cfg)
    W = cfg.get('wall_dist', 9)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=W, depth=14, location=(0, 0, 4), end_fill_type='NOTHING')
    w = bpy.context.object; w.name = 'wall'; w.data.materials.append(wm); w.visible_shadow = False
    bpy.ops.mesh.primitive_circle_add(vertices=64, radius=W, location=(0, 0, -.9), fill_type='NGON')
    g = bpy.context.object; g.name = 'ground'; g.data.materials.append(wm); g.visible_shadow = False
    rope = toon.flat_mat('mat_rope', cfg['rope'], cfg['rope_shade'])
    post = toon.flat_mat('mat_post', cfg['post'], cfg['post_shade'])
    pads = [toon.flat_mat(f'mat_pad{i}', *c) for i, c in enumerate(cfg['pads'])]
    skirt = toon.flat_mat('mat_apron', cfg['apron'], cfg['apron_shade'])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -.452), scale=(2 * H + 1.18, 2 * H + 1.18, .9))
    bpy.context.object.data.materials.append(skirt)
    cs = [(-H, H), (H, H), (H, -H), (-H, -H)]
    for i, (x, y) in enumerate(cs):
        cyl(f'post{i}', (x * 1.03, y * 1.03, -.2), (x * 1.03, y * 1.03, 1.55), .055, post)
        x2, y2 = cs[(i + 1) % 4]
        for z in cfg['ropes'] if i not in cfg.get('open_sides', [2]) else []:
            cyl(f'rope{i}_{z}', (x, y, z), (x2, y2, z), cfg['rope_r'], rope, 10)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x * .985, y * .985, z), scale=(.16, .16, .13),
                                            rotation=(0, 0, math.pi / 4))
            bpy.context.object.data.materials.append(pads[i % len(pads)])


def setup():
    cfg = json.load(open(A[2], encoding='utf-8'))
    bpy.ops.wm.read_homefile(use_empty=True)
    sc = bpy.context.scene
    D = np.load(BUILD / 'motion.npz')
    for nm in D['names']:
        with bpy.data.libraries.load(str(BUILD / f'cast_{nm}.blend')) as (src, dst):
            dst.objects = src.objects
        for o in dst.objects:
            sc.collection.objects.link(o)
    info = json.load(open(BUILD / 'motion.json', encoding='utf-8'))
    n = info['frames']
    for nm in D['names']:
        nm = str(nm)
        rig = bpy.data.objects[nm + '_rig']
        bones = [b['name'] for b in json.load(open(BUILD / f'rig_{nm}.json'))['bones']]
        act = action_for(rig)
        L, Q = D[nm + '_loc'], D[nm + '_quat']
        for i, b in enumerate(bones):
            pb = rig.pose.bones[b]
            pb.rotation_mode = 'QUATERNION'
            if np.ptp(L[:, i], axis=0).max() > 1e-5 or np.abs(L[:, i]).max() > 1e-5:
                fcurves(act, rig, f'pose.bones["{b}"].location', L[:, i])
            fcurves(act, rig, f'pose.bones["{b}"].rotation_quaternion', Q[:, i])
        head = bpy.data.objects[nm + '_head']
        head['face_id'] = 0.0
        a2 = action_for(head)
        fcurves(a2, head, '["face_id"]', D[nm + '_face'].astype('f4'))
        for fc in [a2.fcurve_ensure_for_datablock(head, '["face_id"]')]:
            for kp in fc.keyframe_points:
                kp.interpolation = 'CONSTANT'
    ring(cfg)
    # nắng: tạo hai bậc màu và bóng đổ cứng
    az, el = math.radians(cfg['sun_az']), math.radians(cfg['sun_el'])
    d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = math.pi; s.angle = math.radians(cfg.get('sun_soft', .4))
    s.specular_factor = .35
    so = bpy.data.objects.new('sun', s); sc.collection.objects.link(so)
    so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = d.to_track_quat('Z', 'Y')
    # đèn chỉ tạo vệt bóng trên thảm và tóc
    for i, (x, y, z, e) in enumerate(cfg['glow']):
        a = bpy.data.lights.new(f'glow{i}', 'AREA'); a.energy = e; a.size = 2.2
        a.diffuse_factor = 0; a.specular_factor = 1; a.use_shadow = False
        ao = bpy.data.objects.new(f'glow{i}', a); sc.collection.objects.link(ao)
        ao.location = (x, y, z)
        ao.rotation_mode = 'QUATERNION'; ao.rotation_quaternion = (Vector((x, y, z)) - Vector((0, 0, .5))).to_track_quat('Z', 'Y')
    w = bpy.data.worlds.new('w'); sc.world = w
    w.use_nodes = True
    for nd in w.node_tree.nodes:
        if nd.type == 'BACKGROUND':
            nd.inputs[0].default_value = (0, 0, 0, 1); nd.inputs[1].default_value = 0
    # máy quay
    cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam)
    sc.camera = cam
    cd.sensor_fit = 'VERTICAL'; cd.lens_unit = 'MILLIMETERS'; cd.sensor_height = 24; cd.clip_start = .05
    cam.rotation_mode = 'QUATERNION'
    ac = action_for(cam)
    fcurves(ac, cam, 'location', D['cam_pos']); fcurves(ac, cam, 'rotation_quaternion', D['cam_quat'])
    al = action_for(cd)
    fcurves(al, cd, 'lens', 12 / np.tan(np.radians(D['cam_fov']) / 2))
    bpy.ops.mesh.primitive_plane_add(size=.4)
    fl = bpy.context.object; fl.name = 'flash'; fl.parent = cam; fl.location = (0, 0, -.12); fl.rotation_euler = (0, 0, 0)
    fl.data.materials.append(toon.flash_mat()); fl.visible_shadow = False
    fl['flash'] = 0.0
    fcurves(action_for(fl), fl, '["flash"]', np.clip(D['flash'], 0, .9))
    # render
    r = sc.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y, r.fps = 1080, 1920, info['fps']
    sc.frame_start, sc.frame_end = 0, n - 1
    r.use_motion_blur = True; r.motion_blur_shutter = cfg.get('shutter', .45)
    e = sc.eevee
    e.taa_render_samples = 24
    for k, v in dict(motion_blur_steps=2, use_raytracing=False, use_shadows=True, shadow_ray_count=1,
                     shadow_step_count=6, shadow_resolution_scale=1.0).items():
        if hasattr(e, k):
            setattr(e, k, v)
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    r.image_settings.file_format = 'PNG'; r.image_settings.compression = 15; r.image_settings.color_mode = 'RGB'
    r.film_transparent = False
    bpy.ops.wm.save_as_mainfile(filepath=str(BUILD / 'scene.blend'), compress=False)
    print('SETUP', n, 'khung')


def frames(spec):
    if '-' not in spec:
        return [int(x) for x in spec.split(',')]
    off = 0
    if '+' in spec:
        spec, off = spec.split('+')
    st = 1
    if '/' in spec:
        spec, st = spec.split('/')
    a, b = spec.split('-')
    return list(range(int(a) + int(off), int(b) + 1, int(st)))


def render():
    out, fr, scale = Path(A[2]), frames(A[3]), float(A[4])
    sc = bpy.context.scene
    sc.render.resolution_percentage = int(round(scale * 100))
    if len(A) > 5:
        sc.eevee.taa_render_samples = int(A[5])
    out.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    for f in fr:
        p = out / f'{f:05d}.png'
        if p.exists():
            continue
        sc.frame_set(f)
        sc.render.filepath = str(out / f'tmp_{f:05d}.png')
        bpy.ops.render.render(write_still=True)
        (out / f'tmp_{f:05d}.png').replace(p)                 # đổi tên sau khi ghi xong: dừng giữa chừng vẫn an toàn
    print(f'RENDER {len(fr)} khung {time.time() - t0:.1f}s')


if MODE == 'setup':
    setup()
    if len(A) > 3:                      # setup + render ảnh tĩnh trong cùng một tiến trình
        A = [A[0], A[1]] + A[3:]
        render()
else:
    render()
