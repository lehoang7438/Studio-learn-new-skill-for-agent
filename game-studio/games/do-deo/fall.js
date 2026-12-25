// Cu nga, ba doan: BAY (dan dao) -> LAN, TRUOT (diem thap nhat cua co the cham dat) -> DUNG DAY (hai ban chan dinh mot cho, hong di len tren chung).
// Khung khoa viet trong he nguoi DUNG THANG nhin ve truoc (-z); ca nguoi lon ve truoc quanh hong mot goc `lon` (do, 360 = tron mot vong).
import * as THREE from 'three';
import { BONES, REST } from '#engine/body.js';
import { lerp, smooth } from '#engine/math.js';

//   u     lon   hong nguc dau    tay phai               tay trai               chan phai              mui   chan trai              mui  hong cao
const FALL = [
  [0.10, 28,   12, 24, -10,   0.40, 1.44, -0.56,   -0.46, 1.36, -0.52,   0.12, 0.16, 0.26, 35,   -0.16, 0.34, 0.46, 45,   0],     // vang khoi van, voi tay ra do
  [0.24, 92,   28, 58, 74,    0.27, 1.24, -0.76,   -0.29, 1.20, -0.74,   0.12, 0.34, 0.30, 40,   -0.14, 0.46, 0.38, 45,   0],     // hai tay cham dat truoc, cam gap vao nguc
  [0.32, 152,  46, 86, 142,   0.30, 1.13, -0.47,   -0.30, 1.13, -0.47,   0.12, 0.42, 0.06, 40,   -0.13, 0.50, 0.12, 45,   0],     // tay chun lai, vai va lung tren do lay nguoi
  [0.42, 218,  42, 84, 134,   0.24, 0.98, -0.42,   -0.23, 1.00, -0.42,   0.12, 0.60, -0.24, 30,  -0.11, 0.58, -0.18, 30,  0.15],  // cuon tron tren lung
  [0.54, 268,  4, 10, 26,     0.60, 1.08, 0.02,    -0.62, 1.20, 0.01,    0.17, 0.115, 0.03, 20,  -0.18, 0.50, 0.045, 84,  0.135], // nam ngua truot: mot got keo le, mot ban chan dap dat ham lai
  [0.72, 270,  2, 6, 34,      0.58, 0.98, 0.02,    -0.60, 1.04, 0.01,    0.18, 0.30, 0.03, 40,   -0.18, 0.53, 0.05, 84,   0.135],
  [0.84, 340,  4, 24, 22,     0.40, 0.86, 0.06,    -0.40, 0.86, 0.06,    0.17, 0.5, -0.3, 0,     -0.17, 0.5, -0.3, 0,     0.15],  // ngoi day, hai tay chong hai ben hong
  [0.92, 357,  42, 58, 22,    0.25, 1.02, -0.38,   -0.26, 1.00, -0.36,   0.17, 0.5, -0.1, 0,     -0.17, 0.5, -0.1, 0,     0.40],  // do nguoi ra truoc, dua trong tam len ban chan
  [1.00, 360,  30, 42, 10,    0.36, 1.08, -0.42,   -0.38, 1.12, -0.40,   0.17, 0.4, 0, 0,        -0.17, 0.4, 0, 0,        0.68],
];
const HIP = 0.93, N = 20, T0 = FALL[0][0], D = Math.PI / 180, K = new Float64Array(N), X = new THREE.Vector3(1, 0, 0), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), E = (q, y, p) => q.setFromEuler(_e.set(-p * D, y * D, 0, 'YXZ'));
// diem co the cham dat: [xuong, ban kinh, diem trong khung xuong]. 'head' = goc co = lung tren; ban tay can ca long ban tay lan dau ngon
const F = REST.wr.clone().sub(REST.el).normalize(), palm = (s, d) => [F.x * s * d, F.y * d, F.z * d];
const TOUCH = [['pelvis', 0.13], ['chest', 0.15], ['head', 0.085], ['uaR', 0.08], ['uaL', 0.08], ['faR', 0.05], ['faL', 0.05], ['haR', 0.03, palm(1, 0.02)], ['haL', 0.03, palm(-1, 0.02)], ['haR', 0.022, palm(1, 0.09)], ['haL', 0.022, palm(-1, 0.09)], ['haR', 0.012, palm(1, 0.17)], ['haL', 0.012, palm(-1, 0.17)], ['khR', 0.07], ['khL', 0.07], ['ftR', 0.095], ['ftL', 0.095], ['toR', 0.02], ['toL', 0.02]].map(([k, r, o = [0, 0, 0]]) => [BONES.indexOf(k), r, k, o]);
const slope = (j) => (j <= 0 || j >= FALL.length - 1 ? 0 : Math.max(0, (FALL[j + 1][1] - FALL[j - 1][1]) / (FALL[j + 1][0] - FALL[j - 1][0])));

// u 0..1. Ghi dang vao P, vi tri hong vao hip (he goc nhan vat, y = 0 la mat duong), goc lon vao q. Tra ve muc "chan dinh dat" 0..1
export function fallPose(P, u, hip, q) {
  let i = 0; while (i < FALL.length - 2 && u > FALL[i + 1][0]) i++; const a = FALL[i], b = FALL[i + 1], h = b[0] - a[0], t = smooth(a[0], b[0], u); for (let j = 0; j < N; j++) K[j] = lerp(a[j], b[j], t);
  let roll = a[1] * (u / T0) ** 2; if (u > T0) { const s = (u - a[0]) / h, s2 = s * s, s3 = s2 * s; roll = (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * h * (i ? slope(i) : (2 * a[1]) / T0) + (3 * s2 - 2 * s3) * b[1] + (s3 - s2) * h * slope(i + 1); }   // goc lon phai lien mach: noi suy tung doan thi cu moi khung khoa lai khung mot nhip
  P.pelvis.set(0, HIP, 0); E(P.pelvisQ, 0, K[2]); E(P.chestQ, 0, K[3]); E(P.headQ, 0, K[4]); P.handR.set(K[5], K[6], K[7]); P.handL.set(K[8], K[9], K[10]); P.footR.set(K[11], K[12], K[13]); E(P.footQR, -8, K[14]); P.footL.set(K[15], K[16], K[17]); E(P.footQL, 8, K[18]);
  const lie = smooth(0.42, 0.52, u) * smooth(0.86, 0.78, u); P.elbowR.set(0.5 + 0.4 * lie, -0.4, 0.7 - 0.78 * lie); P.elbowL.set(-0.5 - 0.4 * lie, -0.4, 0.7 - 0.78 * lie); P.kneeR.set(0.25, 0.3, -1); P.kneeL.set(-0.25, 0.3, -1);
  P.wristR = P.wristL = 72 * smooth(0.10, 0.20, u) * smooth(0.40, 0.33, u) + 78 * smooth(0.70, 0.78, u) * smooth(0.92, 0.86, u);
  q.setFromAxisAngle(X, -roll * D); const plant = smooth(0.62, 0.72, u), up = 0.115 * smooth(0.88, 0.97, u); hip.set(0, K[19] + up, 0.52 * (smooth(0.3, 0.62, u) - smooth(0.82, 0.97, u)));
  if (plant > 0) { _r.copy(q).invert(); for (const s of [1, -1]) { const k = s > 0 ? 'R' : 'L'; _v.set(s * 0.17, 0.095 + up, 0).sub(hip).applyQuaternion(_r); _v.y += HIP; P['foot' + k].lerp(_v, plant); P['footQ' + k].slerp(E(_q, -8 * s, 0).premultiply(_r), plant); } }
  return plant;
}
// H da pose(P). Tra ve do cao cua diem thap nhat SO VOI HONG; out (neu co) nhan [ten, cao] de kiem tra
export function settle(H, q, pivot, out) {
  let low = 9; const dip = (x, y, z, r, k) => { const h = _v.set(x, y, z).sub(pivot).applyQuaternion(q).y - r; if (h < low) low = h; out?.push([k, h]); };
  for (const [j, r, k, [x, y, z]] of TOUCH) { const e = H.bones[j].matrix.elements; dip(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], r, k); } dip(H.head.x, H.head.y, H.head.z, 0.135, 'mu'); return low;
}
