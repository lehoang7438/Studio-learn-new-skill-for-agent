"""Đạo diễn: fight.json -> quỹ đạo xương, camera, chớp sáng, sự kiện âm thanh, số đo QA.

Hai trục thời gian:
  * hành động (action): các đòn và `at` trong moves
  * video: sau khi kéo giãn slow-motion; camera và âm thanh dùng trục này
"""
import copy
import json
import numpy as np
from . import motion as M
from .moves import MOVES

GRID = 240
ATTACK = {'roundhouse', 'back_kick', 'spin_hook', 'tornado'}
FACES = ['focus', 'hit', 'smile']


def time_map(ep):
    """Mảng video->action theo từng khung, và hàm action->video."""
    fps, end = ep.get('fps', 30), ep['end']
    slow = sorted(ep.get('slowmo', []), key=lambda s: s['at'])
    sub = 40
    dt = 1 / (fps * sub)
    a, v, A, V, wins = 0.0, 0.0, [0.0], [0.0], []
    i, left, ramp = 0, 0.0, 0.0
    while a < end:
        rate = 1.0
        if i < len(slow) and a >= slow[i]['at']:
            s = slow[i]
            if left <= 0:
                left = s['len']; wins.append([v, v + s['len'], s['speed']])
            r_out = s.get('ease', .18)
            rate = s['speed'] + (1 - s['speed']) * np.clip((r_out - left) / r_out, 0, 1) ** 2
            left -= dt
            if left <= 0:
                i += 1; left = 0.0
        a += rate * dt; v += dt
        A.append(a); V.append(v)
    A, V = np.array(A), np.array(V)
    n = int(np.floor(V[-1] * fps))
    return np.interp(np.arange(n) / fps, V, A), (lambda t: np.interp(t, A, V)), wins


def strike_point(rig, sol, kind, side, i):
    l = side.lower()
    f, b = rig.h['foot_' + l], rig.h['ball_' + l]
    if kind in ('back_kick', 'spin_hook'):
        p = f + np.array([-.02, 0, -.069])            # gót / lòng bàn chân
    else:
        p = (f + b) / 2 + np.array([0, 0, .03])        # mu bàn chân
    return M.P_at(rig, sol, 'foot_' + l, p)[i]


def target_point(rig, sol, zone, i, frm):
    if zone == 'head':
        c, r = M.P_at(rig, sol, 'head', rig.h['head'] + np.array([.02, 0, .10]))[i], .095
    elif zone == 'chest':
        c, r = sol['P']['spine_03'][i] + np.array([0, 0, .08]), .13
    else:
        c, r = sol['P']['spine_01'][i] * .6 + sol['P']['spine_02'][i] * .4, .185        # bụng, ngoài lớp áo
    d = c - frm
    d[2] = 0
    return c - M.unit(d) * r


def choreograph(ep, rigs):
    fs = {}
    for n, c in ep['fighters'].items():
        f = M.Fighter(n, c['x'], c['facing'], c.get('lead', 'L'), c.get('style'))
        MOVES['guard'](f, 0.0)
        fs[n] = f
    other = {a: b for a, b in zip(fs, list(fs)[::-1])}
    for e in sorted(ep['moves'], key=lambda e: e['at']):
        e = dict(e)
        who, name, at = e.pop('who'), e.pop('move'), e.pop('at')
        f, o = fs[who], fs[other[who]]
        pre = {'roundhouse': .40, 'back_kick': .42, 'spin_hook': .50, 'tornado': .64, 'victory': .55,
               'step': e.get('dur', .32), 'duck': .20, 'lean_back': .22, 'block': .22}.get(name, .05)
        if name == 'roundhouse' and e.get('leg') == 'front':
            pre = .32
        f.begin(at - pre)
        if name in ATTACK and 'D' not in e:
            e['D'] = float(f.local(o.value('pel', at))[0])
            if e.get('hit', name != 'roundhouse'):
                zone = e.get('height', {'back_kick': 'mid', 'roundhouse': 'mid'}.get(name, 'head'))
                t = np.array([at - 1 / GRID, at])
                for _ in range(2):                      # ngắm lại: chỉnh cự ly và độ cao theo thân đối thủ thật
                    g = copy.deepcopy(f)
                    MOVES[name](g, at, zone=zone, **e)
                    sa, so = M.solve(rigs[who], g, t), M.solve(rigs[other[who]], o, t)
                    sp = strike_point(rigs[who], sa, name, g.hits[-1]['side'], 1)
                    dl = target_point(rigs[other[who]], so, zone, 1, sa['P']['pelvis'][1]) - sp
                    ca = np.cos(np.radians(f.facing))
                    from .moves import HEIGHT
                    h0 = e.get('height', zone)
                    e['D'] += float(np.clip(dl[0] * ca, -.4, .4))
                    e['height'] = float(HEIGHT.get(h0, h0) + np.clip(dl[2], -.35, .35))
                e['zone'] = zone
        if name in ATTACK:
            gap = float(abs(o.value('pel', at)[0] - f.value('pel', at - pre)[0]))
            if not .95 <= gap <= 2.0:
                f.notes.append(f'{name} t={at}: cự ly {gap:.2f} m, nên trong 0.95-2.0 (thêm step/đổi x)')
        MOVES[name](f, at, **e)
    return fs, other


def solve_all(ep, rigs, fs, other):
    n = int(np.ceil(ep['end'] * GRID)) + 2
    t = np.arange(n) / GRID
    offs = {k: {} for k in fs}
    sols = {}
    for it in range(3):
        rough = {k: M.solve(rigs[k], fs[k], t, offs=offs[k]) for k in fs}
        heads = {k: M.smooth(rough[k]['P']['head'] + np.array([0, 0, .06]), 6) for k in fs}
        sols = {k: M.solve(rigs[k], fs[k], t, opp_head=heads[other[k]], offs=offs[k], head_sigma=9) for k in fs}
        errs = []
        for k, f in fs.items():
            for h in f.hits:
                if not h['strike']:
                    continue
                i = int(round(h['t'] * GRID))
                sp = strike_point(rigs[k], sols[k], h['kind'], h['side'], i)
                d = target_point(rigs[other[k]], sols[other[k]], h['target'], i, sols[k]['P']['pelvis'][i]) - sp
                errs.append(dict(who=k, t=h['t'], kind=h['kind'], err=float(np.linalg.norm(d))))
                x = np.clip(np.minimum((t - (h['t'] - .16)) / .13, (h['t'] + .24 - t) / .14), 0, 1)
                w = (x * x * (3 - 2 * x))[:, None]
                for ch, g in (('ft' + h['side'], 1.0), ('pel', .55)):
                    offs[k][ch] = offs[k].get(ch, 0) + w * d * g
    for k in fs:
        r, s = rigs[k], sols[k]
        th = [(s['P']['thigh_' + l], s['P']['calf_' + l], .125) for l in 'lr']
        for side in ('l', 'r'):
            if f'belt_{side}_1' in r.idx:
                M.spring_chain(r, s, t, [f'belt_{side}_1', f'belt_{side}_2'], 'pelvis', stiff=10, damp=2.6, bodies=th)
        if 'pony_1' in r.idx:
            up = (s['P']['spine_03'], s['P']['neck_01'], .115)
            M.spring_chain(r, s, t, ['pony_1', 'pony_2', 'pony_3'], 'head', stiff=34, damp=3.0, bodies=[up])
    return t, sols, errs


def camera(ep, vt, pel, hits_v, extra=()):
    fps, N = ep.get('fps', 30), len(vt)
    keys = ep['camera']
    names = ['az', 'height', 'dist', 'fov', 'roll', 'follow', 'lift', 'side', 'fit']
    cur = dict(az=-90, height=.9, dist=4, fov=40, roll=0, follow=.5, lift=.95, side=0, fit=1)
    T, Y, seg = [], [], []
    for k in keys:
        cur.update({n: k[n] for n in names if n in k})
        T.append(k['t']); Y.append([cur[n] for n in names]); seg.append(bool(k.get('cut')))
    T, Y = np.array(T, float), np.array(Y, float)
    starts = [0] + [i for i, c in enumerate(seg) if c and i] + [len(T)]
    c = np.zeros((N, len(names)))
    seg_id = np.zeros(N, int)
    for j, (a, b) in enumerate(zip(starts, starts[1:])):
        m = (vt >= T[a] - 1e-6) if j else np.ones(N, bool)
        c[m] = M.pchip(T[a:b], Y[a:b], vt[m]); seg_id[m] = j
    c = {n: c[:, i] for i, n in enumerate(names)}
    a, b = pel
    mid = a * (1 - c['follow'][:, None]) + b * c['follow'][:, None]
    for j in range(len(starts) - 1):
        m = seg_id == j
        mid[m] = M.smooth(mid[m], ep.get('camera_lag', .16) * fps)
    rng = np.random.default_rng(ep.get('seed', 7))
    sh, zoom, flash = np.zeros((N, 3)), np.zeros(N), np.zeros(N)
    for h in hits_v:
        d = vt - h['v']
        on = d >= -1e-6
        env = np.where(on, np.exp(-np.maximum(d, 0) / .10), 0) * h['power']
        sh += env[:, None] * rng.normal(size=(N, 3)) * np.array([1.0, 1.1, .8])
        zoom += np.where(on, np.exp(-np.maximum(d, 0) / .16), 0) * h['power'] * .07
        flash += np.where(on, np.exp(-np.maximum(d, 0) / .045), 0) * h['power'] * ep.get('flash', .32)
    az, el = np.radians(c['az']), c['height']
    fwd = np.stack([-np.cos(az), -np.sin(az), 0 * az], -1)
    right = np.stack([-np.sin(az), np.cos(az), 0 * az], -1)     # phải của khung hình
    tgt = np.stack([mid[:, 0], mid[:, 1] * .5, c['lift']], -1) + right * c['side'][:, None]
    # fit = 1: tự lùi máy để cả hai người nằm trong khung dọc 9:16
    hw = np.tan(np.radians(c['fov']) / 2) * 9 / 16
    need = np.zeros(N)
    for p, mg in [(a, .40), (b, .40)] + [(e, .24) for e in extra]:
        q = p - tgt
        need = np.maximum(need, (np.abs(np.sum(q * right, -1)) + mg) / hw - np.sum(q * fwd, -1))
    need = M.smooth(np.maximum(need, c['dist']), .22 * fps)
    dist = c['dist'] * (1 - c['fit']) + need * c['fit']
    pos = tgt - fwd * dist[:, None]
    pos[:, 2] = el
    f = M.unit(tgt - pos)
    r = M.unit(np.cross(f, [0, 0, 1.0]))
    u = np.cross(r, f)
    R = np.stack([r, u, -f], -1)
    e = np.radians(sh * ep.get('shake', .9))
    w = np.stack([e[:, 1], e[:, 0], np.radians(c['roll']) + e[:, 2]], -1)
    return pos, M.mat_quat(R @ M.exp_so3(w)), c['fov'] * (1 - zoom), flash


def run(ep_path, rig_paths, out):
    ep = json.load(open(ep_path, encoding='utf-8'))
    rigs = {k: M.Rig(p) for k, p in rig_paths.items()}
    fps = ep.get('fps', 30)
    fs, other = choreograph(ep, rigs)
    t, sols, errs = solve_all(ep, rigs, fs, other)
    at, a2v, wins = time_map(ep)
    vt = np.arange(len(at)) / fps
    g = np.clip(at * GRID, 0, len(t) - 2)
    i0 = g.astype(int); w = g - i0
    data, qa, ev = {}, dict(hits=errs[-sum(h['strike'] for f in fs.values() for h in f.hits):] if errs else [],
                            warn=[]), []
    pel, pel_g, heads = [], [], []
    for k, f in fs.items():
        loc, q = M.to_basis(rigs[k], sols[k])
        L = loc[i0] * (1 - w)[:, None, None] + loc[i0 + 1] * w[:, None, None]
        Q = M.unit(q[i0] * (1 - w)[:, None, None] + q[i0 + 1] * w[:, None, None])
        data[k + '_loc'], data[k + '_quat'] = L.astype('f4'), Q.astype('f4')
        P = sols[k]['P']
        pel.append(P['pelvis'][i0]); pel_g.append(P['pelvis'])
        heads.append(P['head'][i0])
        fc = np.zeros(len(at), int)
        for ft, mood in f.faces:
            fc[at >= ft] = FACES.index(mood)
        data[k + '_face'] = fc
        # QA hình học
        q_ = sols[k]['qa']
        for s in 'LR':
            l = s.lower()
            pl = q_['air' + s] < .02
            bad = (q_['reach' + s] > .03) & pl
            if bad.any():
                qa['warn'].append(f"{k}: chân trụ {s} hụt {q_['reach'+s][bad].max():.2f} m quanh t={t[bad][0]:.2f}")
            m = P['foot_' + l] * .45 + P['ball_' + l] * .55              # giữa bàn chân = tâm xoay trụ
            v = np.linalg.norm(np.gradient(m[:, :2], 1 / GRID, axis=0), axis=-1)
            low = np.r_[0, (pl & (P['ball_' + l][:, 2] < .028) & (v > .25)).astype(int), 0]
            ed = np.flatnonzero(np.diff(low))
            for a0, b0 in zip(ed[::2], ed[1::2]):
                far = np.linalg.norm(m[min(b0, len(m) - 1), :2] - m[a0, :2])
                if far > .30:
                    qa['warn'].append(f"{k}: chân {s} lết {far:.2f} m trên sàn, t={t[a0]:.2f}-{t[min(b0, len(t) - 1)]:.2f}")
        for n in ('head', 'hand_l', 'hand_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'spine_03', 'pelvis'):
            z = P[n][:, 2]
            lim = {'head': .05, 'pelvis': .09, 'spine_03': .09}.get(n, .025)
            if z.min() < lim:
                qa['warn'].append(f"{k}: {n} lún sàn z={z.min():.2f} ở t={t[z.argmin()]:.2f}")
        for n in ('pelvis', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'):
            sp = np.linalg.norm(np.gradient(P[n], 1 / GRID, axis=0), axis=-1)
            lim = 9 if n in ('pelvis', 'head') else 26
            if sp.max() > lim:
                qa['warn'].append(f"{k}: {n} nhanh bất thường {sp.max():.0f} m/s ở t={t[sp.argmax()]:.2f}")
        for h in f.hits:
            ev.append(dict(v=float(a2v(h['t'])), type='whoosh', power=1.0 if h['kind'] != 'roundhouse' else .7,
                           kind=h['kind'], who=k))
            if h['strike']:
                ev.append(dict(v=float(a2v(h['t'])), type='hit', kind=h['kind'], target=h['target'], who=k,
                               power=h.get('power', 1.0)))
        for mt, typ, pw in f.marks:
            if mt < ep['end']:
                ev.append(dict(v=float(a2v(mt)), type=typ, power=pw, who=k))
    for f in fs.values():
        qa['warn'] += [f'{f.name}: {x}' for x in f.notes]
    sep = np.linalg.norm(pel_g[0][:, :2] - pel_g[1][:, :2], axis=-1)
    if sep.min() < .52:
        qa['warn'].append(f'hai thân chồng nhau: hông cách {sep.min():.2f} m ở t={t[sep.argmin()]:.2f}')
    if np.any((pel_g[1][:, 0] - pel_g[0][:, 0]) * np.sign(pel_g[1][0, 0] - pel_g[0][0, 0]) < .2):
        qa['warn'].append('hai võ sĩ đi xuyên qua nhau')
    pw = {round(m['at'], 3): m['power'] for m in ep['moves'] if 'power' in m}
    hits_v = []
    for e in ev:
        if e['type'] == 'hit':
            for a, p in pw.items():
                if abs(float(a2v(a)) - e['v']) < 1e-3:
                    e['power'] = p
            hits_v.append(e)
    for a, b, s in wins:
        ev.append(dict(v=a, type='slowmo', len=b - a, power=1.0))
    pos, cq, fov, flash = camera(ep, vt, pel, hits_v, heads)
    for i in range(1, len(cq)):
        if cq[i] @ cq[i - 1] < 0:
            cq[i] = -cq[i]
    for h in qa['hits']:
        h['v'] = float(a2v(h['t']))
        if h['err'] > .05:
            qa['warn'].append(f"{h['who']}: đòn {h['kind']} t={h['t']} lệch đích {h['err']*100:.0f} cm")
    data.update(cam_pos=pos, cam_quat=cq, cam_fov=fov, flash=flash, action_t=at)
    np.savez_compressed(out, names=np.array(list(fs)), **data)
    ev.sort(key=lambda e: e['v'])
    info = dict(frames=len(at), fps=fps, seconds=len(at) / fps, events=ev, qa=qa, slowmo=wins)
    json.dump(info, open(str(out).replace('.npz', '.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    return info
