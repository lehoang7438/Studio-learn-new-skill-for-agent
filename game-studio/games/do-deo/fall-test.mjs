// Kiem tra cu nga bang so, khong can trinh duyet: node games/do-deo/fall-test.mjs [chi-tiet]
// Bat: co the lun xuong duong, lo lung sau khi da cham dat, dau cham dat truoc tay, ban chan truot luc dung day, khung hinh nhay.
import * as THREE from 'three';
import { BONES } from '#engine/body.js';
import { newPose } from '#engine/gait.js';
import { lerp } from '#engine/math.js';
import { Human } from '#engine/rig.js';
import { fallPose, settle } from './fall.js';

const H = new Human(new THREE.Group(), null, BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; })), P = newPose(), q = new THREE.Quaternion(), hip = new THREE.Vector3(), T = 2.2, N = 132, first = {}, R = { lun: 0, bay: 0, truot: 0, nhay: 0 }, foot = new THREE.Vector3(); let landed = false, was = false, prev = null, pv = null, f0 = null;
for (let i = 1; i <= N; i++) {
  const u = i / N, t = u * T, pl = fallPose(P, u, hip, q); H.pose(P); const o = [], low = settle(H, q, P.pelvis, o), y = lerp(Math.max(-low, 0.7 + 1.9 * t - 4.9 * t * t), hip.y, pl), C = o.map(([k, h]) => [k, h + y]).sort((a, b) => a[1] - b[1]);
  const board = 0.115 * THREE.MathUtils.smoothstep(u, 0.88, 0.97); for (const [k, h] of C) if (h < 0.01 && t > 0.3) first[k] ??= +t.toFixed(2); landed ||= C[0][1] < 0.01 && t > 0.3; R.lun = Math.max(R.lun, -C[0][1]); if (landed) R.bay = Math.max(R.bay, C[0][1] - board);
  const e = H.bones[BONES.indexOf('ftR')].matrix.elements; foot.set(e[12], e[13], e[14]).sub(P.pelvis).applyQuaternion(q).add(new THREE.Vector3(0, y, hip.z)); if (u > 0.73) { f0 ??= foot.clone(); R.truot = Math.max(R.truot, Math.hypot(foot.x - f0.x, foot.z - f0.z)); }
  const hd = H.head.clone().sub(P.pelvis).applyQuaternion(q).add(new THREE.Vector3(0, y, hip.z)); const v = prev && hd.clone().sub(prev).multiplyScalar(N / T); if (pv && !(landed && !was)) R.nhay = Math.max(R.nhay, v.distanceTo(pv)); pv = v; prev = hd; was = landed; if (process.argv[2] && i % 6 === 0) console.log(`${t.toFixed(2)}s hong ${y.toFixed(2)} m, cham: ${C.filter((c) => c[1] < C[0][1] + 0.02).map((c) => c[0]).join(' ')}`);
}
const G = [['khong lun qua 3 cm', R.lun < 0.03, `${(R.lun * 100).toFixed(1)} cm`], ['cham dat roi thi khong lo lung', R.bay < 0.03, `${(R.bay * 100).toFixed(1)} cm`], ['tay do truoc dau', Math.min(first.haR ?? 9, first.haL ?? 9) < (first.mu ?? 9), `tay ${first.haR}s, mu ${first.mu ?? 'khong cham'}`], ['ban chan khong truot luc dung day', R.truot < 0.03, `${(R.truot * 100).toFixed(1)} cm`], ['khong nhay khung (van toc dau doi moi khung, tru luc tiep dat)', R.nhay < 2.5, `${R.nhay.toFixed(1)} m/s`]];
for (const [n, ok, d] of G) console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${d}`); process.exit(G.every((g) => g[1]) ? 0 : 1);
