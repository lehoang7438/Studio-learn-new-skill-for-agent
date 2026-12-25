// Nguoi truot van: dang = tron cac dang mau theo trong so. Van doc truc -z, nguoi quay mat sang +x, chan trai truoc.
import * as THREE from 'three';
import { buildHuman } from '#engine/rig.js';
import { paint, merge, cyl } from '#engine/props.js';
import { damp, clamp } from '#engine/math.js';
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
  fall:   [-0.05, 0.62, 0.05,   -80, 30, 14,  -60, 20, -12,  0.50, 0.90, -0.62,   -0.42, 1.05, 0.62],
};
const NAMES = Object.keys(POSE), D = Math.PI / 180, E = (o, y, p, r) => o.setFromEuler(_e.set(-p * D, y * D, r * D, 'YXZ')), _e = new THREE.Euler(), V = (x, y, z) => new THREE.Vector3(x, y, z);

function boardMesh(deck, wheel) {
  const s = new THREE.Shape(), N = 40; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); s[i ? 'lineTo' : 'moveTo'](0.118 * Math.sign(c) * Math.pow(Math.abs(c), 0.62), 0.50 * Math.sign(q) * Math.pow(Math.abs(q), 0.72)); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, 0.098, 0), top = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, 0.1145, 0);
  const L = [paint(g, deck, 0.5), paint(top, '#1c1d20', 0.05)]; for (const z of [-0.36, 0.36]) { L.push(paint(cyl(0.013, 0.2, 0, 0.05, z, 'x', 8), '#b9bcbf', 0.85), paint(new THREE.BoxGeometry(0.06, 0.045, 0.09).translate(0, 0.075, z), '#8f9396', 0.8)); for (const x of [-0.102, 0.102]) L.push(paint(cyl(0.037, 0.05, x, 0.037, z, 'x', 18), wheel, 0.55)); } return merge(L);
}

export class Rider {
  constructor(look, prop, { sharp = true } = {}) {
    this.human = buildHuman(look); if (sharp) noMotionBlur(this.human.mesh.material); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.board = new THREE.Mesh(boardMesh(look.deck, look.wheel), sharp ? noMotionBlur(prop.clone()) : prop); this.board.castShadow = this.board.receiveShadow = true;
    if (sharp) this.board.material.onBeforeCompile = noMotionBlur(Object.assign(new THREE.MeshStandardMaterial(), { onBeforeCompile: prop.onBeforeCompile })).onBeforeCompile;
    // bong tiep xuc: vet toi mem ngay duoi van, thu shadow map khong ve noi. Thieu no la vat trong nhu dang bay
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.5).rotateX(-Math.PI / 2).translate(0, -0.012, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; void main(){ float d=length(max(abs(vU)-vec2(.12,.35),0.)*vec2(1.14,1.54)); gl_FragColor=vec4(0.,0.,0.,.62*(1.-smoothstep(0.,1.,d))); }' }));
    this.fades = [ditherFade(this.human.mesh.material), ditherFade(this.board.material)];
    this.root.add(this.contact, this.body); this.body.add(this.board, this.human.root); this.w = Object.fromEntries(NAMES.map((k) => [k, k === 'stand' ? 1 : 0])); this.t = 0; this.a = new Float64Array(15); this.lean = 0; this.byaw = 0;
    this.p = { pelvis: V(), pelvisQ: new THREE.Quaternion(), chestQ: new THREE.Quaternion(), headQ: new THREE.Quaternion(), handL: V(), handR: V(), footL: V(), footR: V(), footQL: new THREE.Quaternion(), footQR: new THREE.Quaternion(), elbowL: V(-0.3, -0.7, -0.5), elbowR: V(-0.3, -0.6, 0.6), kneeL: V(0.8, 0.1, -0.55), kneeR: V(0.85, 0.1, 0.12) };
  }
  fade(k) { for (const u of this.fades) u.value = k; this.root.visible = k > 0.02; }
  // want: {ten dang: trong so}; lean rad (+ = phai); slide -1..1; look rad
  update(dt, want, { lean = 0, slide = 0, look = 0, v = 0, rough = 0, spin = 0 }) {
    this.t += dt; let sum = 0; for (const k of NAMES) { this.w[k] = damp(this.w[k], want[k] || 0, 9, dt); sum += this.w[k]; } const A = this.a.fill(0); for (const k of NAMES) { const w = this.w[k] / (sum || 1); if (w > 1e-4) for (let i = 0; i < 15; i++) A[i] += POSE[k][i] * w; }
    this.lean = damp(this.lean, lean, 11, dt); this.byaw = damp(this.byaw, slide, 10, dt); const t = this.t, br = Math.sin(t * 2.1) * 0.006, jx = Math.sin(t * 31) * 0.004 * rough, jy = Math.sin(t * 43 + 1) * 0.010 * rough + Math.sin(t * 17) * 0.0022 * clamp(v / 20), P = this.p;
    P.pelvis.set(A[0] + jx, A[1] + br * 0.6 + jy, A[2]); E(P.pelvisQ, A[3], A[4], A[5]); E(P.chestQ, A[6], A[7] + br * 120, A[8]); E(P.headQ, -8 - look * 57 * 0.8, 6 + 10 * this.w.tuck, -this.lean * 18);
    const fl = this.w.fall / (sum || 1), sw = Math.sin(t * 13) * fl * 0.25; P.handL.set(A[9], A[10] + br + jy + sw, A[11]); P.handR.set(A[12], A[13] + br + jy - sw, A[14] + Math.sin(t * 2.6) * 0.012);
    const tk = this.w.tuck / (sum || 1); P.elbowL.set(-0.5, -0.7 + 1.3 * tk, -0.45 + 0.4 * tk); P.elbowR.set(-0.3 + 0.9 * tk, -0.6 + 1.2 * tk, 0.6 - 0.5 * tk);
    const tilt = -this.lean * 0.22, y = 0.21; P.footL.set(0.012, y + 0.0 * tilt + fl * (0.12 + sw * 0.6), -0.25 - fl * 0.1); P.footR.set(-0.012, y + fl * (0.05 - sw * 0.6), 0.29 + fl * 0.14); E(P.footQL, -48, 0, 0); E(P.footQR, -84, 0, 0); this.human.pose(P);
    this.body.rotation.set(0, -this.byaw * 1.15, -this.lean, 'YXZ'); this.board.rotation.set(0, 0, this.lean * 0.62); this.board.position.y = Math.abs(this.lean) * 0.012; this.human.root.position.y = spin ? 0 : 0; this.contact.visible = !(want.fall);
  }
}
