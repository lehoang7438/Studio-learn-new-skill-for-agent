// Bien: phan chieu dung atmoHaze, lap lanh nang, nuoc nong ngoc bich + bot song nho doc cao do dia hinh.
import * as THREE from 'three';
import { ATMO_GLSL } from './atmosphere.js';
import { HEIGHT_GLSL, heightUniforms } from './heightfield.js';

export function makeOcean({ normals, field = null, level = 0, deep = '#0d3a4a', shallow = '#2f9c97', chop = 1, soft = 0 }) { // soft = do sau (m) de nuoc trong dan ve bo; bo thoai ma khong co no thi mep nuoc la mot duong ke
  const C = (c) => new THREE.Color(c);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, tN: { value: normals }, uDeep: { value: C(deep) }, uShal: { value: C(shallow) }, uChop: { value: chop }, ...(field ? heightUniforms(field) : {}) },
    defines: field ? { FIELD: 1 } : {}, transparent: soft > 0,
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP; uniform float uT,uChop; uniform sampler2D tN; uniform vec3 uDeep,uShal; ${ATMO_GLSL}
      #ifdef FIELD
      ${HEIGHT_GLSL}
      #endif
      void main(){ vec3 V=cameraPosition-vP; float D=length(V); V/=D; vec2 p=vP.xz;
        vec4 a=texture2D(tN,p*.011+uT*vec2(.006,.004)),b=texture2D(tN,p*.037+uT*vec2(-.011,.008)),c=texture2D(tN,p*.15+uT*vec2(.03,-.02)),e=texture2D(tN,p*.0023+uT*vec2(.0012,.0005));
        vec2 s=((a.xy-.5)*1.1+(b.xy-.5)*.9*exp(-D*.0006)+(c.xy-.5)*.6*exp(-D*.006)+(e.xy-.5)*.5)*uChop; s*=mix(.55,.16,smoothstep(80.,3500.,D));
        vec3 N=normalize(vec3(s.x,1.,s.y)); float nv=max(dot(N,V),.02), F=.02+.98*pow(1.-nv,5.); F=min(F,.72);
        vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; vec3 sky=atmoHaze(normalize(R));
        float depth=30.,shore=0.;
        #ifdef FIELD
          vec2 lo=uHi.xy, hi=uHi.xy+(uHs-1.)*uHi.z; if(all(greaterThan(p,lo))&&all(lessThan(p,hi))){ depth=max(0.,vP.y-hAt(p).x); vec2 ed=min(p-lo,hi-p); depth=mix(30.,depth,smoothstep(0.,60.,min(ed.x,ed.y))); }
        #endif
        vec3 body=mix(uShal,uDeep,1.-exp(-depth*.16)); body*=.55+.6*max(SUN_DIR.y,.25); body+=uShal*.10*pow(max(dot(-V,SUN_DIR),0.),3.)*a.z*2.;
        float fw=sin(depth*1.7-uT*1.1+a.z*5.)*.5+.5; float foam=smoothstep(1.9,.1,depth+(b.z-.45)*2.2)*(.35+.65*fw); foam=clamp(foam*smoothstep(.25,.7,c.z+.18),0.,1.);
        vec3 H=normalize(V+SUN_DIR); float rough=mix(.035,.12,smoothstep(20.,2500.,D)); float nh=max(dot(N,H),0.); float g=rough*rough, q=nh*nh*(g-1.)+1.; float sp=g/(3.1416*q*q);
        vec3 col=mix(body,sky,F)+SUN_COL*min(sp*F*2.2,28.); col=mix(col,vec3(.86,.9,.9)*(.5+.5*SUN_COL),foam*.85);
        col=mix(col,atmoHaze(normalize(vec3(-V.x,.012,-V.z))),fogAmount(D,cameraPosition.y,vP.y)); gl_FragColor=vec4(col,${soft ? `smoothstep(0.,${soft.toFixed(3)},depth)` : '1.'}); }`,
  });
  // Luoi vanh khan: day gan camera, thua dan ra chan troi
  const g = new THREE.RingGeometry(0.5, 14000, 96, 40).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), k = Math.pow(r / 14000, 3); P.setX(i, x * k); P.setZ(i, z * k); }
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.position.y = level; m.userData.tick = (t, cam) => { mat.uniforms.uT.value = t; m.position.x = cam.position.x; m.position.z = cam.position.z; }; return m;
}
