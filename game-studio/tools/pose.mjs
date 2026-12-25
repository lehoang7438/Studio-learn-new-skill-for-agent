// Bang dang: dat may quay o goc bat ky quanh nhan vat, chup nhieu pha cua mot chu ky chay. node tools/pose.mjs chay-bien [goc,goc..] [toc do,..]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './cdp.mjs';
import { ROOT, buildGame } from './build.mjs';
const [slug, angs = '90', speeds = '1.5,4.6,7.8', n = '8', dist = '4.2', ty = '0.9', name = 'pose', st = '{}'] = process.argv.slice(2), { out } = await buildGame(slug), br = await launch({ width: 400, height: 460 });
try { const P = await br.page(`${pathToFileURL(out).href}?test=1&q=high`, { w: 400, h: 460 }); if (!(await P.until('globalThis.__game?.ready'))) throw new Error(P.errors[0]); await P.evaluate("__game.reset();__game.start();__game.advance(5);for(const e of document.querySelectorAll('.h,.touch'))e.style.display='none'"); const L = [];
  for (const v of speeds.split(',').map(Number)) for (const a of angs.split(',').map(Number)) for (let i = 0; i < Number(n); i++) { await P.evaluate(`__game.game.poseAt(${i / Number(n)},${v},${a},${dist},${ty},${st})`); L.push([`${v} m/s  u=${(i / Number(n)).toFixed(2)}`, (await P.shot()).toString('base64')]); }
  const c = Number(n), w = 1600, C = await br.page('about:blank', { w, h: Math.ceil((w / c) * 1.15 * (L.length / c)) }); await C.evaluate(`document.body.style.cssText='margin:0;background:#111;display:grid;grid-template-columns:repeat(${c},1fr);font:12px system-ui;color:#fff';document.body.innerHTML=${JSON.stringify(L.map(([t, b]) => `<figure style="margin:0;position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${b}"><figcaption style="position:absolute;left:4px;top:3px;background:#000a;padding:0 4px">${t}</figcaption></figure>`).join(''))};Promise.all([...document.images].map(i=>i.decode()))`); const f = join(ROOT, 'out', slug, name + '.jpg'); writeFileSync(f, await C.shot()); console.log(f, P.errors.slice(0, 2).join('|'));
} finally { await br.close(); }
