// Khung khoi dau: luon tren vinh dao, gom du den troi truoc khi het gio. Thay luat, the gioi, nhan vat o day.
// Giu nguyen hinh dang doi tuong tra ve cuoi file: tools/check.mjs lai game qua no.
import * as THREE from 'three';
import { boot } from '#engine/game.js';
import { Noise, clamp, damp, lerp, rng, smooth, TAU } from '#engine/math.js';
import { ATMO, setAtmosphere, makeSky, makeSun, makeEnvironment } from '#engine/atmosphere.js';
import { detailTexture, waterNormals, leafTexture } from '#engine/textures.js';
import { Heightfield, terrainMaterial } from '#engine/heightfield.js';
import { makeOcean } from '#engine/ocean.js';
import { makeGrass } from '#engine/grass.js';
import { broadleaf, bush, karst, scatter, leafMaterial, windTime } from '#engine/flora.js';
import { noMotionBlur } from '#engine/stage.js';

const $ = (id) => document.getElementById(id), TOTAL = 6, LIMIT = 100;
const K = { cruise: 24, turn: 1.25, climb: 0.75, dive: 9 };           // so chinh cam giac lai

boot({
  actions: { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], go: ['Enter', 'Space'] }, axes: { steer: ['left', 'right'], pitch: ['down', 'up'] },
  stage: { fov: 62, grade: { warm: [1.02, 1, 0.98], cool: [0.98, 1, 1.03] } },
  create({ stage, input, sound, seed }) {
    const S = stage.scene, cam = stage.camera, r = rng(seed * 31 + 5), n = new Noise(21), q = stage.q;
    // ---- the gioi: khong khi TRUOC, vat lieu SAU ----
    setAtmosphere({ azimuth: 40, elevation: 42, sun: '#fff0d8', zenith: '#1f5fae', horizon: '#bfdcec', haze: '#e6eef0', density: 0.00042, cloud: 0.47, cloudLit: '#ffffff', cloudDark: '#9fb4c8' });
    const detail = detailTexture(3), sky = makeSky(detail); S.add(sky); S.environment = makeEnvironment(stage.renderer, sky, '#4f7f86'); S.environmentIntensity = 0.7; const sun = makeSun({ size: 90, map: q.shadow, power: 3.6 }); S.add(sun, sun.target);
    const isles = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + r.range(-0.2, 0.2), d = 170 + (i % 3) * 150 + r.range(-30, 30); return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: r.range(65, 120), h: r.range(22, 52) }; });
    const field = new Heightfield({ x0: -720, x1: 720, z0: -720, z1: 720, cell: 5, fn: (x, z) => { let h = -16; for (const i of isles) { const d = Math.hypot(x - i.x, z - i.z) / i.r + n.fbm(x * 0.012, z * 0.012, 3) * 0.55; h = Math.max(h, lerp(-16, i.h, smooth(1.15, 0.05, d)) + n.fbm(x * 0.03, z * 0.03, 4) * 11 * smooth(1, 0.5, d)); } return [h, smooth(4, 7, h)]; } });
    const ground = terrainMaterial({ detail, grassA: '#7fa03f', grassB: '#3f6b2a', dry: '#a9a552', rockA: '#a39a8a', rockB: '#5d5850', sand: '#f0dfb4' }); S.add(field.mesh(ground, { tile: 48, keep: (x, z, k) => isles.some((i) => Math.hypot(x - i.x, z - i.z) < i.r * 1.6 + k) }));
    const sea = makeOcean({ normals: waterNormals(3), field, deep: '#0b4a6a', shallow: '#3cc0b4' }); S.add(sea); const grass = makeGrass({ field, detail, count: Math.round(26000 * q.grass), span: 130, height: 0.9, blades: 6, width: 0.05, spread: 0.9, base: '#3d5f22', tip: '#a9c257', tipB: '#7fa644' }); S.add(grass);
    const leaf = leafMaterial(leafTexture({ seed: 2 }), { sun: ATMO.sun, dir: ATMO.dir }), bark = new THREE.MeshStandardMaterial({ color: '#5b4a3a', roughness: 0.95 }), spots = (m, s0, s1) => { const o = []; for (let k = 0; k < m * 8 && o.length < m; k++) { const i = r.pick(isles), a = r() * TAU, d = Math.sqrt(r()) * i.r, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, y = field.h(x, z); if (y > 5 && field.normal(x, z).y > 0.72) o.push({ x, y, z, ry: r() * TAU, s: r.range(s0, s1) }); } return o; };
    const t = broadleaf(7), ti = spots(Math.round(260 * q.trees), 1, 1.8); S.add(scatter(t.trunk, bark, ti, { cell: 360 }), scatter(t.leaves, leaf, ti, { cell: 360 }), scatter(bush(3).leaves, leaf, spots(Math.round(320 * q.trees), 0.9, 2.2), { cell: 360 }));
    const stacks = Array.from({ length: 26 }, () => { const a = r() * TAU, d = r.range(560, 1500), h = r.range(40, 130); return { x: Math.cos(a) * d, y: -4, z: Math.sin(a) * d, ry: r() * TAU, s: h * r.range(0.35, 0.6), sy: h }; }); S.add(scatter(karst(5), ground, stacks, { cell: 1200, cast: false }));
    // ---- nguoi choi: dieu luon ----
    const kite = new THREE.Group(), cloth = noMotionBlur(new THREE.MeshStandardMaterial({ color: '#e5482d', roughness: 0.7, side: THREE.DoubleSide })), wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.12, -1.3, -2.3, 0.42, 0.75, 0, 0, 0.35, 0, 0.12, -1.3, 0, 0, 0.35, 2.3, 0.42, 0.75], 3)); wing.computeVertexNormals(); const w = new THREE.Mesh(wing, cloth), tail = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.6, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, 1.6), noMotionBlur(new THREE.MeshStandardMaterial({ color: '#ffd35c', side: THREE.DoubleSide }))); w.castShadow = true; kite.add(w, tail); kite.rotation.order = 'YXZ'; S.add(kite); const tp = tail.geometry.attributes.position;
    // ---- den troi ----
    const lampG = new THREE.CylinderGeometry(2.4, 1.8, 4.6, 14), lamps = isles.slice(0, TOTAL).map((i) => { const m = new THREE.Mesh(lampG, new THREE.MeshStandardMaterial({ color: '#ff9a3c', emissive: '#ff7a1e', emissiveIntensity: 1.6 })); m.position.set(i.x, Math.max(0, field.h(i.x, i.z)) + 15, i.z); S.add(m); return m; });
    const P = new THREE.Vector3(), camP = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3(); let G;
    const near = () => { let b = null, m = 1e9; for (const l of lamps) if (!l.userData.got) { const d = l.position.distanceTo(P); if (d < m) { m = d; b = l; } } return [b, m]; };
    const reset = () => { G = { phase: 'title', t: 0, clock: LIMIT, h: 0, p: 0, bank: 0, v: K.cruise, got: 0, won: false, pop: 0, over: 0, cy: 0 }; P.set(0, 34, 60); for (const l of lamps) { l.userData.got = false; l.visible = true; } camP.set(0, 38, 72); stage.cut(); };
    const start = () => { if (G.phase !== 'title') reset(); G.phase = 'play'; }, end = (won) => { G.phase = 'over'; G.won = won; sound.tone(won ? [523, 659, 784] : [392, 311], { dur: 0.3, gap: 0.14 }); };
    sound.loop('wind', { type: 'bandpass', freq: 500, q: 0.5 }); input.mountTouch([{ action: 'left', name: 'Trái', label: '◀', css: 'left:16px;bottom:24px' }, { action: 'right', name: 'Phải', label: '▶', css: 'left:104px;bottom:24px' }, { action: 'down', name: 'Xuống', label: '▼', css: 'right:104px;bottom:24px' }, { action: 'up', name: 'Lên', label: '▲', css: 'right:16px;bottom:24px' }]); $('go').onclick = start;

    const step = (dt, inp) => { G.t += dt; if (G.phase === 'title') return; if (G.phase === 'over') inp = { steer: 0.25, pitch: 0 };
      G.bank = damp(G.bank, inp.steer, 5, dt); G.p = damp(G.p, inp.pitch * K.climb, 4, dt); G.h += G.bank * K.turn * dt; G.v = damp(G.v, K.cruise - G.p * K.dive, 1.5, dt); P.x += Math.sin(G.h) * Math.cos(G.p) * G.v * dt; P.z -= Math.cos(G.h) * Math.cos(G.p) * G.v * dt; P.y += Math.sin(G.p) * G.v * dt;
      const g = Math.max(0, field.h(P.x, P.z)) + 2.2; if (P.y < g) { P.y = g; G.p = Math.max(G.p, 0.35); } P.y = Math.min(P.y, 130); const R = Math.hypot(P.x, P.z); if (R > 640) { P.x *= 640 / R; P.z *= 640 / R; }   // thanh ghi: khong bay khoi the gioi
      if (G.phase !== 'play') return; const [l, d] = near(); if (l && d < 8) { l.userData.got = true; l.visible = false; G.got++; G.pop = 1.2; $('pop').textContent = `${G.got}/${TOTAL}`; sound.tone([660, 990], { dur: 0.18 }); if (G.got === TOTAL) return end(true); } G.clock -= dt; if (G.clock <= 0) { G.clock = 0; end(false); } };
    const frame = (dt, inp) => { if (input.take('go') && (G.phase === 'title' || (G.phase === 'over' && G.over > 1))) start();
      kite.position.copy(P); kite.rotation.set(G.p, -G.h, -G.bank * 0.85); for (let i = 0; i < tp.count; i++) { const z = tp.getZ(i); tp.setY(i, Math.sin(G.t * 7 - z * 2.2) * 0.12 * z); } tp.needsUpdate = true; for (const l of lamps) l.rotation.y = G.t;
      fwd.set(Math.sin(G.h), 0, -Math.cos(G.h)); const title = G.phase === 'title', dist = title ? 9 : 8.5; if (title) G.cy = 0.5 + G.t * 0.05; else if (G.phase === 'over') { G.over += dt; } const a = title ? G.cy : 0, tx = P.x - Math.sin(G.h + a) * dist, tz = P.z + Math.cos(G.h + a) * dist; camP.x = damp(camP.x, tx, title ? 50 : 6, dt); camP.z = damp(camP.z, tz, title ? 50 : 6, dt); camP.y = damp(camP.y, P.y + 2.9 - G.p * 3, 5, dt); camP.y = Math.max(camP.y, field.h(camP.x, camP.z) + 1.2, 1);
      look.copy(P).addScaledVector(fwd, title ? 0 : 7); look.y += title ? 0.5 : 0.8 + G.p * 4; cam.position.copy(camP); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(-G.bank * 0.12); if (title && cam.aspect > 1) cam.rotateY(0.28); stage.fx.speed = clamp((G.v - 18) / 20);
      sky.userData.tick(G.t); sea.userData.tick(G.t, cam); windTime.value = G.t; grass.userData.tick(G.t, cam); sun.userData.follow(look); sound.set('wind', G.phase === 'play' ? 0.05 + G.v * 0.004 : 0.03, 300 + G.v * 18);
      const play = G.phase === 'play'; document.body.classList.toggle('play', play); for (const id of ['time', 'left', 'hint']) $(id).style.opacity = play ? 1 : 0; G.pop = Math.max(0, G.pop - dt); $('pop').style.opacity = play ? clamp(G.pop * 3) : 0; $('panel').classList.toggle('on', title || G.over > 0.5);
      if (play) { const [l, d] = near(); $('time').textContent = Math.ceil(G.clock) + ' s'; $('left').innerHTML = `${G.got}/${TOTAL}<small>đèn</small>`; if (l) { let q = Math.atan2(l.position.x - P.x, -(l.position.z - P.z)) - G.h; q = Math.atan2(Math.sin(q), Math.cos(q)); $('hint').textContent = `${q < -0.25 ? '◀ ' : ''}Đèn gần nhất ${Math.round(d)} m${q > 0.25 ? ' ▶' : ''}`; } }
      else { const T = title ? ['__TITLE__', `Gom đủ ${TOTAL} đèn trời trong ${LIMIT} giây. Mũi tên để lượn, lên cao thì chậm lại, bổ xuống thì nhanh hơn.`, 'Bay thôi'] : G.won ? ['Đủ đèn rồi', `Còn dư ${Math.ceil(G.clock)} giây.`, 'Bay lại'] : ['Hết giờ', `Bạn gom được ${G.got}/${TOTAL} đèn.`, 'Bay lại']; if ($('pt').textContent !== T[0]) { $('pt').textContent = T[0]; $('pp').textContent = T[1]; $('go').textContent = T[2]; } } };
    // Bot = nguoi choi biet duong. Co bot thi moi kiem tra duoc game co THANG duoc hay khong.
    const bot = () => { const [l] = near(); if (!l) return { steer: 0, pitch: 0 }; let a = Math.atan2(l.position.x - P.x, -(l.position.z - P.z)) - G.h; a = Math.atan2(Math.sin(a), Math.cos(a)); let top = 0; for (let d = 5; d < 60; d += 6) top = Math.max(top, field.h(P.x + Math.sin(G.h) * d, P.z - Math.cos(G.h) * d) + 6 - d * 0.15); const D = Math.hypot(l.position.x - P.x, l.position.z - P.z), wy = Math.max(l.position.y, D > 25 ? top : 0); return { steer: clamp(a * 2.2, -1, 1), pitch: clamp((wy - P.y) * 0.12, -1, 1) }; };
    reset(); return { start, reset, step, frame, bot, state: () => ({ phase: G.phase, won: G.won, got: G.got, clock: +G.clock.toFixed(2), heading: +G.h.toFixed(3), x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2) }) };
  },
});
