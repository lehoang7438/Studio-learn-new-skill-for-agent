// Bang nhan vat: chup nguoi tu nhieu goc trong phong chup trung tinh. node tools/sheet.mjs [than|mat|chay|tay|...] [--look chay|van]
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './cdp.mjs';
import { ROOT } from './build.mjs';
const arg = process.argv.slice(2), look = arg.includes('--look') ? arg[arg.indexOf('--look') + 1] : 'chay', names = arg.filter((a, i) => !a.startsWith('--') && arg[i - 1] !== '--look');
const body = (o) => [0, 40, 90, 180].map((ang) => ({ ang, d: 6, ty: 0.90, fov: 19, ...o })), head = (o) => [0, 35, 90, 180].map((ang) => ({ ang, d: 2, ty: 1.655, fov: 9.2, el: 2, ...o }));
const SETS = {
  than: { w: 400, h: 760, cols: 4, v: body({}) }, nghi: { w: 560, h: 620, cols: 3, v: [0, 90, 180].map((ang) => ({ pose: 'nghi', ang, d: 6, ty: 0.90, fov: 19 })) },
  mat: { w: 520, h: 600, cols: 3, v: [...head({}).slice(0, 3), { ang: 20, d: 1.2, ty: 1.640, fov: 9, el: 0 }, { ang: 325, d: 2, ty: 1.655, fov: 9.2, el: 14 }, { ang: 150, d: 2, ty: 1.655, fov: 9.2, el: 10 }] },
  xa: { w: 130, h: 150, zoom: 4, cols: 4, v: [[0, 5.6], [25, 5.6], [0, 2.9], [25, 2.9]].map(([ang, fov]) => ({ ang, d: 6, ty: 1.645, fov })) },   // mat o dung co luc choi (4 mm va 2 mm moi pixel), phong to tung o vuong
  can: { w: 780, h: 640, cols: 2, v: [{ ang: 0, d: 1.2, ty: 1.642, fov: 8, el: 0 }, { ang: 32, d: 1.2, ty: 1.642, fov: 8, el: 3 }] },
  bieucam: { w: 400, h: 460, cols: 3, v: [[[0, 0, 0, 0]], [[1, 0, 0, 0]], [[0, 0.6, 0, 0], 1], [[0, 1, 1, 0.3], 1], [[0, 0, 0, 0], 0, 1], [[0, 0.6, 0, 0], 0, 1]].map(([face, tone = 0, smile = 0]) => ({ face, tone, smile, ang: 18, d: 1.4, ty: 1.640, fov: 9.5, el: 0 })) },   // nghi, nham, tho, met, cuoi mim, cuoi tuoi
  chay: { w: 400, h: 560, cols: 4, v: [0, 0.13, 0.25, 0.38].flatMap((u) => [{ u, v: 4.6, ang: 90, d: 6, ty: 0.86, fov: 17 }]).concat([0, 0.13, 0.25, 0.38].map((u) => ({ u, v: 4.6, ang: 25, d: 6, ty: 0.86, fov: 17 }))) },
  tay: { w: 520, h: 420, cols: 3, v: [{ u: 0.5, v: 4.6, ang: 70, d: 2.2, ty: 1.20, fov: 15 }, { u: 0, v: 4.6, ang: 70, d: 2.2, ty: 1.10, fov: 15 }, { u: 0.5, v: 4.6, ang: 0, d: 2.2, ty: 1.25, fov: 15 }] },
  toc: { w: 520, h: 520, cols: 3, v: [{ ang: 180, d: 2, ty: 1.665, fov: 8.4, el: 4 }, { ang: 125, d: 2, ty: 1.665, fov: 8.4, el: 12 }, { ang: 330, d: 2, ty: 1.690, fov: 8.4, el: 30 }] },
  ban: { w: 520, h: 520, cols: 3, v: [{ pose: 'nghi', ang: 20, d: 2, tx: 0.66, ty: 0.965, fov: 7.5, el: 0 }, { pose: 'nghi', ang: 90, d: 2, tx: 0.66, ty: 0.965, fov: 7.5, el: 20 }, { pose: 'nghi', ang: 200, d: 2, tx: 0.66, ty: 0.965, fov: 7.5, el: -20 }] },
  chan: { w: 520, h: 520, cols: 3, v: [{ ang: 35, d: 3, ty: 0.32, fov: 14, el: 12 }, { ang: 90, d: 3, ty: 0.32, fov: 14, el: 8 }, { ang: 180, d: 3, ty: 0.32, fov: 14, el: 8 }] },
  giay: { w: 520, h: 380, cols: 3, v: [{ ang: 40, d: 2, ty: 0.06, fov: 10, el: 28 }, { ang: 90, d: 2, ty: 0.06, fov: 10, el: 6 }, { ang: 205, d: 2, ty: 0.06, fov: 10, el: 12 }] },
  co: { w: 520, h: 420, cols: 3, v: [{ ang: 0, d: 2, ty: 1.47, fov: 9 }, { ang: 60, d: 2, ty: 1.47, fov: 9, el: 14 }, { ang: 180, d: 2, ty: 1.47, fov: 9, el: 10 }] },
  mung: { w: 400, h: 640, cols: 4, v: [{ w: { cheer: 1 }, ang: 15, d: 6, ty: 1.05, fov: 22 }, { w: { cheer: 1 }, ang: 160, d: 6, ty: 1.05, fov: 22 }, { w: { rest: 1 }, ang: 50, d: 6, ty: 0.80, fov: 19 }, { w: { rest: 1 }, ang: 90, d: 6, ty: 0.80, fov: 19 }] },
};
const r = await build({ entryPoints: [join(ROOT, 'tools', 'sheet-page.js')], bundle: true, write: false, format: 'esm', target: 'es2022', logLevel: 'error' }), od = join(ROOT, 'out', 'nhan-vat'); mkdirSync(od, { recursive: true });
const html = join(od, 'trang.html'); writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="c"></canvas><script type="module">${r.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
const br = await launch({ width: 520, height: 600 });
try {
  const P = await br.page(`${pathToFileURL(html).href}?look=${look}`, { w: 520, h: 600 }); if (!(await P.until('globalThis.ready', 40000))) throw new Error(P.errors.slice(0, 2).join('\n').slice(0, 3000) || 'het gio'); if (P.errors.length) console.log(P.errors.slice(0, 2).join('\n').slice(0, 2600)); console.log(JSON.stringify(await P.evaluate('info()')));
  for (const n of names.length ? names : ['than', 'mat']) { const s = SETS[n], im = []; await P.send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: 1, mobile: false }); await P.evaluate('new Promise(r=>setTimeout(r,60))'); for (const v of s.v) { await P.evaluate(`sheet(${JSON.stringify(v)})`); im.push((await P.shot('jpeg', 93)).toString('base64')); }
    const C = await br.page('about:blank', { w: s.w * s.cols * (s.zoom || 1), h: s.h * Math.ceil(im.length / s.cols) * (s.zoom || 1) }); await C.evaluate(`document.body.style.cssText='margin:0;display:grid;grid-template-columns:repeat(${s.cols},1fr)';document.body.innerHTML=${JSON.stringify(im.map((b) => `<img style="width:100%;display:block;image-rendering:${s.zoom ? 'pixelated' : 'auto'}" src="data:image/jpeg;base64,${b}">`).join(''))};Promise.all([...document.images].map(i=>i.decode()))`); const f = join(od, `${look}-${n}.jpg`); writeFileSync(f, await C.shot('jpeg', 92)); console.log(f); await C.close(); }
  if (P.errors.length) console.log(P.errors.slice(0, 2).join('\n').slice(0, 1500));
} finally { await br.close(); }
