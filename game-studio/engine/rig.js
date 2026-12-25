// Nguoi: nan bang SDF, tu gan xuong, tao dang bang IK hai doan. Dang nghi: dung thang, mat huong -z, tay phai o +x.
import * as THREE from 'three';
import { cap, ell, box, smin, meshLayers, recolor } from './sdf.js';
import { Noise, smooth } from './math.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const REST = {
  pelvis: V(0, 0.95, 0), chest: V(0, 1.24, 0.005), neck: V(0, 1.47, 0.005), head: V(0, 1.58, -0.01),
  sh: V(0.175, 1.405, 0.005), el: V(0.40, 1.21, 0.01), wr: V(0.605, 1.035, -0.01), hip: V(0.092, 0.92, 0), kn: V(0.125, 0.50, -0.012), an: V(0.145, 0.095, 0.02),
};
const L = { ua: REST.sh.distanceTo(REST.el), fa: REST.el.distanceTo(REST.wr), th: REST.hip.distanceTo(REST.kn), sn: REST.kn.distanceTo(REST.an) };
const BONES = ['pelvis', 'spine', 'chest', 'head', 'uaR', 'faR', 'haR', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'thL', 'shL', 'ftL'];

function skinWeights(g, R) {
  const A = (v, s = 1) => [v.x * s, v.y, v.z];
  // Trong so xuong: theo khoang cach den doan xuong, tay trai/phai tach theo dau cua x
  const seg = (s) => [[A(R.sh, s), A(R.el, s)], [A(R.el, s), A(R.wr, s)], [A(R.wr, s), [(R.wr.x + 0.12) * s, R.wr.y - 0.1, R.wr.z]], [A(R.hip, s), A(R.kn, s)], [A(R.kn, s), A(R.an, s)], [[R.an.x * s, 0.05, 0.04], [0.158 * s, 0.03, -0.16]]];
  const P = g.attributes.position, si = new Uint16Array(P.count * 4), sw = new Float32Array(P.count * 4), sR = seg(1), sL = seg(-1);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = x >= 0 ? sR : sL, o = x >= 0 ? 4 : 7, q = x >= 0 ? 10 : 13, c = [], ax = Math.abs(x);
    const add = (b, d) => c.push([b, 1 / Math.pow(Math.max(d, 0.004), 5)]);
    if (ax < 0.24 && y > 0.70 && y < 0.985) { const u = smooth(0.78, 0.955, y + z * 0.55), k = smooth(0.70, 0.76, y); c.push([0, u * k + 1e-6], [q, 1 - u * k]); }
    else if (y > 1.50 && ax < 0.16) { add(3, 0.01); add(2, y < 1.56 ? 0.012 + (y - 1.5) * 0.3 : 0.2); }
    else if (y > 0.86 && ax < 0.16 + Math.max(0, y - 1.32) * 0.25) { const bell = (c0, r) => 0.01 + Math.abs(y - c0) * r; add(0, bell(0.94, 1)); add(1, bell(1.12, 1)); add(2, y > 1.3 ? 0.01 : bell(1.3, 1)); if (y > 1.3) add(o, 0.012 + Math.max(0, 0.165 - ax) * 0.5); if (y < 0.93) add(q, 0.01 + (y - 0.84) * 0.6); }
    else if (y > 0.80 && ax > 0.15) { const h = s.slice(0, 3).map(([a, b]) => cap(x, y, z, a, b, 0)); h.forEach((d, k) => add(o + k, d + 0.004)); add(2, Math.max(0.012, (ax - 0.13) * 0.9)); }
    else { const h = s.slice(3).map(([a, b]) => cap(x, y, z, a, b, 0)); h.forEach((d, k) => add(q + k, d + 0.004)); if (y > 0.78) add(0, 0.03 + (0.95 - y) * 0.35); }
    c.sort((a, b) => b[1] - a[1]); const t = c.slice(0, 4), m = t.reduce((a, b) => a + b[1], 0); t.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = v / m; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
}

const CACHE = new Map();
export function buildHuman({ skin = '#b97f5c', shirt = '#e9e6dc', pants = '#2d3442', shoes = '#c5402c', glove = '#25262a', helmet = '#f1efe9', stripe = '#d8412f', print = ['#d8412f', '#f0a63a'], res = 0.0165, sleeves = 0.62, hair = null } = {}) {
  const A = (v, s = 1) => [v.x * s, v.y, v.z], R = REST, n = new Noise(4), w = (x, y, z, f, a) => n.n3(x * f, y * f, z * f) * a, cu = R.sh.clone().lerp(R.el, sleeves);
  const both = (fn) => (x, y, z) => fn(Math.abs(x), y, z);
  const col = (c) => new THREE.Color(c);
  const layers = [
    { color: skin, d: (x, y, z) => { const a = Math.abs(x); let d = cap(a, y, z, A(R.el), A(R.wr), 0.044, 0.030); d = Math.min(d, cap(a, y, z, A(R.sh), A(R.el), 0.048, 0.042)); d = Math.min(d, cap(x, y, z, [0, 1.42, 0.01], [0, 1.56, 0.0], 0.056, 0.052)); let h = ell(x, y, z, [0, 1.625, -0.004], [0.078, 0.112, 0.096]); h = smin(h, ell(x, y, z, [0, 1.565, -0.045], [0.052, 0.05, 0.05]), 0.05); h = smin(h, cap(x, y, z, [0, 1.625, -0.095], [0, 1.60, -0.112], 0.010, 0.014), 0.03); return smin(d, h, 0.04); } },
    { color: shirt, d: (x, y, z) => { const a = Math.abs(x); let t = ell(a, y, z, [0, 1.27, 0.005], [0.185, 0.25, 0.128]); t = smin(t, cap(a, y, z, [0.03, 1.40, 0.008], [0.160, 1.392, 0.006], 0.082, 0.066), 0.09); t = smin(t, box(x, y, z, [0, 1.055, 0.004], [0.182, 0.165, 0.142], 0.12), 0.10); const s = cap(a, y, z, A(R.sh), A(cu), 0.070, 0.078); t = smin(t, s, 0.05); return t + w(x, y * 0.55, z, 9, 0.013) * (1.55 - y) * 2.2; } },
    { color: pants, d: both((a, y, z) => { let d = cap(a, y, z, [0.095, 0.93, 0.005], A(R.kn), 0.098, 0.074); d = smin(d, cap(a, y, z, A(R.kn), [0.147, 0.135, 0.022], 0.072, 0.067), 0.03); d = smin(d, ell(a, y, z, [0, 0.945, 0.008], [0.155, 0.10, 0.115]), 0.05); return d + w(a, y * 1.6, z, 8, 0.012) * (y < 0.75 ? 1.6 : 0.7); }) },
    { color: shoes, d: both((a, y, z) => smin(cap(a, y, z, [0.146, 0.056, 0.055], [0.158, 0.047, -0.145], 0.047, 0.041), cap(a, y, z, [0.146, 0.11, 0.03], [0.148, 0.06, -0.02], 0.052, 0.05), 0.04)) },
    { color: '#e8e4da', d: both((a, y, z) => box(a, y, z, [0.153, 0.016, -0.042], [0.052, 0.018, 0.146], 0.016)) },
    { color: glove, d: both((a, y, z) => { const p = R.wr; let d = ell(a, y, z, [p.x + 0.045, p.y - 0.036, p.z], [0.048, 0.044, 0.034]); d = smin(d, cap(a, y, z, [p.x + 0.065, p.y - 0.055, p.z], [p.x + 0.118, p.y - 0.098, p.z - 0.008], 0.028, 0.019), 0.02); d = smin(d, cap(a, y, z, [p.x + 0.02, p.y - 0.02, p.z - 0.02], [p.x + 0.065, p.y - 0.04, p.z - 0.062], 0.017, 0.013), 0.02); return Math.min(d, cap(a, y, z, A(p), [p.x + 0.02, p.y - 0.016, p.z], 0.037, 0.036)); }) },
    ...(helmet
      ? [{ color: helmet, d: (x, y, z) => Math.max(ell(x, y, z, [0, 1.655, 0.006], [0.116, 0.124, 0.140]), 1.618 - z * 0.34 - y) },
        { color: stripe, d: (x, y, z) => Math.max(ell(x, y, z, [0, 1.655, 0.006], [0.1185, 0.1265, 0.1425]), 1.622 - z * 0.34 - y, Math.abs(x) - 0.024) },
        { color: '#15171a', d: (x, y, z) => Math.max(ell(x, y, z, [0, 1.628, -0.012], [0.086, 0.030, 0.100]), z + 0.02) }]
      : [{ color: hair || '#1c1613', d: (x, y, z) => Math.max(ell(x, y, z, [0, 1.645, 0.012], [0.094, 0.115, 0.112]) + w(x, y, z, 22, 0.02), 1.60 - z * 0.7 - y) }]),
  ];
  const key = [res, sleeves, !!helmet].join(), old = CACHE.get(key), g = old ? recolor(old, layers.map((l) => l.color)) : meshLayers(layers, { min: [-0.78, -0.03, -0.24], max: [0.78, 1.82, 0.22], res });
  if (!old) { skinWeights(g, REST); CACHE.set(key, g); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  if (print) mat.onBeforeCompile = (s) => { // hinh in sau lung ve bang shader nen net o moi do phan giai
    const c = (h) => { const k = col(h); return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`; };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <color_fragment>', `#include <color_fragment>
      if(vRest.z>.03&&vRest.y>1.1&&vRest.y<1.42){ vec2 q=vRest.xy-vec2(0.,1.275); float r=length(q),e=fwidth(r)+1e-4; float disc=1.-smoothstep(.088-e,.088+e,r); float gap=q.y<.01?smoothstep(.006-e,.006+e,abs(fract((q.y+.1)*36.)-.5)*.0278):1.; diffuseColor.rgb=mix(diffuseColor.rgb,mix(${c(print[0])},${c(print[1])},smoothstep(-.06,.07,q.y)),disc*gap); }`);
  };
  const mesh = new THREE.SkinnedMesh(g, mat), heads = [R.pelvis, V(0, 1.09, 0), R.chest, R.neck, R.sh, R.el, R.wr, R.sh, R.el, R.wr, R.hip, R.kn, R.an, R.hip, R.kn, R.an].map((v, i) => (([7, 8, 9, 13, 14, 15].includes(i)) ? V(-v.x, v.y, v.z) : v.clone()));
  const root = new THREE.Group(), bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; root.add(b); return b; });
  root.add(mesh); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.bind(new THREE.Skeleton(bones, heads.map((h) => new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z))), new THREE.Matrix4());
  return new Human(root, mesh, bones, heads);
}

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _d = V(), ONE = V(1, 1, 1);
const basis = (m, d, h) => { _a.copy(d).normalize(); _b.copy(h).addScaledVector(_a, -h.dot(_a)).normalize(); _c.crossVectors(_a, _b); return m.makeBasis(_a, _b, _c); };
export function ik(a, c, l1, l2, pole, mid = V(), end = V()) { // tra ve khop giua; dich xa qua thi tu rut ngan
  _d.subVectors(c, a); let d = _d.length(); const m = (l1 + l2) * 0.999; if (d > m) { _d.multiplyScalar(m / d); d = m; } end.copy(a).add(_d); _d.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = _b.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); return mid.copy(a).addScaledVector(_d, x).addScaledVector(p, h);
}

export class Human {
  constructor(root, mesh, bones, heads) { this.root = root; this.mesh = mesh; this.bones = bones; this.heads = heads; this.restDir = {}; this.t = { sh: V(), el: V(), wr: V(), hp: V(), kn: V(), an: V() }; this.q = [0, 1, 2, 3].map(() => new THREE.Quaternion()); this.head = V(); }
  _set(i, pos, q) { this.bones[i].matrix.compose(pos, q, ONE); this.bones[i].matrixWorldNeedsUpdate = true; }
  _limb(i, pos, dir, hinge, rd, rh) { basis(_m, dir, hinge); basis(_m2, rd, rh); _m.multiply(_m2.transpose()); const q = this._q || (this._q = new THREE.Quaternion()); q.setFromRotationMatrix(_m); this._set(i, pos, q); }
  /* p = { pelvis:Vector3, pelvisQ, chestQ, headQ (Quaternion, khong gian root), chest?:Vector3,
           handR, handL, footR, footL: Vector3 co chan/co tay; footQR, footQL; elbowR/L, kneeR/L: huong khop } */
  pose(p) {
    const T = this.t, R = REST; this._set(0, p.pelvis, p.pelvisQ); const qs = this.q[0].copy(p.pelvisQ).slerp(p.chestQ, 0.5);
    const sp = _v1.set(0, 0.14, 0).applyQuaternion(p.pelvisQ).add(p.pelvis); this._set(1, sp, qs);
    const ch = _v2.set(0, 0.15, 0.005).applyQuaternion(qs).add(sp); this._set(2, ch, p.chestQ);
    const nk = _v3.subVectors(R.neck, R.chest).applyQuaternion(p.chestQ).add(ch); this._set(3, nk, p.headQ); this.head.set(0, 0.17, 0).applyQuaternion(p.headQ).add(nk);
    for (const [s, k, o, q] of [[1, 'R', 4, 10], [-1, 'L', 7, 13]]) {
      T.sh.set(R.sh.x * s, R.sh.y - R.chest.y, 0).applyQuaternion(p.chestQ).add(ch); ik(T.sh, p['hand' + k], L.ua, L.fa, p['elbow' + k], T.el, T.wr);
      const hin = _v4.crossVectors(_v5.subVectors(T.el, T.sh), _v6.subVectors(T.wr, T.el)); if (hin.lengthSq() < 1e-8) hin.set(0, 0, 1); const rU = _v7.set((R.el.x - R.sh.x) * s, R.el.y - R.sh.y, R.el.z - R.sh.z), rF = _v8.set((R.wr.x - R.el.x) * s, R.wr.y - R.el.y, R.wr.z - R.el.z), rh = _v9.set(0, s, 0);
      this._limb(o, T.sh, _v5, hin, rU, rh); this._limb(o + 1, T.el, _v6, hin, rF, rh); this._limb(o + 2, T.wr, _v6, hin, rF, rh);
      T.hp.set(R.hip.x * s, R.hip.y - R.pelvis.y, 0).applyQuaternion(p.pelvisQ).add(p.pelvis); ik(T.hp, p['foot' + k], L.th, L.sn, p['knee' + k], T.kn, T.an);
      const kh = _v4.crossVectors(_v6.subVectors(T.an, T.kn), _v5.subVectors(T.kn, T.hp)); if (kh.lengthSq() < 1e-8) kh.set(1, 0, 0); rh.set(1, 0, 0);
      this._limb(q, T.hp, _v5, kh, rU.set((R.kn.x - R.hip.x) * s, R.kn.y - R.hip.y, R.kn.z - R.hip.z), rh); this._limb(q + 1, T.kn, _v6, kh, rF.set((R.an.x - R.kn.x) * s, R.an.y - R.kn.y, R.an.z - R.kn.z), rh); this._set(q + 2, T.an, p['footQ' + k]);
    }
  }
}
const [_v1, _v2, _v3, _v4, _v5, _v6, _v7, _v8, _v9] = Array.from({ length: 9 }, () => V());
