// Nan hinh huu co bang code: ham khoang cach (SDF) -> luoi muot (surface nets). Dung cho nguoi, thu, da, cua...
// Vat gom nhieu "lop" (da, ao, quan...). Moi lop la mot ham d(x,y,z); lop nao gan nhat quyet dinh mau.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const cap = (x, y, z, a, b, ra, rb = ra) => { // con nhong hai dau ban kinh khac nhau
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1); h = h < 0 ? 0 : h > 1 ? 1 : h;
  const X = px - bx * h, Y = py - by * h, Z = pz - bz * h; return Math.sqrt(X * X + Y * Y + Z * Z) - (ra + (rb - ra) * h);   // sqrt nhanh hon Math.hypot ~10 lan
};
export const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.sqrt(a * a + b * b + d * d); return (k - 1) * Math.min(r[0], r[1], r[2]); };
export const box = (x, y, z, c, h, r = 0.02) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; };
export const smin = (a, b, k = 0.05) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// Lop can chi tiet hon (mat, tay...) thi them at: { min, max, res } rieng. mirror: chi nan nua x>0 roi lat guong (tay, chan, giay).
// layers: [{d(x,y,z), color: '#hex' | (x,y,z)=>THREE.Color}]
// Moi lop thanh mot vo kin rieng: ranh gioi ao/quan do depth buffer cat nen sac net tung pixel.
// (Gop chung mot luoi thi ranh mau bi rang cua theo o luoi - loi da gap that.)
// Lop co san hinh (geo) thi dung luon. o.detail < 1: nan tho hon cho nhan vat dung xa.
export function meshLayers(layers, o = {}) { const L = layers.map((l) => { const b = { ...o, ...l.at }, q = l.geo || meshOne([l], { ...b, res: b.res / (o.detail || 1) }); return l.mirror ? mergeGeometries([q, flipX(q)]) : q; }), g = mergeGeometries(L); g.userData.parts = L.map((q) => q.attributes.position.count); return g; }
const flipX = (g) => { const o = g.clone(), P = o.attributes.position, N = o.attributes.normal, I = o.index.array; for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); } for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } return o; };
// Doi mau theo lop, dung chung hinh: nguoi thu hai chi ton mot mang mau.
export function recolor(g, colors) { const o = g.clone(), n = g.attributes.position.count, C = new Float32Array(n * 3), S = g.attributes.color.array; let i = 0; g.userData.parts.forEach((k, j) => { const c = new THREE.Color(colors[j]); for (let e = i + k; i < e; i++) { C[i * 3] = c.r * S[i * 3]; C[i * 3 + 1] = c.g * S[i * 3 + 1]; C[i * 3 + 2] = c.b * S[i * 3 + 2]; } }); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); return o; }
function meshOne(layers, { min, max, res }) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / res) + 1), [X, Y, Z] = n, S = new Float32Array(X * Y * Z);
  const F = (x, y, z) => { let m = 1e9; for (const l of layers) { const d = l.d(x, y, z); if (d < m) m = d; } return m; };
  const Q = 5, W = 15, lim = Q * res * 1.05, far = W * res * 1.05;      // hai cap khoi (15 roi 5 o): tam xa be mat thi khoi tinh tung o
  const fill = (a0, j0, k0, s, c) => { for (let k = k0; k < Math.min(Z, k0 + s); k++) for (let j = j0; j < Math.min(Y, j0 + s); j++) S.fill(c, (k * Y + j) * X + a0, (k * Y + j) * X + Math.min(X, a0 + s)); };
  for (let k1 = 0; k1 < Z; k1 += W) for (let j1 = 0; j1 < Y; j1 += W) for (let a1 = 0; a1 < X; a1 += W) { const C = F(min[0] + (a1 + 7) * res, min[1] + (j1 + 7) * res, min[2] + (k1 + 7) * res); if (Math.abs(C) > far) { fill(a1, j1, k1, W, C); continue; }
  for (let k0 = k1; k0 < Math.min(Z, k1 + W); k0 += Q) for (let j0 = j1; j0 < Math.min(Y, j1 + W); j0 += Q) for (let a0 = a1; a0 < Math.min(X, a1 + W); a0 += Q) { const c = F(min[0] + (a0 + 2) * res, min[1] + (j0 + 2) * res, min[2] + (k0 + 2) * res), skip = Math.abs(c) > lim; for (let k = k0; k < Math.min(Z, k0 + Q); k++) for (let j = j0; j < Math.min(Y, j0 + Q); j++) for (let a = a0; a < Math.min(X, a0 + Q); a++) S[(k * Y + j) * X + a] = skip ? c : F(min[0] + a * res, min[1] + j * res, min[2] + k * res); } }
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
    const x = P[i], y = P[i + 1], z = P[i + 2], p = F(x + e, y - e, z - e), q = F(x - e, y - e, z + e), r = F(x - e, y + e, z - e), s = F(x + e, y + e, z + e), a = p - q - r + s, b = -p - q + r + s, c = -p + q - r + s, l = Math.sqrt(a * a + b * b + c * c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l;
    const h = Math.max(-0.5 * res, Math.min(0.5 * res, ((p + q + r + s) * e) / l)); P[i] -= N[i] * h; P[i + 1] -= N[i + 1] * h; P[i + 2] -= N[i + 2] * h;   // keo dinh ve dung mat 0 (mot buoc Newton, khong ton them phep do): het gon bac thang
    let m = 1e9, w = 0; if (layers.length > 1) layers.forEach((L, q) => { const d = L.d(x, y, z); if (d < m) { m = d; w = q; } }); const k = typeof cs[w] === 'function' ? cs[w](x, y, z) : cs[w]; C[i] = k.r; C[i + 1] = k.g; C[i + 2] = k.b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); return g;
}
