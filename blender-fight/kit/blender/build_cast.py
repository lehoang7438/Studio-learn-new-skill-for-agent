"""Dựng nhân vật toon mặc võ phục từ cơ thể MPFB (MakeHuman, CC0).

blender -b --python build_cast.py -- <cast.json> <thư mục build> <tên>
Ra: build/cast_<tên>.blend + build/rig_<tên>.json; build/faces/*.png phải có sẵn (kit/faces.py).

Thân MPFB chỉ dùng cho bàn tay, bàn chân, cổ. Áo quần lấy từ lưới "helper-tights" rồi nới thành ống rộng.
Đầu, tóc, đai là lưới tự sinh. Mọi mảng màu (cổ áo V, viền, nẹp) vẽ bằng shader theo toạ độ nghỉ nên luôn sắc nét.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
CAST, OUT = json.load(open(argv[0], encoding='utf-8')), Path(argv[1])
sys.path.insert(0, str(Path(__file__).parent))
import toon  # noqa: E402

try:
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
except ImportError:
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService


def sm(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------- lấy dữ liệu người ----------
def human(spec):
    race = {'asian': 1.0, 'caucasian': 0.0, 'african': 0.0}
    macro = {**dict(gender=.5, age=.5, muscle=.5, weight=.5, proportions=.5, height=.5, cupsize=.2, firmness=.5),
             **spec, 'race': race}
    o = HumanService.create_human(mask_helpers=False, detailed_helpers=True, extra_vertex_groups=True,
                                  feet_on_ground=True, scale=.1, macro_detail_dict=macro)
    rig = HumanService.add_builtin_rig(o, 'game_engine')
    me = o.data
    n = len(me.vertices)
    if me.shape_keys:
        k = o.shape_key_add(name='mix', from_mix=True)
        co = np.empty(n * 3, 'f4'); k.data.foreach_get('co', co)
    else:
        co = np.empty(n * 3, 'f4'); me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3).astype(float)
    mw = np.array(rig.matrix_world.inverted() @ o.matrix_world)
    co = co @ mw[:3, :3].T + mw[:3, 3]
    names = [g.name for g in o.vertex_groups]
    W = np.zeros((n, len(names)), 'f4')
    for v in me.vertices:
        for g in v.groups:
            W[v.index, g.group] = g.weight
    faces = [tuple(p.vertices) for p in me.polygons]
    return o, rig, co, W, {g: i for i, g in enumerate(names)}, faces


def mesh_obj(name, co, faces, weights, bones, rig, mats, smooth=True, attrs=None, mat_idx=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(c) for c in co], [], [tuple(int(i) for i in f) for f in faces])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', np.asarray(co, 'f4').ravel())
    for k, v in (attrs or {}).items():
        t = me.attributes.new(k, 'FLOAT', 'POINT'); t.data.foreach_set('value', np.asarray(v, 'f4'))
    for m in mats:
        me.materials.append(m)
    if mat_idx is not None:
        me.polygons.foreach_set('material_index', np.asarray(mat_idx, 'i4'))
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    weights = np.asarray(weights, float)
    weights = weights / np.maximum(weights.sum(1, keepdims=True), 1e-9)
    for j, b in enumerate(bones):
        col = weights[:, j]
        nz = np.nonzero(col > .004)[0]
        if len(nz):
            vg = ob.vertex_groups.new(name=b)
            for i in nz:
                vg.add([int(i)], float(col[i]), 'REPLACE')
    ob.parent = rig
    md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig; md.use_deform_preserve_volume = True
    return ob


def subset(co, W, faces, keep):
    fs = [f for f in faces if all(keep[i] for i in f)]
    used = np.unique(np.concatenate([np.array(f) for f in fs]))
    mp = -np.ones(len(co), int); mp[used] = np.arange(len(used))
    return co[used].copy(), W[used].copy(), [tuple(mp[list(f)]) for f in fs]


def laplace(co, faces, it, lam=.5, pin=None):
    n = len(co)
    E = np.unique(np.sort(np.array([(f[i], f[(i + 1) % len(f)]) for f in faces for i in range(len(f))]), 1), axis=0)
    deg = np.bincount(E.ravel(), minlength=n)[:, None]
    for _ in range(it):
        s = np.zeros_like(co)
        np.add.at(s, E[:, 0], co[E[:, 1]]); np.add.at(s, E[:, 1], co[E[:, 0]])
        d = (s / np.maximum(deg, 1) - co) * lam
        if pin is not None:
            d[pin] = 0
        co = co + d
    return co


def tube_to(co, w, pts, radii):
    """Đẩy đỉnh ra khỏi trục chi: bán kính tối thiểu radii(t), t chạy 0..1 theo cả chuỗi khớp."""
    seg = [np.linalg.norm(b - a) for a, b in zip(pts, pts[1:])]
    tot = sum(seg)
    best = np.full(len(co), 1e9); out = co.copy(); acc = 0
    for (a, b), L in zip(zip(pts, pts[1:]), seg):
        u = (b - a) / L
        s = np.clip((co - a) @ u, 0, L)
        q = a + s[:, None] * u
        d = co - q
        r = np.linalg.norm(d, axis=1)
        t = (acc + s) / tot
        R = np.maximum(radii(t), r + .009)
        cand = q + d / np.maximum(r, 1e-6)[:, None] * R[:, None]
        m = r < best
        best[m] = r[m]; out[m] = cand[m]
        acc += L
    return co * (1 - w[:, None]) + out * w[:, None]


# ---------- đầu + tóc ----------
SLICE = np.array([  # z so với đường mắt, nửa rộng, nhô trước, nhô sau
    [.128, .004, .004, .012], [.124, .030, .036, .050], [.112, .052, .060, .076], [.092, .068, .077, .092],
    [.062, .079, .088, .103], [.030, .083, .092, .108], [.004, .0835, .0915, .106], [-.018, .082, .0905, .097],
    [-.040, .077, .0905, .082], [-.060, .067, .0895, .060], [-.076, .052, .0870, .036], [-.089, .034, .0830, .010],
    [-.097, .018, .0770, -.018], [-.100, .006, .0700, -.040]])


def head_pt(phi, z, off=0.0):
    """Điểm trên mặt đầu; phi = 0 là phía trước, + sang trái. Hệ: x trái, y trước, z lên."""
    zs = SLICE[::-1, 0]
    w, f, b = (np.interp(z, zs, SLICE[::-1, i]) for i in (1, 2, 3))
    cy, ry = (f - b) / 2, (f + b) / 2
    s, c = np.sin(phi), np.cos(phi)
    n = np.where(c > 0, 2.25, 2.0)
    r = (np.abs(s) ** n + np.abs(c) ** n) ** (-1 / n)
    x, y = s * r * (w + off), cy + c * r * (ry + off)
    return np.stack([x, y, np.broadcast_to(z, np.shape(x))], -1)


def head_mesh():
    P, F = [], []
    zs = np.interp(np.linspace(0, len(SLICE) - 1, 46), np.arange(len(SLICE)), SLICE[:, 0])
    m = 56
    for z in zs:
        P.append(head_pt(np.arange(m) * 2 * np.pi / m, z))
    P = np.array(P)
    nose = np.exp(-(P[..., 0] / .0068) ** 2 - ((P[..., 2] + .041) / .0125) ** 2) * (P[..., 1] > .03)
    P[..., 1] += nose * .0125
    br = np.exp(-((np.abs(P[..., 0]) - .036) / .018) ** 2 - ((P[..., 2] + .012) / .016) ** 2) * (P[..., 1] > .02)
    P[..., 1] -= br * .0045
    V = P.reshape(-1, 3)
    for i in range(len(zs) - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            F.append((a, a + m, b + m, b))
    V = np.vstack([V, V[:m].mean(0), V[-m:].mean(0)])
    t, bt = len(V) - 2, len(V) - 1
    for j in range(m):
        F.append((t, j, (j + 1) % m)); k = (len(zs) - 1) * m
        F.append((bt, k + (j + 1) % m, k + j))
    # tai
    for s in (-1, 1):
        base = len(V)
        E = []
        for a in np.linspace(0, np.pi, 7):
            for b in np.linspace(0, 2 * np.pi, 10, endpoint=False):
                E.append([s * (.081 + .010 * np.sin(a) * np.cos(b)), -.004 + .014 * np.sin(a) * np.sin(b) - .006 * np.cos(a),
                          -.018 + .027 * np.cos(a)])
        V = np.vstack([V, E])
        for i in range(6):
            for j in range(10):
                F.append((base + i * 10 + j, base + i * 10 + (j + 1) % 10, base + (i + 1) * 10 + (j + 1) % 10,
                          base + (i + 1) * 10 + j))
    return V, F


def clump(path, width, thick, V, F, seg=6):
    """Lọn tóc: ống dẹt tiết diện thoi, thon về ngọn."""
    path = np.asarray(path)
    n = len(path)
    T = np.gradient(path, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    c = np.array([0, 0, .01])
    base = len(V)
    for i in range(n):
        s = i / (n - 1)
        prof = (math.sin(min(1, s * 2.4 + .35) * math.pi / 2)) * (1 - s ** 2.4) ** .8
        out = path[i] - c; out -= out @ T[i] * T[i]; out /= max(np.linalg.norm(out), 1e-9)
        side = np.cross(T[i], out)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            V.append(path[i] + side * math.cos(a) * width * prof * .5 + out * math.sin(a) * thick * prof * .5)
    for i in range(n - 1):
        for k in range(seg):
            a, b = base + i * seg + k, base + i * seg + (k + 1) % seg
            F.append((a, b, b + seg, a + seg))


def hair_mesh(style, seed):
    """Trả về (V, F, đỉnh thuộc đuôi tóc)."""
    rng = np.random.default_rng(seed)
    V, F = [], []
    # mũ tóc
    m, rows = 48, 14
    phi = np.arange(m) * 2 * np.pi / m
    ap = np.abs((phi + np.pi) % (2 * np.pi) - np.pi)
    low = np.interp(ap, [0, .55, 1.0, 1.35, 1.9, 2.5, np.pi], [.066, .060, .030, -.006, -.040, -.066, -.074])
    for i in range(rows):
        s = i / (rows - 1)
        z = .128 + (low - .128) * s ** 1.25
        P = head_pt(phi, z, .0085)
        P[:, 2] += .010 * (1 - s) ** 2
        V += list(P)
    for i in range(rows - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            F.append((a, a + m, b + m, b))
    V.append(np.mean(V[:m], axis=0) + np.array([0, 0, .002])); t = len(V) - 1
    F += [(t, j, (j + 1) % m) for j in range(m)]

    def fall(ph0, z0, ph1, z1, lift0, lift1, flare, n=9):
        s = np.linspace(0, 1, n)
        z = z0 + (z1 - z0) * s ** 1.15
        p = head_pt(ph0 + (ph1 - ph0) * s, np.clip(z, -.075, .127), lift0 + (lift1 - lift0) * s)
        p[:, 2] = z
        d = p * np.array([1, 1, 0]); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        return p + d * (flare * s ** 3)[:, None]

    if style == 'short':
        for ph in np.linspace(-1.0, 1.0, 13):                                  # mái rẽ lệch
            tip = .004 + .020 * abs(ph) + rng.uniform(-.012, .012) - (.012 if abs(ph) > .75 else 0)
            clump(fall(ph * .55 + .18, .118, ph * .92 - .10, tip, .012, .015, .012), rng.uniform(.026, .036), .015, V, F)
        for layer, (z0, z1, n, fl) in enumerate([(.120, .030, 17, .016), (.092, -.022, 21, .020), (.050, -.066, 23, .018)]):
            for k in range(n):
                ph = 1.02 + (2 * np.pi - 2.04) * (k + rng.uniform(-.2, .2)) / (n - 1)
                side = 1 - abs(ph - np.pi) / 2.1
                z = z1 + (.020 if side < .15 else 0) - .020 * max(side, 0) + rng.uniform(-.010, .010)
                clump(fall(ph, z0, ph + rng.uniform(-.16, .16), z, .010 + .003 * layer, .012, fl * rng.uniform(.5, 1.5)),
                      rng.uniform(.030, .044), .017, V, F)
        return np.array(V), F, None
    # buộc đuôi ngựa: tóc vuốt ra sau, mái thưa, hai lọn dài bên má
    for ph in np.linspace(-.85, .85, 11):
        tip = .000 + .022 * abs(ph) + rng.uniform(-.008, .010)
        clump(fall(ph * .5 - .10, .118, ph + .05, tip, .012, .014, .010), rng.uniform(.024, .032), .014, V, F)
    for s in (-1, 1):
        for k, (a, z1) in enumerate([(1.02, -.082), (1.16, -.100), (1.30, -.062)]):
            clump(fall(s * a * .75, .108, s * a, z1, .013, .012, .008, 11), .022, .013, V, F)
    knot = np.array([0, -.112, .060])
    for k in range(26):
        ph = 1.25 + (2 * np.pi - 2.5) * k / 25
        p0 = head_pt(np.array([ph]), np.array([np.interp(abs(ph - np.pi), [0, 1.9], [-.070, .040])]), .010)[0]
        mid = head_pt(np.array([np.pi + (ph - np.pi) * .55]), np.array([(p0[2] + .062) / 2]), .017)[0]
        s = np.linspace(0, 1, 8)[:, None]
        clump((1 - s) ** 2 * p0 + 2 * s * (1 - s) * mid + s * s * knot, .034, .014, V, F)
    n0 = len(V)
    for k in range(11):
        a = 2 * np.pi * k / 11
        r = .0 if k == 0 else .020
        o = np.array([math.cos(a) * r, 0, math.sin(a) * r])
        L = rng.uniform(.23, .29)
        s = np.linspace(0, 1, 12)
        path = np.stack([knot[0] + o[0] * (1 + .9 * np.sin(s * 2.6)), knot[1] - .010 - .070 * np.sin(np.minimum(s * 2.2, np.pi / 2)) + o[2] * .5,
                         knot[2] + o[2] * .6 + .022 * np.sin(s * np.pi) * (s < .5) - L * s ** 1.35], -1)
        clump(path, .034, .024, V, F)
    pony = np.arange(len(V)) >= n0
    # dây buộc
    b0 = len(V)
    for i in range(12):
        for k in range(6):
            a, b = 2 * np.pi * i / 12, 2 * np.pi * k / 6
            R = .019 + .007 * math.cos(b)
            V.append(knot + np.array([R * math.cos(a), -.008 + .007 * math.sin(b), R * math.sin(a)]))
    for i in range(12):
        for k in range(6):
            F.append((b0 + i * 6 + k, b0 + ((i + 1) % 12) * 6 + k, b0 + ((i + 1) % 12) * 6 + (k + 1) % 6, b0 + i * 6 + (k + 1) % 6))
    return np.array(V), F, np.concatenate([pony, np.zeros(72, bool)])


# ---------- một võ sĩ ----------
def build(name, spec):
    o, rig, co, W, G, faces = human(spec['body'])
    rig.name = rig.data.name = name + '_rig'
    rig.matrix_world.identity()
    J = {b.name: np.array(b.head_local) for b in rig.data.bones}
    T = {b.name: np.array(b.tail_local) for b in rig.data.bones}
    bones0 = [b.name for b in rig.data.bones if b.name in G]
    WB = W[:, [G[b] for b in bones0]]
    WB = WB / np.maximum(WB.sum(1, keepdims=True), 1e-9)
    bi = {b: i for i, b in enumerate(bones0)}
    gsum = lambda *ks: sum(WB[:, i] for b, i in bi.items() if any(b.startswith(k) for k in ks))
    w_arm, w_hand = gsum('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb'), \
        gsum('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
    w_leg = gsum('thigh', 'calf', 'foot', 'ball')

    # đầu: đường mắt đặt theo cằm MPFB
    neck, hd = J['neck_01'], J['head']
    eye = np.array([0, hd[1] - .028, hd[2] + .082])
    to_rig = lambda P: np.stack([P[:, 0], -P[:, 1], P[:, 2]], -1) * 1.07 + eye

    # xương phụ
    z_belt = J['spine_01'][2] + .030
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    def add(n, h, t, par):
        b = eb.new(n); b.head, b.tail, b.parent, b.use_connect = tuple(h), tuple(t), eb[par], False
    tights = W[:, G['helper-tights']] > .5
    def section(z, m=48, dz=.022, legs=True):
        sel = tights & (np.abs(co[:, 2] - z) < dz) & (w_arm < .3)
        p = co[sel]; cy = (p[:, 1].min() + p[:, 1].max()) / 2
        a = np.arctan2(p[:, 0], -(p[:, 1] - cy)); r = np.hypot(p[:, 0], p[:, 1] - cy)
        th = np.arange(m) * 2 * np.pi / m
        out = np.array([np.max(np.where(np.abs((a - t + np.pi) % (2 * np.pi) - np.pi) < .22, r, 0)) for t in th])
        out[out < .02] = out.max()
        for _ in range(3):
            out = (np.roll(out, 1) + out * 2 + np.roll(out, -1)) / 4
        return cy, th, out
    cyb, th, rb = section(z_belt)
    front = np.array([0, cyb - rb[0] - .030, z_belt - .006])
    for s, l in ((1, 'l'), (-1, 'r')):
        a = front + np.array([.012 * s, -.004, -.012])
        b = a + np.array([.030 * s, -.012, -.120]); c = b + np.array([.012 * s, -.002, -.125])
        add(f'belt_{l}_1', a, b, 'pelvis'); add(f'belt_{l}_2', b, c, f'belt_{l}_1')
    if spec['hair']['style'] == 'ponytail':
        k = to_rig(np.array([[0, -.120, .060], [0, -.182, .010], [0, -.186, -.085], [0, -.184, -.200]]))
        for i in range(3):
            add(f'pony_{i+1}', k[i], k[i + 1], 'head' if i == 0 else f'pony_{i}')
        pk = k
    bpy.ops.object.mode_set(mode='OBJECT')
    allb = [b.name for b in rig.data.bones]

    M = toon.materials(name, spec, OUT / 'faces')

    # da: tay, chân, cổ
    body = W[:, G['body']] > .5
    fz = J['foot_l'][2]
    keep = body & ((w_hand > .30) | (co[:, 2] < fz + .085) |
                   ((co[:, 2] > neck[2] - .115) & (co[:, 2] < hd[2] + .028) & (w_arm < .05) & (np.abs(co[:, 0]) < .105)))
    arm_t = lambda s: np.clip(((co - J['lowerarm_' + s]) @ (J['hand_' + s] - J['lowerarm_' + s])) /
                              np.sum((J['hand_' + s] - J['lowerarm_' + s]) ** 2), 0, 1)
    low = np.where(co[:, 0] > 0, arm_t('l'), arm_t('r'))
    keep |= body & (w_arm > .5) & (low > .45)
    c1, w1, f1 = subset(co, WB, faces, keep)
    # kéo phần gáy trên thu vào trong đầu anime
    t = sm(hd[2] - .055, hd[2] + .03, c1[:, 2]) * (c1[:, 2] > neck[2] - .02)
    ax = np.array([0, hd[1] - .006, 0])
    c1[:, :2] = c1[:, :2] * (1 - t[:, None] * .45) + ax[:2] * t[:, None] * .45
    mesh_obj(name + '_skin', c1, f1, w1, bones0, rig, [M['skin']])

    # quần
    legs_keep = tights & (co[:, 2] < z_belt + .02) & (w_arm < .2)
    c2, w2, f2 = subset(co, WB, faces, legs_keep)
    wl2 = np.array([w2[:, i] for b, i in bi.items() if b.startswith(('thigh', 'calf', 'foot', 'ball'))]).sum(0)
    R = lambda t: np.interp(t, [0, .12, .30, .5, .75, 1], [.0, .070, .093, .083, .078, .083])
    for s, l in ((1, 'l'), (-1, 'r')):
        m = (c2[:, 0] * s > 0)
        ank = J['foot_' + l] + np.array([0, .004, -.012])
        w = sm(.35, .9, wl2) * m * sm(J['thigh_l'][2] + .01, J['thigh_l'][2] - .12, c2[:, 2]) if False else \
            sm(.35, .9, wl2) * m * (1 - sm(J['thigh_l'][2] - .12, J['thigh_l'][2] + .02, c2[:, 2]))
        c2 = tube_to(c2, w, [J['thigh_' + l], J['calf_' + l], ank], R)
    cut = c2[:, 2] > fz + .006
    c2, w2, f2 = subset(c2, w2, f2, cut)
    c2 = laplace(c2, f2, 10, .5, pin=c2[:, 2] < fz + .03)
    edge = c2[:, 2] < fz + .030
    c2[edge, 2] = np.maximum(c2[edge, 2] - .012, fz - .018)
    ob = mesh_obj(name + '_pants', c2, f2, w2, bones0, rig, [M['cloth']])
    ob.modifiers.new('cs', 'CORRECTIVE_SMOOTH').iterations = 6
    ob.modifiers.new('sub', 'SUBSURF').render_levels = 1

    # áo
    jac = tights & (co[:, 2] > z_belt - .03) & (co[:, 2] < neck[2] + .035)
    jac |= tights & (w_arm > .3)
    jac &= ~((w_arm > .5) & (low > .80))
    c3, w3, f3 = subset(co, WB, faces, jac)
    wa3 = np.array([w3[:, i] for b, i in bi.items() if b.startswith(('upperarm', 'lowerarm', 'hand'))]).sum(0)
    c3 = laplace(c3, f3, 14, .5, pin=wa3 > .4)
    cen = np.array([0, float(np.mean(c3[wa3 < .1, 1])), 0])
    d = c3 - cen; d[:, 2] = 0
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
    nk = sm(neck[2] - .10, neck[2] + .02, c3[:, 2])
    c3 = c3 + d * ((.020 - .008 * nk) * (1 - sm(.1, .5, wa3)))[:, None] + np.array([0, 0, 1.]) * (.012 * nk)[:, None]
    Ra = lambda t: np.interp(t, [0, .15, .35, .55, .8, 1], [.040, .058, .063, .060, .062, .064])
    for s, l in ((1, 'l'), (-1, 'r')):
        w = sm(.35, .85, wa3) * (c3[:, 0] * s > 0)
        c3 = tube_to(c3, w, [J['upperarm_' + l], J['lowerarm_' + l], J['hand_' + l]], Ra)
    c3 = laplace(c3, f3, 5, .5)
    ob = mesh_obj(name + '_jacket', c3, f3, w3, bones0, rig, [M['jacket']])
    ob.modifiers.new('cs', 'CORRECTIVE_SMOOTH').iterations = 5
    ob.modifiers.new('sub', 'SUBSURF').render_levels = 1

    # vạt áo dưới đai
    m = 48
    V, F, WW = [], [], []
    sk = ['pelvis', 'spine_01', 'thigh_l', 'thigh_r']
    zs = np.linspace(z_belt + .015, J['thigh_l'][2] - .135, 9)
    hips = np.max([section(z)[2] for z in np.linspace(z_belt, J['thigh_l'][2] - .02, 5)], axis=0)
    cyh = section(J['thigh_l'][2])[0]
    for i, z in enumerate(zs):
        s = i / (len(zs) - 1)
        r = (rb + .022) * (1 - sm(0, .55, s)) + (hips + .020 + .018 * s) * sm(0, .55, s)
        cy = cyb + (cyh - cyb) * s
        for j in range(m):
            x, y = math.sin(th[j]) * r[j], cy - math.cos(th[j]) * r[j]
            V.append((x, y, z))
            k = float(sm(.22, 1.0, s)) * .74
            sd = float(np.clip(.5 + x / .10, 0, 1))
            WW.append((1 - k if s > .15 else .5, 0 if s > .15 else .5, k * sd, k * (1 - sd)))
    slit = {m // 4, 3 * m // 4}
    for i in range(len(zs) - 1):
        for j in range(m):
            if j in slit and i >= 4:
                continue
            a, b = i * m + j, i * m + (j + 1) % m
            F.append((a, a + m, b + m, b))
    ob = mesh_obj(name + '_skirt', V, F, WW, sk, rig, [M['jacket']])
    ob.modifiers.new('sub', 'SUBSURF').render_levels = 1

    # đai
    V, F, WW = [], [], []
    for j in range(m):
        for dz, dr in ((.019, .024), (.019, .033), (-.019, .035), (-.019, .024)):
            r = rb[j] + dr
            V.append((math.sin(th[j]) * r, cyb - math.cos(th[j]) * r, z_belt + dz - .004 * math.cos(th[j]))); WW.append((.5, .5))
    for j in range(m):
        for k in range(4):
            a, b = j * 4 + k, ((j + 1) % m) * 4 + k
            F.append((a, b, ((j + 1) % m) * 4 + (k + 1) % 4, j * 4 + (k + 1) % 4))
    def box(c, h, w):
        b = len(V)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    V.append((c[0] + sx * h[0], c[1] + sy * h[1], c[2] + sz * h[2] * (1 - .25 * (sx > 0)))); WW.append(w)
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            F.append(tuple(b + i for i in q))
    box(front + np.array([0, -.004, .004]), (.022, .012, .021), (.5, .5))
    mesh_obj(name + '_belt', V, F, WW, ['pelvis', 'spine_01'], rig, [M['belt']], smooth=False)
    V, F, WW, bn = [], [], [], ['pelvis', 'belt_l_1', 'belt_l_2', 'belt_r_1', 'belt_r_2']
    for q, l in enumerate('lr'):
        a, b = np.array(rig.data.bones[f'belt_{l}_1'].head_local), np.array(rig.data.bones[f'belt_{l}_1'].tail_local)
        c = np.array(rig.data.bones[f'belt_{l}_2'].tail_local)
        base = len(V)
        for i in range(11):
            s = i / 10 * 2
            p = a + (b - a) * s if s <= 1 else b + (c - b) * (s - 1)
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                V.append((p[0] + sx * .017, p[1] + sy * .0032, p[2]))
                w = [0] * 5; k2 = float(sm(.75, 1.25, s)); w[1 + q * 2] = 1 - k2; w[2 + q * 2] = k2; WW.append(w)
        for i in range(10):
            for k in range(4):
                F.append((base + i * 4 + k, base + i * 4 + (k + 1) % 4, base + (i + 1) * 4 + (k + 1) % 4, base + (i + 1) * 4 + k))
        F.append(tuple(base + 40 + k for k in range(4)))
    mesh_obj(name + '_tails', V, F, WW, bn, rig, [M['belt']], smooth=False)

    # đầu, tóc
    V, F = head_mesh()
    fu = V[:, 0] / .2 + .5; fv = V[:, 2] / .25 + .5
    mesh_obj(name + '_head', to_rig(V), F, np.ones((len(V), 1)), ['head'], rig, [M['face']],
             attrs={'fu': fu, 'fv': fv, 'ff': (V[:, 1] > .02) * (np.arange(len(V)) < 46 * 56)})
    V, F, pony = hair_mesh(spec['hair']['style'], spec.get('seed', 1))
    P = to_rig(V)
    hb, HW = ['head'], np.ones((len(V), 1))
    if pony is not None:
        hb = ['head', 'pony_1', 'pony_2', 'pony_3']
        HW = np.zeros((len(V), 4)); HW[~pony, 0] = 1
        zz = P[:, 2]
        s1, s2 = sm(pk[1][2] + .025, pk[1][2] - .025, 0), 0
        a = 1 - sm(pk[1][2] - .03, pk[1][2] + .03, zz); b = 1 - sm(pk[2][2] - .04, pk[2][2] + .04, zz)
        HW[pony, 1] = (1 - a)[pony]; HW[pony, 2] = (a * (1 - b))[pony]; HW[pony, 3] = (a * b)[pony]
    tie = np.zeros(len(P))
    if pony is not None:
        tie[-72:] = 1
    mesh_obj(name + '_hair', P, F, HW, hb, rig, [M['hair']], attrs={'tie': tie})

    bpy.data.objects.remove(o, do_unlink=True)
    rig.hide_render = True
    rig['face'] = 0
    json.dump({'bones': [dict(name=b.name, parent=b.parent.name if b.parent else None, head=list(b.head_local),
                              tail=list(b.tail_local), matrix=[list(r) for r in b.matrix_local]) for b in rig.data.bones]},
              open(OUT / f'rig_{name}.json', 'w'))
    print('CAST', name, 'cao', round(float(to_rig(head_mesh()[0])[:, 2].max()), 3), 'xương', len(allb))


for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
NAME = argv[2]
build(NAME, CAST[NAME])
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f'cast_{NAME}.blend'), compress=True)
