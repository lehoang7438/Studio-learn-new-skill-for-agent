// The gioi cua Do Deo: duong, nui ben phai, bien ben trai, nang som truoc mat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Track } from '#engine/track.js';
import { Noise, rng, smooth, lerp, clamp, TAU } from '#engine/math.js';
import { ATMO, setAtmosphere, makeSky, makeSun, makeEnvironment } from '#engine/atmosphere.js';
import { detailTexture, waterNormals, leafTexture, canvasTexture } from '#engine/textures.js';
import { Heightfield, terrainMaterial } from '#engine/heightfield.js';
import { makeOcean } from '#engine/ocean.js';
import { makeGrass } from '#engine/grass.js';
import { broadleaf, bush, palm, rock, karst, scatter, leafMaterial, windTime } from '#engine/flora.js';
import { paint, merge, cube, cyl, propMaterial, buffalo } from '#engine/props.js';

export const HALF = 4.0;                      // nua be rong mat duong (2 lan)
export const FINISH = 1900;
const SEGS = [ // [dai, goc re, doc %]
  [110, 0, 6], [130, 38, 9], [70, 0, 10], [150, -70, 9], [60, 0, 11], [110, 62, 8], [80, 8, 10], [95, -66, 8], [90, 0, 11], [120, 74, 8], [60, -8, 10],
  [130, -58, 9], [100, 0, 10], [85, 58, 7], [70, -20, 9], [110, -52, 8], [120, 18, 8], [120, 30, 6], [160, -14, 4], [60, 0, 2], [140, 46, 1],
];

export function buildCourse({ stage, seed, quality }) {
  const S = stage.scene, r = rng(77), n = new Noise(11), hq = stage.q;
  setAtmosphere({ azimuth: -33, elevation: 15, sun: '#ffcf96', sunPower: 1.0, zenith: '#33659f', horizon: '#b9cbd2', haze: '#ffd3a1', density: 0.00036, heightFalloff: 0.003, cloud: 0.50, cloudLit: '#ffeedd', cloudDark: '#8496ab' });
  const detail = detailTexture(7), sky = makeSky(detail); S.add(sky);
  const env = makeEnvironment(stage.renderer, sky, '#5d5a3c'); S.environment = env; S.environmentIntensity = 0.62;
  const sun = makeSun({ size: 58, map: hq.shadow, power: 4.4 }); S.add(sun, sun.target);
  const T = new Track(SEGS, { heading: -4, endY: 9 });

  // ---- cao do ----
  const natural = (x, z, f) => { const ad = f.dist, y = f.y, w = 11 + 20 * (n.n2(f.s * 0.011, 3) * 0.5 + 0.5);
    const sea = lerp(y - 0.3, -14, smooth(w, w + 26 + Math.max(0, y) * 1.05, ad)) + n.fbm(x * 0.03, z * 0.03, 4) * Math.min(ad * 0.16, 9);
    const cut = 0.42 + 0.75 * smooth(0.05, 0.45, n.n2(f.s * 0.0085, 8)), up = Math.max(0, ad - 8);
    const mt = y + Math.min(up, 26) * cut + Math.max(0, up - 26) * 0.40 * smooth(700, 100, up) + n.fbm(x * 0.035, z * 0.035, 4) * Math.min(up * 0.45, 13) + smooth(40, 620, ad) * (n.ridge(x * 0.0019, z * 0.0019, 5) * 460 - 150);
    return lerp(sea, mt, smooth(-0.32, 0.30, f.side)); };
  const bx = [Math.min(...T.X) - 165, Math.max(...T.X) + 165], bz = [Math.min(...T.Z) - 165, Math.max(...T.Z) + 165];
  const soft = T.softGrid(bx[0], bz[0], bx[1], bz[1], 12, 8);
  const field = new Heightfield({ x0: bx[0], x1: bx[1], z0: bz[0], z1: bz[1], cell: 3, fn: (x, z) => {
    const f = soft(x, z); if (f.dist > 190) return [natural(x, z, f), 0]; let h = natural(x, z, f), m = 1;
    if (f.dist < 34) { const e = T.nearest(x, z), ad = Math.abs(e.d), on = e.dist < ad + 3; const road = e.y - lerp(0.42, 0.10, smooth(4.0, 6.2, ad)); h = lerp(road, h, smooth(6.4, 17, Math.max(ad, on ? 0 : e.dist))); m = smooth(5.0, 7.4, Math.max(ad, on ? 0 : e.dist)); }
    h += n.n2(x * 0.21, z * 0.21) * 0.16 * m; m *= smooth(2.6, 5.5, h) * (0.55 + 0.45 * smooth(-0.3, 0.2, n.fbm(x * 0.02, z * 0.02, 3))); return [h, m]; } });
  for (let j = 1, d = field.d, w = field.nx; j < field.nz - 1; j++) for (let i = 1; i < w - 1; i++) { const k = (j * w + i) * 2, sl = Math.hypot(d[k + 2] - d[k - 2], d[k + w * 2] - d[k - w * 2]) / 6; d[k + 1] *= 1 - smooth(0.65, 1.1, sl); }
  field.texture.needsUpdate = true;
  const far = new Heightfield({ x0: bx[0] - 3000, x1: bx[1] + 3000, z0: bz[0] - 3400, z1: bz[1] + 700, cell: 42, fn: (x, z) => { const f = T.soft(x, z, 24); return [natural(x, z, f) - 9 * smooth(190, 120, f.dist), 0]; } });
  const ground = terrainMaterial({ detail, grassA: '#a08f45', grassB: '#4c6529', dry: '#c2a35c', rockA: '#a08a72', rockB: '#54483f', sand: '#dcc79c', rockAt: [0.60, 0.80] });
  S.add(field.mesh(ground, { tile: 50, keep: (x, z, q) => soft(x, z).dist < 120 + q }));
  S.add(far.mesh(ground, { tile: 24, shadow: false, keep: (x, z, q) => T.soft(x, z, 24).dist + q > 130 }));
  const ocean = makeOcean({ normals: waterNormals(3), field, deep: '#0c3b52', shallow: '#2a9a93' }); S.add(ocean);

  // ---- mat duong ----
  const cols = [[-6.3, -0.75], [-5.2, -0.05], [-4.0, 0.0], [-2, 0.02], [0, 0.035], [2, 0.02], [4.0, 0.0], [5.2, -0.05], [6.3, -0.75]], P = [], UV = [], I = [], p = {};
  for (let s = 0, row = 0; s < T.len; s += 2, row++) { for (const [x, dy] of cols) { T.pos(s, x, p); P.push(p.x, p.y + dy, p.z); UV.push(x, s); } if (row) for (let c = 0; c < cols.length - 1; c++) { const a = (row - 1) * cols.length + c, b = a + cols.length; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); rg.setIndex(I); rg.computeVertexNormals();
  const rm = new THREE.MeshStandardMaterial({ roughness: 0.86 }); rm.defines = { USE_UV: '' };
  rm.onBeforeCompile = (s) => { s.uniforms.tD = { value: detail }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tD; float gB,gR;').replace('#include <color_fragment>', `
    { vec2 q=vUv; float ax=abs(q.x), fw=fwidth(q.x)+.004; vec4 a=texture2D(tD,q*.021),b=texture2D(tD,q*.13),c=texture2D(tD,q*.9),e=texture2D(tD,q*vec2(.5,.02));
      float lane=abs(ax-2.); float wear=smoothstep(.95,.35,abs(lane-.72)); vec3 as=mix(vec3(.105,.105,.108),vec3(.165,.160,.152),a.r*.7+b.r*.3); as*=.80+.42*c.g; as=mix(as,as*1.16,wear*.6); as*=mix(.82,1.,smoothstep(.0,.5,lane));
      float patchy=step(.63,texture2D(tD,floor(q*vec2(.25,.09))*.137).r); as*=1.-patchy*.22; float ck=1.-smoothstep(.02,.075,texture2D(tD,q*.045+b.r*.02).b); ck*=smoothstep(.44,.6,a.r); as*=1.-ck*.62;
      float wr=smoothstep(.30,.52,c.g*.6+b.r*.5); float y1=1.-smoothstep(.055,.055+fw,abs(ax-.14)); float w1=1.-smoothstep(.06,.06+fw,abs(ax-3.62)); as=mix(as,vec3(.80,.50,.09),y1*wr*.92); as=mix(as,vec3(.74,.73,.69),w1*wr*.88);
      float fin=step(abs(q.y-${FINISH.toFixed(1)}),1.6)*step(ax,3.6); float ch=mod(floor(q.x/.8)+floor(q.y/.8),2.); as=mix(as,mix(vec3(.03),vec3(.8),ch),fin*(.55+.45*wr)); float st=step(abs(q.y-24.),.25)*step(ax,3.6); as=mix(as,vec3(.75),st*wr);
      vec3 gv=mix(vec3(.30,.245,.175),vec3(.44,.375,.28),c.g*.7+b.r*.3); float g=smoothstep(-.12,.12,ax-4.02+(b.r-.5)*.5+(c.g-.5)*.25); diffuseColor.rgb=mix(as,gv,g); gB=c.g*mix(.35,1.,g)+b.r*.3-ck*.8; gR=mix(.66+.26*(1.-wear)-.05*c.g,.97,g)-max(y1,w1)*.12*wr; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', `{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec3 R1=cross(sy,normal),R2=cross(normal,sx); float dt=dot(sx,R1); vec3 g=sign(dt)*(dFdx(gB)*R1+dFdy(gB)*R2)*.010; normal=normalize(abs(dt)*normal-g); }`); };
  const road = new THREE.Mesh(rg, rm); road.receiveShadow = true; road.frustumCulled = false; S.add(road);

  // ---- co ----
  const G = []; const gc = (c) => Math.round(c * hq.grass);
  G.push(makeGrass({ field, detail, count: gc(30000), span: 46, height: 0.62, blades: 7, width: 0.013, spread: 0.30, base: '#4a5522', tip: '#d3b766', tipB: '#93994a', ahead: 0.30, seed: 5 }));
  G.push(makeGrass({ field, detail, count: gc(26000), span: 170, height: 0.85, blades: 6, width: 0.045, spread: 0.95, base: '#4d5524', tip: '#cdb163', tipB: '#8f9648', ahead: 0.40, seed: 9 })); for (const g of G) S.add(g);

  // ---- cay, bui, da, dao ----
  const LM = (o) => leafMaterial(leafTexture(o), { sun: ATMO.sun, dir: ATMO.dir, trans: o.trans ?? 1.0 }), bark = new THREE.MeshStandardMaterial({ color: '#5b4a3a', roughness: 0.95 });
  const L1 = LM({ seed: 2, colors: ['#4d6a24', '#5f7d2e', '#3b5620', '#7b8f3d'] }), L2 = LM({ seed: 5, colors: ['#6f7a30', '#87883c', '#55662a', '#a3984c'], count: 80 }), LP = new THREE.MeshLambertMaterial(); LP.dispose();
  const palmMat = leafMaterial(canvasTexture(4, 4, (g) => { g.fillStyle = '#6d8a34'; g.fillRect(0, 0, 4, 4); }), { sun: ATMO.sun, dir: ATMO.dir, trans: 1.1 });
  const place = (count, { side, d0, d1, s0 = 20, s1 = T.len - 10, slope = 0.62, minY = 4, size }) => { const o = []; for (let i = 0, t = 0; i < count && t < count * 9; t++) { const s = r.range(s0, s1), sd = side || r.sign(), d = lerp(d0, d1, Math.pow(r(), 1.7)) * sd; T.pos(s, d, p); const e = T.nearest(p.x, p.z); if (Math.abs(e.d) < Math.abs(d) - 2 || Math.abs(e.d) < d0) continue; const y = field.h(p.x, p.z), nn = field.normal(p.x, p.z); if (y < minY || nn.y < slope) continue; o.push({ x: p.x, y, z: p.z, ry: r() * TAU, s: r.range(...size), rx: r.range(-0.06, 0.06), n: nn }); i++; } return o; };
  const K = hq.trees, trees = [1, 2, 3].map((k) => broadleaf(k * 13));
  trees.forEach((t, i) => { const it = [...place(Math.round(120 * K), { side: 1, d0: 11, d1: 95, size: [0.8, 1.5] }), ...place(Math.round(34 * K), { side: -1, d0: 9.5, d1: 42, size: [0.7, 1.15] })]; S.add(scatter(t.trunk, bark, it, { cell: 260 }), scatter(t.leaves, i === 1 ? L2 : L1, it, { cell: 260 })); });
  [4, 9].forEach((k, i) => S.add(scatter(bush(k).leaves, i ? L2 : L1, [...place(Math.round(340 * K), { side: 1, d0: 7.6, d1: 80, size: [0.6, 1.7], slope: 0.5 }), ...place(Math.round(120 * K), { side: -1, d0: 7.4, d1: 55, size: [0.5, 1.3], slope: 0.5 })], { cell: 260 })));
  const pm = palm(3), pi = place(26, { d0: 9, d1: 34, s0: 1580, s1: T.len - 5, minY: 2.2, size: [0.85, 1.15] }); S.add(scatter(pm.trunk, bark, pi), scatter(pm.leaves, palmMat, pi));
  [3, 8].forEach((k, i) => S.add(scatter(rock(k), ground, place(130, { d0: 7.8, d1: 60, slope: 0.2, minY: -1, size: i ? [0.4, 1.3] : [0.9, 3.4] }).map((t) => ({ ...t, y: t.y - t.s * 0.22, rx: r.range(-0.5, 0.5) })), { cell: 260 })));
  const isle = []; for (let i = 0; i < 34; i++) { const s = r.range(150, 2050), d = -r.range(330, 1500) * (0.6 + 0.4 * r()), h = r.range(26, 95) * (i % 5 === 0 ? 1.4 : 1); T.pos(s, 0, p); const x = p.x + d, z = p.z - r.range(0, 900); if (T.soft(x, z, 24).dist < 230 || far.h(x, z) > -6) continue; isle.push({ x, y: -3, z, ry: r() * TAU, s: h * r.range(0.32, 0.62), sy: h }); }
  const limestone = terrainMaterial({ detail, grassA: '#6f7d3a', grassB: '#42592a', dry: '#8d8a4c', rockA: '#a99c8a', rockB: '#5f574e', rockAt: [0.42, 0.66], sea: -2 }); [5, 6, 7].forEach((k, i) => { const m = scatter(karst(k), limestone, isle.filter((_, j) => j % 3 === i), { cell: 900, cast: false }); S.add(m); });

  // ---- ven duong ----
  const prop = propMaterial(), at = (s, x, extra = {}) => { T.pos(s, x, p); return { x: p.x, y: Math.max(p.y - 0.12, Math.min(field.h(p.x, p.z), p.y + 0.5)), z: p.z, ry: -T.head(s), s: 1, ...extra }; };
  const onRail = (s) => T.curv(s) > 0.0035 || n.n2(s * 0.012, 40) > 0.12, posts = [], rails = [], stakes = [], chev = [], stones = [], poles = [];
  for (let s = 6; s < T.len - 4; s += 2) { if (onRail(s)) { if (s % 4 === 2) posts.push(at(s, -5.45)); } else if (s % 6 === 0) stakes.push(at(s, -5.3)); if (Math.abs(T.curv(s)) > 0.0085 && s % 10 === 0) chev.push(at(s, T.curv(s) > 0 ? -6.0 : 6.3, { ry: -T.head(s) + (T.curv(s) > 0 ? 0.25 : -0.25), left: T.curv(s) < 0 })); }
  S.add(scatter(paint(cube(0.10, 1.0, 0.13, 0, 0.32, 0), '#8d9294', 0.5), prop, posts, { cell: 260, cast: false }), scatter(merge([paint(cube(0.17, 0.62, 0.17, 0, 0.2, 0), '#ece8dc', 0.25), paint(cube(0.174, 0.2, 0.174, 0, 0.44, 0), '#cf3a28', 0.3)]), prop, stakes, { cell: 260 }));
  const prof = [[-0.02, 0.44], [0.05, 0.50], [0.05, 0.56], [-0.01, 0.61], [0.05, 0.66], [0.05, 0.72], [-0.02, 0.78]], RP = [], RI = []; let open = false;
  for (let s = 6; s < T.len - 4; s += 2) { const o = onRail(s); if (o) { const b = RP.length / 3; for (const [dx, dy] of prof) { T.pos(s, -5.38 + dx, p); RP.push(p.x, p.y - 0.1 + dy, p.z); } if (open) for (let j = 0; j < prof.length - 1; j++) RI.push(b + j - prof.length, b + j - prof.length + 1, b + j, b + j - prof.length + 1, b + j + 1, b + j); } open = o; }
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3)); rgeo.setIndex(RI); rgeo.computeVertexNormals(); const rail = new THREE.Mesh(rgeo, new THREE.MeshStandardMaterial({ color: '#a9aeb0', roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide })); rail.castShadow = rail.receiveShadow = true; rail.frustumCulled = false; S.add(rail);
  const cv = (left) => canvasTexture(128, 160, (g) => { g.fillStyle = '#f2b61d'; g.fillRect(0, 0, 128, 160); g.strokeStyle = '#17181a'; g.lineWidth = 26; g.beginPath(); const a = left ? 88 : 40, b = left ? 40 : 88; g.moveTo(a, 18); g.lineTo(b, 80); g.lineTo(a, 142); g.stroke(); });
  for (const left of [true, false]) { const L = chev.filter((c) => c.left === left); if (L.length) S.add(scatter(new THREE.PlaneGeometry(0.62, 0.78).translate(0, 1.35, 0.03), new THREE.MeshStandardMaterial({ map: cv(left), roughness: 0.5 }), L), scatter(paint(merge([cube(0.64, 0.8, 0.02, 0, 1.35, 0.01), cyl(0.035, 1.5, 0, 0.6, 0)].map((g) => { const q = g.toNonIndexed(); q.deleteAttribute('uv'); return q; })), '#85898b', 0.5), prop, L)); }
  for (let s = 200; s <= FINISH - 100; s += 200) { // cot km dau do
    const t = canvasTexture(256, 384, (g) => { g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#cf3324'; g.fillRect(0, 0, 256, 140); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 50px Bahnschrift,Segoe UI,sans-serif'; g.fillText('ĐÈO MÂY', 128, 98); g.fillStyle = '#1d1d1d'; g.font = '700 46px Bahnschrift,Segoe UI,sans-serif'; g.fillText('ĐÍCH', 128, 212); g.font = '700 74px Bahnschrift,Segoe UI,sans-serif'; g.fillText(FINISH - s + 'm', 128, 300); });
    const sh = new THREE.Shape(); sh.moveTo(-0.27, 0); sh.lineTo(-0.27, 0.58); sh.absarc(0, 0.58, 0.27, Math.PI, 0, true); sh.lineTo(0.27, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false }), u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / 0.54 + 0.5, q.getY(i) / 0.85); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); const a = at(s, 5.35); m.position.set(a.x, a.y, a.z); m.rotation.y = a.ry - 0.35; m.castShadow = m.receiveShadow = true; S.add(m); }
  const wire = []; let prev = null; for (let s = 14; s < T.len - 8; s += 44) { T.pos(s, 9.2, p); const y = field.h(p.x, p.z), h = T.head(s); poles.push({ x: p.x, y: y - 0.4, z: p.z, ry: -h, s: 1 }); const c = [-0.85, 0, 0.85].map((q) => new THREE.Vector3(p.x + Math.cos(h) * q, y + 7.75, p.z + Math.sin(h) * q)); if (prev) for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) { const f = (t) => { const v = prev[k].clone().lerp(c[k], t); v.y -= 4 * t * (1 - t) * 0.95; return v; }; const a = f(i / 12), b = f((i + 1) / 12); wire.push(a.x, a.y, a.z, b.x, b.y, b.z); } prev = c; }
  S.add(scatter(merge([paint(cyl(0.17, 8.4, 0, 4.2, 0, 'y', 10, 0.11), '#a49d92', 0.12), paint(cube(2.0, 0.11, 0.11, 0, 7.95, 0), '#6d6a66', 0.2), ...[-0.85, 0, 0.85].map((x) => paint(cyl(0.05, 0.2, x, 8.08, 0, 'y', 8), '#5b3a2a', 0.7))]), prop, poles, { cell: 400 }));
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const wl = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#15171a' })); wl.frustumCulled = false; S.add(wl);
  { // cong dich
    const t = canvasTexture(1024, 160, (g) => { g.fillStyle = '#cf3324'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 118px Bahnschrift,Segoe UI,sans-serif'; g.fillText('ĐÍCH', 512, 122); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#17181a'; g.fillRect(20 + i * 40, j * 40, 40, 40); g.fillRect(764 + i * 40, j * 40, 40, 40); } });
    const a = at(FINISH, 0), g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = a.ry; const b = new THREE.Mesh(new THREE.BoxGeometry(10.4, 1.35, 0.12).translate(0, 5.2, 0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })), c = new THREE.Mesh(merge([-5.2, 5.2].map((x) => paint(cyl(0.11, 6.4, x, 2.9, 0), '#e9e6dc', 0.5))), prop); b.castShadow = c.castShadow = true; g.add(b, c); S.add(g); }
  S.add(scatter(buffalo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), [[330, 11.5, 2.2], [342, 14, 0.6], [905, -9.5, 1.2], [1452, 12, 2.6], [1466, 10.5, 4]].map(([s, d, ry]) => { T.pos(s, d, p); return { x: p.x, y: field.h(p.x, p.z), z: p.z, ry, s: 1 }; })));

  const push = new THREE.Vector4();
  return { T, field, far, prop, ground, tick(t, cam, focus) { sky.userData.tick(t); ocean.userData.tick(t, cam); windTime.value = t; push.set(focus.x, focus.z, 0.35, 0); for (const g of G) g.userData.tick(t, cam, push); sun.userData.follow(focus); } };
}
