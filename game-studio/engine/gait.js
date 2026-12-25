// Chu ky di bo -> chay -> nuoc rut. Mot so duy nhat: u (0..1) = pha cua chan phai, 0 = luc ban chan cham dat.
// Nguyen tac: trong pha TRU, diem uc ban chan lui dung bang toc do chay => ban chan KHONG truot tren mat dat.
import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from './math.js';
import { REST, buildHuman } from './rig.js';
import { damp } from './math.js';
import { noMotionBlur } from './stage.js';

// v m/s; T giay/chu ky (2 buoc); sf phan chu ky chan cham dat; front: uc chan cham dat truoc hong bao xa
// h hong cao; A nhun (+: thap nhat giua pha tru = chay; -: cao nhat giua pha tru = di bo); goc tinh bang do
// sw: 4 moc co chan luc chan vung [z sau+, y cao]; hf/hb: ban tay truoc/sau so voi nguc
const G = [
  { v: 1.5, T: 0.98, sf: 0.61, front: 0.47, h: 0.918, A: -0.016, lean: 2, py: 5, cy: 6, roll: 3.5, fx: 0.085, a0: -16, flat: 0, off: 45, heel: 0.58, sw: [[0.36, 0.215], [0.06, 0.175], [-0.22, 0.135], [-0.36, 0.14]], hf: [0.18, -0.30, -0.22], hb: [0.23, -0.36, 0.15] },
  { v: 3.0, T: 0.74, sf: 0.38, front: 0.38, h: 0.892, A: 0.034, lean: 6, py: 7, cy: 10, roll: 4, fx: 0.065, a0: -7, flat: 0, off: 52, heel: 0.50, sw: [[0.45, 0.31], [0.17, 0.37], [-0.20, 0.26], [-0.31, 0.155]], hf: [0.11, -0.05, -0.27], hb: [0.23, -0.20, 0.00] },
  { v: 5.0, T: 0.66, sf: 0.255, front: 0.34, h: 0.888, A: 0.040, lean: 9, py: 9, cy: 14, roll: 4.5, fx: 0.052, a0: -3, flat: 2, off: 58, heel: 0.42, sw: [[0.52, 0.42], [0.20, 0.52], [-0.24, 0.38], [-0.36, 0.19]], hf: [0.10, 0.03, -0.28], hb: [0.225, -0.17, 0.02] },
  { v: 8.0, T: 0.50, sf: 0.205, front: 0.32, h: 0.890, A: 0.030, lean: 13, py: 11, cy: 18, roll: 4, fx: 0.045, a0: 8, flat: 12, off: 62, heel: 0.22, sw: [[0.53, 0.46], [0.20, 0.56], [-0.29, 0.47], [-0.44, 0.24]], hf: [0.09, 0.13, -0.29], hb: [0.225, -0.18, 0.07] },
];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => mix(x, b[i], t)) : lerp(a, b, t));
export function gait(v) { v = clamp(v, G[0].v, G[3].v); let i = 0; while (i < 2 && v > G[i + 1].v) i++; const a = G[i], b = G[i + 1], t = (v - a.v) / (b.v - a.v), o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; }
export const cadence = (v) => (v < 0.05 ? 0 : v < G[0].v ? (v / (G[0].v * G[0].T)) : 1 / gait(v).T);   // chu ky moi giay

const D = Math.PI / 180, TM = [0, 0.22, 0.45, 0.68, 0.88, 1], BALL = 0.12, ANK = 0.095, _e = new THREE.Euler(), _v = new THREE.Vector3(), _c = new THREE.Vector3();
const E = (q, y, p, r) => q.setFromEuler(_e.set(-p * D, y * D, r * D, 'YXZ'));
const ankle = (ball, a) => { const r = a * D; return a >= 0 ? [ball + BALL * Math.cos(r) - ANK * Math.sin(r), BALL * Math.sin(r) + ANK * Math.cos(r)] : [ball + BALL, ANK * Math.cos(r) - 0.05 * Math.sin(r)]; };
function hermite(P, M, t) { let i = 0; while (i < TM.length - 2 && t > TM[i + 1]) i++; const h = TM[i + 1] - TM[i], s = (t - TM[i]) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * P[i] + (s3 - 2 * s2 + s) * h * M[i] + (-2 * s3 + 3 * s2) * P[i + 1] + (s3 - s2) * h * M[i + 1]; }
const tangents = (P, m0, m1) => P.map((_, i) => (i === 0 ? m0 : i === P.length - 1 ? m1 : (P[i + 1] - P[i - 1]) / (TM[i + 1] - TM[i - 1])));

// -> [z, y, goc ban chan (+ = chuc mui), dang cham dat?, goc ngon chan (+ = gap len)] cua co chan o pha u, he toa do theo hong
export function footPath(u, g) {
  const L = g.v * g.T * g.sf, back = L - g.front;
  if (u < g.sf) { const t = u / g.sf; let a = t < 0.16 ? lerp(g.a0, g.flat, smooth(0, 0.16, t)) : g.flat; if (t > g.heel) a = lerp(g.flat, g.off, Math.pow((t - g.heel) / (1 - g.heel), 1.55)); const [z, y] = ankle(-g.front + L * t, a); return [z, y, a, true, Math.max(0, a - 4)]; }
  const t = (u - g.sf) / (1 - g.sf), k0 = ankle(back, g.off), k1 = ankle(-g.front, g.a0), Z = [k0[0], ...g.sw.map((p) => p[0]), k1[0]], Y = [k0[1], ...g.sw.map((p) => p[1]), k1[1]], drift = g.v * g.T * (1 - g.sf), A = [g.off, g.off * 1.12, g.off * 0.72, 12, g.a0 - 4, g.a0];
  return [hermite(Z, tangents(Z, drift * 0.42, drift * 0.30), t), Math.max(ANK * 0.9, hermite(Y, tangents(Y, 1.0, -0.42), t)), hermite(A, tangents(A, 0, 0), t), false, lerp(g.off - 4, 6, smooth(0, 0.30, t))];
}

export function newPose() { const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(); return { pelvis: V(), pelvisQ: Q(), chestQ: Q(), headQ: Q(), handL: V(), handR: V(), footL: V(), footR: V(), footQL: Q(), footQR: Q(), elbowL: V(), elbowR: V(), kneeL: V(), kneeR: V() }; }

// Ghi dang vao p. v: toc do that; time: de tho khi dung yen; turn -1..1 (+ = re phai)
export function runPose(p, u, v, { time = 0, turn = 0, tired = 0 } = {}) {
  const g = gait(v), w = smooth(0.05, 0.9, v), c = Math.cos(TAU * u), mid = Math.cos(TAU * (u - g.sf / 2)), br = Math.sin(time * (2.2 + tired * 4)) * (0.004 + tired * 0.007), k = 1 - w;
  p.pelvis.set(0.018 * mid * w, lerp(0.945 + br, g.h - g.A * Math.cos(2 * TAU * (u - g.sf / 2)), w), 0); E(p.pelvisQ, g.py * c * w, g.lean * 0.55 * w, g.roll * mid * w); E(p.chestQ, -g.cy * c * w - turn * 8, g.lean * w + tired * 9 + br * 260, -g.roll * 0.55 * mid * w); E(p.headQ, -turn * 22, g.lean * 0.18 * w + tired * 5, 0);
  for (const [s, K, ph] of [[1, 'R', u], [-1, 'L', (u + 0.5) % 1]]) {
    const [z, y, a, , toe] = footPath(ph, g), pass = Math.sin(Math.PI * clamp((ph - g.sf) / (1 - g.sf))); p['foot' + K].set(s * lerp(0.115, g.fx + 0.022 * pass, w), lerp(ANK, y, w), lerp(s * 0.02, z, w)); E(p['footQ' + K], -s * lerp(11, 5, w), a * w, 0); p['toe' + K] = toe * w;
    p['knee' + K].set(s * (0.10 + 0.05 * k), 0.12, -1);
    const f = 0.5 - 0.5 * Math.cos(TAU * (ph - 0.03)), h = _v.set(0, 0, 0); // tay nguoc nhip chan cung ben
    const H = [0, 1, 2].map((i) => lerp(g.hb[i], g.hf[i], f)); h.set(s * lerp(0.255, H[0], w), lerp(-0.40, H[1] - 0.045 * Math.sin(Math.PI * f), w), lerp(-0.05, H[2], w)); chestAt(p, _c); h.applyQuaternion(p.chestQ).add(_c); p['hand' + K].copy(h); p['elbow' + K].set(s * lerp(0.35, 0.42, w), -0.25, 1);
  }
  return g;
}
// Vi tri nguc suy ra tu hong (khop voi Human.pose trong rig.js)
const _q = new THREE.Quaternion(), _s = new THREE.Vector3();
export function chestAt(p, out) { _q.copy(p.pelvisQ).slerp(p.chestQ, 0.5); _s.set(0, 0.14, 0).applyQuaternion(p.pelvisQ).add(p.pelvis); return out.set(0, 0.15, 0.005).applyQuaternion(_q).add(_s); }

// Nguoi chay dung san: tu tinh nhip theo toc do that, bao buoc chan cham dat, co dang mung / tho doc sau khi dung.
//   const R = new Runner({ shirt:'#1f7a8c', shorts:true, ... }); R.update(dt, v, { turn, lean, tired, cheer, rest }) -> [{side, z}]
const _h = new THREE.Vector3(), _r = new THREE.Quaternion(), blobGeo = new THREE.PlaneGeometry(0.34, 0.52).rotateX(-Math.PI / 2);
export class Runner {
  constructor(look = {}) {
    this.human = buildHuman({ shorts: true, hand: 'fist', ...look }); noMotionBlur(this.human.mesh.material); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.body.add(this.human.root); this.root.add(this.body); this.p = newPose(); this.u = 0; this.t = 0; this.c = 0; this.w = { turn: 0, lean: 0, tired: 0, cheer: 0, rest: 0 };
    // bong tiep xuc duoi tung ban chan, nhat dan khi chan nhac len => nguoi khong "bay"
    this.blobs = [1, -1].map(() => { const m = new THREE.Mesh(blobGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ gl_FragColor=vec4(0.,0.,0.,.55*k*(1.-smoothstep(.1,1.,length(vU)))); }' })); this.root.add(m); return m; });
  }
  reset(u = 0) { this.u = u; this.t = 0; this.c = 0; this.sweat = 0; for (const k in this.w) this.w[k] = 0; }
  // Net mat song: chop mat, tho theo nhip buoc (2 chu ky mot hoi), mat lia nhe, do mat va do mo hoi khi met. Ham cua thoi gian nen tat dinh.
  _life(dt, v, o) {
    const W = this.w, f = this.human.face; if (!f) return; const t = this.t, k = t / 3.3 + 0.22 * Math.sin(t * 0.37), b = (k - Math.floor(k)) * 3.3, breath = 0.5 + 0.5 * Math.sin(v > 0.5 ? this.c * Math.PI : t * (2.2 + W.tired * 4)); this.sweat = damp(this.sweat || 0, clamp(W.tired * 1.35), 0.35, dt);
    f.x = Math.max(1 - Math.abs(b - 0.09) / 0.075, 0, W.rest * 0.35); f.y = clamp(W.cheer * (0.58 + 0.16 * Math.sin(t * 5.3)) + (1 - W.cheer) * (0.04 + W.tired * 0.62) * breath + W.rest * 0.35); const g = Math.floor(t / 1.7); f.z = damp(f.z, (o.gaze?.[0] ?? 0.35 * Math.sin(g * 12.9)) + W.turn * 0.6, 14, dt); f.w = damp(f.w, o.gaze?.[1] ?? 0.12 * Math.sin(g * 7.1), 14, dt); this.human.tone.x = this.sweat; this.human.tone.y = W.cheer;
  }
  update(dt, v, o = {}) {
    const W = this.w, P = this.p, hits = []; for (const k in W) W[k] = damp(W[k], o[k] || 0, k === 'rest' || k === 'cheer' ? 3.5 : 8, dt); this.t += dt; const a = this.u, b = a + cadence(v) * dt; this.c += b - a; this._life(dt, v, o); if (Math.floor(b) > Math.floor(a)) hits.push(1); if (Math.floor(b + 0.5) > Math.floor(a + 0.5)) hits.push(-1); this.u = b % 1;
    const g = runPose(P, this.u, v, { time: this.t, turn: W.turn, tired: W.tired });
    if (W.cheer > 0.01) { const c = W.cheer, bob = Math.sin(this.t * 9) * 0.05; chestAt(P, _c); for (const [s, K] of [[1, 'R'], [-1, 'L']]) { _h.set(s * 0.34, 0.60 + bob * s, -0.10).applyQuaternion(P.chestQ).add(_c); P['hand' + K].lerp(_h, c); P['elbow' + K].lerp(_v.set(s, 0.1, 0.5), c); } P.headQ.slerp(E(_r, 0, -10, 0), c); }
    if (W.rest > 0.01) { const c = W.rest, y = Math.sin(this.t * 5) * 0.012; P.pelvis.lerp(_h.set(0, 0.83 + y * 0.4, 0.17), c); P.pelvisQ.slerp(E(_r, 0, 34, 0), c); P.chestQ.slerp(E(_r, 0, 58 + y * 200, 0), c); P.headQ.slerp(E(_r, 0, 30, 0), c); for (const [s, K] of [[1, 'R'], [-1, 'L']]) { P['foot' + K].lerp(_h.set(s * 0.17, ANK, s * 0.03), c); P['footQ' + K].slerp(E(_r, -s * 12, 0, 0), c); P['hand' + K].lerp(_h.set(s * 0.165, 0.60, -0.17), c); P['elbow' + K].lerp(_v.set(s, 0.1, 0.3), c); } }
    this.human.pose(P); this.body.rotation.set(0, 0, -W.lean); [['R', 0], ['L', 1]].forEach(([K, i]) => { const f = P['foot' + K], m = this.blobs[i]; m.position.set(f.x, 0.012, f.z - 0.05); m.material.uniforms.k.value = clamp(1 - (f.y - ANK) / 0.28); });
    return hits.map((side) => ({ side, x: side * (g.fx + 0.01), z: -g.front * smooth(0.05, 0.9, v) - 0.02 }));
  }
}
