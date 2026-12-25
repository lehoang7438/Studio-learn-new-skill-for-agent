#!/usr/bin/env node
// CLI:  node game.mjs <new|dev|build|shot|film|check> <slug> [...]
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { ROOT, buildGame, gameDir } from './tools/build.mjs';
const [cmd, slug, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; };
const help = `node game.mjs new   <slug> --title "Ten game"   tao game moi tu games/_starter
node game.mjs dev   <slug> [--port 5173]          chay thu, luu file la tu dung lai (F5)
node game.mjs shot  <slug> 3,12,40 [--q high]     bot choi roi chup o cac giay do -> out/<slug>/
node game.mjs film  <slug> "bot 20, right+slide 1.5*, idle 2*" [--every 0.25] [--seed 1]   chuoi khung hinh, * = doan can quay
node game.mjs check <slug> [--q high]             9 cong kiem tra + anh tong hop
node game.mjs build <slug>                        -> play/<slug>.html (1 file, nhap dup la choi)`;
if (!cmd || !slug) { console.log(help); process.exit(cmd ? 1 : 0); }
if (cmd === 'new') {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('slug chi gom a-z 0-9 -'); const d = join(ROOT, 'games', slug); if (existsSync(d)) throw new Error(`games/${slug} da co`); cpSync(join(ROOT, 'games', '_starter'), d, { recursive: true });
  const t = opt('title', slug); for (const f of readdirSync(d)) { const p = join(d, f); writeFileSync(p, readFileSync(p, 'utf8').replaceAll('__TITLE__', t).replaceAll('__SLUG__', slug)); } console.log(`Da tao games/${slug}. Tiep: node game.mjs dev ${slug}`);
} else if (cmd === 'build') { const r = await buildGame(slug); console.log(r.out, r.kb + ' KB'); }
else if (cmd === 'dev') {
  gameDir(slug); const port = Number(opt('port', 5173)); createServer(async (q, r) => { if (q.url.split('?')[0] !== '/') { r.writeHead(404).end(); return; } try { const b = await buildGame(slug, { minify: false }); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(b.out)); } catch (e) { r.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end(String(e.message)); } }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}  (sua file roi F5)`));
} else if (cmd === 'film') {
  const { film } = await import('./tools/film.mjs'), list = rest.filter((a, i) => !a.startsWith('--') && !rest[i - 1]?.startsWith('--')); await film(slug, Object.fromEntries(list.map((t, i) => [String(i + 1), t])), { every: Number(opt('every', 0.25)), seed: Number(opt('seed', 1)) });
} else if (cmd === 'shot' || cmd === 'check') {
  const { check } = await import('./tools/check.mjs'); const ok = await check(slug, { q: opt('q', 'high'), size: opt('size', '1280x720').split('x').map(Number), shotsOnly: cmd === 'shot' ? (rest[0] || '3').split(',').map(Number) : null }); process.exit(ok ? 0 : 1);
} else { console.log(help); process.exit(1); }
