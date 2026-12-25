// Nguoi: nan bang SDF (body.js), son bang shader (bodypaint.js), tu gan xuong, tao dang bang IK hai doan.
// Dang nghi: dung thang, mat huong -z, tay phai o +x.
import * as THREE from 'three';
import { meshLayers, recolor } from './sdf.js';
import { smooth } from './math.js';
import { REST, BONES, MAT, humanLayers, weights } from './body.js';
import { bodyMaterial } from './bodypaint.js';
export { REST };

const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const L = { ua: REST.sh.distanceTo(REST.el), fa: REST.el.distanceTo(REST.wr), th: REST.hip.distanceTo(REST.kn), sn: REST.kn.distanceTo(REST.an) };
// xuong -> diem goc luc nghi (ben trai lat guong)
const HEAD = { pelvis: REST.pelvis, spine: V(0, 1.09, 0), chest: REST.chest, head: REST.neck, ua: REST.sh, fa: REST.el, ha: REST.wr, th: REST.hip, sh: REST.kn, ft: REST.an, to: REST.ball, eh: REST.el, kh: REST.kn, sc: REST.sh, hh: REST.hip };
const HEADS = BONES.map((k) => { const v = HEAD[k] || HEAD[k.slice(0, -1)]; return k.endsWith('L') ? V(-v.x, v.y, v.z) : v.clone(); }), I = Object.fromEntries(BONES.map((k, i) => [k, i]));

function skinWeights(g, layers) {
  const P = g.attributes.position, si = new Uint16Array(P.count * 4), sw = new Float32Array(P.count * 4), aM = new Float32Array(P.count); let i = 0;
  g.userData.parts.forEach((n, j) => { const { kind, m } = layers[j]; for (const e = i + n; i < e; i++) { const c = weights(kind, P.getX(i), P.getY(i), P.getZ(i)).sort((a, b) => b[1] - a[1]).slice(0, 4), t = c.reduce((a, b) => a + b[1], 0); c.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w / t; }); aM[i] = MAT[m]; } });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('aM', new THREE.BufferAttribute(aM, 1));
}

// look: mau sac + do mac. sleeves 0..1 = ong tay dai toi dau canh tay; hand 'fist' | 'open'; helmet/gloves/print/bib/accent = null la khong co
const LOOK = { skin: '#c58f69', shirt: '#e9e6dc', pants: '#2d3442', shoes: '#c5402c', sole: '#efebe2', laces: '#f3f0e8', socks: '#f2f0ea', hair: '#2a1e17', iris: '#3b2013', trim: '#f4f1e8', stripe: '#d8412f', accent: null, gloves: null, helmet: null, print: null, bib: null, sleeves: 0.55, shorts: false, hand: 'open', hairSeed: 7, detail: 1 }, CACHE = new Map();
export function buildHuman(look = {}) {
  const K = { ...LOOK, ...look }, key = [K.sleeves, K.shorts, !!K.helmet, K.hand, !!K.gloves, K.hairSeed, K.detail].join(), tone = { skin: K.skin, shirt: K.shirt, pants: K.pants, shoe: K.shoes, sole: K.sole, hair: K.hair, sock: K.socks, glove: K.gloves, helmet: K.helmet, lace: K.laces };
  let c = CACHE.get(key); if (!c) { const { layers, cut } = humanLayers(K), g = meshLayers(layers, { detail: K.detail }); skinWeights(g, layers); CACHE.set(key, (c = { g, layers, cut })); }
  const mesh = new THREE.SkinnedMesh(recolor(c.g, c.layers.map((l) => tone[l.m])), bodyMaterial(K, c.cut)), root = new THREE.Group(), bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; root.add(b); return b; });
  root.add(mesh); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.bind(new THREE.Skeleton(bones, HEADS.map((h) => new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z))), new THREE.Matrix4()); return new Human(root, mesh, bones);
}

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _d = V(), ONE = V(1, 1, 1);
const basis = (m, d, h) => { _a.copy(d).normalize(); _b.copy(h).addScaledVector(_a, -h.dot(_a)).normalize(); _c.crossVectors(_a, _b); return m.makeBasis(_a, _b, _c); };
export function ik(a, c, l1, l2, pole, mid = V(), end = V()) { // tra ve khop giua; dich xa qua thi tu rut ngan
  _d.subVectors(c, a); let d = _d.length(); const m = (l1 + l2) * 0.999; if (d > m) { _d.multiplyScalar(m / d); d = m; } end.copy(a).add(_d); _d.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = _b.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); return mid.copy(a).addScaledVector(_d, x).addScaledVector(p, h);
}

export class Human {
  constructor(root, mesh, bones) { this.root = root; this.mesh = mesh; this.bones = bones; this.t = { sh: V(), el: V(), wr: V(), hp: V(), kn: V(), an: V() }; this.q = Array.from({ length: 6 }, Q); this.head = V(); this.face = mesh?.material?.userData.face; this.tone = mesh?.material?.userData.tone; }
  _set(i, pos, q) { this.bones[i].matrix.compose(pos, q, ONE); this.bones[i].matrixWorldNeedsUpdate = true; }
  _limb(i, pos, dir, hinge, rd, rh, q) { basis(_m, dir, hinge); basis(_m2, rd, rh); _m.multiply(_m2.transpose()); q.setFromRotationMatrix(_m); this._set(i, pos, q); return q; }
  // Xuong nua goc o vai/hang: chi lay phan VUNG cua chi (bo phan xoan) nen co delta va dung quan khong bi van nhu vat khan
  _half(i, pos, qp, rest, dir) { const q = this.q[4]; _a.copy(rest).normalize(); _b.copy(dir).normalize().applyQuaternion(q.copy(qp).invert()); q.setFromUnitVectors(_a, _b); this._set(i, pos, this.q[5].identity().slerp(q, 0.5).premultiply(qp)); }
  /* p = { pelvis:Vector3, pelvisQ, chestQ, headQ (Quaternion, khong gian root), handR, handL, footR, footL: Vector3 co chan/co tay; footQR, footQL; elbowR/L, kneeR/L: huong khop; toeR/toeL: do ngon chan gap len, wristR/wristL: do co tay ngua ra (+ = mu tay ve phia cang tay, de chong tay xuong dat) - deu tuy chon } */
  pose(p) {
    const T = this.t, R = REST; this._set(I.pelvis, p.pelvis, p.pelvisQ); const qs = this.q[0].copy(p.pelvisQ).slerp(p.chestQ, 0.5);
    const sp = _v1.set(0, 0.14, 0).applyQuaternion(p.pelvisQ).add(p.pelvis); this._set(I.spine, sp, qs);
    const ch = _v2.set(0, 0.15, 0.005).applyQuaternion(qs).add(sp); this._set(I.chest, ch, p.chestQ);
    const nk = _v3.subVectors(R.neck, R.chest).applyQuaternion(p.chestQ).add(ch); this._set(I.head, nk, p.headQ); this.head.set(0, 0.17, 0).applyQuaternion(p.headQ).add(nk);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'R' : 'L', qu = this.q[1], ql = this.q[2];
      T.sh.set(R.sh.x * s, R.sh.y - R.chest.y, 0); _v4.copy(p['hand' + k]).sub(ch).applyQuaternion(this.q[3].copy(p.chestQ).invert()).sub(T.sh).normalize(); const up = smooth(-0.1, 0.95, _v4.y), fw = smooth(0.35, 1, -_v4.z);   // xuong don: gio tay thi vai nhac len, voi tay thi vai dua ra truoc
      T.sh.x -= s * (0.026 * up + 0.010 * fw); T.sh.y += 0.062 * up; T.sh.z -= 0.022 * fw; T.sh.applyQuaternion(p.chestQ).add(ch); ik(T.sh, p['hand' + k], L.ua, L.fa, p['elbow' + k], T.el, T.wr);
      const hin = _v4.crossVectors(_v5.subVectors(T.el, T.sh), _v6.subVectors(T.wr, T.el)); if (hin.lengthSq() < 1e-8) hin.set(0, 0, 1); const rU = _v7.set((R.el.x - R.sh.x) * s, R.el.y - R.sh.y, R.el.z - R.sh.z), rF = _v8.set((R.wr.x - R.el.x) * s, R.wr.y - R.el.y, R.wr.z - R.el.z), rh = _v9.set(0, s, 0);
      this._limb(I['ua' + k], T.sh, _v5, hin, rU, rh, qu); this._limb(I['fa' + k], T.el, _v6, hin, rF, rh, ql); this._set(I['ha' + k], T.wr, p['wrist' + k] ? this.q[3].setFromAxisAngle(_v4.set(0, 0, 1), (s * p['wrist' + k] * Math.PI) / 180).premultiply(ql) : ql); this._set(I['eh' + k], T.el, this.q[3].copy(qu).slerp(ql, 0.5)); this._half(I['sc' + k], T.sh, p.chestQ, rU, _v5);
      T.hp.set(R.hip.x * s, R.hip.y - R.pelvis.y, 0).applyQuaternion(p.pelvisQ).add(p.pelvis); ik(T.hp, p['foot' + k], L.th, L.sn, p['knee' + k], T.kn, T.an);
      const kh = _v4.crossVectors(_v6.subVectors(T.an, T.kn), _v5.subVectors(T.kn, T.hp)); if (kh.lengthSq() < 1e-8) kh.set(1, 0, 0); rh.set(1, 0, 0); rU.set((R.kn.x - R.hip.x) * s, R.kn.y - R.hip.y, R.kn.z - R.hip.z); rF.set((R.an.x - R.kn.x) * s, R.an.y - R.kn.y, R.an.z - R.kn.z);
      this._limb(I['th' + k], T.hp, _v5, kh, rU, rh, qu); this._limb(I['sh' + k], T.kn, _v6, kh, rF, rh, ql); this._set(I['kh' + k], T.kn, this.q[3].copy(qu).slerp(ql, 0.5)); this._half(I['hh' + k], T.hp, p.pelvisQ, rU, _v5);
      const fq = p['footQ' + k]; this._set(I['ft' + k], T.an, fq); _v5.set((R.ball.x - R.an.x) * s, R.ball.y - R.an.y, R.ball.z - R.an.z).applyQuaternion(fq).add(T.an); this._set(I['to' + k], _v5, this.q[3].setFromAxisAngle(_v6.set(1, 0, 0), ((p['toe' + k] || 0) * Math.PI) / 180).premultiply(fq));
    }
  }
}
const [_v1, _v2, _v3, _v4, _v5, _v6, _v7, _v8, _v9] = Array.from({ length: 9 }, () => V());
