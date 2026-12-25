// Duong chay theo doan: [dai m, goc re do (+ = phai), doc %]. Moi vat tren duong song trong toa do (s = doc duong, x = ngang, + = phai).
import { clamp } from './math.js';

export class Track {
  constructor(segs, { x = 0, z = 0, heading = 0, endY = 8, bankK = 5, maxBank = 0.1 } = {}) {
    const K = [], G = []; for (const [len, deg, gr] of segs) { const n = Math.round(len), a = (deg * Math.PI) / 180; let sum = 0; const w = Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, e = Math.min(1, Math.min(u, 1 - u) / 0.28); const v = e * e * (3 - 2 * e); sum += v; return v; }); for (const v of w) { K.push((a * v) / sum); G.push(gr / 100); } }
    const blur = (A, r) => { const o = new Float64Array(A.length); let s = 0; for (let i = -r; i <= r; i++) s += A[clamp(i, 0, A.length - 1)]; for (let i = 0; i < A.length; i++) { o[i] = s / (2 * r + 1); s += A[clamp(i + r + 1, 0, A.length - 1)] - A[clamp(i - r, 0, A.length - 1)]; } return o; };
    this.k = blur(blur(K, 5), 5); this.g = blur(blur(G, 14), 14); const n = (this.n = K.length); this.len = n - 1;
    this.X = new Float64Array(n); this.Y = new Float64Array(n); this.Z = new Float64Array(n); this.H = new Float64Array(n); let drop = 0; for (let i = 0; i < n; i++) drop += this.g[i];
    let y = endY + drop, h = (heading * Math.PI) / 180; for (let i = 0; i < n; i++) { this.X[i] = x; this.Y[i] = y; this.Z[i] = z; this.H[i] = h; x += Math.sin(h); z -= Math.cos(h); y -= this.g[i]; h += this.k[i]; }
    this.B = Float64Array.from(this.k, (k) => clamp(k * bankK, -maxBank, maxBank));
  }
  _l(A, s) { s = clamp(s, 0, this.n - 1.001); const i = s | 0; return A[i] + (A[i + 1] - A[i]) * (s - i); }
  curv(s) { return this._l(this.k, s); } head(s) { return this._l(this.H, s); } slope(s) { return this._l(this.g, s); } bank(s) { return this._l(this.B, s); }
  // -> out.x,y,z tren mat duong
  pos(s, x, out) { const h = this.head(s); out.x = this._l(this.X, s) + Math.cos(h) * x; out.z = this._l(this.Z, s) + Math.sin(h) * x; out.y = this._l(this.Y, s) - x * this.bank(s); return out; }
  // Diem gan nhat (duyet tho 8m roi tinh). d>0 = ben phai
  nearest(x, z) { let b = 0, m = 1e18; for (let i = 0; i < this.n; i += 8) { const e = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (e < m) { m = e; b = i; } } for (let i = Math.max(0, b - 8), q = Math.min(this.n - 1, b + 8); i <= q; i++) { const e = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (e < m) { m = e; b = i; } } const h = this.H[b], d = (x - this.X[b]) * Math.cos(h) + (z - this.Z[b]) * Math.sin(h); return { s: b, d, dist: Math.sqrt(m), y: this.Y[b] - d * this.B[b], y0: this.Y[b] }; }
  // Ban nhanh cua soft(): tinh san tren luoi `cell` met roi noi suy. Dung khi nuong dia hinh.
  softGrid(x0, z0, x1, z1, cell, step) { const nx = Math.ceil((x1 - x0) / cell) + 2, nz = Math.ceil((z1 - z0) / cell) + 2, D = new Float32Array(nx * nz * 4); for (let j = 0, i = 0; j < nz; j++) for (let a = 0; a < nx; a++, i += 4) { const f = this.soft(x0 + a * cell, z0 + j * cell, step); D[i] = f.y; D[i + 1] = f.side; D[i + 2] = f.dist; D[i + 3] = f.s; }
    return (x, z) => { const u = clamp((x - x0) / cell, 0, nx - 1.001), v = clamp((z - z0) / cell, 0, nz - 1.001), a = u | 0, b = v | 0, p = u - a, q = v - b, i = (b * nx + a) * 4, r = i + 4, d = i + nx * 4, e = d + 4, L = (k) => (D[i + k] * (1 - p) + D[r + k] * p) * (1 - q) + (D[d + k] * (1 - p) + D[e + k] * p) * q; return { y: L(0), side: L(1), dist: L(2), s: L(3) }; }; }
  // Trung binh mem: cao do + "phia nao" khong bi gay o tam khuc cua
  soft(x, z, step = 8) { let w = 0, y = 0, sd = 0, m = 1e18, si = 0; for (let i = 0; i < this.n; i += step) { const dx = x - this.X[i], dz = z - this.Z[i], e = dx * dx + dz * dz, q = 1 / ((e + 30) * (e + 30)), h = this.H[i]; if (e < m) m = e; w += q; y += q * this.Y[i]; si += q * i; sd += (q * (dx * Math.cos(h) + dz * Math.sin(h))) / Math.sqrt(e + 1); } return { y: y / w, side: sd / w, dist: Math.sqrt(m), s: si / w }; }
}
