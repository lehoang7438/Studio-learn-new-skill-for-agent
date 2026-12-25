// Texture sinh bang code. Khong tai file anh nao.
import * as THREE from 'three';
import { Noise, rng, clamp } from './math.js';

// Texture chi tiet dung chung, lat gach duoc. R: may/loang to, G: hat min, B: vet nut, A: soi doc.
export function detailTexture(seed = 7, N = 512) {
  const n = new Noise(seed), r = rng(seed), d = new Uint8Array(N * N * 4);
  const cells = 14, pts = Array.from({ length: cells * cells }, () => [r(), r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const a = n.fbm(u * 6, v * 6, 6, 6);
    const g = n.n2(u * 64, v * 64, 64) * 0.5 + n.n2(u * 128 + 9, v * 128, 128) * 0.5 + (r() - 0.5) * 0.7;
    // Worley F2-F1 = mang nut
    const wx = u * cells + n.n2(u * 16, v * 16, 16) * 0.35, wy = v * cells + n.n2(u * 16 + 5, v * 16, 16) * 0.35;
    let f1 = 9, f2 = 9; const cx = Math.floor(wx), cy = Math.floor(wy);
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const q = pts[(((cy + j) % cells + cells) % cells) * cells + (((cx + k) % cells + cells) % cells)];
      const e = Math.hypot(cx + k + q[0] - wx, cy + j + q[1] - wy); if (e < f1) { f2 = f1; f1 = e; } else if (e < f2) f2 = e;
    }
    const s = n.n2(u * 80, v * 5, 80) * 0.6 + n.n2(u * 160, v * 10 + 3, 160) * 0.4;
    d[i] = clamp(a * 0.95 + 0.5) * 255; d[i + 1] = clamp(g * 0.42 + 0.5) * 255;
    d[i + 2] = clamp((f2 - f1) * 5) * 255; d[i + 3] = clamp(s * 0.6 + 0.5) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function waterNormals(seed = 3, N = 256) {
  const n = new Noise(seed), h = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let s = 0, a = 1;
    for (let o = 0, p = 5; o < 5; o++, p *= 2) { s += (1 - Math.abs(n.n2(u * p, v * p + o * 7, p))) * a; a *= 0.48; } h[y * N + x] = s;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const g = (a, b) => h[((b + N) % N) * N + ((a + N) % N)], i = (y * N + x) * 4;
    const dx = (g(x - 1, y) - g(x + 1, y)) * 5, dy = (g(x, y - 1) - g(x, y + 1)) * 5, l = Math.hypot(dx, dy, 1);
    d[i] = (dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = clamp(g(x, y) * 0.5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function canvasTexture(w, h, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

// Chum la co alpha cho the la. hue/light chinh loai cay.
export function leafTexture({ seed = 1, colors = ['#5d7a2c', '#74903a', '#46651f', '#8aa04a'], count = 95, size = 256, long = 1 } = {}) {
  const r = rng(seed);
  return canvasTexture(size, size, (g, w) => {
    g.fillStyle = colors[0] + '00'; g.clearRect(0, 0, w, w); g.translate(w / 2, w / 2);
    for (let i = 0; i < count; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * w * 0.40, s = r.range(0.055, 0.10) * w;
      g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(a + r.range(-0.9, 0.9));
      g.fillStyle = r.pick(colors); g.beginPath(); g.moveTo(-s * long, 0); g.quadraticCurveTo(0, -s * 0.55, s * long, 0); g.quadraticCurveTo(0, s * 0.55, -s * long, 0); g.fill();
      g.strokeStyle = 'rgba(255,255,200,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore();
    }
  });
}
