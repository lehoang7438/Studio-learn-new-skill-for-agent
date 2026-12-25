// Trang chup nhan vat: nen trung tinh, cung bo dung hinh va anh sang voi game that. tools/sheet.mjs lai trang nay.
import * as THREE from 'three';
import { Stage } from '../engine/stage.js';
import { ATMO, setAtmosphere, makeSky, makeSun, makeEnvironment } from '../engine/atmosphere.js';
import { detailTexture } from '../engine/textures.js';
import { Runner, newPose } from '../engine/gait.js';
import { REST } from '../engine/rig.js';

const LOOKS = {
  chay: { skin: '#c6977a', shirt: '#17808c', pants: '#1f2c3a', shoes: '#e8532c', accent: '#ff8a4d', print: ['#ffd27a', '#ff9d4d'], bib: ['26', 'CHẠY BIỂN'] },
  van: { shorts: false, hand: 'open', helmet: '#f1efe9', stripe: '#d8412f', gloves: '#25262a', shirt: '#e9e6dc', pants: '#2d3442', shoes: '#c5402c', print: ['#d8412f', '#f0a63a'], sleeves: 0.62 },
};
const t0 = performance.now(), Q = new URLSearchParams(location.search), stage = new Stage({ canvas: document.getElementById('c'), quality: 'high', fov: 30, near: 0.05, test: true, grade: { grain: 0, vignette: 0.12 } }), S = stage.scene, cam = stage.camera;
setAtmosphere({ azimuth: +(Q.get('az') || 42), elevation: 40, sun: '#ffe9cf', sunPower: 1, zenith: '#5c86b4', horizon: '#c9d6de', haze: '#f1e6d8', density: 0.00001, cloud: 0.4 });
const sky = makeSky(detailTexture(3)); S.environment = makeEnvironment(stage.renderer, sky, '#8f8a82'); S.environmentIntensity = 0.75; const sun = makeSun({ size: 2.2, map: 2048, power: 3.2 }); sun.shadow.normalBias = 0.006; S.add(sun, sun.target); S.background = new THREE.Color('#8fa0ab'); S.fog = null;
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a9298', roughness: 0.95 })); floor.receiveShadow = true; S.add(floor);
const t1 = performance.now(), R = new Runner(LOOKS[Q.get('look') || 'chay']); S.add(R.root); const meshMs = performance.now() - t1; sun.userData.follow(new THREE.Vector3(0, 0.9, 0));
const restPose = () => { const p = newPose(); p.pelvis.copy(REST.pelvis); for (const [s, k] of [[1, 'R'], [-1, 'L']]) { p['hand' + k].set(REST.wr.x * s, REST.wr.y, REST.wr.z); p['foot' + k].set(REST.an.x * s, REST.an.y, REST.an.z); p['elbow' + k].set(0, -0.3, 1); p['knee' + k].set(0, 0, -1); } return p; };
// v = { pose:'nghi'|'dung'|'chay'|..., u, v, ang (0 = truoc mat, 90 = ben phai nhan vat, 180 = lung), el, d, ty, tx, fov, face:[nham, ha mieng, nhin ngang, nhin doc], tone (met), smile }
const raf = () => new Promise((r) => requestAnimationFrame(r));
globalThis.sheet = async (v) => {
  if (stage.vw !== innerWidth || stage.vh !== innerHeight) { stage.vw = innerWidth; stage.vh = innerHeight; await raf(); stage.resize(); stage.render(1 / 60); await raf(); }
  R.reset(v.u || 0); Object.assign(R.w, v.w || {}); if (v.pose === 'nghi') R.human.pose(restPose()); else { R.t = 1.2; R.update(0, v.v || 0, { ...(v.w || {}) }); } R.human.face.set(...(v.face || [0, 0, 0, 0])); R.human.tone.x = v.tone || 0; R.human.tone.y = v.smile ?? R.w.cheer;
  const a = ((v.ang || 0) * Math.PI) / 180, e = ((v.el ?? 4) * Math.PI) / 180, d = v.d || 5, ty = v.ty ?? 0.92; cam.position.set((v.tx || 0) + Math.sin(a) * Math.cos(e) * d, ty + Math.sin(e) * d, -Math.cos(a) * Math.cos(e) * d); cam.lookAt(v.tx || 0, ty, 0); cam.fov = v.fov || 24; cam.updateProjectionMatrix(); stage.cut(); stage.render(1 / 60); stage.render(1 / 60); await raf(); return true;
};
globalThis.info = () => { const g = R.human.mesh.geometry, P = g.attributes.position; g.computeBoundingBox(); return { ms: Math.round(bootMs), nguoi: Math.round(meshMs), tris: g.index.count / 3, verts: P.count, parts: g.userData.parts, box: [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()] }; };
const bootMs = performance.now() - t0; await stage.warm(); globalThis.ready = true;
