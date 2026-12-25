"""Vẽ mặt anime (PNG trong suốt) cho từng võ sĩ: focus, hit, smile. Chiếu phẳng từ phía trước lên đầu.

Khung ảnh phủ x = ±0.10 m, z = +0.125 .. -0.125 m so với đường mắt.
"""
from pathlib import Path
from PIL import Image, ImageDraw

W, H, SS = 1024, 1280, 2
PXM = 5120 * SS


def px(x, z):
    return (W * SS / 2 + x * PXM, (.125 - z) * PXM)


def poly(d, pts, fill):
    d.polygon([px(*p) for p in pts], fill=fill)


def curve(a, b, c, n=24):
    """Bezier bậc 2."""
    return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0],
             (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in [i / n for i in range(n + 1)]]


def stroke(d, pts, w0, w1, col):
    """Nét thon: rộng w0 -> w1 (m)."""
    n = len(pts)
    for i, p in enumerate(pts):
        r = (w0 + (w1 - w0) * i / (n - 1)) / 2 * PXM
        x, y = px(*p)
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)


def lerp_pts(pts, n=60):
    out = []
    for (a, b) in zip(pts, pts[1:]):
        for i in range(8):
            t = i / 8
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out + [pts[-1]]


def face(spec, mood):
    im = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ink, iris, dark = spec['ink'], spec['iris'], spec['iris_dark']
    eh = spec.get('eye_h', .021)
    ew = spec.get('eye_w', .0165)
    ex, ez = .0365, -.010
    for s in (-1, 1):
        inn, out = s * (ex - ew), s * (ex + ew)
        if mood == 'hit':                                    # mắt nhắm chặt > <
            stroke(d, lerp_pts([(out, ez + .009), (inn + s * .004, ez), (out, ez - .008)]), .0032, .0030, ink)
            stroke(d, lerp_pts(curve((inn, ez + .019), (s * ex, ez + .024), (out, ez + .017))), .0036, .0022, ink)
            continue
        squint = .80 if mood == 'focus' else 1.0
        top = curve((inn, ez + eh * .02), (s * (ex - .004), ez + eh * 1.12 * squint), (out, ez + eh * .30), 40)
        bot = curve((out, ez + eh * .30), (s * (ex + .004), ez - eh * .92), (inn, ez + eh * .02), 40)
        if mood == 'smile':
            stroke(d, lerp_pts(curve((inn, ez - .004), (s * ex, ez + .017), (out, ez - .003), 20)), .0036, .0042, ink)
        else:
            mask = Image.new('L', im.size, 0)
            ImageDraw.Draw(mask).polygon([px(*p) for p in top + bot], fill=255)
            lay = Image.new('RGBA', im.size, (252, 252, 252, 255))
            e = ImageDraw.Draw(lay)
            cx, cz, r = s * (ex - .0015), ez + .0015, eh * .50
            def ell(rx, rz, dx, dz, col):
                a, b = px(cx + dx - rx, cz + dz + rz), px(cx + dx + rx, cz + dz - rz)
                e.ellipse([a[0], a[1], b[0], b[1]], fill=col)
            ell(r * .86, r * 1.12, 0, 0, dark)
            ell(r * .70, r * .88, 0, -r * .16, iris)
            ell(r * .36, r * .50, 0, 0, dark)
            a, b = px(s * ex - .03, ez + eh), px(s * ex + .03, ez + eh * .40 * squint)
            e.rectangle([a[0], a[1], b[0], b[1]], fill=None)
            ell(r * .22, r * .26, -r * .30, r * .46, (255, 255, 255, 255))
            im.paste(lay, (0, 0), mask)
            stroke(d, top, .0022, .0050, ink)                # mi trên dày dần ra đuôi
            stroke(d, lerp_pts([(out, ez + eh * .30), (out + s * .0045, ez + eh * .46)]), .0044, .0010, ink)
            stroke(d, bot[4:22], .0012, .0010, ink)
        tilt = -.0055 if mood == 'focus' else .001           # mày chau khi tập trung
        by = ez + .0265
        stroke(d, curve((inn - s * .001, by + tilt), (s * ex, by + .006), (out + s * .002, by + .002), 30),
               .0042, .0018, spec['brow'])
    stroke(d, [(.0008, -.044), (.0020, -.0465), (.0006, -.0480)], .0016, .0012, spec['line'])
    if mood == 'hit':
        poly(d, curve((-.011, -.066), (0, -.058), (.011, -.066)) + curve((.011, -.066), (0, -.092), (-.011, -.066)),
             (92, 28, 34, 255))
        poly(d, curve((-.007, -.076), (0, -.070), (.007, -.076)) + curve((.007, -.076), (0, -.086), (-.007, -.076)),
             (214, 106, 104, 255))
    elif mood == 'smile':
        stroke(d, curve((-.012, -.066), (0, -.075), (.012, -.066), 30), .0020, .0020, spec['line'])
    else:
        stroke(d, curve((-.0085, -.0695), (0, -.0680), (.0085, -.0700), 30), .0018, .0018, spec['line'])
    return im.resize((W, H), Image.LANCZOS)


def build(cast, out):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    def c(h):
        h = h.lstrip('#')
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
    for name, f in cast.items():
        spec = dict(ink=c('#1d1418'), brow=c(f['hair']['dark']), line=c('#a2604a'), iris=c(f['eyes']),
                    iris_dark=c(f['eyes_dark']), eye_h=f.get('eye_h', .021), eye_w=f.get('eye_w', .0165))
        for mood in ('focus', 'hit', 'smile'):
            face(spec, mood).save(out / f'{name}_{mood}.png')
