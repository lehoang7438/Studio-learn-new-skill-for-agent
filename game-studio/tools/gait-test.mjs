// Kiem tra chu ky chay bang so, khong can trinh duyet: node tools/gait-test.mjs
import { Human, REST } from '../engine/rig.js';
import { BONES } from '../engine/body.js';
import * as THREE from 'three';
import { gait, newPose, runPose } from '../engine/gait.js';
const bones = Array.from({ length: BONES.length }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }), H = new Human(new THREE.Group(), null, bones, []), p = newPose(), A = new THREE.Vector3(), B = new THREE.Vector3(), K = new THREE.Vector3(), N = 240, TOE = BONES.indexOf('toR'); let bad = 0;
for (const v of [1.5, 2.2, 3, 4, 5, 6.5, 8]) {
  const g = gait(v); let slip = 0, low = 9, kmin = 180, kmax = 0, jump = 0, prev = null, hi = 0, air = 0, lo0 = 0;
  for (let i = 0; i <= N; i++) { const u = (i % N) / N; runPose(p, u, v); H.pose(p); const an = bones[12].matrix, kn = K.setFromMatrixPosition(bones[11].matrix), hp = A.setFromMatrixPosition(bones[10].matrix).clone(), a = new THREE.Vector3().setFromMatrixPosition(an);
    const ball = B.set(0, -0.095, -0.12).applyMatrix4(an), heel = new THREE.Vector3(0, -0.095, 0.05).applyMatrix4(an); const toe = new THREE.Vector3(0.002, -REST.ball.y + 0.004, -0.072).applyMatrix4(bones[TOE].matrix); low = Math.min(low, ball.y, heel.y, toe.y); const ang = THREE.MathUtils.radToDeg(hp.clone().sub(kn).angleTo(a.clone().sub(kn))); kmin = Math.min(kmin, ang); kmax = Math.max(kmax, ang);
    if (u >= g.sf * 0.1 && u <= g.sf * 0.92) { const w = ball.z - v * g.T * u; if (!lo0) lo0 = w; slip = Math.max(slip, Math.abs(w - lo0)); } if (prev) jump = Math.max(jump, a.distanceTo(prev) * N / g.T); prev = a.clone(); const lead = (u + 0.5) % 1; if (u > g.sf && lead > g.sf) air++; hi = Math.max(hi, a.y); }
  const ok = slip < 0.03 && low > -0.025 && kmin > 35 && jump < v * 3.2; bad += !ok; console.log(`${ok ? 'PASS' : 'FAIL'} ${v.toFixed(1)} m/s  truot chan ${(slip * 100).toFixed(1)} cm, thap nhat ${(low * 100).toFixed(1)} cm, goi ${kmin.toFixed(0)}..${kmax.toFixed(0)} do, co chan nhanh nhat ${jump.toFixed(1)} m/s, got cao ${(hi * 100).toFixed(0)} cm, bay ${((air / N) * 100).toFixed(0)}%`);
}
process.exit(bad ? 1 : 0);
