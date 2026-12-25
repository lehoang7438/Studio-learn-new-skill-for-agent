"""Bộ giải chuyển động: kênh keyframe -> tư thế xương (numpy thuần, chạy được ngoài Blender).

Quy ước
  * Hệ của võ sĩ (root): +x hướng về đối thủ, +y bên trái, +z lên trên. Đơn vị mét, độ, giây.
  * Đòn thế được viết cho thế "chân trái trước". Khi lead = 'R' thì toàn bộ được lật gương.
  * f = tay/chân TRƯỚC, b = tay/chân SAU. Lớp Fighter tự đổi sang L/R theo lead hiện tại.
  * Mọi kênh lưu ở hệ thế giới nên bàn chân đang trụ đứng yên tuyệt đối khi thân xoay.
"""
import json
import numpy as np

EPS = 1e-9
D2R = np.pi / 180


# ---------- toán ----------
def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), EPS)


def mv(R, v):
    return np.einsum('...ij,...j->...i', R, np.broadcast_to(v, R.shape[:-1]))


def exp_so3(w):
    w = np.asarray(w, float)
    th = np.linalg.norm(w, axis=-1)[..., None, None]
    k = w / np.maximum(np.linalg.norm(w, axis=-1, keepdims=True), EPS)
    K = np.zeros(w.shape[:-1] + (3, 3))
    K[..., 0, 1], K[..., 0, 2], K[..., 1, 2] = -k[..., 2], k[..., 1], -k[..., 0]
    K[..., 1, 0], K[..., 2, 0], K[..., 2, 1] = k[..., 2], -k[..., 1], k[..., 0]
    return np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * (K @ K)


def mat_quat(R):
    """(...,3,3) -> (...,4) wxyz, ổn định ở mọi góc."""
    m = np.asarray(R)
    t = np.stack([1 + m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2],
                  1 + m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2],
                  1 - m[..., 0, 0] + m[..., 1, 1] - m[..., 2, 2],
                  1 - m[..., 0, 0] - m[..., 1, 1] + m[..., 2, 2]], -1)
    a, b, c = m[..., 2, 1] - m[..., 1, 2], m[..., 0, 2] - m[..., 2, 0], m[..., 1, 0] - m[..., 0, 1]
    d, e, f = m[..., 0, 1] + m[..., 1, 0], m[..., 0, 2] + m[..., 2, 0], m[..., 1, 2] + m[..., 2, 1]
    q = np.stack([np.stack([t[..., 0], a, b, c], -1), np.stack([a, t[..., 1], d, e], -1),
                  np.stack([b, d, t[..., 2], f], -1), np.stack([c, e, f, t[..., 3]], -1)], -2)
    i = np.argmax(t, -1)
    return unit(np.take_along_axis(q, i[..., None, None], -2)[..., 0, :])


def quat_mat(q):
    w, x, y, z = np.moveaxis(unit(q), -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], -1),
                     np.stack([2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], -1),
                     np.stack([2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1)], -2)


def slerp(A, B, t):
    qa, qb = mat_quat(A), mat_quat(B)
    d = np.sum(qa * qb, -1, keepdims=True)
    qb = np.where(d < 0, -qb, qb)
    d = np.clip(np.abs(d), 0, 1)
    t = np.broadcast_to(np.asarray(t, float), d.shape[:-1])[..., None]
    th = np.arccos(d)
    s = np.sin(th)
    lin = s < 1e-5
    wa = np.where(lin, 1 - t, np.sin((1 - t) * th) / np.maximum(s, EPS))
    wb = np.where(lin, t, np.sin(t * th) / np.maximum(s, EPS))
    return quat_mat(wa * qa + wb * qb)


def Rz(deg):
    w = np.zeros(np.shape(deg) + (3,)); w[..., 2] = np.asarray(deg) * D2R
    return exp_so3(w)


def Ry(deg):
    w = np.zeros(np.shape(deg) + (3,)); w[..., 1] = np.asarray(deg) * D2R
    return exp_so3(w)


def tilt(lean):
    """Nghiêng thân về hướng (lx, ly) độ, trong hệ thế giới."""
    lean = np.asarray(lean, float)
    return exp_so3(np.stack([-lean[..., 1], lean[..., 0], np.zeros(lean.shape[:-1])], -1) * D2R)


def frame(u, k):
    """Khung trực chuẩn: trục 1 = u, trục 2 = k đã trực giao hoá."""
    u = unit(u)
    k = unit(k - np.sum(k * u, -1, keepdims=True) * u)
    return np.stack([u, k, np.cross(u, k)], -1)


def pchip(tk, yk, t):
    """Nội suy đơn điệu: hai key bằng nhau = đứng yên, không vọt lố."""
    tk, yk, t = np.asarray(tk, float), np.asarray(yk, float), np.asarray(t, float)
    if len(tk) == 1:
        return np.repeat(yk[:1], len(t), 0)
    h = np.diff(tk)[:, None]
    dl = np.diff(yk, axis=0) / h
    m = np.zeros_like(yk)
    if len(tk) > 2:
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        same = dl[:-1] * dl[1:] > 0
        with np.errstate(divide='ignore', invalid='ignore'):
            hm = (w1 + w2) / (w1 / dl[:-1] + w2 / dl[1:])
        m[1:-1] = np.where(same, hm, 0)
    t = np.clip(t, tk[0], tk[-1])
    i = np.clip(np.searchsorted(tk, t, 'right') - 1, 0, len(tk) - 2)
    hh = h[i]
    s = (t - tk[i])[:, None] / hh
    return ((1 + 2 * s) * (1 - s) ** 2 * yk[i] + s * (1 - s) ** 2 * hh * m[i]
            + s * s * (3 - 2 * s) * yk[i + 1] + s * s * (s - 1) * hh * m[i + 1])


def smooth(x, sigma):
    if sigma <= 0:
        return x
    r = int(np.ceil(sigma * 3))
    k = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    p = np.pad(x, [(r, r)] + [(0, 0)] * (x.ndim - 1), mode='edge')
    return np.stack([np.convolve(p.reshape(len(p), -1)[:, j], k, 'valid')
                     for j in range(p.reshape(len(p), -1).shape[1])], -1).reshape(x.shape)


# ---------- kênh ----------
DIMS = {'pel': 3, 'yaw': 1, 'lean': 2, 'clean': 2, 'twist': 1, 'hlean': 2, 'look': 1, 'bounce': 1}
for _s in 'LR':
    DIMS.update({f'ft{_s}': 3, f'fyaw{_s}': 1, f'heel{_s}': 1, f'air{_s}': 1, f'point{_s}': 1, f'knee{_s}': 3,
                 f'hd{_s}': 3, f'elb{_s}': 3, f'fist{_s}': 1})


class Fighter:
    """Ghi keyframe. key(t, ...) nhận giá trị trong hệ root hiện tại."""

    def __init__(self, name, x, facing, lead='L', style=None):
        self.name, self.lead, self.style = name, lead, style or {}
        self.root = np.array([x, 0.0]); self.facing = float(facing)
        self.turn = {'yaw': 0, 'L': 0, 'R': 0}
        self.ch = {k: ([], []) for k in DIMS}
        self.hits, self.marks, self.faces = [], [], [(0.0, 'focus')]
        self.notes = []

    # hệ toạ độ
    @property
    def m(self):
        return 1.0 if self.lead == 'L' else -1.0

    def side(self, fb):
        return self.lead if fb == 'f' else ('R' if self.lead == 'L' else 'L')

    def _rot2(self, v):
        c, s = np.cos(self.facing * D2R), np.sin(self.facing * D2R)
        x, y = v[0], v[1] * self.m
        return np.array([c * x - s * y, s * x + c * y])

    def _set(self, name, t, val):
        ts, vs = self.ch[name]
        val = np.atleast_1d(np.asarray(val, float))
        i = int(np.searchsorted(ts, t - 1e-4))
        if i < len(ts) and abs(ts[i] - t) < 1e-4:
            vs[i] = val
        else:
            ts.insert(i, t); vs.insert(i, val)

    def key(self, t, **kw):
        for k, v in kw.items():
            if k == 'pel':
                p = self._rot2(v) + self.root
                self._set('pel', t, [p[0], p[1], v[2]])
            elif k in ('lean', 'clean', 'hlean'):
                self._set(k, t, self._rot2(v))
            elif k == 'yaw':
                self._set('yaw', t, self.facing + self.m * v + 360 * self.turn['yaw'])
            elif k == 'twist':
                self._set('twist', t, self.m * v)
            elif k in ('look', 'bounce'):
                self._set(k, t, v)
            else:
                fb, c = k[0], k[1:]
                s = self.side(fb)
                if c == 'ft':
                    p = self._rot2(v) + self.root
                    self._set('ft' + s, t, [p[0], p[1], v[2]])
                elif c == 'knee':
                    d = self._rot2(v)
                    self._set('knee' + s, t, unit([d[0], d[1], v[2]]))
                elif c == 'fyaw':
                    self._set('fyaw' + s, t, self.facing + self.m * v + 360 * self.turn[s])
                elif c in ('hd', 'elb'):
                    self._set(c + s, t, [v[0], v[1] * self.m, v[2]])
                elif c in ('heel', 'air', 'point', 'fist'):
                    self._set(c + s, t, v)
                else:
                    raise KeyError(k)

    def value(self, name, t):
        ts, vs = self.ch[name]
        return pchip(ts, np.array(vs), [t])[0]

    def hold(self, t, *names):
        """Chốt giá trị hiện tại thành key ở t (điểm xuất phát của đòn mới)."""
        for n in names or DIMS:
            if self.ch[n][0]:
                self._set(n, t, self.value(n, t))

    def plant(self, t, fb, x, y, yaw, heel=0, z=0.0):
        """Bàn chân đặt trên sàn, gối hướng theo mũi chân."""
        a = yaw * D2R
        self.key(t, **{fb + 'ft': (x, y, z), fb + 'fyaw': yaw, fb + 'heel': heel, fb + 'air': 0, fb + 'point': 0,
                       fb + 'knee': (np.cos(a), np.sin(a), .05)})

    def fly(self, t, fb, p, knee, point=1.0):
        """Bàn chân trên không; p là vị trí CỔ CHÂN."""
        self.key(t, **{fb + 'ft': p, fb + 'knee': knee, fb + 'air': 1, fb + 'point': point})

    def begin(self, t):
        """Gọi trước mỗi đòn: chốt tư thế, xoá key cũ nằm sau t, đặt lại gốc root và số vòng yaw."""
        for n, (ts, vs) in self.ch.items():
            if ts:
                v = self.value(n, t)
                i = int(np.searchsorted(ts, t - 1e-4))
                del ts[i:], vs[i:]
                ts.append(t); vs.append(v)
        self.rebase(t)
        for n, want in (('yaw', -50), ('L', -22 if self.lead == 'L' else -72), ('R', -22 if self.lead == 'R' else -72)):
            v = self.value('yaw' if n == 'yaw' else 'fyaw' + n, t)[0]
            self.turn[n] = int(round((v - (self.facing + self.m * want)) / 360))

    def local(self, p):
        d = np.asarray(p[:2]) - self.root
        c, s = np.cos(self.facing * D2R), np.sin(self.facing * D2R)
        return np.array([c * d[0] + s * d[1], (-s * d[0] + c * d[1]) * self.m])

    def rebase(self, t, flip=False, turn=0.0):
        """Dời gốc root về giữa hai bàn chân ở thời điểm t; flip = đổi chân trước."""
        mid = (self.value('ftL', t)[:2] + self.value('ftR', t)[:2]) / 2
        self.root = np.array([mid[0], mid[1] * .3])
        self.facing += self.m * turn
        if flip:
            self.lead = 'R' if self.lead == 'L' else 'L'


# ---------- xương ----------
C = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.0]])   # rig MPFB (nhìn về -Y) -> hệ võ sĩ (nhìn về +x)


class Rig:
    def __init__(self, path):
        d = json.load(open(path, encoding='utf-8'))
        self.names = [b['name'] for b in d['bones']]
        self.idx = {n: i for i, n in enumerate(self.names)}
        self.parent = [self.idx.get(b['parent'], -1) for b in d['bones']]
        self.rest = np.array([b['matrix'] for b in d['bones']])
        self.h = {b['name']: C @ np.array(b['head']) for b in d['bones']}
        self.t = {b['name']: C @ np.array(b['tail']) for b in d['bones']}
        self.foot_len = float(self.h['ball_l'][0] - self.h['foot_l'][0])
        self.leg = float(np.linalg.norm(self.h['calf_l'] - self.h['thigh_l'])
                         + np.linalg.norm(self.h['foot_l'] - self.h['calf_l']))
        self.pel_h = float(self.h['pelvis'][2])
        self.chest0 = (self.h['upperarm_l'] + self.h['upperarm_r']) / 2


def two_bone(a, target, l1, l2, pole):
    d = target - a
    dist = np.linalg.norm(d, axis=-1, keepdims=True)
    u = d / np.maximum(dist, EPS)
    dc = np.clip(dist, abs(l1 - l2) * 1.05, (l1 + l2) * .9995)
    k = unit(pole - np.sum(pole * u, -1, keepdims=True) * u)
    ca = np.clip((l1 ** 2 + dc ** 2 - l2 ** 2) / (2 * l1 * dc), -1, 1)
    mid = a + u * l1 * ca + k * l1 * np.sqrt(1 - ca ** 2)
    end = a + u * dc
    return mid, end, k, (dist - dc)[..., 0]


def sample(f, t):
    return {k: pchip(ts, np.array(vs), t) for k, (ts, vs) in f.ch.items()}


def solve(rig, f, t, opp_head=None, offs=None, head_sigma=0.0):
    """Trả về dict: R (N,3,3) và pos (N,3) thế giới cho từng xương + các chỉ số QA."""
    N = len(t)
    c = sample(f, t)
    if offs is not None:
        for k, v in offs.items():
            c[k] = c[k] + v
    ph = np.asarray(t) * 2 * np.pi * f.style.get('bounce_hz', 1.9) + f.style.get('phase', 0)
    pel = c['pel'].copy()
    b = c['bounce'][:, 0]
    pel[:, 2] += b * (.022 * np.sin(ph) - .012)
    lift = np.maximum(0, np.sin(ph)) * b * 9
    R, P, qa = {}, {}, {}
    yaw = c['yaw'][:, 0]
    Rp = tilt(c['lean']) @ Rz(yaw)
    Rc = tilt(c['clean']) @ Rz(yaw + c['twist'][:, 0])

    # bàn chân: điểm cổ chân + hướng
    ank, Rfp, bz = {}, {}, {}
    for s, l in (('L', 'l'), ('R', 'r')):
        a0, b0 = rig.h['foot_' + l], rig.h['ball_' + l]
        Y = Rz(c['fyaw' + s][:, 0])
        heel = np.maximum(c['heel' + s][:, 0] + lift * (1 - c['air' + s][:, 0]), 0)
        Rf = Y @ Ry(heel)
        base = np.array([a0[0], a0[1], 0])
        mid = np.array([(b0[0] - a0[0]) * .55, 0, 0])
        ball = c['ft' + s] + Rz(f.facing) @ mid + mv(Y, b0 - base - mid)     # xoay quanh giữa bàn chân
        planted = ball + mv(Rf, a0 - b0)
        air = c['air' + s]
        ank[s] = planted * (1 - air) + c['ft' + s] * air
        Rfp[s] = (Rf, Y, air[:, 0])

    # chân trụ với không tới -> hạ/dời hông, không kéo trượt bàn chân
    fix = np.zeros((N, 3))
    for _ in range(4):
        for s, l in (('L', 'l'), ('R', 'r')):
            hip = pel + fix + mv(Rp, rig.h['thigh_' + l] - rig.h['pelvis'])
            d = ank[s] - hip
            dist = np.linalg.norm(d, axis=-1, keepdims=True)
            ex = np.maximum(dist - rig.leg * .992, 0) * (1 - np.clip(c['air' + s] * 2.5, 0, 1))
            fix += d / dist * ex
    fix = smooth(fix, 1.2)
    pel = pel + fix
    qa['pel_fix'] = np.linalg.norm(fix, axis=-1)

    def put(n, rot, pos):
        R[n], P[n] = rot, pos

    put('pelvis', Rp, pel)
    prev = 'pelvis'
    for n, w in (('spine_01', .3), ('spine_02', .65), ('spine_03', 1.0)):
        put(n, slerp(Rp, Rc, w), P[prev] + mv(R[prev], rig.h[n] - rig.h[prev]))
        prev = n
    neck = P['spine_03'] + mv(Rc, rig.h['neck_01'] - rig.h['spine_03'])
    # đầu nhìn đối thủ, giới hạn góc cổ, làm mượt để không giật khi thân quay qua lưng
    up = unit(np.array([0, 0, 1.0]) * .55 + Rc[..., 2] * .45)
    if opp_head is not None:
        look = frame(opp_head - neck, up)
        Rl = np.stack([look[..., 0], -look[..., 2], look[..., 1]], -1)
        Rl[..., 1] = np.cross(Rl[..., 2], Rl[..., 0])
        rel = np.swapaxes(Rc, -1, -2) @ Rl
        ang = np.arccos(np.clip((np.trace(rel, axis1=-2, axis2=-1) - 1) / 2, -1, 1)) / D2R
        w = np.minimum(1, 62 / np.maximum(ang, 1)) * np.clip((178 - ang) / 45, 0, 1)
        Rh = slerp(Rc, Rl, w * c['look'][:, 0])
    else:
        Rh = Rc
    if head_sigma > 0:
        q = mat_quat(Rh)
        for i in range(1, N):
            if q[i] @ q[i - 1] < 0:
                q[i] = -q[i]
        Rh = quat_mat(smooth(q, head_sigma))
    Rh = tilt(c['hlean']) @ Rh
    put('neck_01', slerp(Rc, Rh, .45), neck)
    put('head', Rh, neck + mv(R['neck_01'], rig.h['head'] - rig.h['neck_01']))

    # tay
    chest0 = P['spine_03'] + mv(Rc, rig.chest0 - rig.h['spine_03'])
    for s, l in (('L', 'l'), ('R', 'r')):
        sg = 1 if s == 'L' else -1
        raise_ = np.clip(c['hd' + s][:, 2] / .45, 0, 1) * 24
        w = np.zeros((N, 3)); w[:, 0] = sg * raise_ * D2R
        Rcl = Rc @ exp_so3(w)
        put('clavicle_' + l, Rcl, P['spine_03'] + mv(Rc, rig.h['clavicle_' + l] - rig.h['spine_03']))
        sh = P['clavicle_' + l] + mv(Rcl, rig.h['upperarm_' + l] - rig.h['clavicle_' + l])
        a0, e0, w0 = (rig.h[n + l] for n in ('upperarm_', 'lowerarm_', 'hand_'))
        l1, l2 = np.linalg.norm(e0 - a0), np.linalg.norm(w0 - e0)
        mid, end, k, _ = two_bone(sh, chest0 + mv(Rc, c['hd' + s]), l1, l2, mv(Rc, c['elb' + s]))
        u0 = unit(w0 - a0)
        k0 = unit((e0 - a0) - np.dot(e0 - a0, u0) * u0)
        put('upperarm_' + l, frame(mid - sh, k) @ frame(e0 - a0, k0).T, sh)
        put('lowerarm_' + l, frame(end - mid, k) @ frame(w0 - e0, k0).T, mid)
        put('hand_' + l, R['lowerarm_' + l], end)
        # ngón tay: gập quanh trục khớp của lòng bàn tay
        palm = np.cross(rig.h['index_01_' + l] - w0, rig.h['pinky_01_' + l] - w0) * sg
        curl = c['fist' + s][:, 0]
        for g in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            par, Rprev = 'hand_' + l, R['hand_' + l]
            for j in (1, 2, 3):
                n = f'{g}_0{j}_{l}'
                d0 = unit(rig.t[n] - rig.h[n])
                ax = unit(np.cross(d0, palm)) if g != 'thumb' else unit(np.cross(d0, rig.h['pinky_01_' + l] - rig.h[n]))
                deg = (12 + 76 * curl) if g != 'thumb' else (6 + 38 * curl)
                Rn = Rprev @ exp_so3(-ax[None] * (deg * D2R)[:, None] * -1)
                put(n, Rn, P[par] + mv(R[par], rig.h[n] - rig.h[par]))
                par, Rprev = n, Rn

    # chân
    for s, l in (('L', 'l'), ('R', 'r')):
        h0, k0, a0, b0 = (rig.h[n + l] for n in ('thigh_', 'calf_', 'foot_', 'ball_'))
        hip = pel + mv(Rp, h0 - rig.h['pelvis'])
        mid, end, k, ex = two_bone(hip, ank[s], np.linalg.norm(k0 - h0), np.linalg.norm(a0 - k0), c['knee' + s])
        kn = np.array([1.0, 0, 0])
        put('thigh_' + l, frame(mid - hip, k) @ frame(k0 - h0, kn).T, hip)
        put('calf_' + l, frame(end - mid, k) @ frame(a0 - k0, kn).T, mid)
        Rf, Y, air = Rfp[s]
        Ra = R['calf_' + l] @ Ry(c['point' + s][:, 0] * 48)
        put('foot_' + l, slerp(Rf, Ra, air), end)
        put('ball_' + l, slerp(Y, Ra, air), end + mv(R['foot_' + l], b0 - a0))
        qa['reach' + s] = np.maximum(ex, 0)
        qa['air' + s] = air
    qa['joints'] = P
    return dict(R=R, P=P, qa=qa, ch=c)


# ---------- dây đai, đuôi tóc ----------
def spring_chain(rig, sol, t, bones, parent, stiff=26., damp=3.2, g=9.8, bodies=()):
    """Con lắc Verlet nhiều đốt theo thời gian hành động; đẩy ra khỏi viên nang `bodies` (a, b, r)."""
    N = len(t)
    pts0 = [rig.h[b] for b in bones] + [rig.t[bones[-1]]]
    m = len(pts0)
    L = [float(np.linalg.norm(pts0[i + 1] - pts0[i])) for i in range(m - 1)]
    tgt = np.stack([P_at(rig, sol, parent, p) for p in pts0], 1).tolist()
    cap = [(a.tolist(), (b - a).tolist(), np.maximum(np.sum((b - a) ** 2, -1), EPS).tolist(), r) for a, b, r in bodies]
    x = [list(p) for p in tgt[0]]
    v = [[0.0] * 3 for _ in x]
    out = [[list(p) for p in x]]
    for i in range(1, N):
        h = float(t[i] - t[i - 1])
        goal = tgt[i]
        old = [list(p) for p in x]
        x[0] = list(goal[0])
        for k in range(1, m):
            for c in range(3):
                v[k][c] += (stiff * (goal[k][c] - x[k][c]) - damp * v[k][c] - (g if c == 2 else 0)) * h
                x[k][c] += v[k][c] * h
        for _ in range(3):
            for a, ab, l2, r in cap:
                (ax, ay, az), (ux, uy, uz) = a[i], ab[i]
                for k in range(1, m):
                    p = x[k]
                    dx, dy, dz = p[0] - ax, p[1] - ay, p[2] - az
                    q = min(1.0, max(0.0, (dx * ux + dy * uy + dz * uz) / l2[i]))
                    dx -= q * ux; dy -= q * uy; dz -= q * uz
                    d = (dx * dx + dy * dy + dz * dz) ** .5
                    if 1e-9 < d < r:
                        f = (r - d) / d
                        p[0] += dx * f; p[1] += dy * f; p[2] += dz * f
            for k in range(m - 1):
                a, b = x[k], x[k + 1]
                dx, dy, dz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
                f = L[k] / max((dx * dx + dy * dy + dz * dz) ** .5, 1e-9)
                x[k + 1] = [a[0] + dx * f, a[1] + dy * f, a[2] + dz * f]
        for k in range(m):
            v[k] = [min(14., max(-14., (x[k][c] - old[k][c]) / h)) for c in range(3)]
        out.append([list(p) for p in x])
    out = np.array(out)
    R, P = sol['R'], sol['P']
    for k, bn in enumerate(bones):
        d0 = pts0[k + 1] - pts0[k]
        side = np.array([0, 1.0, 0])
        R[bn] = frame(out[:, k + 1] - out[:, k], mv(R[parent], side)) @ frame(d0, side).T
        P[bn] = out[:, k]
    return out


def P_at(rig, sol, bone, p_rest):
    return sol['P'][bone] + mv(sol['R'][bone], p_rest - rig.h[bone])


# ---------- xuất basis cho Blender ----------
def to_basis(rig, sol):
    N = len(next(iter(sol['P'].values())))
    M = np.zeros((N, len(rig.names), 4, 4))
    for i, n in enumerate(rig.names):
        M[:, i] = rig.rest[i]
        if n in sol['R']:
            M[:, i, :3, :3] = sol['R'][n] @ (C @ rig.rest[i][:3, :3])
            M[:, i, :3, 3] = sol['P'][n]
    B = np.zeros_like(M)
    for i in range(len(rig.names)):
        p = rig.parent[i]
        base = rig.rest[i][None] if p < 0 else M[:, p] @ (np.linalg.inv(rig.rest[p]) @ rig.rest[i])
        B[:, i] = np.linalg.inv(base) @ M[:, i]
    q = mat_quat(B[..., :3, :3])
    for i in range(1, N):
        q[i] = np.where(np.sum(q[i] * q[i - 1], -1, keepdims=True) < 0, -q[i], q[i])
    return B[..., :3, 3], q
