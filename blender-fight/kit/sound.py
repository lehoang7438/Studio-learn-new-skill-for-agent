"""Âm thanh tổng hợp hoàn toàn bằng numpy, bám theo sự kiện trong motion.json. Không cần file mẫu."""
import json
import wave
import numpy as np

SR = 48000


def noise(rng, n):
    return rng.standard_normal(n)


def band(x, lo, hi, order=2):
    """Lọc dải bằng FFT, mép mềm."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order)) / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(X * g, len(x))


def norm(x, peak=1.0):
    return x / max(np.abs(x).max(), 1e-9) * peak


def sweep(f0, f1, n, curve=3.0):
    t = np.linspace(0, 1, n)
    f = f1 + (f0 - f1) * np.exp(-curve * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def whoosh(rng, power, spin):
    """Gió chân: đỉnh gió nằm ngay trước lúc chạm."""
    dur = .42 if spin else .30
    n = int(dur * SR); t = np.linspace(0, 1, n)
    env = np.exp(-((t - .66) / .17) ** 2) + (.30 * np.exp(-((t - .30) / .12) ** 2) if spin else 0)
    a = band(noise(rng, n), 300, 1100) * env
    b = band(noise(rng, n), 1400, 5200) * env ** 1.8
    return norm(a * .8 + b * .6) * power, int(.66 * n) + int(.035 * SR)


def hit(rng, power, target):
    """Đòn trúng: nhịp trầm + tiếng vải/da đập + vỡ cao rất ngắn."""
    n = int(.7 * SR); t = np.arange(n) / SR
    lo, hi = (62, 34) if target != 'head' else (84, 44)
    x = 1.0 * sweep(lo * 3.2, hi, n, 26) * np.exp(-t * 11)
    x += .85 * norm(band(noise(rng, n), 180, 900)) * np.exp(-t * 46)
    x += (.55 if target != 'head' else .85) * norm(band(noise(rng, n), 1600, 6500)) * np.exp(-t * 95)
    x += .30 * norm(band(noise(rng, n), 90, 420)) * np.exp(-t * 14)
    return np.tanh(x * 1.9) * power, 0


def step(rng, power):
    n = int(.16 * SR); t = np.arange(n) / SR
    x = sweep(150, 70, n, 9) * np.exp(-t * 42) + .5 * norm(band(noise(rng, n), 250, 1500)) * np.exp(-t * 75)
    return norm(x) * power, 0


def fall(rng, power):
    n = int(1.0 * SR); t = np.arange(n) / SR
    x = 1.1 * sweep(120, 38, n, 10) * np.exp(-t * 7) + .6 * norm(band(noise(rng, n), 100, 700)) * np.exp(-t * 16)
    k = int(.16 * SR)
    x[k:] += .45 * (sweep(110, 48, n - k, 10) * np.exp(-t[:n - k] * 12) + .4 * norm(band(noise(rng, n - k), 200, 1200)) * np.exp(-t[:n - k] * 30))
    return np.tanh(x * 1.5) * power, 0


def cloth(rng, power):
    n = int(.13 * SR); t = np.arange(n) / SR
    return norm(band(noise(rng, n), 900, 4200) * np.exp(-((t - .02) / .018) ** 2)) * power, 0


def slowmo(rng, dur):
    """Nền slow-motion: tiếng trầm kéo dài + hai nhịp tim + gió hút ngược lúc trở lại tốc độ thật."""
    n = int((dur + .25) * SR); t = np.arange(n) / SR
    env = np.minimum(t / .06, 1) * np.clip((dur + .2 - t) / .3, 0, 1)
    x = (.55 * np.sin(2 * np.pi * 47 * t) + .30 * np.sin(2 * np.pi * 70.5 * t + .6) + .12 * np.sin(2 * np.pi * 94 * t)) * env
    x += .16 * norm(band(noise(rng, n), 60, 260)) * env
    for b in np.arange(.38, dur - .15, .62):
        for off, g in ((0, .9), (.17, .55)):
            i = int((b + off) * SR); m = min(int(.2 * SR), n - i)
            if m > 0:
                x[i:i + m] += g * sweep(78, 40, m, 8) * np.exp(-np.arange(m) / SR * 20)
    m = int(min(.45, dur * .5) * SR); e = int(dur * SR)
    x[e - m:e] += .55 * norm(band(noise(rng, m), 500, 3800)) * np.linspace(0, 1, m) ** 3
    return x, 0


def verb(x, rng, size=.9, wet=.16):
    n = int(size * SR)
    out = np.zeros((2, len(x) + n))
    L = 1 << int(np.ceil(np.log2(len(x) + n)))
    X = np.fft.rfft(x, L)
    for c in range(2):
        ir = band(noise(rng, n), 180, 4200) * np.exp(-np.arange(n) / SR * 5.5)
        ir[:int(.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        out[c] = np.fft.irfft(X * np.fft.rfft(ir, L), L)[:len(x) + n]
    return out[:, :len(x)] * wet


def build(info_path, out, seed=5):
    info = json.load(open(info_path, encoding='utf-8'))
    rng = np.random.default_rng(seed)
    dur = info['seconds']
    n = int(round(dur * SR))
    dry, amb = np.zeros(n), np.zeros(n)
    pan = np.zeros((2, n))

    def put(sig, at, lead=0, g=1.0, p=0.0, wet=True):
        i = int(at * SR) - lead
        s0 = max(0, -i); i = max(i, 0)
        m = min(len(sig) - s0, n - i)
        if m <= 0:
            return
        s = sig[s0:s0 + m] * g
        pan[0, i:i + m] += s * np.sqrt((1 - p) / 2) * 1.414
        pan[1, i:i + m] += s * np.sqrt((1 + p) / 2) * 1.414
        if wet:
            dry[i:i + m] += s

    for e in info['events']:
        side = -.25 if e.get('who') == 'A' else .25
        k = e['type']
        if k == 'whoosh':
            w, lead = whoosh(rng, e["power"], e["kind"] != "roundhouse")
            put(w, e["v"], lead, g=.42, p=side)
            put(cloth(rng, 1)[0], e['v'] + .01, g=.14, p=side)
        elif k == 'hit':
            put(hit(rng, 1, e['target'])[0], e['v'], g=.55 + .40 * e['power'])
        elif k in ('step', 'jump'):
            put(step(rng, e['power'])[0], e['v'], g=.17, p=side)
        elif k == 'fall':
            put(fall(rng, 1)[0], e['v'], g=.62, p=-.1)
        elif k == 'slowmo':
            put(slowmo(rng, e['len'])[0], e['v'], g=.20 if e['len'] > .6 else .12, wet=False)
    amb = norm(band(noise(rng, n), 120, 1500)) * .012 + norm(band(noise(rng, n), 40, 120)) * .010
    mix = pan + verb(dry, rng) + amb
    f = int(.02 * SR); mix[:, :f] *= np.linspace(0, 1, f)
    f = int(.35 * SR); mix[:, -f:] *= np.linspace(1, 0, f) ** .7
    mix = np.tanh(mix * 1.25) / np.tanh(1.25)
    mix *= .84 / np.abs(mix).max()
    pcm = (np.clip(mix.T, -1, 1) * 32767).astype('<i2')
    with wave.open(str(out), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    return dict(peak=float(np.abs(mix).max()), rms_db=float(20 * np.log10(np.sqrt((mix ** 2).mean()) + 1e-9)))
