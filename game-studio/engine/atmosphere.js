// Troi, nang, suong. MOT ham mau duy nhat (atmoHaze) cap cho ca vom troi, suong va phan chieu mat bien
// => duong chan troi khong bao gio lo vet noi. Goi setAtmosphere() TRUOC khi tao bat ky vat lieu nao.
import * as THREE from 'three';

const f = (n) => { const s = Number(n).toFixed(5); return s; };
const v3 = (c) => `vec3(${f(c.r ?? c.x)},${f(c.g ?? c.y)},${f(c.b ?? c.z)})`;

export let ATMO = null;
export let ATMO_GLSL = '';

export function setAtmosphere({
  azimuth = -35, elevation = 14,               // do. azimuth 0 = huong -z, duong = sang phai
  sun = '#ffd2a0', sunPower = 1, zenith = '#3f6fa8', horizon = '#c9d3d6', haze = '#ffd9b0',
  density = 0.00042, heightFalloff = 0.0035, cloud = 0.48, cloudLit = '#fff1de', cloudDark = '#7f8ea3',
} = {}) {
  const a = THREE.MathUtils.degToRad(azimuth), e = THREE.MathUtils.degToRad(elevation);
  const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  const C = (x) => new THREE.Color(x);
  ATMO = { dir, sun: C(sun).multiplyScalar(sunPower), zenith: C(zenith), horizon: C(horizon), haze: C(haze), density, cloud };
  ATMO_GLSL = /* glsl */`
    const vec3 SUN_DIR=${v3(dir)}; const vec3 SUN_COL=${v3(ATMO.sun)};
    vec3 atmoHaze(vec3 d){
      float mu=max(dot(d,SUN_DIR),0.), y=max(d.y,0.);
      vec3 c=mix(${v3(ATMO.horizon)},${v3(ATMO.zenith)},1.-exp(-y*3.6));
      c=mix(c,${v3(ATMO.haze)},pow(mu,3.)*.55*exp(-y*3.));
      return c+SUN_COL*(pow(mu,10.)*.20+pow(mu,90.)*.55);
    }
    float fogAmount(float dist,float y0,float y1){
      float h=max(0.,(y0+y1)*.5); return 1.-exp(-dist*${f(density)}*exp(-h*${f(heightFalloff)}));
    }`;
  // Va suong cua moi vat lieu dung san cua three. Hang so ghi thang vao GLSL nen khong phai noi uniform.
  const S = THREE.ShaderChunk;
  S.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogRay;\n#endif`;
  S.fog_vertex = `#ifdef USE_FOG\nvFogRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif`;
  S.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogRay;\n${ATMO_GLSL}\n#endif`;
  S.fog_fragment = `#ifdef USE_FOG\n{float fd=length(vFogRay);vec3 fr=vFogRay/max(fd,1e-4);
    float fa=fogAmount(fd,cameraPosition.y,cameraPosition.y+vFogRay.y);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,atmoHaze(normalize(vec3(fr.x,abs(fr.y)*.35,fr.z))),fa);}\n#endif`;
  ATMO.cloudLit = C(cloudLit); ATMO.cloudDark = C(cloudDark);
  return ATMO;
}

export function makeSky(noiseTex) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uT: { value: 0 }, tN: { value: noiseTex } },
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform float uT; uniform sampler2D tN; ${ATMO_GLSL}
      float cl(vec2 p){ return texture2D(tN,p).r*.56+texture2D(tN,p*2.7+.3).r*.27+texture2D(tN,p*7.1+.7).r*.17; }
      void main(){
        vec3 d=normalize(vD); vec3 c=atmoHaze(d);
        float mu=max(dot(d,SUN_DIR),0.);
        if(d.y>.004){
          vec2 uv=d.xz/(d.y+.16)*.055+vec2(uT*.0006,0.);
          float cover=${f(1 - ATMO.cloud)};
          float n=cl(uv), k=smoothstep(cover,cover+.20,n);
          float n2=cl(uv+normalize(SUN_DIR.xz)*.012), lit=clamp((n-n2)*5.+.52,0.,1.);
          vec3 cc=mix(${v3(ATMO.cloudDark)},${v3(ATMO.cloudLit)},lit);
          cc+=SUN_COL*pow(mu,5.)*.55*(1.-k*.55);
          float hz=smoothstep(.0,.16,d.y);
          c=mix(c,mix(atmoHaze(vec3(d.x,0.02,d.z)),cc,.35+.65*hz),k*hz*.92);
          // may tang cao, soi
          float w=texture2D(tN,d.xz/(d.y+.3)*vec2(.02,.085)+.2).g; c=mix(c,${v3(ATMO.cloudLit)},smoothstep(.5,.85,w)*.18*hz);
        }
        c+=SUN_COL*(smoothstep(.99955,.99985,mu)*26.+pow(mu,900.)*2.2);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -100; m.onBeforeRender = () => {};
  m.userData.tick = (t) => { mat.uniforms.uT.value = t; };
  return m;
}

// Nang chinh + bong do bam theo muc tieu (lam tron theo texel de bong khong run).
export function makeSun({ size = 60, map = 2048, power = 3.4 } = {}) {
  const l = new THREE.DirectionalLight(ATMO.sun.clone(), power);
  l.castShadow = true; l.shadow.mapSize.set(map, map);
  const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 520;
  l.shadow.bias = -0.00025; l.shadow.normalBias = 0.018; l.shadow.radius = 2.2;
  const texel = (size * 2) / map, q = new THREE.Quaternion(), qi = new THREE.Quaternion(), p = new THREE.Vector3();
  q.setFromRotationMatrix(new THREE.Matrix4().lookAt(ATMO.dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))); qi.copy(q).invert();
  l.userData.follow = (t) => {
    p.copy(t).applyQuaternion(qi); p.x = Math.round(p.x / texel) * texel; p.y = Math.round(p.y / texel) * texel; p.applyQuaternion(q);
    l.target.position.copy(p); l.position.copy(p).addScaledVector(ATMO.dir, 260); l.target.updateMatrixWorld(); l.updateMatrixWorld();
  };
  return l;
}

// Anh sang moi truong lay tu chinh vom troi: bong do co mau troi, kim loai co gi de phan chieu.
export function makeEnvironment(renderer, sky, ground = '#6b6247') {
  const s = new THREE.Scene(); const sk = sky.clone(); sk.material = sky.material; s.add(sk);
  const g = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2).translate(0, -4, 0), new THREE.MeshBasicMaterial({ color: ground }));
  s.add(g);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, 0.02, 0.1, 100); pm.dispose();
  return rt.texture;
}
