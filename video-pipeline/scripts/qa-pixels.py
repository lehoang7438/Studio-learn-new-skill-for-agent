#!/usr/bin/env python3
"""Pixel-level QA for code-drawn characters (Remotion stills).

The silhouette rules in `reference/character-anatomy.md` are enforced here instead of
being re-derived by eyeballing every render. Requires Pillow (already used by review).

Examples
--------
# what changed between two iterations, and where
python scripts/qa-pixels.py diff out/chuyen-xe/qa/T06-v14.png out/chuyen-xe/qa/T06-v15.png

# where the red (blood) is allowed to be — pass expected 100px bucket origins
python scripts/qa-pixels.py red out/chuyen-xe/qa/T06-v15.png --expect 300,900 500,200

# leaked skin in the shoulder band (must be 0)
python scripts/qa-pixels.py skin out/chuyen-xe/qa/T06-v15.png --box 200,540,900,660

# all three gates in one command (the T06 release check)
python scripts/qa-pixels.py gate out/chuyen-xe/qa/T06-v14.png out/chuyen-xe/qa/T06-v15.png \
  --other out/chuyen-xe/qa/other-v14-check.png out/chuyen-xe/qa/other-v15-check.png
"""

import argparse
import sys
from collections import Counter
from PIL import Image

# Same predicates used by the manual QA that produced the approved frames.
def is_red(p):
    r, g, b = p
    return r > 110 and r > g * 1.6 and r > b * 1.6

def is_skin(p):
    r, g, b = p
    return 120 < r < 235 and 70 < g < 180 and 40 < b < 140 and r > g > b and r - b > 50

def load(path):
    return Image.open(path).convert('RGB')

def box_arg(text):
    try:
        vals = [int(v) for v in text.split(',')]
        if len(vals) != 4:
            raise ValueError
        return tuple(vals)
    except ValueError:
        raise argparse.ArgumentTypeError('--box must be x0,y0,x1,y1')

def bucket_arg(text):
    try:
        x, y = (int(v) for v in text.split(','))
        return (x, y)
    except ValueError:
        raise argparse.ArgumentTypeError('--expect must be x,y (100px bucket origin)')

def changed(a, b, box=None, size=100):
    pa, pb = a.load(), b.load()
    x0, y0, x1, y1 = box or (0, 0, a.width, a.height)
    pts = [(x, y) for y in range(y0, min(y1, a.height)) for x in range(x0, min(x1, a.width))
           if pa[x, y] != pb[x, y]]
    bounds = (min(p[0] for p in pts), max(p[0] for p in pts),
              min(p[1] for p in pts), max(p[1] for p in pts)) if pts else None
    counts = Counter((x // size * size, y // size * size) for x, y in pts)
    return len(pts), bounds, sorted(counts.items())

def count_where(img, pred, box=None, size=100):
    px = img.load()
    x0, y0, x1, y1 = box or (0, 0, img.width, img.height)
    pts = [(x, y) for y in range(y0, min(y1, img.height)) for x in range(x0, min(x1, img.width))
           if pred(px[x, y])]
    return len(pts), sorted(Counter((x // size * size, y // size * size) for x, y in pts).items())

def cmd_diff(args):
    a, b = load(args.images[0]), load(args.images[1])
    if a.size != b.size:
        print(f'FAIL: image sizes differ: {a.size} vs {b.size}')
        return 1
    n, bounds, buckets = changed(a, b, args.box, args.bucket)
    print(f'changed {n} / {a.width * a.height}')
    print(f'bbox {bounds or "-"}')
    print('buckets', buckets)
    return 0

def cmd_red(args):
    ok = True
    for path in args.images:
        n, buckets = count_where(load(path), is_red, args.box, args.bucket)
        print(f'{path}: red {n} {buckets}')
        if args.expect is not None:
            allowed = set(args.expect)
            stray = sum(c for xy, c in buckets if xy not in allowed)
            if stray > args.stray:
                print(f'FAIL: {stray} red pixels outside expected buckets {sorted(allowed)}')
                ok = False
    return 0 if ok else 1

def cmd_skin(args):
    ok = True
    for path in args.images:
        n, buckets = count_where(load(path), is_skin, args.box, args.bucket)
        print(f'{path}: skin {n} {buckets}')
        if n > args.max:
            print(f'FAIL: {n} skin pixels in {args.box}, limit {args.max}')
            ok = False
    return 0 if ok else 1

def cmd_gate(args):
    ok = True
    before, after = load(args.before), load(args.after)

    n, bounds, buckets = changed(before, after, args.box, args.bucket)
    print(f'[diff] target changed {n} / {before.width * before.height} bbox {bounds}')

    red, red_buckets = count_where(after, is_red, None, args.bucket)
    allowed = set(args.expect)
    stray = sum(c for xy, c in red_buckets if xy not in allowed)
    red_ok = stray <= args.stray
    print(f'[red ] {red} px {red_buckets} -> {"PASS" if red_ok else "FAIL"} '
          f'(allowed {sorted(allowed)}, stray limit {args.stray})')
    ok &= red_ok

    skin, skin_buckets = count_where(after, is_skin, args.skin_box, args.bucket)
    skin_ok = skin <= args.max_skin
    print(f'[skin] {skin} px in {args.skin_box} {skin_buckets} -> '
          f'{"PASS" if skin_ok else "FAIL"} (limit {args.max_skin})')
    ok &= skin_ok

    if args.other:
        ob, oa = load(args.other[0]), load(args.other[1])
        on, obounds, obuckets = changed(ob, oa, None, args.bucket)
        iso_ok = on == 0
        print(f'[iso ] non-target changed {on} / {ob.width * ob.height} -> '
              f'{"PASS" if iso_ok else "FAIL"} {obuckets}')
        ok &= iso_ok

    print('GATE', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='cmd', required=True)

    d = sub.add_parser('diff', help='changed pixels between two stills')
    d.add_argument('images', nargs=2)
    d.add_argument('--box', type=box_arg)
    d.add_argument('--bucket', type=int, default=100)
    d.set_defaults(func=cmd_diff)

    r = sub.add_parser('red', help='count/locate blood-red pixels')
    r.add_argument('images', nargs='+')
    r.add_argument('--box', type=box_arg)
    r.add_argument('--bucket', type=int, default=100)
    r.add_argument('--expect', type=bucket_arg, nargs='*')
    r.add_argument('--stray', type=int, default=10)
    r.set_defaults(func=cmd_red)

    s = sub.add_parser('skin', help='count leaked skin in a region')
    s.add_argument('images', nargs='+')
    s.add_argument('--box', type=box_arg, required=True)
    s.add_argument('--bucket', type=int, default=100)
    s.add_argument('--max', type=int, default=0)
    s.set_defaults(func=cmd_skin)

    g = sub.add_parser('gate', help='all T06 silhouette gates in one command')
    g.add_argument('before')
    g.add_argument('after')
    g.add_argument('--other', nargs=2, metavar=('BEFORE', 'AFTER'),
                   help='same frame from a non-target shot — must be pixel-identical')
    g.add_argument('--box', type=box_arg)
    g.add_argument('--bucket', type=int, default=100)
    g.add_argument('--skin-box', type=box_arg, default=(200, 540, 900, 660))
    g.add_argument('--max-skin', type=int, default=0)
    g.add_argument('--expect', type=bucket_arg, nargs='*', default=[(300, 900), (500, 200)])
    g.add_argument('--stray', type=int, default=10)
    g.set_defaults(func=cmd_gate)

    args = p.parse_args()
    return args.func(args)

if __name__ == '__main__':
    sys.exit(main())
