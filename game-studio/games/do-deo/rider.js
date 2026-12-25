// Nguoi truot van: dang = tron cac dang mau theo trong so. Van doc truc -z, nguoi quay mat sang +x, chan trai truoc.
import * as THREE from 'three';
import { buildHuman } from '#engine/rig.js';
import { paint, merge, cyl } from '#engine/props.js';
import { damp, clamp, lerp, smooth } from '#engine/math.js';
import { fallPose, settle } from './fall.js';
import { noMotionBlur, ditherFade } from '#engine/stage.js';

//            hong xyz              hong yaw/pitch/roll  nguc yaw/pitch/roll   tay trai (truoc)        tay phai (sau)
const POSE = {
  stand:  [-0.05, 0.93, 0.03,   -72, 6, 0,    -58, 8, 0,     0.16, 1.00, -0.42,    0.12, 0.96, 0.46],
  cruise: [-0.13, 0.70, 0.07,   -66, 24, 0,   -46, 36, 0,    0.30, 0.74, -0.52,   -0.02, 0.80, 0.56],
  tuck:   [-0.15, 0.555, 0.14,  -46, 48, 0,   -14, 74, 0,    -0.36, 0.72, 0.24,    0.12, 0.74, 0.36],
  toe:    [-0.10, 0.50, 0.08,   -72, 40, 0,   -44, 52, -10,  0.46, 0.16, -0.40,   -0.18, 0.95, 0.66],  // re phai
  heel:   [-0.30, 0.47, 0.05,   -70, 34, 0,   -44, 34, 8,    0.18, 0.86, -0.60,   -0.52, 0.17, 0.42],  // re trai
  brake:  [-0.08, 0.86, 0.06,   -62, 2, 0,    -44, 0, 0,     0.10, 1.32, -0.66,    0.06, 1.30, 0.70],
  win:    [-0.05, 0.93, 0.03,   -74, 0, 0,    -62, -4, 0,    0.12, 1.58, -0.66,    0.04, 1.58, 0.70],
};
const NAMES = Object.keys(POSE), D = Math.PI / 180, E = (o, y, p, r) => o.setFromEuler(_e.set(-p * D, y * D, r * D, 'YXZ')), _e = new THREE.Euler(), V = (x, y, z) => new THREE.Vector3(x, y, z);
const Qs = ['pelvisQ', 'chestQ', 'headQ', 'footQL', 'footQR'], Vs = ['pelvis', 'handL', 'handR', 'footL', 'footR'], Es = ['elbowL', 'elbowR', 'kneeL', 'kneeR'], _h = V(), _v = V(), P0 = V(), _q = new THREE.Quaternion();

function boardMesh(deck, wheel) {
  const s = new THREE.Shape(), N = 40; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); s[i ? 'lineTo' : 'moveTo'](0.118 * Math.sign(c) * Math.pow(Math.abs(c), 0.62), 0.50 * Math.sign(q) * Math.pow(Math.abs(q), 0.72)); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, 0.098, 0), top = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, 0.1145, 0);
  const L = [paint(g, deck, 0.5), paint(top, '#1c1d20', 0.05)]; for (const z of [-0.36, 0.36]) { L.push(paint(cyl(0.013, 0.2, 0, 0.05, z, 'x', 8), '#b9bcbf', 0.85), paint(new THREE.BoxGeometry(0.06, 0.045, 0.09).translate(0, 0.075, z), '#8f9396', 0.8)); for (const x of [-0.102, 0.102]) L.push(paint(cyl(0.037, 0.05, x, 0.037, z, 'x', 18), wheel, 0.55)); } return merge(L);
}

export class Rider {
  constructor(look, prop, { sharp = true } = {}) {
    this.human = buildHuman({ helmet: '#f1efe9', gloves: '#25262a', shirt: '#e9e6dc', pants: '#2d3442', shoes: '#c5402c', print: ['#d8412f', '#f0a63a'], sleeves: 0.62, ...look }); if (sharp) noMotionBlur(this.human.mesh.material); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.board = new THREE.Mesh(boardMesh(look.deck, look.wheel), sharp ? noMotionBlur(prop.clone()) : prop); this.board.castShadow = this.board.receiveShadow = true;
    if (sharp) this.board.material.onBeforeCompile = noMotionBlur(Object.assign(new THREE.MeshStandardMaterial(), { onBeforeCompile: prop.onBeforeCompile })).onBeforeCompile;
    // bong tiep xuc: vet toi mem ngay duoi van, thu shadow map khong ve noi. Thieu no la vat trong nhu dang bay
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.5).rotateX(-Math.PI / 2).translate(0, -0.012, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; void main(){ float d=length(max(abs(vU)-vec2(.12,.35),0.)*vec2(1.14,1.54)); gl_FragColor=vec4(0.,0.,0.,.62*(1.-smoothstep(0.,1.,d))); }' }));
    this.fades = [ditherFade(this.human.mesh.material), ditherFade(this.board.material)];
    this.root.add(this.contact, this.body); this.body.add(this.board, this.human.root); this.w = Object.fromEntries(NAMES.map((k) => [k, k === 'stand' ? 1 : 0])); this.t = 0; this.a = new Float64Array(15); this.lean = 0; this.byaw = 0;
    this.p = { pelvis: V(), pelvisQ: new THREE.Quaternion(), chestQ: new THREE.Quaternion(), headQ: new THREE.Quaternion(), handL: V(), handR: V(), footL: V(), footR: V(), footQL: new THREE.Quaternion(), footQR: new THREE.Quaternion(), elbowL: V(-0.3, -0.7, -0.5), elbowR: V(-0.3, -0.6, 0.6), kneeL: V(0.8, 0.1, -0.55), kneeR: V(0.85, 0.1, 0.12) };
  }
  // Cu nga. u 0..1; side: van vang sang ben nao; T: ca cu nga dai bao nhieu giay
  tumble(dt, u, side, T) {
    const P = this.p, H = this.human; if (!this.down) { this.down = { ...this.snap(), lean: this.lean, yaw: this.byaw, t: 0 }; this.lean = this.byaw = 0; } const s = this.down, k = smooth(0, 0.10, u), t = (s.t += dt);
    const plant = fallPose(P, u, _h, _q); if (k < 1) { this.mix(s, 1 - k); _h.x = s.v[0].x * (1 - k); _h.z += s.v[0].z * (1 - k); } H.pose(P); const y = lerp(Math.max(-settle(H, _q, P.pelvis), s.v[0].y + 1.9 * t - 4.9 * t * t), _h.y, plant);   // bay theo dan dao toi khi co diem nao do cham dat
    H.root.quaternion.copy(_q); H.root.position.set(_h.x, y, _h.z).sub(_v.copy(P.pelvis).applyQuaternion(_q)); this.body.rotation.set(0, -s.yaw * 1.15 * (1 - k), -s.lean * (1 - k), 'YXZ');
    // van: lat mot vong giua khong trung, lan vuot len truoc, cuoi cung nguoi buoc len lai
    const f = clamp(t / 0.55), home = 1 - smooth(0.86, 0.97, u); this.board.position.set(side * 1.15 * smooth(0, 1.1, t) * home, 0.62 * Math.sin(Math.PI * f), -2.3 * smooth(0, 1.2, t) * home); this.board.rotation.set(0, side * Math.PI * smooth(0, T * 0.97, t), side * 2 * Math.PI * smooth(0, 1, f), 'YXZ');
    this.contact.position.set(0, 0, lerp(this.board.position.z, _h.z, smooth(0.15, 0.4, u) * home)); const F = H.face; F.x = smooth(0.02, 0.10, u) * smooth(0.80, 0.66, u); F.y = 0.7 * smooth(0, 0.12, u) * smooth(0.72, 0.5, u); F.z = F.w = 0;
  }
  // Chup / tron dang: dung de noi hai dong tac khac nhau cho lien mach
  snap(off) { const P = this.p, c = (v) => (off ? v.clone().sub(P.pelvis).add(off) : v.clone()); return { q: Qs.map((k) => P[k].clone()), v: Vs.map((k) => c(P[k])), e: Es.map((k) => P[k].clone()) }; }
  mix(s, w) { const P = this.p; Qs.forEach((k, i) => P[k].slerp(s.q[i], w)); Vs.forEach((k, i) => P[k].lerp(s.v[i], w)); Es.forEach((k, i) => P[k].lerp(s.e[i], w)); }
  upright() { if (!this.down) return; const H = this.human; this.from = this.snap(_v.copy(P0.copy(this.p.pelvis)).applyQuaternion(H.root.quaternion).add(H.root.position).clone()); this.rise = 1; this.down = null; H.root.quaternion.identity(); H.root.position.set(0, 0, 0); this.board.position.set(0, 0, 0); this.contact.position.set(0, 0, 0); this.p.kneeL.set(0.8, 0.1, -0.55); this.p.kneeR.set(0.85, 0.1, 0.12); for (const k of NAMES) this.w[k] = k === 'cruise' ? 1 : 0; }
  reset(t = 0) { this.upright(); this.rise = this.kick = this.lean = this.byaw = 0; this.kt = 0; this.t = t; for (const k of NAMES) this.w[k] = k === 'stand' ? 1 : 0; }
  // Dap chan lay da: chan sau roi van, quet doc mat duong ben phai roi vung ve. ph 0..1, 0 = ban chan cham dat
  shove(ph, v, w) {
    const P = this.p, c = clamp(0.62 / Math.max(v, 3) / 0.95, 0.09, 0.24), W = ph < c ? ph / c : 0; let z, y, a; if (ph < c) { z = lerp(-0.20, 0.42, W); y = 0.095 + 0.05 * smooth(0.6, 1, W); a = 38 * smooth(0.55, 1, W); } else { const t = (ph - c) / (1 - c); z = t < 0.3 ? lerp(0.42, 0.66, Math.sin((t / 0.3) * Math.PI / 2)) : lerp(0.66, -0.20, smooth(0.3, 1, t)); y = 0.145 + 0.21 * Math.sin(Math.PI * Math.pow(t, 0.75)) - 0.05 * smooth(0.6, 1, t); a = lerp(38, -6, smooth(0.1, 0.85, t)); }
    const s = Math.cos((ph - c * 0.5) * 2 * Math.PI), m = this.push ??= { q: Qs.map(() => new THREE.Quaternion()), v: Vs.map(() => V()), e: [V(-0.6, -0.5, 0.7), V(0.6, -0.5, 0.7), V(0.15, 0.2, -1), V(0.3, 0.1, -1)] }; E(m.q[0], -8, 26, 0); E(m.q[1], 8 * s, 40, 0); E(m.q[2], 0, 8, 0); E(m.q[3], -10, 0, 0); E(m.q[4], -4, a, 0);
    m.v[0].set(0.035, 0.795 - 0.045 * s, 0.02); m.v[1].set(-0.34, 0.92 + 0.10 * s, -0.10 - 0.34 * s); m.v[2].set(0.36, 0.92 - 0.10 * s, -0.10 + 0.34 * s); m.v[3].set(0, 0.21, -0.17); m.v[4].set(0.205, y, z); this.mix(m, w);
  }
  fade(k) { for (const u of this.fades) u.value = k; this.root.visible = k > 0.02; }
  // want: {ten dang: trong so}; lean rad (+ = phai); slide -1..1; look rad
  update(dt, want, { lean = 0, slide = 0, look = 0, v = 0, rough = 0, fall = 0, side = 1, down = 2.2, push = 0 }) {
    this.t += dt; if (fall > 0) return this.tumble(dt, fall, side, down); this.upright(); let sum = 0; for (const k of NAMES) { this.w[k] = damp(this.w[k], want[k] || 0, 9, dt); sum += this.w[k]; } const A = this.a.fill(0); for (const k of NAMES) { const w = this.w[k] / (sum || 1); if (w > 1e-4) for (let i = 0; i < 15; i++) A[i] += POSE[k][i] * w; }
    this.lean = damp(this.lean, lean, 11, dt); this.byaw = damp(this.byaw, slide, 10, dt); const t = this.t, br = Math.sin(t * 2.1) * 0.006, jx = Math.sin(t * 31) * 0.004 * rough, jy = Math.sin(t * 43 + 1) * 0.010 * rough + Math.sin(t * 17) * 0.0022 * clamp(v / 20), P = this.p;
    P.pelvis.set(A[0] + jx, A[1] + br * 0.6 + jy, A[2]); E(P.pelvisQ, A[3], A[4], A[5]); E(P.chestQ, A[6], A[7] + br * 120, A[8]); E(P.headQ, -8 - look * 57 * 0.8, 6 + 10 * this.w.tuck, -this.lean * 18);
    P.handL.set(A[9], A[10] + br + jy, A[11]); P.handR.set(A[12], A[13] + br + jy, A[14] + Math.sin(t * 2.6) * 0.012);
    const tk = this.w.tuck / (sum || 1); P.elbowL.set(-0.5, -0.7 + 1.3 * tk, -0.45 + 0.4 * tk); P.elbowR.set(-0.3 + 0.9 * tk, -0.6 + 1.2 * tk, 0.6 - 0.5 * tk);
    P.footL.set(0.012, 0.21, -0.25); P.footR.set(-0.012, 0.21, 0.29); E(P.footQL, -48, 0, 0); E(P.footQR, -84, 0, 0); P.kneeL.set(0.8, 0.1, -0.55); P.kneeR.set(0.85, 0.1, 0.12); P.wristL = 50 * (this.w.toe / (sum || 1)); P.wristR = 50 * (this.w.heel / (sum || 1));
    this.kick = damp(this.kick || 0, push, 7, dt); if (this.kick > 0.01) { const a = this.kt || 0; this.kt = (a + dt / 0.95) % 1; this.shove(this.kt, v, this.kick); } else this.kt = 0.82;
    if (this.rise > 0) { this.rise = Math.max(0, this.rise - dt / 0.3); this.mix(this.from, smooth(0, 1, this.rise)); } this.human.pose(P);
    const F = this.human.face, bk = t / 3.7 + 0.2 * Math.sin(t * 0.41), b = (bk - Math.floor(bk)) * 3.7; F.x = Math.max(0, 1 - Math.abs(b - 0.09) / 0.075); F.y = 0.55 * this.w.win + 0.05; this.human.tone.y = this.w.win; F.z = damp(F.z, clamp(look * 1.2, -0.7, 0.7), 10, dt); F.w = 0;
    this.body.rotation.set(0, -this.byaw * 1.15, -this.lean, 'YXZ'); this.board.rotation.set(0, 0, this.lean * 0.62); this.board.position.y = Math.abs(this.lean) * 0.012; this.contact.visible = true;
  }
}
