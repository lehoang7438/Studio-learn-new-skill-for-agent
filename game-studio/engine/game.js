// Vong lap chung + moc kiem tra. Moi game export create(ctx) va tra ve:
//   { start(), reset(), step(dt, inp), frame(dt, inp), bot() -> inp, state() -> {phase, ...so lieu} }
// step = luat choi (tat dinh, khong dung Math.random/Date). frame = camera, tao dang, HUD (khong ve).
import { Stage, pickQuality } from './stage.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { clamp } from './math.js';

export async function boot({ create, actions, axes, stage: so = {}, step: H = 1 / 120 }) {
  const Q = new URLSearchParams(location.search), test = Q.has('test'), seed = Number(Q.get('seed') || 1), quality = pickQuality();
  const canvas = document.getElementById('c'), stage = new Stage({ canvas, quality, test, ...so }), input = new Input(actions, axes), sound = new Sound();
  if (test) document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important;animation:none!important}</style>'); // anh chup khong duoc dinh giua chuyen canh
  await new Promise((r) => setTimeout(r, 30));                   // cho man hinh "dang tai" kip hien
  const t0 = performance.now(), game = await create({ stage, input, sound, seed, quality, test });
  const sim = (dt, inp) => { const n = Math.max(1, Math.ceil(dt / H - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) game.step(h, inp); game.frame(dt, inp); };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.unlock());
  sim(1 / 60, input.read()); await stage.warm(); stage.cut(); stage.render(1 / 60); document.getElementById('load')?.remove();

  let last = 0, times = [], stop = false; const loop = (t) => {
    if (stop) return; requestAnimationFrame(loop); const ms = last ? t - last : 16; last = t; if (document.hidden) return;
    sim(Math.min(ms / 1000, 0.05), Q.has('bot') ? game.bot() : input.read()); stage.render(Math.min(ms / 1000, 0.05)); stage.adapt(ms); times.push(ms); if (times.length > 240) times.shift();
  };
  if (!test) requestAnimationFrame(loop);

  const zero = () => Object.fromEntries([...Object.keys(actions), ...Object.keys(axes || {})].map((k) => [k, 0]));
  globalThis.__game = {                                          // <- tools/check.mjs lai game qua day
    ready: true, bootMs: Math.round(performance.now() - t0), quality, seed, game, stage,
    start() { this._h = null; game.start(); }, reset() { this._h = null; game.reset(); }, state: () => game.state(),
    // Tua game `sec` giay mo phong. who: 'bot' | 'idle' | 'mash' (bam loan) | 'human' | 'keys' (phim that) | 'right+slide' (giu cac phim do) | object
    // 'human' = y do cua bot nhung qua tay nguoi: phim chi co bam/nha (go nhap nha de lay muc giua), tre 0,2 s, moi 0,1 s moi doi y mot lan. 'vung' = nguoi moi: chi biet giu han hoac buong han
    // fast = chi chay luat choi, bo camera/HUD (nhanh ~10 lan) tru nua giay cuoi
    advance(sec, who = 'bot', dt = 1 / 60, fast = false) { let r = 12345;  const hu = who === 'human' || who === 'vung'; const hold = typeof who === 'string' && !['bot', 'idle', 'mash', 'keys', 'human', 'vung'].includes(who) ? input.from(who.split('+')) : null; const n = Math.round(sec / dt); let m = zero(); for (let i = 0; i < n; i++) { let inp; if (who === 'bot') inp = { ...zero(), ...game.bot() }; else if (who === 'keys') inp = input.read(); else if (hold) inp = hold; else if (hu) { const H = (this._h ??= []); if (!H.length || (H.tick = (H.tick || 0) + dt) >= 0.1) { H.tick = 0; const b = { ...zero(), ...game.bot() }; for (const x in axes || {}) { if (who === 'vung') { b[x] = b[x] > 0.4 ? 1 : b[x] < -0.4 ? -1 : 0; continue; } const e = ((H.e ??= {})[x] = clamp((H.e[x] || 0) + b[x], -1.5, 1.5)); b[x] = e > 0.5 ? 1 : e < -0.5 ? -1 : 0; H.e[x] -= b[x]; } H.push(b); if (H.length > 3) H.shift(); } inp = H[0]; } else if (who === 'mash') { if (i % 14 === 0) { m = zero(); for (const k in m) { r = (r * 16807) % 2147483647; m[k] = r % 3 === 0 ? 1 : 0; } if ('steer' in m) m.steer = (r % 3) - 1; } inp = m; } else inp = { ...zero(), ...(typeof who === 'object' ? who : {}) }; if (fast && i < n - 60) { game.step(dt / 2, inp); game.step(dt / 2, inp); } else sim(dt, inp); } return game.state(); },
    // Ve 2 khung lien tiep de anh chup co nhoe chuyen dong that. Tien them dung 1/60 giay.
    draw(who = 'bot') { stage.cut(); stage.render(1 / 60); sim(1 / 60, { ...zero(), ...(who === 'bot' ? game.bot() : {}) }); stage.render(1 / 60); return stage.info; },
    bench(n = 60) { const gl = stage.renderer.getContext(), px = new Uint8Array(4), T = [], C = []; for (let i = 0; i < n; i++) { const a = performance.now(); sim(1 / 60, { ...zero(), ...game.bot() }); const b = performance.now(); stage.render(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); T.push(performance.now() - a); C.push(b - a); } const s = (A, p) => [...A].sort((x, y) => x - y)[Math.floor(A.length * p)]; const worst = T.map((v, i) => [Math.round(v), i]).sort((x, y) => y[0] - x[0]).slice(0, 4); const e = gl.getExtension('WEBGL_debug_renderer_info'); return { p50: s(T, 0.5), p95: s(T, 0.95), cpu: s(C, 0.5), worst, ...stage.info, gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', w: stage.w, h: stage.h }; },
    mem: () => ({ ...stage.renderer.info.memory, programs: stage.renderer.info.programs.length }),
    fps: () => { const a = [...times].sort((x, y) => x - y); return { n: a.length, median: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)] }; },
  };
  return { stage, game, input, sound };
}
