// Giu suc co that su quyet dinh thang thua khong? Lai giong het bot, chi khac cach dung suc. node games/chay-bien/pace-test.mjs
// ('human' trong check.mjs chi thu DOI TAY, con quyet dinh van muon cua bot. Bai nay thu QUYET DINH.)
import { pathToFileURL } from 'node:url';
import { launch } from '../../tools/cdp.mjs';
import { buildGame } from '../../tools/build.mjs';
const { out } = await buildGame('chay-bien'), br = await launch({ width: 640, height: 360 }), SEEDS = [1, 2, 3];
const RUN = `(()=>{const T={luon:()=>1,khong:()=>0,can:(m,s)=>(m.r=m.r?s>.01:s>.98),ngan:(m,s)=>(m.r=m.r?s>.45:s>.60)},R={};for(const k in T){const m={};__game.reset();__game.start();let s=__game.state(),n=0;while(s.phase!=='over'&&n++<9000)s=__game.advance(1/60,{steer:__game.game.bot().steer,fast:T[k](m,s.sta)?1:0},1/60,true);R[k]={won:s.won,s:Math.min(500,Math.round(s.s)),t:s.clock}}return R})()`;
let all; try { all = await Promise.all(SEEDS.map(async (seed) => { const P = await br.page(`${pathToFileURL(out).href}?test=1&q=low&seed=${seed}`); if (!(await P.until('globalThis.__game?.ready', 60000))) throw new Error('khong khoi dong'); return P.evaluate(RUN); })); } finally { await br.close(); }
let bad = 0; for (const [k, name, win] of [['ngan', 'but ngan, nghi ngan', true], ['luon', 'luon but toc', false], ['can', 'but toi can roi nghi toi day', false], ['khong', 'khong bao gio but', false]]) {
  const r = all.map((a) => a[k]), ok = r.every((x) => x.won === win); bad += !ok; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: phai ${win ? 'thang' : 'thua'} -> ${r.map((x) => (x.won ? `thang ${x.t.toFixed(1)}s` : `het gio o ${x.s} m`)).join(', ')}`); }
process.exitCode = bad ? 1 : 0;
