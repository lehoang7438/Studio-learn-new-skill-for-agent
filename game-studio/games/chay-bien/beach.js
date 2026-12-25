// Bai bien luc binh minh. Toa do nguoi choi: s = quang duong (chay ve -z), x = lech ngang (+ = ra bien).
import * as THREE from 'three';
import { Noise, rng, smooth, lerp, TAU } from '#engine/math.js';
import { ATMO, setAtmosphere, makeSky, makeSun, makeEnvironment } from '#engine/atmosphere.js';
import { detailTexture, waterNormals, leafTexture, canvasTexture } from '#engine/textures.js';
import { Heightfield, terrainMaterial } from '#engine/heightfield.js';
import { makeOcean } from '#engine/ocean.js';
import { makeGrass } from '#engine/grass.js';
import { palm, bush, karst, scatter, leafMaterial, windTime } from '#engine/flora.js';
import { paint, merge, cyl, propMaterial } from '#engine/props.js';

export const FINISH = 500;
export const coast = (z) => 7 * Math.sin(z * 0.011) + 2.5 * Math.sin(z * 0.027 + 1.3);
export const heading = (z) => -Math.atan(0.077 * Math.cos(z * 0.011) + 0.0675 * Math.cos(z * 0.027 + 1.3));   // + = re phai khi chay ve -z
// Mep song tran len cat (don vi x). Cong thuc nay co ban GLSL giong het o duoi: luat choi va hinh anh phai cung mot con song.
export const swash = (z, t) => { const q = t / 6.5 + z * 0.006 + 0.15 * Math.sin(z * 0.05), k = Math.floor(q), p = q - k, a = 0.62 + 0.38 * Math.sin(k * 2.4 + 1), r = p < 0.3 ? Math.sin((p / 0.3) * Math.PI / 2) : Math.cos(((p - 0.3) / 0.7) * Math.PI / 2); return 4.6 - r * a * 8.5 + 0.28 * Math.sin(z * 0.9) + 0.16 * Math.sin(z * 2.3 + 1); };

export function buildBeach({ stage, seed }) {
  const S = stage.scene, q = stage.q, r = rng(seed * 17 + 3), n = new Noise(8), uT = { value: 0 };
  setAtmosphere({ azimuth: 58, elevation: 15, sun: '#ffcf9c', sunPower: 1.05, zenith: '#3f78b4', horizon: '#c6d8de', haze: '#ffd6ac', density: 0.0006, cloud: 0.5, cloudLit: '#fff0dc', cloudDark: '#8d9bb2' });
  const detail = detailTexture(5), sky = makeSky(detail); S.add(sky); S.environment = makeEnvironment(stage.renderer, sky, '#9a8a6c'); S.environmentIntensity = 0.75; const sun = makeSun({ size: 46, map: q.shadow, power: 3.7 }); sun.shadow.normalBias = 0.045; S.add(sun, sun.target);
  const field = new Heightfield({ x0: -330, x1: 190, z0: -900, z1: 230, cell: 2.5, fn: (x, z) => { const u = x - coast(z), f = n.fbm(x * 0.02, z * 0.02, 3); let h = u > 12 ? -0.44 - (u - 12) * 0.075 : u > -14 ? (4 - u) * 0.055 : 0.99 + smooth(-14, -38, u) * 3.4; h += smooth(-20, -45, u) * f * 2.6; h += smooth(-75, -300, u) * (34 + 46 * n.fbm(x * 0.006 + 3, z * 0.006, 4)); return [Math.max(h, -14), smooth(2.7, 4.2, h)]; } });
  const ground = terrainMaterial({ detail, grassA: '#7f9a45', grassB: '#3f6230', dry: '#b9a765', rockA: '#978a78', rockB: '#5b5147', sand: '#e6cfa2', rockAt: [0.5, 0.7] }), base = ground.onBeforeCompile;
  // Cat uot + lop nuoc mong cua con song: ve thang trong vat lieu dat, khong them luoi nao
  ground.onBeforeCompile = (s, R) => { base(s, R); s.uniforms.uT = uT;
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vWP,vWN;', `varying vec3 vWP,vWN; uniform float uT; float gFilm,gWet,gSand;
      float coastU(vec2 p){ return p.x-7.*sin(p.y*.011)-2.5*sin(p.y*.027+1.3); }
      float edgeU(float z,float t){ float q=t/6.5+z*.006+.15*sin(z*.05),k=floor(q),p=q-k,a=.62+.38*sin(k*2.4+1.); float r=p<.3?sin(p/.3*1.5708):cos((p-.3)/.7*1.5708); return 4.6-r*a*8.5+.28*sin(z*.9)+.16*sin(z*2.3+1.); }`)
      .replace('diffuseColor.rgb=col;', `float u=coastU(vWP.xz), jag=(b.g-.5)*.9+(c.r-.5)*.35, e=edgeU(vWP.z,uT)+jag, near=smoothstep(3.6,2.2,vWP.y);
        gSand=near; float grn=texture2D(tD,vWP.xz*1.9).g; col*=1.+(grn-.5)*.22*near*exp(-length(vWP-cameraPosition)*.12); gWet=near*smoothstep(-6.2,-3.0,u+jag*1.6); gFilm=near*smoothstep(0.,.5,u-e);
        float rip=sin((vWP.x*2.2+vWP.z*.7+a.r*30.)*1.6+b.r*9.); col*=1.+.045*rip*(1.-gWet)*near; col=mix(col,col*vec3(.50,.47,.46),gWet*.86);
        vec3 wat=mix(col,vec3(.16,.42,.44),smoothstep(0.,7.,u-e)*.75); col=mix(col,wat,gFilm);
        float lace=smoothstep(.50,.62,texture2D(tD,vWP.xz*.23+vec2(uT*.02,0.)).r*.6+c.g*.4), front=exp(-abs(u-e-.10)*5.5), trail=exp(-max(u-e,0.)*.55)*lace;
        col=mix(col,vec3(.93,.94,.92),clamp(front*.95+trail*.7*gFilm,0.,1.)*near*step(-.35,u-e)); diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.34,gWet),.07,gFilm); gBump*=(1.-max(gWet*.75,gFilm*.96))*mix(1.,.30,gSand);'); };
  const key = ground.customProgramCacheKey(); ground.customProgramCacheKey = () => 'bai-bien' + key;
  S.add(field.mesh(ground, { tile: 40, keep: (x) => x < 90 }));
  const sea = makeOcean({ normals: waterNormals(4), field, deep: '#12506a', shallow: '#56b3a6', soft: 0.40 }); S.add(sea);
  const grass = makeGrass({ field, detail, count: Math.round(16000 * q.grass), span: 95, height: 0.75, blades: 6, width: 0.03, spread: 0.6, base: '#5c6a30', tip: '#c9be78', tipB: '#92a552' }); S.add(grass);
  const leaf = leafMaterial(leafTexture({ seed: 6 }), { sun: ATMO.sun, dir: ATMO.dir }), bark = new THREE.MeshStandardMaterial({ color: '#7a6a58', roughness: 0.95 });
  // la dua khong co anh alpha: dung vat lieu la voi mau dac
  const frond = leafMaterial(canvasTexture(4, 4, (g) => { g.fillStyle = '#6f8f3a'; g.fillRect(0, 0, 4, 4); }), { sun: ATMO.sun, dir: ATMO.dir });
  const spots = (m, u0, u1, s0, s1) => Array.from({ length: m }, () => { const z = r.range(-840, 150), x = coast(z) + r.range(u0, u1); return { x, y: field.h(x, z) - 0.05, z, ry: r() * TAU, s: r.range(s0, s1) }; });
  for (const k of [3, 11]) { const p = palm(k), it = spots(Math.round(70 * q.trees), -52, -19, 0.8, 1.15); S.add(scatter(p.trunk, bark, it, { cell: 170 }), scatter(p.leaves, frond, it, { cell: 170 })); }
  S.add(scatter(bush(5).leaves, leaf, spots(Math.round(330 * q.trees), -120, -24, 0.9, 2.4), { cell: 170 }));
  S.add(scatter(karst(9), ground, Array.from({ length: 9 }, (_, i) => { const h = r.range(50, 130); return { x: 420 + r.range(0, 900), y: -5, z: -300 - i * 190 + r.range(-60, 60), ry: r() * TAU, s: h * r.range(0.4, 0.7), sy: h }; }), { cell: 900, cast: false }));
  // Thung chai: chuong ngai tren duong chay. Ban kinh va cham 1.15 m
  const prop = propMaterial(), bowl = (R, h, inv) => { const L = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; L.push(new THREE.Vector2(Math.sin(a) * R, (1 - Math.cos(a)) * h)); } const g = new THREE.LatheGeometry(inv ? L.reverse() : L, 30); g.computeVertexNormals(); return g; };
  const boat = (c) => merge([paint(bowl(1.05, 0.62), '#6d4a2c', 0.25), paint(bowl(0.98, 0.56, true).translate(0, 0.055, 0), '#8f6a42', 0.2), paint(new THREE.TorusGeometry(1.04, 0.055, 8, 34).rotateX(Math.PI / 2).translate(0, 0.62, 0), c, 0.4), paint(cyl(0.05, 2.0, 0, 0.5, 0.1, 'x', 8), '#a98a5c', 0.2), paint(cyl(0.028, 2.3, 0.2, 0.68, 0, 'z', 8), '#c6a56e', 0.2)]);
  const boats = [], rb = rng(seed * 101 + 7); /* vat can co bo ngau nhien RIENG: so cay trang tri doi theo may manh/yeu, dung chung la moi may mot duong chay */ for (let s = 55; s < FINISH - 35; s += rb.range(38, 58)) boats.push({ s, x: rb.range(-5.2, 0.4), R: 1.05 }); for (const [i, c] of ['#2f6fa8', '#c8432f'].entries()) { const it = boats.filter((_, k) => k % 2 === i).map((b) => { const z = -b.s, x = coast(z) + b.x; return { x, y: field.h(x, z) - 0.06, z, ry: r() * TAU, rz: 0.055, s: 1 }; }).concat(spots(7, -17, -10, 0.95, 1.1)); S.add(scatter(boat(c), prop, it, { cell: 300 })); }
  // Dich: hai cay tre va bang ron
  const zF = -FINISH, xF = coast(zF), pole = paint(cyl(0.05, 3.9, 0, 1.95, 0, 'y', 8, 0.035), '#c9b06a', 0.3); const gate = new THREE.Group(); for (const x of [-7.5, 5]) { const m = new THREE.Mesh(pole, prop); m.position.set(x, field.h(xF + x, zF) - 0.2, 0); m.castShadow = true; gate.add(m); }
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 1.0, 24, 1), new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTexture(1250, 100, (g) => { g.fillStyle = '#c8332b'; g.fillRect(0, 0, 1250, 100); g.fillStyle = '#ffe9b0'; g.font = '700 74px Bahnschrift, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [210, 625, 1040]) g.fillText('ĐÍCH', x, 54); }) })); ban.position.set(-1.25, 3.45, 0); ban.castShadow = true; const bp = ban.geometry.attributes.position; for (let i = 0; i < bp.count; i++) { const k = bp.getX(i) / 6.25; bp.setY(i, bp.getY(i) - (1 - k * k) * 0.32 + 0.1); } const back = ban.clone(); back.rotation.y = Math.PI; gate.add(ban, back); /* hai mat rieng: mot tam hai mat thi nhin tu sau chu bi nguoc */ gate.position.set(xF, 0, zF); gate.rotation.y = -heading(zF); S.add(gate);

  // Dau chan: vong dem 140 vet, song len la xoa
  const N = 140, fg = new THREE.PlaneGeometry(0.17, 0.36).rotateX(-Math.PI / 2), FA = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); fg.setAttribute('aA', FA);
  const feet = new THREE.InstancedMesh(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute float aA; varying float vA; varying vec2 vU; void main(){ vA=aA; vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; varying vec2 vU; float el(vec2 p,vec2 c,vec2 r){ return length((p-c)/r); } void main(){ float d=min(el(vU,vec2(.04,.40),vec2(.62,.50)),min(el(vU,vec2(0.,-.55),vec2(.46,.33)),el(vU,vec2(0.,-.1),vec2(.38,.55)))); float in1=1.-smoothstep(.72,1.,d), rim=smoothstep(.95,1.12,d)*(1.-smoothstep(1.12,1.5,d)); gl_FragColor=vec4(mix(vec3(.10,.07,.045),vec3(.95,.82,.62),rim),(in1*.55+rim*.16)*vA); }' }), N); feet.frustumCulled = false; feet.count = N; S.add(feet);
  const F = Array.from({ length: N }, () => ({ a: 0, x: 0, z: 0 })), ob = new THREE.Object3D(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), qy = new THREE.Quaternion(); let fi = 0;
  const print = (x, z, h, side) => { const y = field.h(x, z); field.normal(x, z, up); ob.position.set(x, y + 0.006, z); ob.quaternion.setFromUnitVectors(Y, up).multiply(qy.setFromAxisAngle(Y, -h - side * 0.07)); ob.scale.set(side, 1, 1); ob.scale.x = 1; ob.updateMatrix(); feet.setMatrixAt(fi, ob.matrix); F[fi] = { a: 1, x, z }; fi = (fi + 1) % N; feet.instanceMatrix.needsUpdate = true; };
  const clearPrints = () => { for (const f of F) f.a = 0; };
  // Nuoc ban
  const M = 260, wp = new Float32Array(M * 3), wa = new Float32Array(M), wv = new Float32Array(M * 3), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aL', new THREE.BufferAttribute(wa, 1)); let wi = 0; const wr = rng(9);
  const drops = new THREE.Points(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute float aL; varying float vL; void main(){ vL=aL; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.35+aL)*26./-m.z,1.5,16.)*step(.001,aL); }', fragmentShader: 'varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.95,.97,.96),(1.-smoothstep(.4,1.,d))*min(1.,vL*2.)*.85); }' })); drops.frustumCulled = false; S.add(drops);
  const splash = (x, y, z, h, v, wet) => { const m = Math.round(lerp(5, 26, wet)); for (let i = 0; i < m; i++) { const a = wr() * TAU, sp = wr.range(0.4, 1.5) * (0.5 + v * 0.12), f = wr.range(-0.1, 0.35) * v; wp.set([x + Math.cos(a) * 0.08, y + 0.03, z + Math.sin(a) * 0.08], wi * 3); wv.set([Math.cos(a) * sp + Math.sin(h) * f, wr.range(0.8, 2.5) * (0.5 + 0.5 * wet) * (0.55 + v * 0.07), Math.sin(a) * sp - Math.cos(h) * f], wi * 3); wa[wi] = wr.range(0.35, 0.8); wi = (wi + 1) % M; } };

  const tick = (t, dt, cam, focus) => { uT.value = t; sky.userData.tick(t); sea.userData.tick(t, cam); windTime.value = t; grass.userData.tick(t, cam); sun.userData.follow(focus); let ch = false;
    for (let i = 0; i < N; i++) { const f = F[i]; if (f.a > 0 && f.x - coast(f.z) > swash(f.z, t)) f.a = Math.max(0, f.a - dt * 2.2); if (FA.array[i] !== f.a) { FA.array[i] = f.a; ch = true; } } if (ch) FA.needsUpdate = true;
    for (let i = 0; i < M; i++) if (wa[i] > 0) { wa[i] = Math.max(0, wa[i] - dt * 1.5); wv[i * 3 + 1] -= 9.8 * dt; for (let k = 0; k < 3; k++) wp[i * 3 + k] += wv[i * 3 + k] * dt; if (wp[i * 3 + 1] < field.h(wp[i * 3], wp[i * 3 + 2])) wa[i] = 0; } wg.attributes.position.needsUpdate = wg.attributes.aL.needsUpdate = true; };
  return { field, boats, print, clearPrints, splash, tick };
}
