// Cay, bui, da, dao da voi: hinh hoc sinh bang code, rai bang InstancedMesh chia cum de camera cat bot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Noise, rng, TAU, smooth, lerp } from './math.js';

const windVS = (s, uT) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17; transformed+=vec3(sin(uT*1.3+ph+position.y),sin(uT*2.1+ph*2.+position.x*2.)*.4,cos(uT*1.1+ph+position.x))*.035*position.y*.35; }
  #endif`); };
export const windTime = { value: 0 };

export function leafMaterial(map, { sun, dir, trans = 0.9, tint = '#ffffff' }) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, color: tint });
  m.onBeforeCompile = (s) => { windVS(s, windTime);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAO; varying float vAO; varying vec3 vLw;').replace('#include <project_vertex>', '#include <project_vertex>\nvAO=aAO; vLw=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAO; varying vec3 vLw;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
      .replace('#include <opaque_fragment>', `outgoingLight*=.35+.65*vAO; outgoingLight+=diffuseColor.rgb*vec3(${sun.r.toFixed(3)},${sun.g.toFixed(3)},${sun.b.toFixed(3)})*pow(max(dot(normalize(vLw),vec3(${dir.x.toFixed(4)},${dir.y.toFixed(4)},${dir.z.toFixed(4)})),0.),3.)*${trans.toFixed(2)}*vAO;\n#include <opaque_fragment>`); };
  return m;
}
// Tan la = nhieu the la xep quanh vai khoi cau, phap tuyen toe ra ngoai cho muot nhu khoi
export function crown(r, blobs, { cards = 26, size = 0.9, flat = 0.75 } = {}) {
  const P = [], N = [], T = [], A = [], I = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
  let top = -1e9, bot = 1e9; for (const b of blobs) { top = Math.max(top, b[1] + b[3]); bot = Math.min(bot, b[1] - b[3]); }
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < cards; i++) {
    n.set(r() * 2 - 1, r() * 1.7 - 0.7, r() * 2 - 1).normalize(); c.set(bx, by, bz).addScaledVector(n, br * (0.55 + 0.45 * r())); c.y = by + (c.y - by) * flat; const s = size * r.range(0.7, 1.2) * br, o = P.length / 3;
    q.setFromEuler(new THREE.Euler(r() * TAU, r() * TAU, r() * TAU)); const nn = n.clone(); nn.y += 0.35; nn.normalize(); const ao = smooth(bot, top, c.y) * 0.75 + 0.25;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * s * 0.5, b * s * 0.5, 0).applyQuaternion(q).add(c); P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); T.push(a * 0.5 + 0.5, b * 0.5 + 0.5); A.push(ao); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aAO', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return g;
}
export function limb(pts, r0, r1, seg = 6) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.max(4, pts.length * 3), g = new THREE.TubeGeometry(c, n, 1, seg, false), P = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const R = r0 + (r1 - r0) * (i / n); for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; P.setXYZ(k, q.x + (P.getX(k) - q.x) * R, q.y + (P.getY(k) - q.y) * R, q.z + (P.getZ(k) - q.z) * R); } } g.computeVertexNormals(); return g; }
export function broadleaf(seed) { // cay tan xoe, than nghieng theo gio bien
  const r = rng(seed), lean = r.range(0.3, 1), h = r.range(3.2, 4.6), tp = [lean, h, r.range(-0.4, 0.4)], T = [limb([[0, -0.6, 0], [lean * 0.25, h * 0.4, 0.05], tp], 0.17, 0.08)], B = [];
  const n = 5 + ((r() * 3) | 0); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.8, d = r.range(0.9, 2.1), e = [tp[0] + Math.cos(a) * d, h + r.range(0.1, 1.5), tp[2] + Math.sin(a) * d]; T.push(limb([[lean * 0.6, h * r.range(0.6, 0.85), tp[2] * 0.6], [tp[0] + Math.cos(a) * d * 0.4, h + 0.1, tp[2] + Math.sin(a) * d * 0.4], e], 0.065, 0.025, 5)); B.push([...e, r.range(0.8, 1.25)]); } B.push([tp[0], h + 1.4, tp[2], 1.2]);
  return { trunk: mergeGeometries(T), leaves: crown(r, B, { cards: 24, size: 0.95, flat: 0.62 }) };
}
export function bush(seed) { const r = rng(seed), B = []; for (let i = 0; i < 4; i++) B.push([r.range(-0.55, 0.55), r.range(0.15, 0.5), r.range(-0.55, 0.55), r.range(0.4, 0.65)]); return { leaves: crown(r, B, { cards: 15, size: 0.95, flat: 0.8 }) }; }
export function palm(seed) { // dua: than cong, tau la vong xuong; moi la chet la mot canh dieu hep ru dan ve ngon (khong dung alpha)
  const r = rng(seed), h = r.range(6, 9), l = r.range(0.8, 2.2), T = [limb([[0, -0.5, 0], [l * 0.2, h * 0.4, 0], [l * 0.6, h * 0.75, 0], [l, h, 0]], 0.17, 0.10, 8)], P = [], N = [], A = [], U = [], I = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), g = new THREE.IcosahedronGeometry(0.135, 1).scale(1, 1.2, 1).translate(l + Math.cos(a) * 0.20, h - 0.16 - r() * 0.14, Math.sin(a) * 0.20); T.push(g); }   // buong dua
  const v = (x, y, z, nx, nz, ao) => { P.push(x, y, z); const k = Math.hypot(nx, 1, nz); N.push(nx / k, 1 / k, nz / k); A.push(ao); U.push(0.5, 0.5); return P.length / 3 - 1; }, F = 21, M = 30;
  for (let f = 0; f < F; f++) { const a = f * 2.39996 + r.range(-0.15, 0.15), age = f / (F - 1), up = lerp(1.15, 0.05, Math.pow(age, 0.8)) + r.range(-0.08, 0.08), L = r.range(2.9, 3.6) * (1 - 0.12 * (1 - age)), dx = Math.cos(a), dz = Math.sin(a), at = (t) => [L * t * (1 - 0.16 * t) * (1 - up * 0.18), L * (up * 0.62 * t - (0.62 + up * 0.10) * t * t)];   // tau non dung, tau gia ru
    let pa = -1, pb = -1; for (let i = 0; i <= 8; i++) { const t = i / 8, [x, y] = at(t), w = 0.035 * (1 - t * 0.85), A0 = v(l + dx * x - dz * w, h + y, dz * x + dx * w, dx * 0.3, dz * 0.3, 0.5), B0 = v(l + dx * x + dz * w, h + y, dz * x - dx * w, dx * 0.3, dz * 0.3, 0.5); if (i) I.push(pa, pb, A0, pb, B0, A0); pa = A0; pb = B0; }   // song la
    for (let i = 0; i < M; i++) { const t = 0.10 + 0.90 * ((i + 0.5) / M), [x, y] = at(t), w = 0.92 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.80 + 0.17)), 0.75) * r.range(0.88, 1.08), fw = lerp(0.35, 1.05, t), c = 1 / Math.hypot(1, fw), q = 0.046 * (1.25 - 0.5 * t);
      for (const s of [-1, 1]) { const ux = (-dz * s + dx * fw) * c, uz = (dx * s + dz * fw) * c, bx = l + dx * x, by = h + y, bz = dz * x, mx = bx + ux * w * 0.40, my = by - w * 0.10, mz = bz + uz * w * 0.40, n0 = -dz * s * 0.55 + dx * 0.25, n1 = dx * s * 0.55 + dz * 0.25, ao = 0.42 + 0.5 * t; const o = v(bx, by, bz, n0, n1, ao); v(mx - dx * q, my, mz - dz * q, n0, n1, ao + 0.05); v(mx + dx * q, my, mz + dz * q, n0, n1, ao + 0.05); v(bx + ux * w * 0.92, by - w * (0.42 + 0.25 * r()), bz + uz * w * 0.92, n0 * 1.4, n1 * 1.4, ao + 0.10); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aAO', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return { trunk: mergeGeometries(T.map((t) => { const q = t.index ? t.toNonIndexed() : t; q.computeVertexNormals(); return q; })), leaves: g };
}
export function rock(seed, { detail = 4, sharp = 0.4, squash = 0.75 } = {}) { // da tang: ico chat vat phang + nhieu
  const n = new Noise(seed), r = rng(seed), g0 = new THREE.IcosahedronGeometry(1, detail), P = g0.attributes.position, v = new THREE.Vector3(), C = Array.from({ length: 11 }, () => ({ d: new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), k: r.range(0.55, 0.92) }));
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let m = 1; for (const c of C) { const d = v.dot(c.d); if (d > 0.01) m = Math.min(m, c.k / d); } m = m * (1 + n.n3(v.x * 2, v.y * 2, v.z * 2) * sharp * 0.5 + n.n3(v.x * 7, v.y * 7, v.z * 7) * 0.05); P.setXYZ(i, v.x * m, v.y * m * squash, v.z * m); } g0.deleteAttribute('uv'); return smoothNormals(g0);
}
export function karst(seed) { // dao da voi dung dung
  const n = new Noise(seed), r = rng(seed), g = new THREE.CylinderGeometry(1, 1, 1, 56, 34, false).translate(0, 0.5, 0), P = g.attributes.position; const off = r() * 50;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), rad = Math.hypot(x, z), a = Math.atan2(z, x), cx = Math.cos(a), cz = Math.sin(a); const lob = 0.72 + 0.42 * n.n2(cx * 1.3 + off, cz * 1.3) + 0.16 * n.n2(cx * 4 + off, cz * 4 + y * 1.5) + 0.05 * n.n2(cx * 11 + off, cz * 11 + y * 7); const prof = Math.pow(Math.max(0, 1 - Math.pow(y, 2.6)), 0.42) * (1 - 0.13 * Math.exp(-y * 22)) + 0.02; const R = lob * prof * rad, hh = y * (0.84 + 0.55 * n.n2(cx * R * 1.9 + off, cz * R * 1.9 + 9) + 0.10 * n.n2(cx * R * 6 + off, cz * R * 6)); P.setXYZ(i, cx * R, hh, cz * R); } g.deleteAttribute('uv'); return smoothNormals(g);
}
function smoothNormals(g) { // gop phap tuyen cac dinh trung vi tri
  if (g.index) { g = g.toNonIndexed(); } g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, M = new Map(), K = (i) => `${Math.round(P.getX(i) * 900)},${Math.round(P.getY(i) * 900)},${Math.round(P.getZ(i) * 900)}`; for (let i = 0; i < P.count; i++) { const k = K(i), e = M.get(k) || [0, 0, 0]; e[0] += N.getX(i); e[1] += N.getY(i); e[2] += N.getZ(i); M.set(k, e); } for (let i = 0; i < P.count; i++) { const e = M.get(K(i)), l = Math.hypot(...e) || 1; N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } return g;
}

// items: [{x,y,z,ry,s,sy?,rx?,rz?}] -> gom theo o vuong `cell` met, moi o mot InstancedMesh
export function scatter(geo, mat, items, { cell = 130, cast = true, receive = true, color = null } = {}) {
  const G = new THREE.Group(), B = new Map(), o = new THREE.Object3D(); for (const t of items) { const k = `${Math.floor(t.x / cell)},${Math.floor(t.z / cell)}`; (B.get(k) || B.set(k, []).get(k)).push(t); }
  for (const L of B.values()) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ'); o.scale.set(t.s, t.sy ?? t.s, t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (color) m.setColorAt(i, color(t, i)); }); m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); G.add(m); } return G;
}
