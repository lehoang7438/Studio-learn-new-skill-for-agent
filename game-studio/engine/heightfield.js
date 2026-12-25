// Dia hinh: nuong mot ham cao do (x,z)->[cao, matDoCo] ra luoi. CPU hoi h(x,z), GPU doc chung texture => co, cay, nuoc luon khop dat.
import * as THREE from 'three';
import { clamp } from './math.js';

export class Heightfield {
  constructor({ x0, z0, x1, z1, cell, fn }) {
    this.x0 = x0; this.z0 = z0; this.c = cell; this.nx = Math.ceil((x1 - x0) / cell) + 1; this.nz = Math.ceil((z1 - z0) / cell) + 1;
    const d = (this.d = new Float32Array(this.nx * this.nz * 2));
    for (let j = 0, i = 0; j < this.nz; j++) for (let k = 0; k < this.nx; k++, i += 2) { const r = fn(x0 + k * cell, z0 + j * cell); d[i] = r[0]; d[i + 1] = r[1]; }
    this.texture = new THREE.DataTexture(d, this.nx, this.nz, THREE.RGFormat, THREE.FloatType); this.texture.needsUpdate = true;
    this.info = new THREE.Vector4(x0, z0, cell, 0); this.size = new THREE.Vector2(this.nx, this.nz);
  }
  at(x, z, o = 0) {
    const u = clamp((x - this.x0) / this.c, 0, this.nx - 1.001), v = clamp((z - this.z0) / this.c, 0, this.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, d = this.d, w = this.nx;
    const q = (m, n) => d[(n * w + m) * 2 + o]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  }
  h(x, z) { return this.at(x, z, 0); }
  mask(x, z) { return this.at(x, z, 1); }
  normal(x, z, out = new THREE.Vector3()) { const e = this.c; return out.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  // Chia o (tile) de camera cat bot phan khuat. keep(x,z,banKinh) = false thi bo o do.
  mesh(material, { tile = 32, keep = null, shadow = true } = {}) {
    const g = new THREE.Group(), n = new THREE.Vector3();
    for (let tj = 0; tj < this.nz - 1; tj += tile) for (let ti = 0; ti < this.nx - 1; ti += tile) {
      const w = Math.min(tile, this.nx - 1 - ti), h = Math.min(tile, this.nz - 1 - tj), cx = this.x0 + (ti + w / 2) * this.c, cz = this.z0 + (tj + h / 2) * this.c;
      if (keep && !keep(cx, cz, Math.hypot(w, h) * this.c * 0.5)) continue;
      const P = new Float32Array((w + 1) * (h + 1) * 3), N = new Float32Array(P.length), I = []; let i = 0;
      for (let b = 0; b <= h; b++) for (let a = 0; a <= w; a++, i += 3) {
        const x = this.x0 + (ti + a) * this.c, z = this.z0 + (tj + b) * this.c; P[i] = x; P[i + 1] = this.d[((tj + b) * this.nx + ti + a) * 2]; P[i + 2] = z; this.normal(x, z, n); N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z;
        if (a < w && b < h) { const q = b * (w + 1) + a; (a + b) & 1 ? I.push(q, q + w + 1, q + 1, q + 1, q + w + 1, q + w + 2) : I.push(q, q + w + 1, q + w + 2, q, q + w + 2, q + 1); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setIndex(I);
      const m = new THREE.Mesh(geo, material); m.receiveShadow = true; m.castShadow = shadow; g.add(m);
    }
    return g;
  }
}

// GLSL doc cao do noi suy tay (RG32F khong can loc tuyen tinh -> chay ca tren dien thoai).
export const HEIGHT_GLSL = /* glsl */`
  uniform sampler2D tH; uniform vec4 uHi; uniform vec2 uHs;
  vec2 hAt(vec2 p){ vec2 g=clamp((p-uHi.xy)/uHi.z,vec2(0.),uHs-1.001); ivec2 i=ivec2(g); vec2 f=g-vec2(i);
    vec2 a=texelFetch(tH,i,0).rg,b=texelFetch(tH,i+ivec2(1,0),0).rg,c=texelFetch(tH,i+ivec2(0,1),0).rg,d=texelFetch(tH,i+ivec2(1,1),0).rg;
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }`;
export const heightUniforms = (hf) => ({ tH: { value: hf.texture }, uHi: { value: hf.info }, uHs: { value: hf.size } });

// Vat lieu dat/da: chieu 3 mat, da o cho doc, co o cho thoai, cat sat nuoc. Dung cho ca dia hinh lan da/dao (co instancing).
export function terrainMaterial({ detail, grassA = '#8c8a3e', grassB = '#4f6a2a', dry = '#b79a5a', rockA = '#8d7b66', rockB = '#5a4d42', sand = '#d8c49a', rockAt = [0.62, 0.8], sea = 0, topGreen = 1 }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 }), C = (c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  m.onBeforeCompile = (s) => {
    s.uniforms.tD = { value: detail };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vWP=(modelMatrix*w).xyz; vWN=normalize(mat3(modelMatrix)*n); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN; uniform sampler2D tD; float gBump;
      vec4 tri(float k){ vec3 w=pow(abs(normalize(vWN)),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(tD,vWP.zy*k)*w.x+texture2D(tD,vWP.xz*k)*w.y+texture2D(tD,vWP.xy*k)*w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 a=tri(.011),b=tri(.07),c=tri(.45); float far=smoothstep(60.,420.,length(vWP-cameraPosition)); float slope=normalize(vWN).y+(b.r-.5)*.22+(a.r-.5)*.12;
        vec3 gr=mix(${C(grassB)},${C(grassA)},smoothstep(.36,.62,a.r+(b.r-.5)*.5)); gr=mix(gr,${C(dry)},smoothstep(.5,.72,b.r*.55+a.g*.2+c.g*.28)*.65); gr*=.72+.56*mix(c.g,b.r,far);
        float str=texture2D(tD,vec2(vWP.x*.006+vWP.z*.006,vWP.y*.055+a.r*.35)).r; vec3 ro=mix(${C(rockB)},${C(rockA)},smoothstep(.3,.68,str*.6+b.r*.4)); ro*=.62+.62*c.r; ro*=mix(.55,1.,smoothstep(.0,.28,b.b+far*.3));
        ro=mix(ro,${C(grassB)}*.8,smoothstep(.56,.68,a.r)*.35*${topGreen.toFixed(1)});
        float k=smoothstep(${rockAt[0].toFixed(2)},${rockAt[1].toFixed(2)},slope); vec3 col=mix(ro,gr,k*${topGreen.toFixed(1)});
        float sd=1.-smoothstep(${(sea + 1.4).toFixed(2)},${(sea + 3.4).toFixed(2)},vWP.y+(b.r-.5)*2.4); col=mix(col,${C(sand)}*(.8+.35*c.g),sd*smoothstep(.55,.8,slope)); col*=mix(1.,.5,1.-smoothstep(${(sea + 0.1).toFixed(2)},${(sea + 0.9).toFixed(2)},vWP.y));
        diffuseColor.rgb=col; gBump=(mix(c.r*.6+b.r*1.6+b.b*.35,c.g*.5+b.r*.5,k))*(1.-far*.7); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec3 R1=cross(sy,normal),R2=cross(normal,sx); float det=dot(sx,R1); vec3 g=sign(det)*(dFdx(gBump)*R1+dFdy(gBump)*R2)*.20; normal=normalize(abs(det)*normal-g*min(1.,length(sx)*40.+.35)); }`);
  };
  m.customProgramCacheKey = () => 'terrain' + [grassA, grassB, dry, rockA, rockB, sand, rockAt, sea, topGreen].join(); return m;
}
