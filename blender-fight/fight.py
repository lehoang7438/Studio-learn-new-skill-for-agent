#!/usr/bin/env python
"""Skill blender-fight: kịch bản đòn thế (JSON) -> video đối kháng 3D toon dọc 1080x1920.

python fight.py doctor                kiểm tra Blender, MPFB, ffmpeg, numpy, Pillow
python fight.py new <slug>            tạo tập mới từ tập mẫu
python fight.py cast <slug>           dựng nhân vật            -> out/<slug>/cast_<tên>.blend
python fight.py check <slug>          giải chuyển động + QA số -> out/<slug>/motion.json (vài giây, không cần Blender)
python fight.py stills <slug> [--at 1.2,3.4 | --every 0.25 | --range 3.2,3.8 --every .033]
python fight.py render <slug> [--workers 3] [--scale 1] [--samples 24]
python fight.py audio <slug>          tổng hợp âm thanh
python fight.py review <slug>         soi MP4: khung đen/đơ/nhảy, độ dài, âm lượng, contact sheet
python fight.py all <slug>            cast (nếu thiếu) -> check -> render -> audio -> ghép -> review
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
KIT = ROOT / 'kit' / 'blender'


def blender():
    c = [os.environ.get('BLENDER'), shutil.which('blender')]
    c += sorted(map(str, Path('C:/Program Files/Blender Foundation').glob('Blender */blender.exe')), reverse=True)
    c += ['/Applications/Blender.app/Contents/MacOS/Blender']
    for p in c:
        if p and Path(p).exists():
            return p
    sys.exit('Không thấy Blender. Đặt biến môi trường BLENDER trỏ tới blender.exe (>= 5.0).')


def bl(args, tag, wait=True, log=None):
    f = open(log, 'w', encoding='utf-8') if log else subprocess.PIPE
    p = subprocess.Popen([blender(), '-b', *map(str, args)], stdout=f, stderr=subprocess.STDOUT)
    if not wait:
        return p
    out = p.communicate()[0].decode('utf-8', 'replace')
    good = [l for l in out.splitlines() if l.startswith(tag)]
    if not good:
        sys.exit(f'Blender lỗi ({tag}):\n' + '\n'.join(out.splitlines()[-40:]))
    print('\n'.join(good))


def ep_dir(slug):
    d = ROOT / 'episodes' / slug
    if not (d / 'fight.json').exists():
        sys.exit(f'Không có {d / "fight.json"}. Tạo bằng: python fight.py new {slug}')
    return d, ROOT / 'out' / slug


def doctor(a):
    ok = True
    def line(n, good, msg):
        nonlocal ok
        ok &= bool(good); print(('OK  ' if good else 'LỖI ') + n + ': ' + msg)
    b = blender()
    r = subprocess.run([b, '-b', '--python-expr', "import bpy\ntry:\n from bl_ext.user_default.mpfb.services.humanservice import HumanService as H\nexcept ImportError:\n from bl_ext.blender_org.mpfb.services.humanservice import HumanService as H\nprint('MPFB_OK', bpy.app.version_string)"],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    v = [l for l in r.stdout.splitlines() if l.startswith('MPFB_OK')]
    line('Blender', True, b)
    line('MPFB 2', v, v[0] if v else 'cài trong Blender: Preferences > Get Extensions > MPFB')
    line('ffmpeg', shutil.which('ffmpeg'), shutil.which('ffmpeg') or 'chưa có trong PATH')
    for m in ('numpy', 'PIL'):
        try:
            line(m, True, __import__(m).__version__)
        except ImportError:
            line(m, False, 'pip install numpy pillow')
    sys.exit(0 if ok else 1)


def new(a):
    d = ROOT / 'episodes' / a.slug
    if d.exists():
        sys.exit(f'{d} đã tồn tại')
    shutil.copytree(ROOT / 'episodes' / 'phan-don', d)
    print('Tạo', d, '- sửa fight.json (đòn, slow-mo, camera) và cast.json (nhân vật)')


def cast(a):
    from kit import faces
    d, out = ep_dir(a.slug)
    out.mkdir(parents=True, exist_ok=True)
    faces.build(json.load(open(d / 'cast.json', encoding='utf-8')), out / 'faces')
    (out / 'logs').mkdir(exist_ok=True)
    ps = {n: bl(['--python', KIT / 'build_cast.py', '--', d / 'cast.json', out, n], 'CAST', wait=False,
                log=out / 'logs' / f'cast_{n}.log') for n in json.load(open(d / 'cast.json', encoding='utf-8'))}
    for n, q in ps.items():                                     # mỗi nhân vật một tiến trình
        q.wait()
        t = (out / 'logs' / f'cast_{n}.log').read_text('utf-8', 'replace').splitlines()
        good = [l for l in t if l.startswith('CAST')]
        if not good:
            sys.exit(f'Dựng {n} lỗi:\n' + '\n'.join(t[-40:]))
        print(good[0])


def check(a):
    from kit import director
    d, out = ep_dir(a.slug)
    names = list(json.load(open(d / 'fight.json', encoding='utf-8'))['fighters'])
    if not all((out / f'cast_{n}.blend').exists() for n in names):
        cast(a)
    t = time.time()
    i = director.run(d / 'fight.json', {n: out / f'rig_{n}.json' for n in names}, out / 'motion.npz')
    print(f"CHECK {i['frames']} khung, {i['seconds']:.2f}s video, giải trong {time.time() - t:.1f}s")
    for h in i['qa']['hits']:
        print(f"  trúng: {h['who']} {h['kind']:<11} hành động {h['t']:.2f}s = video {h['v']:.2f}s, lệch đích {h['err'] * 100:.1f} cm")
    for w in i['qa']['warn']:
        print('  CẢNH BÁO', w)
    return i


def setup(a, *extra):
    d, out = ep_dir(a.slug)
    st = d / 'stage.json'
    bl(['--python', KIT / 'stage.py', '--', 'setup', out, st if st.exists() else ROOT / 'kit' / 'stage.json', *extra],
       'RENDER' if extra else 'SETUP')


def pool(out, dst, specs, scale, samples):
    t = time.time()
    (out / 'logs').mkdir(exist_ok=True)
    ps = [(bl([out / 'scene.blend', '--python', KIT / 'stage.py', '--', 'render', out, dst, s, scale, samples], 'RENDER',
              wait=False, log=out / 'logs' / f'w{i}.log'), i) for i, s in enumerate(specs)]
    try:
        bad = [i for p, i in ps if p.wait() != 0 or 'RENDER ' not in (out / 'logs' / f'w{i}.log').read_text('utf-8', 'replace')]
    except KeyboardInterrupt:
        for p, _ in ps:
            p.terminate()
        raise
    if bad:
        sys.exit(f'Worker lỗi {bad}, xem {out / "logs"}')
    return time.time() - t


def sheet(files, labels, path, cols, w):
    from PIL import Image, ImageDraw
    h = int(w * 16 / 9)
    rows = -(-len(files) // cols)
    S = Image.new('RGB', (cols * w, rows * h))
    for i, (f, l) in enumerate(zip(files, labels)):
        im = Image.open(f).convert('RGB').resize((w - 2, h - 2), Image.LANCZOS)
        ImageDraw.Draw(im).text((4, 3), l, fill=(255, 255, 0))
        S.paste(im, (i % cols * w, i // cols * h))
    S.save(path, quality=90)


def stills(a):
    i = check(a)
    _, out = ep_dir(a.slug)
    n, fps = i['frames'], i['fps']
    if a.at:
        fr = [round(float(x) * fps) for x in a.at.split(',')]
    else:
        t0, t1 = (map(float, a.range.split(','))) if a.range else (0, n / fps)
        k = max(1, round(a.every * fps)); fr = list(range(round(t0 * fps), min(n, round(t1 * fps) + 1), k))
    fr = [min(f, n - 1) for f in fr]
    dst = out / 'stills'
    shutil.rmtree(dst, ignore_errors=True)
    t = time.time()
    setup(a, dst, ','.join(map(str, fr)), a.scale, a.samples)      # một tiến trình: chỉ biên dịch shader một lần
    s = time.time() - t
    sheet([dst / f'{f:05d}.png' for f in fr], [f'{f / fps:.2f}' for f in fr], out / 'sheet.jpg', a.cols,
          a.width or (190 if len(fr) > 8 else 380))
    print(f'STILLS {len(fr)} khung {s:.0f}s ->', out / 'sheet.jpg')


def audio(a):
    from kit import sound
    _, out = ep_dir(a.slug)
    r = sound.build(out / 'motion.json', out / 'mix.wav')
    print('AUDIO', out / 'mix.wav', r)


def render(a):
    i = check(a); setup(a); audio(a)
    _, out = ep_dir(a.slug)
    dst = out / 'frames'
    if not a.resume:
        shutil.rmtree(dst, ignore_errors=True)
    n, k = i['frames'], a.workers
    s = pool(out, dst, [f'0-{n - 1}/{k}+{j}' for j in range(k)], a.scale, a.samples)
    mp4 = out / f'{a.slug}.mp4'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(i['fps']), '-i', str(dst / '%05d.png'), '-i',
                    str(out / 'mix.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p',
                    '-vf', 'scale=1080:1920:flags=lanczos,scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709',
                    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
                    '-movflags', '+faststart', '-shortest', str(mp4)], check=True)
    print(f'RENDER {n} khung {s:.0f}s ({k} worker) ->', mp4)


def review(a):
    from kit import review as rv
    _, out = ep_dir(a.slug)
    sys.exit(0 if rv.run(out / f'{a.slug}.mp4', out / 'motion.json', out) else 1)


def all_(a):
    _, out = ep_dir(a.slug)
    render(a); review(a)


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sp = p.add_subparsers(dest='cmd', required=True)
for name, fn in dict(doctor=doctor, new=new, cast=cast, check=check, stills=stills, audio=audio, render=render,
                     review=review, all=all_).items():
    q = sp.add_parser(name); q.set_defaults(fn=fn)
    if name != 'doctor':
        q.add_argument('slug')
    if name in ('stills', 'render', 'all'):
        q.add_argument('--workers', type=int, default=3)
        q.add_argument('--scale', type=float, default=.25 if name == 'stills' else 1)
        q.add_argument('--samples', type=int, default=8 if name == 'stills' else 24)
        q.add_argument('--resume', action='store_true', help='giữ khung đã render')
    if name == 'stills':
        q.add_argument('--at'); q.add_argument('--every', type=float, default=.3); q.add_argument('--range')
        q.add_argument('--cols', type=int, default=8); q.add_argument('--width', type=int, default=0)
if __name__ == '__main__':
    a = p.parse_args()
    a.fn(a)
