"""Thư viện đòn. Mọi đòn viết cho thế chân trái trước, đối thủ ở +x, cách D mét.

`at` luôn là KHOẢNH KHẮC CHẠM (giây hành động), không phải lúc bắt đầu lấy đà.
Dấu yaw: âm = xoay theo chiều kim đồng hồ nhìn từ trên (qua vai phải khi chân trái trước).
Mỗi hàm trả về thời điểm võ sĩ rảnh để ra đòn tiếp theo.
"""
import numpy as np

MOVES = {}
HEIGHT = {'low': .62, 'mid': 1.08, 'chest': 1.22, 'head': 1.50}


def move(fn):
    MOVES[fn.__name__] = fn
    return fn


def dirv(deg, up=0.0):
    a = np.radians(deg)
    return (np.cos(a), np.sin(a), up)


def hip_x(xc, h, hip_z=.93, leg=.79):
    """x của hông để chân duỗi gần hết tới (xc, h)."""
    return xc - np.sqrt(max(leg ** 2 - (h - hip_z) ** 2, .15))


def hands(f, t, mode='guard', **kw):
    low = f.style.get('low_guard', 0)
    G = {
        'guard': dict(fhd=(.31, .10, -.14 - .16 * low), bhd=(.24, -.08, -.10 - .22 * low),
                      felb=(-.4, .7, -1), belb=(-.4, -.7, -1), ffist=1, bfist=1),
        'swing': dict(fhd=(.10, .40, -.22), bhd=(.02, -.42, -.26), felb=(-1, .4, -.4), belb=(-1, -.4, -.4),
                      ffist=.7, bfist=.7),
        'tuck': dict(fhd=(.22, .06, -.20), bhd=(.20, -.05, -.20), felb=(-.6, .8, -.8), belb=(-.6, -.8, -.8),
                     ffist=1, bfist=1),
        'throw': dict(fhd=(.42, .26, .06), bhd=(.40, -.24, .0), felb=(-.2, .8, -.8), belb=(-.2, -.8, -.8),
                      ffist=.05, bfist=.05),
        'flail': dict(fhd=(.16, .42, .10), bhd=(.04, -.46, .02), felb=(-.6, .5, -.8), belb=(-.6, -.5, -.8),
                      ffist=.1, bfist=.1),
        'belly': dict(fhd=(.20, .02, -.42), bhd=(.21, -.04, -.36), felb=(-.6, 1, -.3), belb=(-.6, -1, -.3),
                      ffist=.4, bfist=.4),
        'down': dict(fhd=(.05, .28, -.40), bhd=(.05, -.28, -.40), felb=(-1, .4, 0), belb=(-1, -.4, 0),
                     ffist=.35, bfist=.35),
    }[mode]
    f.key(t, **{**G, **kw})


# ---------- thế đứng, di chuyển ----------
@move
def guard(f, at, bounce=1.0, **_):
    """Thế thủ, nhún nhẹ."""
    f.key(at, pel=(-.01, 0, .800), yaw=-50, lean=(4, 0), clean=(10, 0), twist=10, hlean=(0, 0), look=1,
          bounce=bounce)
    f.plant(at, 'f', .29, .05, -22, 6)
    f.plant(at, 'b', -.31, -.08, -72, 16)
    hands(f, at)
    return at


def _settle(f, at, flip=False, bounce=1.0, d=.16):
    f.rebase(at, flip)
    f.hold(at, 'ftL', 'ftR')
    _yaw_guard(f, at + d, bounce)
    return at + d


def _yaw_guard(f, t, bounce=1.0):
    """Thế thủ tại chỗ, chọn vòng yaw gần nhất với giá trị hiện tại."""
    for n in ('yaw', 'fyawL', 'fyawR'):
        ts, vs = f.ch[n]
        want = f.facing + f.m * (-50 if n == 'yaw' else (-22 if n[-1] == f.lead else -72))
        k = round((vs[-1][0] - want) / 360)
        f._set(n, t, want + 360 * k)
    f.key(t, pel=(-.01, 0, .800), lean=(4, 0), clean=(10, 0), twist=10, hlean=(0, 0), look=1, bounce=bounce)
    for fb, x, y, h, a in (('f', .29, .05, 6, -22), ('b', -.31, -.08, 16, -72)):
        ts, vs = f.ch['ft' + f.side(fb)]
        now = f.local(vs[-1])
        if np.hypot(now[0] - x, now[1] - y) > .05 and vs[-1][2] < .02 and t - ts[-1] > .08:
            f.key(ts[-1] + (t - ts[-1]) * .5, **{fb + 'ft': ((now[0] + x) / 2, (now[1] + y) / 2, .035)})
        f.key(t, **{fb + 'ft': (x, y, 0), fb + 'heel': h, fb + 'air': 0, fb + 'point': 0, fb + 'knee': dirv(a, .05)})
    hands(f, t)


@move
def step(f, at, dist=.3, dur=.32, hop=.05, **_):
    """Lướt tới (dist>0) hoặc lùi (dist<0), cả hai chân gần như cùng lúc. `at` = lúc tiếp đất."""
    t0 = at - dur
    f.hold(t0)
    a, b = ('f', 'b') if dist > 0 else ('b', 'f')
    x = {'f': .29, 'b': -.31}
    y = {'f': .05, 'b': -.08}
    f.key(t0 + dur * .3, pel=(dist * .18, 0, .775), bounce=0)
    f.key(t0 + dur * .65, **{a + 'ft': (x[a] + dist * .9, y[a], hop), b + 'ft': (x[b] + dist * .35, y[b], hop * .7)},
          pel=(dist * .7, 0, .82))
    f.key(at, **{a + 'ft': (x[a] + dist, y[a], 0), b + 'ft': (x[b] + dist, y[b], 0)}, pel=(dist - .01, 0, .775))
    f.marks.append((at, 'step', .5))
    f.rebase(at)
    f.key(at + .14, pel=(-.01, 0, .80), bounce=1)
    return at + .02


# ---------- đòn chân ----------
def _hit(f, at, target, foot, kind, strike):
    f.hits.append(dict(t=at, target=target, side=f.side(foot), support=f.side('b' if foot == 'f' else 'f'),
                       kind=kind, strike=strike))


@move
def roundhouse(f, at, D=1.3, height='mid', leg='back', hit=False, land='front', zone=None, **_):
    """Đá vòng cầu. leg='back': chân sau, xong đổi chân trước. leg='front': chân trước, giữ thế."""
    h = HEIGHT.get(height, height)
    zone = zone or height
    xc = D - .10 if hit else min(D - .16, 1.20)
    hx = hip_x(xc - .03, h)
    if leg == 'back':
        f.hold(at - .40)
        s = max(.22, hx - .05)
        f.key(at - .27, pel=(.04, 0, .765), yaw=-58, lean=(6, 0), clean=(12, 0), twist=2, bounce=0)
        f.plant(at - .27, 'f', .29, .05, -10, 4)
        f.key(at - .27, bheel=38)
        f.key(at - .15, pel=(s * .55, 0, .86), yaw=8, lean=(-4, 0), clean=(-2, 0), twist=16)
        f.plant(at - .15, 'f', max(.29, s - .02), .04, 50, 14)
        f.fly(at - .15, 'b', (s * .55 + .02, -.30, .55), (1, -.25, .55))
        f.key(at - .06, pel=(s * .9, 0, .90), yaw=48, lean=(-18, 0), clean=(-20, 0))
        f.fly(at - .06, 'b', (s + .28, -.42, h - .18), (1, .1, .5))
        f.key(at, pel=(s, 0, .91), yaw=78, lean=(-30, 0), clean=(-34, 0), twist=-14)
        f.plant(at, 'f', max(.29, s - .02), .04, 118, 16)
        f.fly(at, 'b', (xc - .03, 0, h), (.15, .8, .45))
        hands(f, at, 'swing', fhd=(.24, .10, -.12), felb=(-.4, .7, -1))
        f.key(at + .06, yaw=94)
        f.fly(at + .06, 'b', (xc - .10 + (.05 if hit else 0), .10 if hit else .34, h - (.0 if hit else .04)), (.1, .9, .4))
        f.key(at + .19, pel=(s + .05, 0, .87), yaw=70, lean=(-6, 0), clean=(-2, 0), twist=0)
        f.fly(at + .19, 'b', (s + .28, .02, .50), (1, .15, .45), .6)
        if land == 'back':                                  # rút chân về sau, giữ nguyên thế
            f.fly(at + .27, 'b', (s - .12, -.12, .30), (1, -.6, .2), .4)
            f.plant(at + .40, 'b', s - .52, -.08, -72, 16)
            f.plant(at + .30, 'f', max(.29, s - .02), .04, 20, 12)
            f.plant(at + .40, 'f', max(.10, s - .02), .05, -22, 6)
            f.key(at + .40, pel=(s - .26, 0, .79), yaw=-46, lean=(4, 0), clean=(12, 0))
            hands(f, at + .34, 'tuck')
            f.marks += [(at + .40, 'step', .7)]
            _hit(f, at, zone, 'b', 'roundhouse', hit)
            return _settle(f, at + .40)
        f.plant(at + .34, 'b', s + .44, .02, 26, 6)
        f.plant(at + .34, 'f', max(.29, s - .02), .04, 74, 14)
        f.key(at + .34, pel=(s + .18, 0, .79), yaw=52, lean=(5, 0), clean=(12, 0))
        hands(f, at + .30, 'tuck')
        f.marks += [(at + .34, 'step', .7)]
        _hit(f, at, zone, 'b', 'roundhouse', hit)
        return _settle(f, at + .34, flip=True)
    f.hold(at - .32)
    s = max(.08, hx - .04)
    f.key(at - .22, pel=(-.06, 0, .775), yaw=-56, bounce=0)
    f.hold(at - .24, 'ft' + f.side('b'))
    f.key(at - .17, bft=((s * .85 - .41) / 2, -.06, .055))
    f.key(at - .12, pel=(s * .6, 0, .87), yaw=-78, lean=(-12, 0), clean=(-14, 0), twist=6)
    f.fly(at - .12, 'f', (s * .6 + .28, .16, .58), (1, .25, .6))
    f.plant(at - .11, 'b', s * .85 - .10, -.03, -118, 18)
    f.key(at, pel=(s, 0, .89), yaw=-98, lean=(-32, 0), clean=(-38, 0), twist=12)
    f.fly(at, 'f', (xc - .03, 0, h), (.1, -.8, .5))
    f.plant(at, 'b', s - .06, -.02, -150, 14)
    hands(f, at, 'swing', bhd=(.24, -.08, -.10), belb=(-.4, -.7, -1), fhd=(.0, .36, -.34))
    f.fly(at + .05, 'f', (xc - .08, -.14, h - .03), (.1, -.9, .4))
    f.key(at + .15, pel=(s - .02, 0, .86), yaw=-84, lean=(-12, 0), clean=(-10, 0))
    f.fly(at + .15, 'f', (s + .30, .04, .52), (1, .0, .5), .6)
    r = s * .45
    f.key(at + .22, bft=(s - .14, -.05, .05))
    f.plant(at + .31, 'f', r + .29, .05, -26, 8)
    f.plant(at + .29, 'b', r - .28, -.07, -80, 14)
    f.key(at + .29, pel=(r, 0, .785), yaw=-54, lean=(5, 0), clean=(12, 0))
    f.marks += [(at + .29, 'step', .6)]
    _hit(f, at, zone, 'f', 'roundhouse', hit)
    return _settle(f, at + .29)


@move
def back_kick(f, at, D=1.3, height='mid', hit=True, zone=None, **_):
    """Đá hậu xoay lưng (chân sau, gót đi thẳng). Xong xoay tiếp thành thế ngược."""
    h = HEIGHT.get(height, height)
    zone = zone or height
    xc = D - .11
    s = max(.12, hip_x(xc - .02, h, .90, .80))
    f.hold(at - .42)
    f.key(at - .28, pel=(.02, 0, .765), yaw=-112, lean=(8, 0), clean=(12, 0), twist=-22, bounce=0)
    f.plant(at - .28, 'f', .27, .04, -96, 16)
    f.key(at - .28, bheel=40)
    hands(f, at - .26, 'tuck')
    f.key(at - .13, pel=(s * .6, 0, .84), yaw=-184, lean=(-14, 0), clean=(-8, 0), twist=-22)
    f.plant(at - .13, 'f', max(.24, s - .02), .0, -164, 14)
    f.fly(at - .13, 'b', (s * .6 + .10, .06, .52), dirv(-184, -.5), -.35)
    f.key(at, pel=(s, 0, .90), yaw=-222, lean=(-42, 0), clean=(-52, 0), twist=-10)
    f.plant(at, 'f', max(.24, s - .02), .0, -196, 10)
    f.fly(at, 'b', (xc - .02, .02, h), dirv(-222, .15), -.5)
    hands(f, at, 'tuck', bhd=(.12, -.34, -.20), belb=(-.7, -.7, -.4))
    f.key(at + .10, pel=(s + .05, 0, .905), yaw=-226, clean=(-54, 0))
    f.fly(at + .10, 'b', (xc + .07, .02, h + .02), dirv(-226, .15), -.45)
    f.key(at + .24, pel=(s + .02, 0, .86), yaw=-250, lean=(-10, 0), clean=(-4, 0), twist=-10)
    f.fly(at + .24, 'b', (s + .28, .10, .46), dirv(-250, .2), 0)
    f.plant(at + .40, 'b', s + .42, .02, 26 - 360, 8)
    f.plant(at + .40, 'f', max(.24, s - .02), .0, 72 - 360, 14)
    f.key(at + .40, pel=(s + .14, 0, .79), yaw=52 - 360, lean=(6, 0), clean=(12, 0), twist=-6)
    f.marks += [(at + .40, 'step', .8)]
    _hit(f, at, zone, 'b', 'back_kick', hit)
    return _settle(f, at + .40, flip=True)


@move
def spin_hook(f, at, D=1.3, height='head', hit=True, zone=None, **_):
    """Đá gót xoay vòng (chân sau, chân duỗi quét ngang). Về đúng thế cũ sau một vòng."""
    h = HEIGHT.get(height, height)
    zone = zone or height
    xc = D - .06 if hit else min(D - .06, 1.28)
    s = max(.15, hip_x(xc - .02, h, .96, .80))
    f.hold(at - .50)
    f.key(at - .34, pel=(.03, 0, .755), yaw=-126, lean=(8, 0), clean=(10, 0), twist=-26, bounce=0)
    f.plant(at - .34, 'f', .28, .04, -104, 18)
    f.key(at - .34, bheel=42)
    if s > .42:                                             # xa thì nhún lướt chân trụ vào, không lết
        f.key(at - .27, fft=((.26 + s) / 2, .03, .05))
    hands(f, at - .34, 'tuck')
    f.key(at - .20, pel=(s * .6, 0, .85), yaw=-178, lean=(-14, -10), clean=(-10, -8), twist=-24)
    f.plant(at - .20, 'f', max(.26, s - .02), .02, -168, 16)
    f.fly(at - .20, 'b', (s * .6 + .04, .30, .50), (-.7, .3, -.1), .2)
    f.key(at - .09, pel=(s * .95, 0, .92), yaw=-222, lean=(-22, -30), clean=(-26, -32), twist=-14)
    f.fly(at - .09, 'b', (s + .40, .62, h - .22), dirv(-222, .1), .3)
    f.key(at, pel=(s, 0, .93), yaw=-268, lean=(-42, 0), clean=(-50, 0), twist=-8)
    f.plant(at, 'f', max(.26, s - .02), .02, -236, 18)
    f.fly(at, 'b', (xc - .02, 0, h), (0, 1, .1), .35)
    hands(f, at - .02, 'swing')
    f.key(at + .08, pel=(s, 0, .92), yaw=-318, lean=(-20, 26), clean=(-24, 30))
    f.fly(at + .08, 'b', (s + .44, -.62, h - .10), dirv(-318, .1), .4)
    f.key(at + .22, pel=(s - .04, 0, .85), yaw=-372, lean=(2, 10), clean=(6, 8), twist=4)
    f.fly(at + .22, 'b', (s - .02, -.52, .38), dirv(-380, .3), .5)
    r = s * .40
    f.plant(at + .36, 'b', r - .31, -.09, -72 - 360, 16)
    f.hold(at + .24, 'ft' + f.side('f'))
    f.key(at + .34, fft=((max(.26, s - .02) + r + .29) / 2, .04, .05))
    f.plant(at + .42, 'f', r + .29, .05, -26 - 360, 8)
    f.key(at + .40, pel=(r, 0, .78), yaw=-54 - 360, lean=(6, 0), clean=(12, 0), twist=10)
    hands(f, at + .30, 'tuck')
    f.marks += [(at + .38, 'step', .7)]
    _hit(f, at, zone, 'b', 'spin_hook', hit)
    return _settle(f, at + .42)


@move
def tornado(f, at, D=1.35, height='head', hit=True, land='front', zone=None, **_):
    """Đá lốc xoáy: xoay lưng 360°, bật nhảy, đá vòng cầu bằng chân trước."""
    h = HEIGHT.get(height, height)
    zone = zone or height
    xc = D - .10
    s = max(.2, hip_x(xc - .03, h, 1.10))
    f.hold(at - .64)
    f.key(at - .48, pel=(.04, 0, .70), yaw=-112, lean=(10, 0), clean=(18, 0), twist=-22, bounce=0)
    f.plant(at - .48, 'f', .29, .05, -92, 10)
    f.key(at - .48, bheel=42)
    hands(f, at - .48, 'swing')
    f.key(at - .30, pel=(s * .45, 0, .90), yaw=-226, lean=(2, 0), clean=(4, 0), twist=-24)
    f.plant(at - .30, 'f', .29, .05, -200, 46)
    f.fly(at - .30, 'b', (s * .45 - .16, .24, .50), dirv(-226, .7), .5)
    f.key(at - .14, pel=(s * .82, 0, 1.12), yaw=-352, lean=(-10, 0), clean=(-10, 0), twist=-18)
    f.fly(at - .14, 'b', (s * .82 + .16, -.04, .62), (1, -.1, .6), .5)
    f.fly(at - .14, 'f', (s * .75 - .02, .28, .52), (1, .4, .25))
    hands(f, at - .14, 'tuck')
    f.key(at, pel=(s, 0, 1.11), yaw=-452, lean=(-26, 0), clean=(-32, 0), twist=10)
    f.fly(at, 'f', (xc - .03, 0, h), (.1, -.8, .5))
    f.fly(at, 'b', (s - .02, -.06, .36), (.6, -.6, .1), .6)
    hands(f, at, 'swing')
    f.key(at + .07, yaw=-470, pel=(s + .02, 0, 1.05))
    f.fly(at + .07, 'f', (xc - .06, -.14, h - .04), (.1, -.9, .4))
    f.key(at + .20, pel=(s + .05, 0, .86), yaw=-440, lean=(-4, 0), clean=(4, 0))
    f.plant(at + .20, 'b', s - .08, -.06, -100 - 360, 20)
    f.fly(at + .20, 'f', (s + .36, .02, .44), (1, 0, .4), .5)
    f.marks += [(at - .30, 'jump', .7), (at + .20, 'step', 1.0), (at + .36, 'step', .6)]
    _hit(f, at, zone, 'f', 'tornado', hit)
    if land == 'back':
        f.plant(at + .20, 'b', s + .02, .02, -40 - 360, 24)
        f.key(at + .20, yaw=-420)
        f.fly(at + .20, 'f', (s + .10, .28, .40), (.8, .8, .2), .5)
        f.plant(at + .38, 'f', s - .50, .10, 72 - 360, 16)
        f.plant(at + .38, 'b', s + .06, -.03, 22 - 360, 8)
        f.key(at + .38, pel=(s - .24, 0, .76), yaw=50 - 360, lean=(6, 0), clean=(14, 0), twist=-8)
        hands(f, at + .34, 'tuck')
        return _settle(f, at + .38, flip=True)
    f.plant(at + .34, 'f', s + .46, .04, -24 - 360, 6)
    f.key(at + .34, pel=(s + .16, 0, .75), yaw=-54 - 360, lean=(8, 0), clean=(16, 0))
    hands(f, at + .32, 'tuck')
    return _settle(f, at + .34)


# ---------- né, đỡ ----------
@move
def duck(f, at, hold=.12, **_):
    f.hold(at - .20)
    f.key(at - .04, pel=(-.06, 0, .56), lean=(14, 0), clean=(38, -6), hlean=(6, 0), bounce=0)
    f.key(at + hold, pel=(-.04, 0, .54), lean=(14, 0), clean=(40, -10), hlean=(6, 0), bounce=0)
    hands(f, at - .04, 'tuck', fhd=(.26, .10, -.02), bhd=(.24, -.08, .0))
    f.key(at - .04, fheel=20, bheel=38)
    f.hold(at + hold, 'heelL', 'heelR')
    _yaw_guard(f, at + hold + .24)
    return at + hold


@move
def lean_back(f, at, hold=.10, **_):
    f.hold(at - .22)
    f.key(at - .02, pel=(-.13, 0, .775), lean=(-12, 0), clean=(-34, 0), hlean=(14, 0), bounce=0)
    f.key(at + hold, pel=(-.14, 0, .775), lean=(-12, 0), clean=(-36, 0), hlean=(16, 0), bounce=0)
    hands(f, at, 'guard', fhd=(.30, .22, -.24), bhd=(.22, -.20, -.22), ffist=.2, bfist=.2)
    _yaw_guard(f, at + hold + .26)
    return at + hold


@move
def block(f, at, push=.28, **_):
    """Giơ cẳng tay che đầu, bị đẩy lùi `push` mét."""
    f.hold(at - .22)
    up = dict(fhd=(.27, .15, .16), bhd=(.25, .02, .12), felb=(.2, .5, -1), belb=(.2, -.5, -1), ffist=1, bfist=1)
    f.key(at - .05, pel=(-.03, 0, .765), lean=(4, 0), clean=(12, 0), twist=24, hlean=(10, 0), bounce=0, **up)
    f.key(at + .08, pel=(-.10, 0, .755), lean=(-6, 0), clean=(-2, 0), twist=30, hlean=(12, 0), **up)
    f.hold(at + .08, 'ftL', 'ftR', 'heelL', 'heelR')
    f.key(at + .15, bft=(-.31 - push * .5, -.10, .05))
    f.key(at + .22, bft=(-.31 - push, -.10, 0), pel=(-push * .7, 0, .75))
    f.hold(at + .16, 'ft' + f.side('f'))
    f.key(at + .23, fft=(.29 - push * .5, .05, .045))
    f.key(at + .30, fft=(.29 - push, .05, 0), pel=(-push, 0, .76), lean=(2, 0), clean=(8, 0))
    f.marks += [(at + .22, 'step', .6)]
    return _settle(f, at + .30)


# ---------- trúng đòn ----------
@move
def gut_hit(f, at, push=.95, **_):
    """Trúng bụng: gập người quanh bàn chân, tay văng ra trước, lảo đảo lùi `push` mét rồi ôm bụng."""
    f.hold(at - .05)
    f.key(at, bounce=0, pel=(-.04, 0, .80), lean=(12, 0), clean=(24, 0), hlean=(0, 0), look=.8)
    hands(f, at + .02, 'throw')
    f.key(at + .07, pel=(-.17, 0, .80), lean=(22, 0), clean=(44, 0), hlean=(16, 0), look=.35)
    hands(f, at + .10, 'throw', fhd=(.46, .26, .12), bhd=(.44, -.24, .06))
    f.key(at + .07, fheel=0, bheel=26)
    p = push
    def back(fb, t, x, y, yaw, heel):                       # một bước lùi: nhấc - đưa - đặt
        f.hold(t - .14, 'ft' + f.side(fb), 'heel' + f.side(fb), 'fyaw' + f.side(fb), 'air' + f.side(fb))
        x0 = f.local(f.value('ft' + f.side(fb), t - .14))[0]
        f.key(t - .07, **{fb + 'ft': ((x + x0) / 2, y, .07)})
        f.plant(t, fb, x, y, yaw, heel)
        f.marks.append((t, 'step', .7))
    back('b', at + .22, -.34 - .50 * p, -.12, -66, 18)
    back('f', at + .35, .14 - .76 * p, .07, -26, 6)
    back('b', at + .50, -.34 - p, -.10, -70, 16)
    back('f', at + .64, .22 - p, .06, -24, 6)
    f.key(at + .20, pel=(-.17 - .30 * p, 0, .78), clean=(48, 0), hlean=(20, 0), look=.1)
    f.key(at + .35, pel=(-.12 - .66 * p, 0, .75), clean=(46, 0))
    f.key(at + .50, pel=(-.08 - .90 * p, 0, .745))
    f.key(at + .72, pel=(-.05 - p, 0, .745), lean=(12, 0), clean=(36, 0), hlean=(8, 0), look=.6)
    hands(f, at + .50, 'belly')
    hands(f, at + .92, 'belly')
    f.faces += [(at, 'hit'), (at + .80, 'focus')]
    f.rebase(at + .72)
    f.key(at + .98, pel=(-.02, 0, .765), lean=(8, 0), clean=(26, 0), hlean=(0, 0), look=1)
    _yaw_guard(f, at + 1.22)
    return at + .80


@move
def head_hit_fall(f, at, sweep=1, **_):
    """Trúng đầu: đầu bật theo hướng quét (sweep = dấu y thế giới), xoay người, đổ ngửa xuống sàn."""
    f.hold(at - .05)
    f.hold(at)
    w = sweep * (1 if np.cos(np.radians(f.facing)) > 0 else -1) * f.m
    f.key(at, bounce=0, look=.7)
    f.key(at + .05, hlean=(-18, 46 * w), look=0, clean=(-10, 18 * w), twist=10 + 24 * w, pel=(-.05, .02 * w, .79))
    hands(f, at + .08, 'flail')
    f.key(at + .22, hlean=(-14, 30 * w), clean=(-22, 24 * w), lean=(-8, 12 * w), pel=(-.14, .06 * w, .78),
          yaw=-50 + 34 * w, twist=20 + 34 * w)
    f.key(at + .22, fheel=0, bheel=8)
    f.hold(at + .22, 'ftL', 'ftR', 'fyawL', 'fyawR', 'airL', 'airR', 'kneeL', 'kneeR', 'pointL', 'pointR')
    hands(f, at + .36, 'flail', fhd=(.30, .34, .16), bhd=(.26, -.36, .14))
    f.key(at + .46, pel=(-.44, .07 * w, .52), lean=(-46, 6 * w), clean=(-52, 8 * w), yaw=-28, hlean=(6, 12 * w))
    f.key(at + .46, fft=(.27, .10, .03), bft=(-.12, -.18, .02))
    gy = .08 * w
    f.key(at + .63, pel=(-.60, gy, .135), lean=(-84, 0), clean=(-78, 0), yaw=-8, twist=0, hlean=(16, 0))
    f.fly(at + .60, 'f', (.16, .16 + gy, .34), (.3, .3, 1), .2)
    f.fly(at + .63, 'b', (.10, -.20 + gy, .26), (.3, -.3, 1), .2)
    hands(f, at + .63, 'flail', fhd=(.06, .50, .02), bhd=(.04, -.50, -.02))
    f.key(at + .76, pel=(-.62, gy, .165), lean=(-86, 0), clean=(-84, 0), hlean=(8, 0))
    f.fly(at + .78, 'f', (.20, .17 + gy, .20), (.2, .3, 1), .3)
    f.fly(at + .90, 'b', (.18, -.24 + gy, .065), (.1, -.5, 1), .35)
    f.key(at + .90, pel=(-.63, gy, .13), lean=(-89, 0), clean=(-89, 0), hlean=(-2, 0))
    f.fly(at + 1.0, 'f', (.21, .20 + gy, .065), (.1, .5, 1), .35)
    hands(f, at + .95, 'flail', fhd=(.0, .48, -.12), bhd=(.0, -.46, -.20))
    f.marks += [(at + .63, 'fall', 1.0), (at + .92, 'step', .5)]
    f.faces += [(at, 'hit')]
    return at + 9


# ---------- kết ----------
@move
def victory(f, at, arm='b', turn=0, **_):
    """Đứng thẳng, giơ nắm đấm. `at` = lúc tay lên hết."""
    f.hold(at - .55)
    f.plant(at - .28, 'b', -.13 * np.cos(np.radians(turn)), -.13, -44 + turn, 0)
    f.plant(at - .28, 'f', .13 * np.cos(np.radians(turn)), .10, -8 + turn, 0)
    f.key(at - .25, pel=(0, 0, .835), yaw=-24 + turn, lean=(2, 0), clean=(8, 0), twist=0, bounce=0, look=.8)
    hands(f, at - .28, 'down')
    s = -1 if arm == 'b' else 1
    f.key(at, pel=(0, 0, .868), yaw=-20 + turn, lean=(0, 0), clean=(-6, 0), hlean=(-4, 0), look=.35,
          **{arm + 'hd': (.02, .20 * s, .47), arm + 'elb': (.3, s, -.1), arm + 'fist': 1})
    f.key(at + .12, **{arm + 'hd': (.02, .19 * s, .44)})
    f.key(at + .6, **{arm + 'hd': (.02, .19 * s, .455)}, clean=(-5, 0), pel=(0, 0, .862))
    f.faces += [(at - .2, 'smile')]
    f.marks += [(at - .28, 'step', .4)]
    return at + 9
