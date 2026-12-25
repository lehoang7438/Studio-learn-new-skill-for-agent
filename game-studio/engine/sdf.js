// Nan hinh huu co bang code: ham khoang cach (SDF) -> luoi muot (surface nets). Dung cho nguoi, thu, da, cua...
// Vat gom nhieu "lop" (da, ao, quan...). Moi lop la mot ham d(x,y,z); lop nao gan nhat quyet dinh mau.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const cap = (x, y, z, a, b, ra, rb = ra) => { // con nhong hai dau ban kinh khac nhau
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1); h = h < 0 ? 0 : h > 1 ? 1 : h;
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
};
export const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return (k - 1) * Math.min(r[0], r[1], r[2]) * (k > 1 ? 1 : 1); };
export const box = (x, y, z, c, h, r = 0.02) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; };
export const smin = (a, b, k = 0.05) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// layers: [{d(x,y,z), color: '#hex' | (x,y,z)=>THREE.Color}]
// Moi lop thanh mot vo kin rieng: ranh gioi ao/quan do depth buffer cat nen sac net tung pixel.
// (Gop chung mot luoi thi ranh mau bi rang cua theo o luoi - loi da gap that.)
export function meshLayers(layers, o) { const L = layers.map((l) => meshOne([l], o)), g = mergeGeometries(L); g.userData.parts = L.map((q) => q.attributes.position.count); return g; }
// Doi mau theo lop, dung chung hinh: nguoi thu hai chi ton mot mang mau.
export function recolor(g, colors) { const o = g.clone(), n = g.attributes.position.count, C = new Float32Array(n * 3); let i = 0; g.userData.parts.forEach((k, j) => { const c = new THREE.Color(colors[j]); for (let e = i + k; i < e; i++) { C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; } }); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); return o; }
function meshOne(layers, { min, max, res }) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / res) + 1), [X, Y, Z] = n, S = new Float32Array(X * Y * Z);
  const F = (x, y, z) => { let m = 1e9; for (const l of layers) { const d = l.d(x, y, z); if (d < m) m = d; } return m; };
  const Q = 5, lim = Q * res * 1.05;      // khoi 5x5x5: tam xa be mat thi khoi tinh tung o (nhanh ~4 lan)
  for (let k0 = 0; k0 < Z; k0 += Q) for (let j0 = 0; j0 < Y; j0 += Q) for (let a0 = 0; a0 < X; a0 += Q) { const c = F(min[0] + (a0 + 2) * res, min[1] + (j0 + 2) * res, min[2] + (k0 + 2) * res), skip = Math.abs(c) > lim; for (let k = k0; k < Math.min(Z, k0 + Q); k++) for (let j = j0; j < Math.min(Y, j0 + Q); j++) for (let a = a0; a < Math.min(X, a0 + Q); a++) S[(k * Y + j) * X + a] = skip ? c : F(min[0] + a * res, min[1] + j * res, min[2] + k * res); }
  const at = (a, j, k) => S[(k * Y + j) * X + a], id = new Int32Array(X * Y * Z).fill(-1), P = [], I = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let a = 0; a < X - 1; a++) {
    const v = [at(a, j, k), at(a + 1, j, k), at(a, j + 1, k), at(a + 1, j + 1, k), at(a, j, k + 1), at(a + 1, j, k + 1), at(a, j + 1, k + 1), at(a + 1, j + 1, k + 1)]; let x = 0, y = 0, z = 0, c = 0;
    for (const [p, q] of E) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); x += (p & 1) + ((q & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; c++; }
    if (c) { id[(k * Y + j) * X + a] = P.length / 3; P.push(min[0] + (a + x / c) * res, min[1] + (j + y / c) * res, min[2] + (k + z / c) * res); }
  }
  const V = (a, j, k) => id[(k * Y + j) * X + a], quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let a = 1; a < X - 1; a++) {
    const s = at(a, j, k) < 0;
    if (s !== at(a + 1, j, k) < 0) quad(V(a, j - 1, k - 1), V(a, j, k - 1), V(a, j, k), V(a, j - 1, k), s);
    if (s !== at(a, j + 1, k) < 0) quad(V(a - 1, j, k - 1), V(a - 1, j, k), V(a, j, k), V(a, j, k - 1), s);
    if (s !== at(a, j, k + 1) < 0) quad(V(a - 1, j - 1, k), V(a, j - 1, k), V(a, j, k), V(a - 1, j, k), s);
  }
  const N = new Float32Array(P.length), C = new Float32Array(P.length), e = res * 0.6, cs = layers.map((l) => (typeof l.color === 'function' ? l.color : new THREE.Color(l.color)));
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = F(x + e, y, z) - F(x - e, y, z), b = F(x, y + e, z) - F(x, y - e, z), c = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l;
    let m = 1e9, w = 0; layers.forEach((L, q) => { const d = L.d(x, y, z); if (d < m) { m = d; w = q; } }); const k = typeof cs[w] === 'function' ? cs[w](x, y, z) : cs[w]; C[i] = k.r; C[i + 1] = k.g; C[i + 2] = k.b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); return g;
}
