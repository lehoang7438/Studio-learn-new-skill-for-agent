import * as THREE from 'three';
import { boot } from '#engine/game.js';
import { clamp, damp, lerp, rng, smooth, TAU } from '#engine/math.js';
import { VEHICLES } from '#engine/props.js';
import { buildCourse, FINISH, HALF } from './course.js';
import { Rider } from './rider.js';

const $ = (id) => document.getElementById(id), vn = (x, d = 1) => x.toFixed(d).replace('.', ','), START = 22;
// ---- so chinh cam giac lai: sua o day truoc khi sua cho khac ----
const K = { gravity: 2.15, roll: 0.25, dragStand: 0.0040, dragTuck: 0.00185, brake: 3.6, grip: 8.2, slideGrip: 14.5, slideDrag: 5.2, assist: 0.34, railL: -4.95, ditchR: 6.3 };

const newRider = (x) => ({ s: START, x, yaw: 0, v: 0, st: 0, tuck: 0, slide: 0, crash: 0, safe: 0, fin: 0, lat: 0, off: 0, hits: 0 });

function ride(r, inp, dt, T, boost = 1) { // luat vat ly dung chung cho nguoi choi va doi thu
  r.safe = Math.max(0, r.safe - dt);
  if (r.crash > 0) { r.crash -= dt; r.v = Math.max(0, r.v - 11 * dt); r.s += r.v * dt; r.x = damp(r.x, clamp(r.x, -3.6, 3.6), 3, dt); if (r.crash <= 0) { r.crash = 0; r.yaw = r.st = r.lat = 0; r.x = 1.4; r.v = 10; r.safe = 2.2; } return; }
  const k = T.curv(r.s); r.st = damp(r.st, r.fin ? clamp(-r.x * 0.2 - r.yaw * 3, -0.5, 0.5) : inp.steer, 9, dt); const sliding = !r.fin && inp.slide && r.v > 7; r.slide = damp(r.slide, sliding ? 1 : 0, 10, dt); r.tuck = damp(r.tuck, inp.tuck && !sliding && !inp.brake ? 1 : 0, 7, dt);
  const grip = lerp(K.grip, K.slideGrip, r.slide), sp = (r.v * Math.cos(r.yaw)) / Math.max(0.5, 1 - k * r.x), turn = r.st * Math.min(1.7, grip / Math.max(r.v, 4)) + k * sp * (r.fin ? 1 : K.assist);
  r.yaw += (turn - k * sp - r.yaw * 0.7) * dt; r.yaw = clamp(r.yaw, -0.9, 0.9); r.lat = damp(r.lat, turn * r.v, 8, dt); r.s += sp * dt; r.x += r.v * Math.sin(r.yaw) * dt; r.off = Math.abs(r.x) > HALF + 0.15 ? 1 : 0;
  let a = 9.81 * T.slope(r.s) * K.gravity * boost - (r.v > 0.2 ? K.roll : 0) - lerp(K.dragStand, K.dragTuck, r.tuck) * r.v * r.v - r.slide * K.slideDrag * (0.45 + 0.55 * Math.abs(r.st)) - Math.abs(r.st) * r.v * 0.022; if (inp.brake || r.fin) a -= r.fin ? r.stop || 4.2 : K.brake; if (r.off) a -= 2 + r.v * 0.22; r.v = Math.max(r.fin ? 0 : 1.5, r.v + a * dt);
  const vl = r.v * Math.sin(r.yaw); if (r.x < K.railL) { if (vl < -3.4 && !r.safe) return fall(r); r.x = K.railL; r.yaw = Math.abs(r.yaw) * 0.35 + 0.02; r.v *= 0.93; r.bump = 1; } if (r.x > K.ditchR) { if (r.v > 9 && !r.safe) return fall(r); r.x = K.ditchR; r.yaw = -Math.abs(r.yaw) * 0.4 - 0.03; r.v *= 0.9; r.bump = 1; }
}
const fall = (r) => { r.crash = 1.9; r.hits++; r.v *= 0.72; r.slide = r.tuck = 0; };

// AI: nhin truoc duong cong + xe, tra ve dung dang phim bam. Doi thu va bot kiem tra dung chung.
function drive(r, cars, T, sk) {
  const out = { steer: 0, tuck: 0, brake: 0, slide: 0 }; if (r.crash || r.fin) return out; let vmax = 60; for (let d = 6; d < 95; d += 6) { const k = Math.abs(T.curv(r.s + d)), lim = Math.sqrt((K.grip * sk.grip) / (k * (1 - K.assist) + 1e-4)); vmax = Math.min(vmax, Math.sqrt(lim * lim + 2 * 3.0 * d)); }
  const ka = T.curv(r.s + 8 + r.v * 0.7); let xT = 1.75 + clamp(ka * 95, -1.5, 1.0); const near = []; for (const c of cars) { if (!c.on) continue; const gap = c.s - r.s, tc = (gap - c.half[1]) / Math.max(1, r.v - c.v); if (gap > -c.half[1] - 1 && tc < 2.4) near.push(c); } for (const c of near) { const need = c.half[0] + 0.85; if (Math.abs(c.x - xT) < need) xT = c.x > 0 ? c.x - need : c.x + need; } xT = clamp(xT, -3.2, 3.4);
  if (near.length > 1) { const L = Math.max(-3.6, ...near.filter((c) => c.x < 0).map((c) => c.x + c.half[0])), Rr = Math.min(3.6, ...near.filter((c) => c.x > 0).map((c) => c.x - c.half[0])); if (Rr - L > 0.9) xT = (L + Rr) / 2; else out.brake = 1; }
  const k = T.curv(r.s + r.v * 0.12), yT = Math.asin(clamp(((xT - r.x) * 1.5) / Math.max(r.v, 4), -0.4, 0.4)), need = k * r.v * (1 - K.assist) + (yT - r.yaw) * 4.2; out.steer = clamp(need / Math.min(1.7, K.grip / Math.max(r.v, 4)), -1, 1); if (Math.abs(need) > (K.grip / r.v) * 1.08 && r.v > 12) out.slide = 1; if (r.v > vmax + 0.6) out.brake = 1; else if (r.v < vmax - 1.2 && Math.abs(out.steer) < sk.tuckTurn) out.tuck = 1; return out;
}

boot({
  actions: { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], tuck: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], slide: ['Space', 'ShiftLeft'], go: ['Enter', 'Space'], again: ['KeyR'] }, axes: { steer: ['left', 'right'] },
  stage: { fov: 60, exposure: 1.0 },
  create({ stage, input, sound, seed, quality, test }) {
    const W = buildCourse({ stage, seed, quality }), T = W.T, S = stage.scene, cam = stage.camera;
    const me = new Rider({ deck: '#b5652f', wheel: '#e4572e' }, W.prop), him = new Rider({ shirt: '#e0a93b', pants: '#3a4a3c', helmet: '#23272b', stripe: '#e0a93b', shoes: '#e9e6dc', print: ['#23272b', '#23272b'], skin: '#a8714f', deck: '#2c6f7d', wheel: '#f0e9d8' }, W.prop); S.add(me.root, him.root);
    // xe: tao san, bat/tat theo quang duong nguoi choi => cung seed thi giong het
    const geo = {}, tint = { car: ['#b23a2e', '#e8e6df', '#3f5a6b'], truck: ['#2d6aa8', '#b9472f'], bus: ['#e9e4d6'], bike: ['#2f5fa0', '#a3342b'] }; for (const k in tint) geo[k] = tint[k].map((c, i) => VEHICLES[k].make(c, k === 'bike' ? ['#d8a13a', '#7fa3b8'][i] : undefined));
    const cars = []; { const r = rng(seed * 101 + 7); for (let s = 150; s < FINISH - 140; s += r.range(52, 92)) { const same = r() < 0.36, type = r.pick(same ? ['truck', 'bike', 'truck', 'bike', 'car'] : ['car', 'bike', 'truck', 'car', 'bus', 'bike']), m = new THREE.Mesh(r.pick(geo[type]), W.prop); m.castShadow = m.receiveShadow = true; m.rotation.order = 'YXZ'; m.visible = false; S.add(m); const h = VEHICLES[type].half; cars.push({ type, trig: s, same, half: h, m, x: same ? (type === 'bike' ? 2.9 : 2.15) : type === 'bike' ? -2.9 : -2.15, v0: same ? (type === 'truck' ? 7.5 : 10) : -(type === 'truck' || type === 'bus' ? 9 : 12.5) }); } }
    const map = $('map'), mg = map.getContext('2d'), pop = $('pop'), P = {}, tmp = new THREE.Vector3(), camP = new THREE.Vector3(), look = new THREE.Vector3(), focus = new THREE.Vector3();
    let G, bestT = 0; try { bestT = Number(localStorage.getItem('do-deo-best')) || 0; } catch { /* che do rieng tu */ }
    const reset = () => { G = { phase: 'title', t: 0, clock: 0, count: 0, score: 0, mult: 1, multT: 0, popT: 0, top: 0, won: false, me: newRider(1.5), him: newRider(-1.3), camYaw: T.head(START), shake: 0, slideM: 0, passed: 0, near: 0, ahead: true, spin: 0, endT: 0, cY: null }; G.him.s += 1.2; G.him.stop = 2.0; /* Bao troi xa them, khong dung che bang ket qua */ for (const c of cars) { c.on = false; c.done = false; c.used = false; c.m.visible = false; } pop.style.opacity = 0; $('over').classList.remove('on'); for (const r of [me, him]) { for (const k in r.w) r.w[k] = k === 'stand' ? 1 : 0; r.lean = r.byaw = r.t = 0; } him.t = 1.3; stage.cut(); };
    const start = () => { if (G.phase !== 'title') reset(); G.phase = 'play'; G.count = 2.4; stage.cut(); };
    const say = (a, b = '') => { pop.innerHTML = a + (b ? `<small>${b}</small>` : ''); G.popT = 1.25; };
    const award = (n, why) => { const g = Math.round(n * G.mult); G.score += g; G.mult = Math.min(5, G.mult + 1); G.multT = 5; say('+' + g, why); sound.tone([620, 930], { dur: 0.13, gain: 0.09 }); };

    sound.loop('wind', { type: 'bandpass', freq: 500, q: 0.5 }); sound.loop('wheel', { type: 'lowpass', freq: 260, q: 1.2 }); sound.loop('skid', { type: 'bandpass', freq: 1900, q: 2.2 }); sound.loop('sea', { type: 'lowpass', freq: 420, q: 0.3 });
    input.mountTouch([{ action: 'left', name: 'Nghiêng trái', label: '◀', css: 'left:16px;bottom:24px' }, { action: 'right', name: 'Nghiêng phải', label: '▶', css: 'left:104px;bottom:24px' }, { action: 'slide', name: 'Trượt ngang', label: 'Trượt', css: 'right:104px;bottom:24px' }, { action: 'tuck', name: 'Cúi', label: 'Cúi', css: 'right:16px;bottom:24px' }]);
    $('play').onclick = start; $('again').onclick = () => { reset(); start(); };

    // bui khi truot / ra le
    const N = 140, pp = new Float32Array(N * 3), pa = new Float32Array(N), pv = Array.from({ length: N }, () => [0, 0, 0, 0]), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('aL', new THREE.BufferAttribute(pa, 1)); let pi = 0; const pr = rng(3);
    const dust = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute float aL; varying float vL; void main(){ vL=aL; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(180.,(1.2-aL)*520./-m.z)*step(.001,aL); }', fragmentShader: 'varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.62,.55,.45),(1.-smoothstep(.1,1.,d))*vL*.20); }' })); dust.frustumCulled = false; S.add(dust);
    const puff = (x, y, z) => { pp[pi * 3] = x; pp[pi * 3 + 1] = y; pp[pi * 3 + 2] = z; pa[pi] = 0.8; pv[pi] = [pr.range(-0.6, 0.6), pr.range(0.3, 0.9), pr.range(-0.6, 0.6)]; pi = (pi + 1) % N; };

    const step = (dt, inp) => {
      G.t += dt; if (G.phase === 'title') return; const a = G.me, b = G.him;
      if (G.count > 0) { const o = Math.ceil(G.count / 0.8); G.count -= dt; const c = Math.ceil(G.count / 0.8); if (c !== o || G.count + dt === 2.4) { if (G.count > 0) { say(String(c)); sound.tone(440, { dur: 0.12 }); } else { say('Đi!'); sound.tone(880, { dur: 0.3 }); a.v = b.v = 5.5; } } return; }
      if (G.phase === 'play') G.clock += dt; const was = a.crash; ride(a, G.phase === 'over' ? { steer: 0 } : inp, dt, T); if (!was && a.crash) { G.shake = 1; G.mult = 1; say('Ngã!', 'mất nhịp nhân điểm'); sound.burst({ dur: 0.5, from: 500, to: 70, gain: 0.9, type: 'lowpass' }); }
      const gap = a.s - b.s; ride(b, drive(b, cars, T, { grip: 0.87, tuckTurn: 0.55 }), dt, T, 1 + clamp(gap * 0.0035, -0.13, 0.12));
      if (!a.crash && !b.crash && Math.abs(gap) < 1.0 && Math.abs(a.x - b.x) < 0.75) { const d = (a.x >= b.x ? 1 : -1) * dt * 2.4; a.x += d; b.x -= d; }
      for (const c of cars) { if (!c.used && a.s > c.trig - 215 + (c.same ? 90 : 0)) { c.used = c.on = true; c.s = c.trig + (c.same ? 0 : 0); c.v = c.v0; } if (!c.on) continue; c.s += c.v * dt; if (c.s < Math.min(a.s, b.s) - 45 || c.s < 4 || c.s > T.len - 8) { c.on = false; continue; }
        for (const r of [a, b]) { const ds = c.s - r.s, dx = Math.abs(c.x - r.x); if (!r.crash && !r.safe && !r.fin && Math.abs(ds) < c.half[1] + 0.4 && dx < c.half[0] + 0.26) fall(r), r === a && ((G.shake = 1.4), (G.mult = 1), say('Ngã!', { car: 'đâm ô tô', truck: 'đâm xe tải', bus: 'đâm xe khách', bike: 'đâm xe máy' }[c.type]), sound.burst({ dur: 0.6, from: 700, to: 60, gain: 1, type: 'lowpass' })); }
        if (!c.done && c.s < a.s) { c.done = true; const g = Math.abs(c.x - a.x) - c.half[0]; if (!a.crash && !a.safe && g < 1.25 && a.v > 9 && G.phase === 'play') { G.near++; award(250, { car: 'sượt ô tô', truck: 'sượt xe tải', bus: 'sượt xe khách', bike: 'sượt xe máy' }[c.type]); } sound.burst({ dur: 0.45, from: 1100, to: 220, gain: clamp(0.7 - g * 0.12, 0.1, 0.6), pan: clamp((c.x - a.x) * 0.3, -1, 1) }); } }
      if (G.phase === 'play') { if (a.slide > 0.6 && !a.crash) { G.slideM += a.v * dt; } else if (G.slideM > 9) { award(Math.round(G.slideM) * 6, `trượt ngang ${Math.round(G.slideM)} m`); G.slideM = 0; } else G.slideM = 0; G.score += a.v * dt * (a.tuck > 0.8 ? 1.5 : 0.6) * (a.crash ? 0 : 1); G.multT -= dt; if (G.multT <= 0) G.mult = 1; G.top = Math.max(G.top, a.v); const ah = a.s > b.s; if (ah && !G.ahead && G.clock > 4) award(200, 'vượt Bảo'); G.ahead = ah; }
      for (const r of [a, b]) if (!r.fin && r.s >= FINISH) { r.fin = G.clock; r.crash = 0; r.yaw *= 0.5; }
      if (a.fin && G.phase === 'play') finish();
    };
    const finish = () => { G.phase = 'over'; const a = G.me, b = G.him; G.won = !b.fin || b.fin >= a.fin; const d = b.fin ? a.fin - b.fin : -(FINISH - b.s) / Math.max(8, b.v); G.diff = Math.abs(d); const rec = !bestT || a.fin < bestT; if (rec) { bestT = a.fin; if (!test) try { localStorage.setItem('do-deo-best', String(bestT)); } catch { /* bo qua */ } }
      $('oh').textContent = G.won ? 'Bạn thắng Bảo' : 'Bảo về trước'; $('op').textContent = `${G.won ? 'Nhanh hơn' : 'Chậm hơn'} ${vn(G.diff)} giây.` + (rec ? ' Kỷ lục mới của bạn.' : ` Kỷ lục vẫn là ${vn(bestT)} giây.`); $('o1').innerHTML = `${vn(a.fin)} s<span>thời gian</span>`; $('o2').innerHTML = `${Math.round(G.score).toLocaleString('vi-VN')}<span>điểm</span>`; $('o3').innerHTML = `${Math.round(G.top * 3.6)} km/h<span>nhanh nhất</span>`; sound.tone(G.won ? [523, 659, 784, 1047] : [392, 330, 262], { dur: 0.28, gap: 0.13, gain: 0.14 }); };

    const placeRider = (R, r, dt) => { const h = T.head(r.s), k = T.curv(r.s); T.pos(r.s, r.x, P); const crash = r.crash > 0, cp = crash ? 1 - r.crash / 1.9 : 0; R.root.position.set(P.x, P.y + 0.028 + (crash ? Math.max(0, Math.sin(cp * Math.PI * 3) * 0.55 * (1 - cp)) + 0.12 : 0), P.z); R.root.rotation.set(-Math.atan(T.slope(r.s)) , -(h + r.yaw), -Math.atan(T.bank(r.s))); if (crash) { R.root.rotation.x -= smooth(0, 0.7, cp) * TAU * 1.5 * (1 - smooth(0.7, 1, cp) * 0.0); R.root.rotation.z += Math.sin(cp * 9) * 0.6 * (1 - cp); }
      const lean = clamp(Math.atan(r.lat / 9.81) * 0.95, -0.72, 0.72), L = clamp(Math.abs(lean) * 2.0 - 0.18, 0, 1), sl = r.slide, w = {}; if (crash) w.fall = 1; else if (G.phase === 'title' || G.count > 0) w.stand = 1; else if (r.fin) { w.win = r === G.me ? (G.won ? 1 : 0) : 1; w.stand = 1 - w.win; } else { const c = Math.max(L, sl); w[lean >= 0 ? 'toe' : 'heel'] = c; const rest = 1 - c; w.tuck = rest * r.tuck; w.brake = rest * (r.br || 0); w.cruise = Math.max(0, rest - w.tuck - w.brake); }
      R.update(dt, w, { lean: crash ? 0 : lean, slide: crash ? 0 : sl * (r.st >= 0 ? 1 : -1) * 0.95, look: clamp(-k * 9 - r.st * 0.25, -0.6, 0.6) * -1, v: r.v, rough: r.off + (r.bump || 0) }); r.bump = damp(r.bump || 0, 0, 8, dt); };

    const drawMap = () => { const d = Math.min(2, devicePixelRatio || 1), w = map.clientWidth, h = map.clientHeight; if (!w) return; if (map.width !== Math.round(w * d)) { map.width = Math.round(w * d); map.height = Math.round(h * d); } mg.setTransform(d, 0, 0, d, 0, 0); mg.clearRect(0, 0, w, h); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i <= FINISH; i += 40) { x0 = Math.min(x0, T.X[i]); x1 = Math.max(x1, T.X[i]); z0 = Math.min(z0, T.Z[i]); z1 = Math.max(z1, T.Z[i]); } const m = 9, k = Math.min((w - 2 * m) / (x1 - x0), (h - 2 * m) / (z1 - z0)), ox = w - m - x1 * k, oy = h - m - z1 * k, line = (a, b, c, lw) => { mg.strokeStyle = c; mg.lineWidth = lw; mg.lineCap = mg.lineJoin = 'round'; mg.beginPath(); for (let i = a; i < b; i += 10) { const q = Math.min(i, T.n - 1) | 0; mg[i === a ? 'moveTo' : 'lineTo'](T.X[q] * k + ox, T.Z[q] * k + oy); } mg.stroke(); }; line(0, FINISH, 'rgba(0,0,0,.35)', 6); line(0, FINISH, 'rgba(255,255,255,.55)', 2.5); line(0, Math.min(G.me.s, FINISH), '#fff', 3.5); const dot = (r, c, q) => { const i = Math.min(r.s, T.n - 1) | 0; mg.fillStyle = '#0007'; mg.beginPath(); mg.arc(T.X[i] * k + ox, T.Z[i] * k + oy, q + 1.5, 0, TAU); mg.fill(); mg.fillStyle = c; mg.beginPath(); mg.arc(T.X[i] * k + ox, T.Z[i] * k + oy, q, 0, TAU); mg.fill(); }; dot(G.him, '#ffc75a', 4); dot(G.me, '#e0412b', 5); };
    const HUDS = ['time', 'best', 'speed', 'score', 'map', 'gap'], set = (el, s) => { if (el._t !== s) { el._t = s; el.innerHTML = s; } };

    const frame = (dt, inp) => {
      if (input.take('go') && G.phase !== 'play' && (G.phase === 'title' || G.endT > 1)) { if (G.phase === 'over') reset(); start(); } if (input.take('again') && G.phase !== 'title') { reset(); start(); }
      const a = G.me, b = G.him; a.br = damp(a.br || 0, inp.brake ? 1 : 0, 8, dt); placeRider(me, a, dt); placeRider(him, b, dt); for (const c of cars) { c.m.visible = c.on; if (!c.on) continue; T.pos(c.s, c.x, P); c.m.position.set(P.x, P.y + 0.02, P.z); c.m.rotation.set(-Math.atan(T.slope(c.s)), -T.head(c.s) + (c.same ? 0 : Math.PI), 0); if (!c.same) c.m.rotation.x *= -1; if (c.type === 'bike') c.m.rotation.z = clamp(-T.curv(c.s) * 12, -0.3, 0.3) * (c.same ? 1 : -1); }
      // ---- camera ----
      const spd = clamp(a.v / 30), h = T.head(a.s); T.pos(a.s, a.x, P); G.shake = damp(G.shake, 0, 4, dt); let fov = 60 + 20 * spd * spd + 4 * a.tuck, roll = 0; const portrait = cam.aspect < 0.8;
      if (G.phase === 'title') { const o = -0.62 + Math.sin(G.t * 0.12) * 0.18; camP.set(P.x + Math.sin(h + Math.PI + o) * 3.5, P.y + 0.85, P.z - Math.cos(h + Math.PI + o) * 3.5); look.set(P.x + Math.sin(h) * 5 + Math.cos(h) * (portrait ? 0 : -4.0), P.y + 0.98, P.z - Math.cos(h) * 5 + Math.sin(h) * (portrait ? 0 : -4.0)); fov = portrait ? 74 : 52; }
      else if (G.phase === 'over') { G.endT += dt; const o = 0.5 + 1.0 * smooth(0, 5, G.endT); const d = 4.4; camP.set(P.x - Math.sin(h - o) * d, P.y + 1.1, P.z + Math.cos(h - o) * d); look.set(P.x + Math.sin(h) * 1.0 - Math.cos(h) * (portrait ? 0 : 1.5), P.y + 1.0, P.z - Math.cos(h) * 1.0 - Math.sin(h) * (portrait ? 0 : 1.5)); fov = portrait ? 76 : 58; }
      else { const want = lerp(h + a.yaw * 0.75, T.head(a.s + 5 + a.v * 0.45), 0.42); G.camYaw = damp(G.camYaw, want, 7, dt); const d = 2.35 + 0.45 * spd + (portrait ? 0.9 : 0), y = 1.24 - 0.22 * a.tuck + 0.08 * spd, sl = Math.tan(Math.atan(T.slope(a.s))); const sx = Math.sin(G.camYaw), cz = Math.cos(G.camYaw); camP.set(P.x - sx * d, P.y + y + sl * d * 0.9, P.z + cz * d); look.set(P.x + sx * 7, P.y + 0.74 - sl * 7 * 0.92, P.z - cz * 7); roll = clamp(-a.lat * 0.011, -0.10, 0.10); }
      camP.y = Math.max(camP.y, W.field.h(camP.x, camP.z) + 0.45); const tr = (a.off ? 0.035 : 0.006 * spd) + (a.bump || 0) * 0.05 + G.shake * 0.12, q = G.t * 38; if (G.phase === 'play' && !(G.count > 0)) { camP.x += Math.sin(q) * tr * 0.5; camP.y += Math.sin(q * 1.31 + 2) * tr; look.y += Math.sin(q * 0.83 + 1) * tr * 0.8; }
      if (G.phase === 'over' && G.endT < 0.05) stage.cut(); cam.position.copy(camP); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(roll); G.fov = G.fov ? damp(G.fov, fov, 5, dt) : fov; if (G.phase !== 'play') G.fov = fov; if (Math.abs(cam.fov - G.fov) > 0.01) { cam.fov = G.fov; cam.updateProjectionMatrix(); } stage.fx.speed = spd; stage.fx.blur = 0.75;
      him.fade(G.phase === 'title' ? 1 : smooth(1.5, 2.7, camP.distanceTo(him.root.position)));
      focus.set(P.x + Math.sin(h) * 26, P.y - 2, P.z - Math.cos(h) * 26); W.tick(G.t, cam, focus);
      // ---- bui ----
      if (!a.crash && G.phase === 'play' && a.v > 6 && (a.slide > 0.5 || a.off)) for (let i = 0; i < 2; i++) puff(P.x + pr.range(-0.3, 0.3), P.y + 0.08, P.z + pr.range(-0.3, 0.3)); for (let i = 0; i < N; i++) if (pa[i] > 0) { pa[i] = Math.max(0, pa[i] - dt * 1.5); for (let k = 0; k < 3; k++) pp[i * 3 + k] += pv[i][k] * dt; } pg.attributes.position.needsUpdate = pg.attributes.aL.needsUpdate = true;
      // ---- tieng ----
      const on = G.phase === 'play' && !(G.count > 0) && !a.crash; sound.set('wind', on ? 0.02 + spd * spd * 0.42 : 0.03, 350 + spd * 900); sound.set('wheel', on ? 0.10 + spd * 0.32 : 0, 120 + spd * 420); sound.set('skid', on ? a.slide * 0.16 : 0, 1500 + spd * 900); sound.set('sea', 0.10);
      // ---- HUD ----
      const play = G.phase === 'play'; document.body.classList.toggle('play', play); $('title').classList.toggle('on', G.phase === 'title'); $('over').classList.toggle('on', G.phase === 'over' && G.endT > 0.6); for (const id of HUDS) $(id).style.opacity = play ? 1 : 0; G.popT = Math.max(0, G.popT - dt); pop.style.opacity = play ? clamp(G.popT * 3) : 0;
      if (play) { set($('time'), vn(G.clock)); set($('best'), bestT ? 'kỷ lục ' + vn(bestT) : ''); set($('speed'), Math.round(a.v * 3.6) + '<small>km/h</small>'); set($('score'), (G.mult > 1 ? `<b>x${G.mult}</b>` : '') + Math.round(G.score).toLocaleString('vi-VN')); const d = Math.round(a.s - b.s); set($('gap'), d === 0 ? 'Ngang Bảo' : d > 0 ? `Trước Bảo <b>${d} m</b>` : `Sau Bảo <b>${-d} m</b>`); drawMap(); }
    };
    reset();
    return { start, reset, step, frame, bot: () => ({ ...drive(G.me, cars, T, { grip: 0.94, tuckTurn: 0.7 }), left: 0, right: 0, go: 0, again: 0 }), state: () => ({ phase: G.phase, won: G.won, clock: +G.clock.toFixed(3), s: +G.me.s.toFixed(2), x: +G.me.x.toFixed(3), v: +G.me.v.toFixed(3), rival: +G.him.s.toFixed(2), score: Math.round(G.score), falls: G.me.hits, rivalFalls: G.him.hits, near: G.near }) };
  },
});
