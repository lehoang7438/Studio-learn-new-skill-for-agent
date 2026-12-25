// Quay chuoi khung hinh de soi CHUYEN DONG (anh tinh khong thay duoc dang bi giat, xoay sai, xuyen dat).
// Kich ban: "bot 20, right+slide 1.5*, idle 2*"  -> dau * = quay doan do. Ket qua: out/<slug>/film-<ten>.jpg
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './cdp.mjs';
import { ROOT, buildGame } from './build.mjs';

export async function film(slug, scripts, { every = 0.25, seed = 1, q = 'mid' } = {}) {
  const { out } = await buildGame(slug), od = join(ROOT, 'out', slug), br = await launch({ width: 640, height: 360 }); mkdirSync(od, { recursive: true });
  try { // moi kich ban mot trang, chay song song (toi da 4)
    const jobs = Object.entries(scripts), one = async ([name, txt]) => {
      const P = await br.page(`${pathToFileURL(out).href}?test=1&seed=${seed}&q=${q}`, { w: 640, h: 360 }); if (!(await P.until('globalThis.__game?.ready'))) throw new Error(P.errors[0] || 'khong mo duoc'); await P.evaluate('__game.reset();__game.start()');
      const fr = []; let t = 0; for (const seg of txt.split(',')) { const [, who, sec, star] = seg.trim().match(/^(\S+)\s+([\d.]+)(\*?)$/), S = Number(sec); if (!star) { await P.evaluate(`__game.advance(${S},'${who}',1/60,true)`); t += S; continue; }
        for (let e = 0; e < S - 1e-6; e += every) { const st = await P.evaluate(`(()=>{__game.advance(${every - 1 / 60},'${who}');__game.stage.cut();__game.stage.render(1/60);const s=__game.advance(1/60,'${who}');__game.stage.render(1/60);return s})()`); t += every; fr.push([`${t.toFixed(2)}s ${who}`, (await P.shot()).toString('base64'), st]); } }
      const C = await br.page('about:blank', { w: 1600, h: 304 * Math.ceil(fr.length / 3) }); await C.evaluate(`document.body.style.cssText='margin:0;background:#111;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;font:13px system-ui;color:#fff';document.body.innerHTML=${JSON.stringify(fr.map(([n, b]) => `<figure style="margin:0;position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${b}"><figcaption style="position:absolute;left:6px;top:4px;background:#000a;padding:1px 6px">${n}</figcaption></figure>`).join(''))};Promise.all([...document.images].map(i=>i.decode()))`);
      const f = join(od, `film-${name}.jpg`); writeFileSync(f, await C.shot()); console.log(f, JSON.stringify(fr.at(-1)[2])); await P.close(); await C.close();
    };
    while (jobs.length) await Promise.all(jobs.splice(0, 4).map(one));
  } finally { await br.close(); }
}
