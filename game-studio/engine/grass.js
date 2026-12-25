// Co: MOT lenh ve, chi song quanh camera. Vi tri cuon theo modulo nen the gioi rong bao nhieu cung chi ton chung nay la co.
// (Day la meo "chi nap co khi den gan" trong video: 2:12.)
import * as THREE from 'three';
import { rng } from './math.js';
import { ATMO } from './atmosphere.js';
import { HEIGHT_GLSL, heightUniforms } from './heightfield.js';

export function makeGrass({ field, detail, count = 30000, span = 60, height = 0.55, width = 0.022, blades = 7, spread = 0.32, base = '#55602a', tip = '#c9b468', tipB = '#8fa048', ahead = 0.34, minH = 0.03, seed = 5 }) {
  const r = rng(seed), P = [], K = [], I = [];
  for (let b = 0; b < blades; b++) {      // mot bui = vai la, moi la 3 tam giac
    const a = r() * 6.283, x = Math.cos(a) * r() * spread, z = Math.sin(a) * r() * spread, f = r() * 6.283, h = r.range(0.55, 1.1), l = r.range(0.1, 0.42), o = P.length / 3, dx = Math.cos(f), dz = Math.sin(f), w = width * r.range(0.7, 1.3);
    for (const [t, ww] of [[0, 1], [0, -1], [0.5, 0.8], [0.5, -0.8], [1, 0]]) { const bend = l * t * t; P.push(x + dx * w * ww - dz * bend, t * h, z + dz * w * ww + dx * bend); K.push(t, r.range(0, 1)); }
    I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
  const O = new Float32Array(count * 4); for (let i = 0; i < count; i++) { O[i * 4] = r() * span; O[i * 4 + 1] = r() * span; O[i * 4 + 2] = r() * 6.283; O[i * 4 + 3] = r(); }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 4)); g.instanceCount = count;
  const u = { uC: { value: new THREE.Vector2() }, uT: { value: 0 }, uPush: { value: new THREE.Vector4(0, 0, 0, 0) }, tD: { value: detail }, ...heightUniforms(field) };
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), C = (c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; }, S = ATMO.sun, D = ATMO.dir;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aK; attribute vec4 aO; uniform vec2 uC; uniform float uT; uniform vec4 uPush; uniform sampler2D tD; varying vec3 vG; varying vec3 vGw; ${HEIGHT_GLSL}`)
      .replace('#include <begin_vertex>', `vec2 q=mod(aO.xy-uC,${span.toFixed(1)})-${(span / 2).toFixed(1)}; vec2 wp=q+uC; vec2 hm=hAt(wp);
        vec4 dn=textureLod(tD,wp*.02,0.); float edge=1.-smoothstep(${(span * 0.36).toFixed(1)},${(span * 0.5).toFixed(1)},length(q));
        float grow=smoothstep(aO.w*.85,aO.w*.85+.2,hm.y)*edge; float sc=${height.toFixed(3)}*(.55+.9*dn.r)*(.65+.7*aO.w)*grow; float ca=cos(aO.z),sa=sin(aO.z);
        vec3 lp=position; lp.xz=mat2(ca,sa,-sa,ca)*lp.xz; vec3 transformed=vec3(lp.x*(.4+.6*grow),lp.y*sc,lp.z*(.4+.6*grow));
        float wd=textureLod(tD,wp*.013-uT*vec2(.05,.03),0.).r-.5; float t2=aK.x*aK.x; transformed.xz+=(vec2(.9,.4)*wd*1.5+vec2(sin(uT*5.+aO.z*3.),cos(uT*4.3+aO.z))*.05)*t2*sc;
        vec2 pd=wp-uPush.xy; float pl=length(pd); transformed.xz+=pd/max(pl,.1)*uPush.z*exp(-pl*pl*.6)*t2; 
        transformed+=vec3(wp.x,hm.x-.02,wp.y); if(sc<${minH.toFixed(3)}) transformed=vec3(wp.x,-1e4,wp.y); vG=vec3(aK.x,aO.w,dn.r); vGw=transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG,vGw;')
      .replace('#include <color_fragment>', `vec3 tp=mix(${C(tipB)},${C(tip)},smoothstep(.25,.75,vG.z*.8+vG.y*.35)); diffuseColor.rgb=mix(${C(base)}*.55,tp,vG.x*.9+.1);`)
      .replace('#include <normal_fragment_begin>', `vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 nonPerturbedNormal=normal; float faceDirection=1.;`)
      .replace('#include <opaque_fragment>', `{ vec3 vd=normalize(vGw-cameraPosition); float tr=pow(max(dot(vd,vec3(${D.x.toFixed(4)},${D.y.toFixed(4)},${D.z.toFixed(4)})),0.),4.); float sh=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(diffuseColor.rgb,vec3(1.))*.25,1e-3),0.,1.);
        outgoingLight+=diffuseColor.rgb*vec3(${S.r.toFixed(3)},${S.g.toFixed(3)},${S.b.toFixed(3)})*tr*vG.x*2.4*sh; } #include <opaque_fragment>`.replace('} #inc', '}\n#inc'));
  };
  m.customProgramCacheKey = () => 'grass' + [span, height, base, tip, tipB, minH].join();
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; const dir = new THREE.Vector3();
  mesh.userData.tick = (t, cam, push) => { u.uT.value = t; cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1; u.uC.value.set(cam.position.x + (dir.x / l) * span * ahead, cam.position.z + (dir.z / l) * span * ahead); if (push) u.uPush.value.copy(push); }; return mesh;
}
