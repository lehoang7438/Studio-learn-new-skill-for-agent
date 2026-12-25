// Gop game thanh MOT file html tu chay (mo bang cach nhap dup, khong can server).
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
export const ROOT = resolve(import.meta.dirname, '..');
export const gameDir = (slug) => { const d = join(ROOT, 'games', slug); if (!existsSync(join(d, 'main.js'))) throw new Error(`Khong thay games/${slug}/main.js`); return d; };
export const config = (slug) => JSON.parse(readFileSync(join(gameDir(slug), 'game.json'), 'utf8'));
export async function buildGame(slug, { minify = true } = {}) {
  const dir = gameDir(slug), r = await build({ entryPoints: [join(dir, 'main.js')], bundle: true, write: false, format: 'iife', target: 'es2022', minify, legalComments: 'inline', logLevel: 'error', loader: { '.css': 'text' }, alias: { '#engine': join(ROOT, 'engine') } });
  const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), html = readFileSync(join(dir, 'index.html'), 'utf8').replace('<!--GAME-->', () => `<script>${js}</script>`);
  mkdirSync(join(ROOT, 'play'), { recursive: true }); const out = join(ROOT, 'play', `${slug}.html`); writeFileSync(out, html); return { out, kb: Math.round(html.length / 1024) };
}
