// Toan dung chung: noi suy, ngau nhien co seed, nhieu Perlin.
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Lam muot KHONG phu thuoc fps. Dung cai nay thay cho lerp(a, b, 0.1) moi khung.
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export const TAU = Math.PI * 2;

export function rng(seed = 1) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (arr) => arr[(f() * arr.length) | 0];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

export class Noise {
  constructor(seed = 1) {
    const r = rng(seed), p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
    this.p = new Uint8Array(512).map((_, i) => p[i & 255]);
  }
  // Perlin 2D trong [-1, 1]. Truyen `per` (so nguyen) de lat gach duoc.
  n2(x, y, per = 256) {
    const P = this.p, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const m = (a) => (((a % per) + per) % per) & 255;
    const X = m(xi), X1 = m(xi + 1), Y = m(yi), Y1 = m(yi + 1);
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (h, a, b) => { switch (h & 7) { case 0: return a + b; case 1: return a - b; case 2: return -a + b; case 3: return -a - b; case 4: return 1.41 * a; case 5: return -1.41 * a; case 6: return 1.41 * b; default: return -1.41 * b; } };
    const a = g(P[P[X] + Y], xf, yf), b = g(P[P[X1] + Y], xf - 1, yf);
    const c = g(P[P[X] + Y1], xf, yf - 1), d = g(P[P[X1] + Y1], xf - 1, yf - 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  n3(x, y, z) { // re: trung binh 3 mat phang 2D, du cho da va nep vai
    return (this.n2(x + 31.7, y + 11.3) + this.n2(y + 71.1, z + 5.9) + this.n2(z + 17.3, x + 43.7)) * 0.62;
  }
  fbm(x, y, oct = 4, per = 0) {
    let s = 0, a = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { s += a * this.n2(x * f, y * f, per ? per * f : 256); f *= 2; a *= 0.5; }
    return s;
  }
  ridge(x, y, oct = 4) {
    let s = 0, a = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(this.n2(x * f, y * f)); s += a * n * n; f *= 2.03; a *= 0.5; }
    return s;
  }
}
