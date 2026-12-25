// Hinh the nguoi theo BANG GIAI PHAU. Cao 1,77 m = 7,8 dau. Dung nghi: dung thang, mat huong -z, tay phai o +x, tay dang cheo xuong.
// Moi dong trong bang = mot khoi xuong/co (don vi met). Muon sua dang nguoi thi sua SO o day, khong sua thuat toan.
// Chi tiet nho hon ~4 mm (long mi, vien moi, duong chi...) khong nan bang luoi ma ve bang shader: xem bodypaint.js.
import * as THREE from 'three';
import { cap, smin } from './sdf.js';
import { Noise, rng, clamp, lerp, smooth } from './math.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const REST = {
  pelvis: V(0, 0.95, 0), chest: V(0, 1.24, 0.005), neck: V(0, 1.47, 0.005), head: V(0, 1.58, -0.01),
  sh: V(0.175, 1.405, 0.005), el: V(0.40, 1.21, 0.01), wr: V(0.605, 1.035, -0.01), hip: V(0.092, 0.92, 0), kn: V(0.125, 0.50, -0.012), an: V(0.145, 0.095, 0.02), ball: V(0.150, 0.012, -0.100),
};
const R = REST, U = R.el.clone().sub(R.sh).normalize(), F = R.wr.clone().sub(R.el).normalize();   // truc canh tay, truc cang tay

// ---- khoi co ban ----
export const elp = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.sqrt(a * a + b * b + d * d), e = a / r[0], f = b / r[1], g = d / r[2], k1 = Math.sqrt(e * e + f * f + g * g); return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1; };
const mus = (x, y, z, a, b, ra, rb, u, p) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h; const X = px - bx * h, Y = py - by * h, Z = pz - bz * h; return Math.sqrt(X * X + Y * Y + Z * Z) - (ra + (rb - ra) * h + u * Math.sin(Math.PI * Math.pow(h, p))); };
const smax = (a, b, k) => -smin(-a, -b, k);
const E = (c, r, k = 0.02) => ({ t: 0, c, r, k });                                      // khoi bau duc: tam, ban kinh, do hoa
const C = (a, b, ra, rb, k = 0.02) => ({ t: 1, a, b, ra, rb, k });                      // con nhong: hai dau, hai ban kinh
const M = (a, b, ra, rb, u, p = 1, k = 0.02) => ({ t: 2, a, b, ra, rb, u, p, k });      // bap co: phinh them u o giua, p<1 thi dinh lech ve dau a
const solid = (L) => (x, y, z) => { let d = 1e9; for (let i = 0; i < L.length; i++) { const r = L[i], e = r.t === 0 ? elp(x, y, z, r.c, r.r) : r.t === 1 ? cap(x, y, z, r.a, r.b, r.ra, r.rb) : mus(x, y, z, r.a, r.b, r.ra, r.rb, r.u, r.p); d = i ? smin(d, e, r.k) : e; } return d; };
const on = (o, ...k) => { const p = o.clone(); for (let i = 0; i < k.length; i += 2) p.addScaledVector(k[i], k[i + 1]); return p.toArray(); };   // diem = goc + truc*so + ...

// ---- DAU ---- cam 1,546 .. dinh 1,772 (22,6 cm); mat o giua dau; ba phan bang nhau: chan toc - may - chan mui - cam
export const FACE = { eye: [0.0320, 1.6580, -0.0735], eyeR: 0.0118, mouthY: 1.5893 };
const CORE = solid([E([0, 1.688, 0.016], [0.0750, 0.0835, 0.0930]), E([0, 1.700, -0.026], [0.0640, 0.0540, 0.0650], 0.030)]);
const SKULL = solid([
  E([0, 1.688, 0.016], [0.0750, 0.0835, 0.0930]), E([0, 1.700, -0.026], [0.0640, 0.0540, 0.0650], 0.030),       // hop so, tran
  E([0, 1.638, -0.034], [0.0585, 0.0640, 0.0520], 0.030),                                                        // khoi giua mat
  C([0.036, 1.638, -0.0635], [0.0585, 1.647, -0.026], 0.0138, 0.0105, 0.024),                                    // go ma
  E([0.035, 1.606, -0.055], [0.0200, 0.0220, 0.0190], 0.022),                                                    // ma
  E([0, 1.600, -0.064], [0.0290, 0.0270, 0.0295], 0.026),                                                        // vom mieng
  C([0.0500, 1.640, 0.000], [0.0425, 1.596, -0.004], 0.0116, 0.0138, 0.032),                                     // nganh ham
  C([0.0425, 1.593, -0.006], [0.0130, 1.5615, -0.0735], 0.0142, 0.0140, 0.028),                                  // than ham
  E([0, 1.586, -0.038], [0.0390, 0.0310, 0.0400], 0.020),                                                        // san mieng
  E([0, 1.5590, -0.0790], [0.0175, 0.0125, 0.0125], 0.018),                                                      // cam
  C([0.0100, 1.6775, -0.0875], [0.0320, 1.6805, -0.0840], 0.0082, 0.0074, 0.016), C([0.0320, 1.6805, -0.0840], [0.0515, 1.6775, -0.0655], 0.0074, 0.0056, 0.014),   // go may
]);
const NOSE = solid([
  C([0, 1.6690, -0.0835], [0, 1.6300, -0.1010], 0.0078, 0.0088), E([0, 1.6235, -0.1035], [0.0112, 0.0094, 0.0104], 0.012),   // song mui, dau mui
  E([0.0118, 1.6188, -0.0955], [0.0076, 0.0076, 0.0106], 0.007), C([0, 1.6170, -0.1040], [0, 1.6125, -0.0930], 0.0046, 0.0050, 0.007),   // canh mui, tru mui
]);
const EA = 0.44, ET = 0.17, EN = [Math.cos(EA), 0, -Math.sin(EA)], EB = [Math.sin(EA), 0, Math.cos(EA)];   // tai: xoe ra 25 do, nga sau 10 do
function ear(a, y, z) {
  const px = a - 0.0745, py = y - 1.6440, pz = z - 0.0150; if (px * px + py * py + pz * pz > 0.0030) return 0.02;
  const w = px * EN[0] + pz * EN[2], b = px * EB[0] + pz * EB[2], u = b * Math.cos(ET) - py * Math.sin(ET), v = py * Math.cos(ET) + b * Math.sin(ET), hw = v > 0 ? 0.0178 : 0.0178 + v * 0.22;
  const q = (Math.sqrt((u / hw) ** 2 + (v / 0.0315) ** 2) - 1) * 0.0165, plate = smax(q, Math.abs(w + 0.0015) - 0.0022, 0.003), helix = Math.sqrt((q + 0.0025) ** 2 + (w - 0.0022) ** 2) - (u < -0.008 && v < 0.012 ? 0.0016 : 0.0031);
  let d = smin(plate, helix, 0.003); d = smin(d, elp(u, v, w, [-0.0125, -0.002, 0.0015], [0.0036, 0.0065, 0.0036]), 0.004);   // binh nhi
  d = smin(d, elp(u, v, w, [0.0055, 0.004, 0.0005], [0.0035, 0.0150, 0.0036]), 0.004); return smax(d, -elp(u, v, w, [-0.0035, -0.004, 0.0062], [0.0085, 0.0125, 0.0068]), 0.003);   // doi vanh, long loa tai
}
export function headD(x, y, z) {
  const a = Math.abs(x); let d = SKULL(a, y, z);
  if (z < -0.03) {
    d = smax(d, -elp(a, y, z, [0.0345, 1.6600, -0.1002], [0.0230, 0.0105, 0.0170]), 0.012);                      // hoc mat
    d = smin(d, elp(a, y, z, [0.0320, 1.6572, -0.0728], [0.0182, 0.0118, 0.0130]), 0.008);                       // cau mat + mi
    d = smin(d, NOSE(a, y, z), 0.011);                                                                           // mui (lo mui ve bang shader)
    d = smax(d, -cap(a, y, z, [0, 1.6085, -0.0955], [0, 1.6000, -0.0980], 0.0024, 0.0030), 0.004);                // nhan trung
    const up = cap(a, y, z, [0.0055, 1.5940, -0.0905], [0.0220, 1.5906, -0.0815], 0.0056, 0.0022), lo = cap(a, y, z, [0, 1.5838, -0.0890], [0.0195, 1.5886, -0.0812], 0.0064, 0.0022); d = smin(d, smin(up, lo, 0.0012), 0.006);   // moi
    d = smax(d, -cap(a, y, z, [0, FACE.mouthY, -0.0990], [0.0235, FACE.mouthY + 0.0006, -0.0850], 0.0012, 0.0010), 0.0015);   // khe moi
  }
  return smin(d, ear(a, y, z), 0.005);
}

const NECK = solid([C([0, 1.440, 0.014], [0, 1.590, 0.014], 0.0580, 0.0530), C([0.050, 1.612, 0.022], [0.014, 1.440, -0.040], 0.0095, 0.0080, 0.020), C([0, 1.572, -0.034], [0, 1.490, -0.016], 0.0200, 0.0300, 0.030), E([0, 1.516, -0.040], [0.0085, 0.0130, 0.0090], 0.018)]);   // cot co, co uc don chum, duoi cam, yet hau
// ---- TOC ---- chan toc = do cao theo goc quanh dau (0 = truoc mat, pi = gay). Ban GLSL sinh tu chinh bang nay.
export const HAIRLINE = [[0, 1.7360], [0.30, 1.7378], [0.58, 1.7405], [0.80, 1.7290], [0.97, 1.7010], [1.05, 1.6700], [1.10, 1.6520], [1.26, 1.6470], [1.34, 1.6660], [1.46, 1.6870], [1.78, 1.6890], [1.98, 1.6560], [2.28, 1.6170], [2.62, 1.6010], [3.15, 1.5985]];
export function hairline(a, z) { const f = Math.atan2(a, -(z - 0.012)); let y = HAIRLINE[0][1]; for (let i = 1; i < HAIRLINE.length; i++) y = lerp(y, HAIRLINE[i][1], smooth(HAIRLINE[i - 1][0], HAIRLINE[i][0], f)); return y; }
// Kieu toc: hai ben va gay cat ngan mo dan, tren dai vuot lech sang phai va ra sau
const thick = (y, z) => lerp(0.0022, 0.0062, smooth(1.672, 1.728, y)) + lerp(0.0040, 0.0100, smooth(0.030, -0.050, z)) * smooth(1.722, 1.752, y);
const hairD = (x, y, z) => { const a = Math.abs(x), up = y - hairline(a, z), c = CORE(x, y, z); return (y < 1.69 && z > 0 ? smin(c, NECK(a, y, z), 0.024) : c) - (up < 0 ? -0.004 : thick(y, z) * smooth(0, 0.022, up) - 0.0012 * smooth(0.005, 0, up)); };
const grad = (f, p, o) => { const e = 0.001; return o.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); };
function hairTufts(seed, count) { // tung lon toc: moc tu lop nen, cong theo chieu chai; ca cum nho cung nghieng mot kieu nen ra "mang" toc chu khong ra long nhim
  const r = rng(seed), n = new Noise(seed), P = [], N = [], S = [], I = [], p = V(), nn = V(), fl = V(), D = V(), q = V(), t = V(), b = V(), m = V(), c = V();
  for (let i = 0; i < count; i++) {
    const az = (i * 2.39996) % (2 * Math.PI) + r.range(-0.1, 0.1), sy = lerp(-0.42, 0.9995, Math.pow((i + r()) / count, 0.92)), cy = Math.sqrt(1 - sy * sy); D.set(Math.sin(az) * cy, sy, -Math.cos(az) * cy); p.set(0, 1.695, 0.010); for (let k = 0; k < 24; k++) p.addScaledVector(D, Math.max(-0.02, -hairD(p.x, p.y, p.z)) * 0.95);
    const up = p.y - hairline(Math.abs(p.x), p.z); if (up < 0.0020) continue; grad(hairD, p, nn);
    const top = smooth(1.716, 1.744, p.y), front = smooth(-0.005, -0.065, p.z), back = smooth(0.045, 0.085, p.z), edge = smooth(0.022, 0.003, up), n1 = n.n2(p.x * 42 + 3, p.z * 42), n2 = n.n2(p.x * 42 - 9, p.z * 42 + 5);
    fl.set(p.x * 1.2, -1, 0.45 + 0.3 * smooth(-0.02, -0.05, p.z)).lerp(q.set(0.80, 0, 0.42 + n1 * 0.55), top).lerp(q.set(p.x * 2, -1, 0.1), back * (1 - top * 0.5)); fl.x += n2 * 0.35 * top + r.range(-0.10, 0.10); fl.z += r.range(-0.10, 0.10); fl.addScaledVector(nn, -fl.dot(nn)).normalize();
    const len = lerp(0.0150 * smooth(0, 0.030, up) + 0.0050, lerp(0.0270, 0.0400, front), top) * r.range(0.78, 1.15) * lerp(1, 0.75, back * top), lift = lerp(0.27 * smooth(0, 0.030, up) + 0.05, lerp(0.42, 1.05, front * edge) + n1 * 0.28, top) * r.range(0.7, 1.3), wd = lerp(0.0021, 0.0029, top) * r.range(0.8, 1.2), sh = r.range(0.72, 1.32) * (1 + n2 * 0.25), base = P.length / 3, SEG = top > 0.3 ? 4 : 2; q.copy(p).addScaledVector(nn, lerp(-0.0007, -0.0022, top));
    for (let j = 0; j <= SEG; j++) { const u = j / SEG; t.copy(fl).addScaledVector(nn, lift * (1 - u * 1.15) - u * u * 0.22 * top).normalize(); b.crossVectors(t, nn).normalize(); m.crossVectors(b, t).normalize(); if (j) q.addScaledVector(t, len / SEG); const e = wd * Math.pow(1 - u, 0.55) * (0.60 + 0.40 * smooth(0, 0.25, u)) + 1e-5, g = sh * lerp(lerp(0.62, 0.48, top), lerp(1.30, 1.15, top), u);
      for (const [x, y] of [[-1, 0], [0, 0.60], [1, 0]]) { c.copy(q).addScaledVector(b, x * e).addScaledVector(m, y * e); P.push(c.x, c.y, c.z); c.copy(m).multiplyScalar(y ? 0.9 : 0.4).addScaledVector(b, x * 0.60).addScaledVector(nn, 0.6).normalize(); N.push(c.x, c.y, c.z); S.push(g, g, g); }
      if (j) for (let k0 = 0; k0 < 3; k0++) { const A = base + (j - 1) * 3 + k0, B = base + (j - 1) * 3 + ((k0 + 1) % 3); I.push(A, A + 3, B); if (j < SEG) I.push(B, A + 3, B + 3); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I); return g;
}

// ---- THAN ---- (tran, chua ao)
const TORSO = solid([
  E([0, 1.290, 0.008], [0.1560, 0.1900, 0.1040]),                                                                // long nguc
  E([0.066, 1.330, -0.062], [0.0760, 0.0540, 0.0420], 0.034),                                                    // co nguc
  C([0.030, 1.428, 0.014], [0.166, 1.402, 0.004], 0.0470, 0.0480, 0.045),                                        // dai vai
  C([0.020, 1.510, 0.044], [0.155, 1.430, 0.016], 0.0190, 0.0190, 0.034),                                        // co thang
  C([0.016, 1.441, -0.049], [0.150, 1.447, -0.012], 0.0080, 0.0085, 0.016),                                      // xuong don
  E([0.082, 1.330, 0.066], [0.0700, 0.0950, 0.0420], 0.040), E([0.106, 1.235, 0.016], [0.0520, 0.1100, 0.0700], 0.040),   // ba vai, co xo
  E([0, 1.085, 0.004], [0.1320, 0.1500, 0.0930], 0.055), E([0, 0.945, 0.008], [0.1570, 0.0900, 0.1060], 0.050),   // eo, hong
]);
// Lo co ao = phan o TREN mat phang nghieng (truoc thap, sau cao) va TRONG ong bau duc quanh co. Am = ben trong lo.
export const COLLAR = { y: 1.4650, k: 0.44, a: 0.0790, c: 0.0930, z: 0.0120, r: 0.018 };
const open = (a, y, z) => smax((COLLAR.y + COLLAR.k * z - y) * 0.915, (Math.sqrt((a / COLLAR.a) ** 2 + ((z - COLLAR.z) / COLLAR.c) ** 2) - 1) * COLLAR.a, COLLAR.r);
const skinTop = (x, y, z) => { const a = Math.abs(x); let d = smin(headD(x, y, z), NECK(a, y, z), 0.024); if (y < 1.56) d = smax(smin(d, TORSO(a, y, z), 0.026), open(a, y, z) - 0.014, 0.006); return d; };

// ---- TAY ---- Zf = phia truoc (ngon cai), Pu = phia tren/ngoai
const Zf = V(0, 0, -1), Pu = V(0.65, 0.76, 0), up = R.sh.distanceTo(R.el);
const ARM = solid([
  C(R.sh.toArray(), R.el.toArray(), 0.0440, 0.0350),
  M(on(R.sh, U, 0.060, Zf, 0.013), on(R.sh, U, 0.262, Zf, 0.012), 0.0260, 0.0180, 0.0125, 0.95, 0.022),          // bap tay truoc
  M(on(R.sh, U, 0.055, Zf, -0.014, Pu, -0.006), on(R.sh, U, 0.240, Zf, -0.012), 0.0280, 0.0190, 0.0110, 0.80, 0.022),   // bap tay sau
  E(on(R.el, Zf, -0.012, Pu, 0.002), [0.0270, 0.0270, 0.0250], 0.018),                                           // cui cho
  C(R.el.toArray(), R.wr.toArray(), 0.0330, 0.0205, 0.020),
  M(on(R.el, U, -0.030, Zf, 0.012, Pu, 0.010), on(R.el, F, 0.165, Zf, 0.008), 0.0190, 0.0120, 0.0130, 0.75, 0.020),    // co canh tay quay
  M(on(R.el, F, 0.004, Zf, 0.003, Pu, -0.012), on(R.el, F, 0.185, Pu, -0.004), 0.0200, 0.0110, 0.0125, 0.70, 0.020),  // nhom gap
  M(on(R.el, F, 0.010, Zf, -0.010, Pu, 0.006), on(R.el, F, 0.180, Zf, -0.004), 0.0190, 0.0110, 0.0100, 0.70, 0.020),  // nhom duoi
  C(on(R.wr, F, -0.055, Zf, 0.007), on(R.wr, F, 0.004, Zf, 0.0085), 0.0160, 0.0168, 0.014), C(on(R.wr, F, -0.055, Zf, -0.007), on(R.wr, F, 0.004, Zf, -0.0085), 0.0160, 0.0172, 0.014),   // hai dau xuong co tay: det ngang
]);
// Ban tay: he truc rieng u (huong ngon), n (long ban tay), t (phia ngon cai). curl = do gap tung dot ngon
const HT = Zf.clone().addScaledVector(F, -Zf.dot(F)).normalize(), HN = new THREE.Vector3().crossVectors(HT, F);
const hp = (u, n, t) => [R.wr.x + F.x * u + HN.x * n + HT.x * t, R.wr.y + F.y * u + HN.y * n + HT.y * t, R.wr.z + F.z * u + HN.z * n + HT.z * t];
function handRows(kind) {
  const cu = kind === 'fist' ? [66, 92, 62] : [14, 24, 20], L = [
    C(hp(-0.004, 0, 0.009), hp(0.074, -0.002, 0.026), 0.0160, 0.0118), C(hp(-0.004, 0, 0.002), hp(0.078, -0.003, 0.008), 0.0165, 0.0120, 0.012), C(hp(-0.004, 0, -0.003), hp(0.074, -0.002, -0.010), 0.0160, 0.0115, 0.012), C(hp(-0.002, 0, -0.009), hp(0.066, 0, -0.027), 0.0150, 0.0108, 0.012),   // bon xuong ban
    E(hp(0.036, 0.012, 0.024), [0.0215, 0.0200, 0.0165], 0.014), E(hp(0.040, 0.011, -0.020), [0.0190, 0.0190, 0.0130], 0.014)];   // mo cai, mo ut
  const fg = [[0.0275, 0.082, 0.044, 0.026, 0.019, 0.0094], [0.0090, 0.086, 0.048, 0.029, 0.020, 0.0096], [-0.0095, 0.083, 0.044, 0.027, 0.019, 0.0090], [-0.0270, 0.074, 0.035, 0.020, 0.017, 0.0080]];
  for (const [t, u0, a, b, c, w] of fg) { let u = u0, n = -0.002, g = 0, T = t; [a, b, c].forEach((len, i) => { g += (cu[i] * Math.PI) / 180; const u1 = u + Math.cos(g) * len, n1 = n + Math.sin(g) * len, T1 = T * (kind === 'fist' ? 0.985 : 1.03), w0 = w * (1 - i * 0.07), k = i ? 0.004 : 0.007; L.push(C(hp(u, n, T), hp(u1, n1, T1), w0, w0 * 0.93, k)); u = u1; n = n1; T = T1; }); }
  if (kind === 'fist') L.push(C(hp(0.014, 0.010, 0.026), hp(0.050, 0.026, 0.042), 0.0140, 0.0115, 0.010), C(hp(0.050, 0.026, 0.042), hp(0.078, 0.044, 0.031), 0.0115, 0.0102, 0.004), C(hp(0.078, 0.044, 0.031), hp(0.084, 0.053, 0.012), 0.0100, 0.0086, 0.003), E(hp(0.074, 0.030, 0.002), [0.024, 0.024, 0.036], 0.004));   // ngon cai gac len ngon tro; long nam dam dac (khong lot sang)
  else L.push(C(hp(0.012, 0.008, 0.024), hp(0.050, 0.016, 0.050), 0.0140, 0.0112, 0.010), C(hp(0.050, 0.016, 0.050), hp(0.080, 0.020, 0.058), 0.0112, 0.0100, 0.004), C(hp(0.080, 0.020, 0.058), hp(0.103, 0.021, 0.060), 0.0098, 0.0080, 0.004));
  return L;
}

// ---- CHAN ----
const LEG = solid([
  C([0.094, 0.900, 0.000], [0.125, 0.520, -0.010], 0.0800, 0.0470),
  M([0.102, 0.840, -0.026], [0.123, 0.555, -0.030], 0.0500, 0.0240, 0.0130, 0.80, 0.030), M([0.138, 0.800, -0.004], [0.150, 0.560, -0.014], 0.0340, 0.0170, 0.0100, 0.90, 0.026),   // dui truoc, dui ngoai
  E([0.098, 0.568, -0.026], [0.0250, 0.0430, 0.0250], 0.022), M([0.098, 0.820, 0.028], [0.120, 0.540, 0.020], 0.0440, 0.0210, 0.0110, 0.80, 0.030),   // co rong trong, dui sau
  E([0.125, 0.500, -0.006], [0.0480, 0.0480, 0.0450], 0.024), E([0.125, 0.510, -0.0440], [0.0215, 0.0265, 0.0130], 0.012), E([0.129, 0.462, -0.0420], [0.0130, 0.0150, 0.0090], 0.012),   // goi, banh che, loi cu chay
  C([0.127, 0.460, -0.016], [0.142, 0.115, 0.006], 0.0370, 0.0245, 0.024),                                       // xuong chay
  M([0.110, 0.452, 0.018], [0.130, 0.235, 0.028], 0.0240, 0.0130, 0.0225, 0.72, 0.020), M([0.144, 0.456, 0.016], [0.150, 0.262, 0.024], 0.0220, 0.0120, 0.0185, 0.66, 0.018),   // hai dau bap chan
  C([0.138, 0.270, 0.030], [0.145, 0.095, 0.0440], 0.0200, 0.0100, 0.022), M([0.142, 0.440, -0.018], [0.142, 0.190, -0.004], 0.0210, 0.0130, 0.0060, 0.8, 0.016),   // gan got, co chay truoc
  E([0.1205, 0.100, 0.012], [0.0105, 0.0150, 0.0140], 0.016), E([0.1695, 0.090, 0.020], [0.0100, 0.0150, 0.0130], 0.016),   // hai mat ca
]);

// ---- GIAY ----
const cap2 = (x, z, a, b, ra, rb) => cap(x, 0, z, [a[0], 0, a[1]], [b[0], 0, b[1]], ra, rb);
const print2 = (a, z) => smin(smin(cap2(a, z, [0.1430, 0.0560], [0.1445, -0.0200], 0.0340, 0.0315), cap2(a, z, [0.1445, -0.0200], [0.1500, -0.1000], 0.0315, 0.0462), 0.020), cap2(a, z, [0.1500, -0.1000], [0.1520, -0.1470], 0.0462, 0.0350), 0.015);
const soleD = (a, y, z) => { const top = lerp(0.0310, 0.0235, smooth(0.05, -0.12, z)) + 0.010 * smooth(-0.135, -0.185, z), bot = 0.0125 * smooth(-0.112, -0.185, z) + 0.008 * smooth(0.052, 0.092, z); return smax(smax(print2(a, z) - 0.0035 * (1 - clamp(y / 0.03)) + 0.0022 * smooth(0.012, 0.018, y) * smooth(0.024, 0.018, y), y - top, 0.007), bot - y, 0.006); };
const UPPER = solid([E([0.1440, 0.0540, 0.0370], [0.0335, 0.0500, 0.0470]), E([0.1470, 0.0460, -0.0340], [0.0350, 0.0440, 0.0720], 0.030), E([0.1500, 0.0360, -0.1050], [0.0430, 0.0290, 0.0640], 0.028), E([0.1515, 0.0320, -0.1460], [0.0345, 0.0235, 0.0330], 0.020), C([0.1450, 0.070, 0.022], [0.1450, 0.115, 0.024], 0.0425, 0.0430, 0.018)]);
const collarY = (z) => 0.0900 + 0.020 * smooth(0.025, 0.065, z) + 0.016 * smooth(0.002, -0.028, z);
const upperD = (a, y, z) => { const u = UPPER(a, y, z), q = y - collarY(z); return smin(smax(smax(u, q, 0.004), 0.018 - y, 0.004), Math.sqrt((u + 0.002) ** 2 + q * q) - 0.0062, 0.004); };
function laceRows() { // day giay: do be mat mu giay roi vat day qua
  const top = (a, z) => { let y = 0.14; for (let i = 0; i < 60; i++) { const d = UPPER(a, y, z); if (d < 2e-4) break; y -= d * 0.8; } return y; }, L = [];
  for (let i = 0; i < 5; i++) { const z = -0.026 - i * 0.0165, w = 0.0185 + i * 0.0012, c = 0.1470 + i * 0.0008, s = i % 2 ? 1 : -1, p = [-1, -0.68, -0.34, 0, 0.34, 0.68, 1].map((k) => { const a = c + k * w, q = z + k * s * 0.0042; return [a, top(a, q) + 0.0014 - (Math.abs(k) === 1 ? 0.0022 : 0), q]; }); for (let j = 0; j < 6; j++) L.push(C(p[j], p[j + 1], 0.0026, 0.0026, 0.0012)); }
  for (const s of [-1, 1]) L.push(M([0.1465, top(0.1465, -0.022) + 0.004, -0.022], [0.1465 + s * 0.021, top(0.1465 + s * 0.021, -0.034) + 0.004, -0.034], 0.0024, 0.0024, 0.0022, 1, 0.0015)); return L;   // no
}

// ---- BO DO + THU TU LOP ---- m = ma vat lieu (bodypaint.js doc), kind = cach gan xuong
export const MAT = { skin: 0, shirt: 1, pants: 2, shoe: 3, sole: 4, hair: 5, sock: 6, glove: 7, helmet: 8, lace: 9 };
export const CUT = { shirtHem: 0.880, shortHem: 0.622, sock: 0.158, sleeveR: 0.0570 };
export function humanLayers({ sleeves = 0.55, shorts = false, helmet = null, hand = 'open', gloves = false, hairSeed = 7, detail = 1 } = {}) {
  const n = new Noise(4), ridge = (u, v) => { const h = 1 - Math.abs(n.n2(u, v)) * 1.7; return h > 0 ? h * h * (3 - 2 * h) : 0; }, G = (a, b, c, d) => Math.exp(-(((a - b) / c) ** 2) * (d || 1));
  const cu = R.sh.clone().addScaledVector(U, up * sleeves).toArray(), tc = up * sleeves, SL = [0.172, 1.402, 0.004];
  // Ao thun: than + 7 mm vai, roi thang tu nguc xuong, nep keo tu nach va nep don o eo
  const bodyS = (x, y, z) => { const a = Math.abs(x); const f = smooth(1.12, 0.88, y); let d = smin(smin(TORSO(a, y, z), NECK(a, y, z), 0.030) - 0.0070, boxR(a, y - 0.985, z - 0.004 - 0.010 * f, 0.1470 + 0.0340 * f, 0.2350, 0.0990 + 0.0170 * f, 0.090), 0.050);
    const drag = ridge((a + y) * 3.6 + (x > 0 ? 7 : 0), (a - y * 0.9) * 17 + x * 3) * G(a, 0.115, 0.055) * G(y, 1.255, 0.085) * 0.0065, waist = ridge(x * 5 + z * 7, y * 21 + n.n2(x * 9, z * 9) * 1.3) * smooth(1.13, 1.02, y) * smooth(0.90, 0.96, y) * 0.0052, back = z > 0.02 ? ridge(x * 19, y * 3.2 + 4) * smooth(1.30, 1.18, y) * smooth(0.02, 0.07, z) * 0.0048 : 0, flute = Math.sin(x * 46 + z * 31) * 0.0028 * smooth(0.98, 0.885, y); return d - drag - waist - back - flute + 0.002; };
  const sleeveD = (a, y, z) => { const px = a - R.sh.x, py = y - R.sh.y, pz = z - R.sh.z, t = px * U.x + py * U.y + pz * U.z; return cap(a, y, z, SL, cu, 0.0530, CUT.sleeveR) - ridge(t * 24, Math.atan2(pz, py - px) * 1.6 + 3) * 0.0032 * smooth(0.02, 0.07, t); };
  const along = (a, y, z) => (a - R.sh.x) * U.x + (y - R.sh.y) * U.y + (z - R.sh.z) * U.z - tc;
  const shirt = (x, y, z) => { const a = Math.abs(x), b = bodyS(x, y, z), hem = CUT.shirtHem + 0.004 * Math.sin(x * 21 + 1) - y, s0 = sleeveD(a, y, z), q = along(a, y, z), s = smax(s0, q, 0.009); let d = smin(b, s, 0.034); d = smax(d, 0.0045 - open(a, y, z), 0.003); return smax(d, hem, 0.009); };   // mep co giau duoi bo co
  const collar = (x, y, z) => { const b = bodyS(x, y, z), q = open(Math.abs(x), y, z); return (Math.sqrt(((q - 0.0052) / 0.0088) ** 2 + ((b + 0.0020) / 0.0056) ** 2) - 1) * 0.0056; };   // bo co: ong det 17 mm om theo mat ao
  // Quan dui
  const PEL = solid([E([0, 0.948, 0.012], [0.1590, 0.0880, 0.0990]), E([0.068, 0.910, 0.056], [0.0750, 0.0780, 0.0580], 0.040)]);
  const shortsD = (x, y, z) => { const a = Math.abs(x), hem = CUT.shortHem + (0.125 - a) * 0.10 + 0.003 * Math.sin(z * 40 + x * 9) - y, ang = Math.atan2(z, a - 0.118); let leg = cap(a, y, z, [0.0850, 0.905, 0.004], [0.1200, 0.585, -0.002], 0.0900, 0.0900) - Math.sin(ang * 5 + x * 11) * 0.0042 * smooth(0.78, 0.64, y) - ridge((a * 0.8 + y) * 6, (y - a * 0.9) * 19 + (x > 0 ? 5 : 0)) * 0.0055 * G(y, 0.83, 0.075); const s = smin(PEL(a, y, z), leg, 0.035); return smax(smax(s, hem, 0.009), y - 0.990, 0.01); };
  // Quan dai: rong vua, nep o goi va don o co chan
  const pantsD = (x, y, z) => { const a = Math.abs(x), k = R.kn.toArray(), hem = 0.088 - y; let l = smin(cap(a, y, z, [0.0850, 0.915, 0.004], k, 0.0890, 0.0700), cap(a, y, z, k, [0.147, 0.120, 0.020], 0.0700, 0.0600), 0.03); l = smin(l, elp(a, y, z, [0.128, 0.375, 0.026], [0.060, 0.120, 0.058]), 0.04); const f = ridge(Math.atan2(z, a - 0.13) * 1.4 + 2, y * 24 + (x > 0 ? 9 : 0)) * (0.0075 * G(y, 0.50, 0.08) + 0.0085 * smooth(0.26, 0.13, y)) + ridge((a * 0.8 + y) * 6, (y - a * 0.9) * 19 + (x > 0 ? 5 : 0)) * 0.0060 * G(y, 0.83, 0.075); const s = smin(PEL(a, y, z), l - f, 0.035); return smax(smax(s, hem, 0.009), y - 0.990, 0.01); };
  const sockD = (x, y, z) => { const s = LEG(x, y, z) - 0.0030, q = y - CUT.sock; return smin(smax(s, q, 0.002), Math.sqrt((s + 0.001) ** 2 + (q + 0.003) ** 2) - 0.0034, 0.003); };
  const L = [
    { m: 'skin', kind: 'head', d: skinTop, at: { min: [-0.100, 1.515, -0.128], max: [0.100, 1.785, 0.122], res: 0.0038 } },
    { m: 'skin', kind: 'head', d: skinTop, at: { min: [-0.150, 1.370, -0.110], max: [0.150, 1.545, 0.112], res: 0.0060 } },
    { m: 'skin', kind: 'arm', mirror: true, d: (x, y, z) => ARM(x, y, z), at: { min: [R.sh.x + U.x * tc * 0.62, 1.000, -0.075], max: [0.625, 1.42, 0.075], res: 0.0078 } },
    { m: gloves ? 'glove' : 'skin', kind: 'hand', mirror: true, d: ((h, g) => (x, y, z) => { const d = h(x, y, z) - g; return gloves ? Math.min(d, cap(x, y, z, on(R.wr, F, -0.030), on(R.wr, F, 0.006), 0.0290, 0.0265)) : smin(d, ARM(x, y, z), 0.008); })(solid(handRows(hand)), gloves ? 0.0022 : 0), at: { min: [0.565, 0.855, -0.090], max: [0.790, 1.075, 0.065], res: 0.0048 } },
    { m: 'shirt', kind: 'shirt', d: shirt, at: { min: [-0.460, 0.860, -0.170], max: [0.460, 1.530, 0.175], res: 0.0092 } },
    { m: 'shirt', kind: 'shirt', d: collar, at: { min: [-0.125, 1.385, -0.110], max: [0.125, 1.545, 0.115], res: 0.0042 } },
    shorts ? { m: 'pants', kind: 'pants', d: shortsD, at: { min: [-0.250, 0.595, -0.165], max: [0.250, 1.005, 0.175], res: 0.0092 } } : { m: 'pants', kind: 'pants', d: pantsD, at: { min: [-0.250, 0.070, -0.165], max: [0.250, 1.005, 0.175], res: 0.0105 } },
    { m: 'shoe', kind: 'foot', mirror: true, d: upperD, at: { min: [0.085, 0.008, -0.195], max: [0.215, 0.135, 0.105], res: 0.0050 } },
    { m: 'sole', kind: 'foot', mirror: true, d: soleD, at: { min: [0.080, -0.010, -0.200], max: [0.220, 0.048, 0.108], res: 0.0046 } },
    { m: 'lace', kind: 'foot', mirror: true, d: solid(laceRows()), at: { min: [0.105, 0.030, -0.110], max: [0.190, 0.125, 0.000], res: 0.0030 } },
    { m: 'sock', kind: 'leg', mirror: true, d: sockD, at: { min: [0.085, 0.045, -0.060], max: [0.205, 0.172, 0.080], res: 0.0055 } },
  ];
  if (shorts) L.push({ m: 'skin', kind: 'leg', mirror: true, d: LEG, at: { min: [0.004, 0.120, -0.110], max: [0.215, 0.735, 0.105], res: 0.0076 } });
  if (helmet) L.push({ m: 'helmet', kind: 'head', d: (x, y, z) => smax(elp(x, y, z, [0, 1.676, 0.012], [0.1090, 0.1200, 0.1330]), 1.640 - z * 0.36 - y, 0.008), at: { min: [-0.13, 1.56, -0.15], max: [0.13, 1.82, 0.17], res: 0.0085 } }, { m: 'hair', kind: 'head', d: (x, y, z) => Math.max(elp(x, y, z, [0, 1.640, 0.004], [0.0830, 0.0420, 0.1020]), -z - 0.052), at: { min: [-0.10, 1.58, -0.07], max: [0.10, 1.70, 0.12], res: 0.0085 } });
  else L.push({ m: 'hair', kind: 'head', d: hairD, at: { min: [-0.110, 1.565, -0.125], max: [0.110, 1.810, 0.135], res: 0.0046 } }, { m: 'hair', kind: 'head', geo: hairTufts(hairSeed, Math.round(3900 * detail)) });
  return { layers: L.map((l) => ({ color: '#ffffff', ...l })), cut: { ...CUT, sleeve: tc, shorts } };
}
const boxR = (x, y, z, a, b, c, r) => { const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r, i = Math.max(X, 0), j = Math.max(Y, 0), k = Math.max(Z, 0); return Math.sqrt(i * i + j * j + k * k) + Math.min(Math.max(X, Y, Z), 0) - r; };

// ---- GAN XUONG ---- theo LOAI lop, khong doan theo vi tri. Khop nao cung co them mot xuong NUA GOC (eh, kh, sc, hh): khuyu/goi/vai/hang gap sau khong bi op nhu ong hut.
export const BONES = ['pelvis', 'spine', 'chest', 'head', 'uaR', 'faR', 'haR', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'thL', 'shL', 'ftL', 'toR', 'toL', 'ehR', 'ehL', 'khR', 'khL', 'scR', 'scL', 'hhR', 'hhL'];
const B = Object.fromEntries(BONES.map((k, i) => [k, i]));
export function weights(kind, x, y, z) {
  const s = x >= 0 ? 'R' : 'L', a = Math.abs(x), b = (k) => B[k + s], o = [];
  const add = (i, w) => { if (w > 1e-4) o.push([i, w]); }, joint = (e, hi, mid, lo, k = 1) => { const p = smooth(0, 1, -e), q = smooth(0, 1, e); add(hi, p * k); add(lo, q * k); add(mid, (1 - p - q) * k); };
  if (kind === 'head') { const h = smooth(1.455, 1.555, y); add(B.head, h); add(B.chest, 1 - h); }
  else if (kind === 'hand' || kind === 'arm') { const d = (p, v) => (a - p.x) * v.x + (y - p.y) * v.y + (z - p.z) * v.z, h = smooth(-0.022, 0.012, d(R.wr, F)); add(b('ha'), h); joint(d(R.el, F) / 0.050, b('ua'), b('eh'), b('fa'), 1 - h); }
  else if (kind === 'foot') { const t = smooth(-0.078, -0.116, z); add(b('to'), t); add(b('ft'), 1 - t); }
  else if (kind === 'leg') { const f = smooth(0.140, 0.080, y); add(b('ft'), f); joint((R.kn.y - y) / 0.062, b('th'), b('kh'), b('sh'), 1 - f); }
  else if (kind === 'pants') { const v = y + z * 0.22; if (v > 0.74) { let p = smooth(0.865, 0.968, v), t = smooth(0.880, 0.765, v); const c = smooth(0.050, 0.004, a) * smooth(0.750, 0.840, y) * 0.8; p += (1 - p) * c; t *= 1 - c; add(B.pelvis, p); add(b('th'), t); add(b('hh'), Math.max(0, 1 - p - t)); } else { const f = smooth(0.125, 0.085, y) * 0.35; add(b('ft'), f); joint((R.kn.y - y) / 0.075, b('th'), b('kh'), b('sh'), 1 - f); } }
  else { // ao: than theo do cao, tay ao theo khoang cach toi truc canh tay
    const px = a - R.sh.x, py = y - R.sh.y, pz = z - R.sh.z, t = px * U.x + py * U.y + pz * U.z, h = clamp(t, 0, up), da = Math.sqrt((px - U.x * h) ** 2 + (py - U.y * h) ** 2 + (pz - U.z * h) ** 2) - 0.055, dt = TORSO(a, y, z) - 0.007;
    const near = smooth(-0.020, 0.030, dt - da), arm = near * smooth(0.006, 0.090, t), sc = Math.max(near * (1 - smooth(0.006, 0.090, t)), smooth(0.085, 0.030, Math.sqrt(px * px + py * py + pz * pz)) * 0.55 * (1 - arm)), r = 1 - arm - sc; add(b('ua'), arm); add(b('sc'), sc);
    const p = smooth(1.02, 0.90, y), c = smooth(1.08, 1.25, y); const hh = 0.60 * smooth(0.985, 0.885, y) * smooth(0.010, 0.085, a); add(b('hh'), hh * p * r); add(B.pelvis, (1 - hh) * p * r); add(B.chest, c * r); add(B.spine, Math.max(0, 1 - p - c) * r);
  }
  return o;
}
