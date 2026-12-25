// Renderer + hau ky: canh HDR (MSAA) -> nhoe chuyen dong theo camera -> bloom -> tone map ACES -> grade -> man hinh.
// Quy uoc: kenh ALPHA cua canh la mat na nhoe. Vat bam theo camera (nhan vat chinh) goi noMotionBlur(mat) de luon net.
import * as THREE from 'three';

export const QUALITY = {
  high: { samples: 4, shadow: 4096, grass: 1, blur: 12, dpr: 1.5, trees: 1 },
  mid: { samples: 4, shadow: 2048, grass: 0.55, blur: 8, dpr: 1, trees: 0.8 },
  low: { samples: 0, shadow: 1024, grass: 0.2, blur: 5, dpr: 0.8, trees: 0.5 },
};
export function pickQuality() {
  const q = new URLSearchParams(location.search).get('q'); if (QUALITY[q]) return q;
  return matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) < 6 ? 'low' : 'high';
}

export function noMotionBlur(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a=0.;}'); };
  const k = mat.customProgramCacheKey?.bind(mat); mat.customProgramCacheKey = () => (k ? k() : '') + 'nmb'; return mat;
}

// Vat lot vao giua camera va nhan vat: mo dan bang cham luoi (khong can sap xep trong suot). Tra ve uniform 0..1
export function ditherFade(mat) { const u = { value: 1 }, prev = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); s.uniforms.uFade = u; s.fragmentShader = 'uniform float uFade;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uFade<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uFade) discard;'); }; const k = mat.customProgramCacheKey?.bind(mat); mat.customProgramCacheKey = () => (k ? k() : '') + 'fade'; return u; }

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
class Pass {
  constructor(frag, uniforms) {
    this.m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, fog: false });
    this.s = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.s.add(q); this.c = new THREE.Camera(); this.u = uniforms;
  }
  run(r, target) { r.setRenderTarget(target); r.render(this.s, this.c); }
}
const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));

export class Stage {
  constructor({ canvas, quality = pickQuality(), fov = 62, near = 0.25, far = 9000, exposure = 1, grade = {}, test = false }) {
    this.q = { ...QUALITY[quality] }; this.quality = quality; this.test = test;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: test }));
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    r.setClearColor(0x000000, 1);
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0xffffff, 0.001);   // chi de bat USE_FOG, mau that o atmosphere.js
    this.camera = new THREE.PerspectiveCamera(fov, 1, near, far);
    this.fx = { blur: 0.55, speed: 0, flash: 0, fade: 0, desat: 0 };
    this.scale = 1; this._ema = 14; this._slow = 0; this._fast = 0;
    const G = { bloom: 0.055, contrast: 1.06, sat: 1.06, vignette: 0.32, grain: 0.022, warm: [1.03, 1.0, 0.955], cool: [0.965, 1.0, 1.045], ...grade };
    this.down = new Pass(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 S(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.)); return c; }
      void main(){ vec3 a=S(vec2(-1.,-1.)),b=S(vec2(1.,-1.)),c=S(vec2(-1.,1.)),d=S(vec2(1.,1.)),e=S(vec2(0.));
        if(first>.5){ float wa=1./(1.+a.g),wb=1./(1.+b.g),wc=1./(1.+c.g),wd=1./(1.+d.g),we=1./(1.+e.g); gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we),1.);} 
        else gl_FragColor=vec4((a+b+c+d)*.2+e*.2,1.); }`, U({ t: null, px: new THREE.Vector2(), first: 0 }));
    this.up = new Pass(`uniform sampler2D t,b; uniform vec2 px; uniform float k;
      void main(){ vec3 s=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.); s+=texture2D(t,vUv+vec2(float(i),float(j))*px).rgb*w; }
        gl_FragColor=vec4(texture2D(b,vUv).rgb+s/16.*k,1.); }`, U({ t: null, b: null, px: new THREE.Vector2(), k: 0.85 }));
    this.motion = new Pass(`uniform sampler2D t,d; uniform mat4 re; uniform float amt,sd,speed; const int N=${this.q.blur};
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec4 c=texture2D(t,vUv); float z=texture2D(d,vUv).r; vec4 n=vec4(vUv*2.-1.,z*2.-1.,1.); vec4 p=re*n;
        vec2 v=(n.xy-p.xy/p.w)*.5*amt; float l=length(v); v*=min(1.,.055/max(l,1e-5));
        if(l<.0007||c.a<.5){ gl_FragColor=c; return; }
        float j=h(gl_FragCoord.xy+sd)-.5; vec4 s=vec4(c.rgb,1.); 
        for(int i=0;i<N;i++){ vec4 q=textureLod(t,vUv+v*((float(i)+.5+j)/float(N)-.5),0.); s+=vec4(q.rgb,1.)*step(.5,q.a); }
        gl_FragColor=vec4(s.rgb/s.a,1.); }`, U({ t: null, d: null, re: new THREE.Matrix4(), amt: 0, sd: 0, speed: 0 }));
    this.final = new Pass(`uniform sampler2D t,b; uniform float ex,bl,ct,sat,vg,gr,sd,ab,flash,fade,desat,asp; uniform vec3 warm,cool;
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b;
        return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+sd)*43758.5453); }
      void main(){ vec2 q=vUv-.5; vec2 o=q*dot(q,q)*ab;
        vec3 c=vec3(texture2D(t,vUv+o).r,texture2D(t,vUv).g,texture2D(t,vUv-o).b); c=mix(c,texture2D(b,vUv).rgb,bl);
        float r=length(q*vec2(mix(1.,asp,.35),1.)); c*=1.-vg*smoothstep(.25,.95,r); c=aces(c*ex*1.45);
        c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat*(1.-desat)); c*=mix(cool,warm,smoothstep(.15,.75,l)); c=(c-.5)*ct+.5;
        c+=(h(gl_FragCoord.xy)-.5)*gr; c=mix(c,vec3(1.),flash); c*=1.-fade; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`,
      U({ t: null, b: null, ex: exposure, bl: G.bloom, ct: G.contrast, sat: G.sat, vg: G.vignette, gr: G.grain, sd: 0, ab: 0, flash: 0, fade: 0, desat: 0, asp: 1, warm: new THREE.Vector3(...G.warm), cool: new THREE.Vector3(...G.cool) }));
    this.prevVP = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this._cut = true;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), dpr = Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale;
    this.renderer.setPixelRatio(1); this.w = Math.max(2, Math.round(w * dpr)); this.h = Math.max(2, Math.round(h * dpr));
    this.renderer.setSize(this.w, this.h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    for (const t of [this.rt, this.mrt, ...(this.mips || [])]) t?.dispose(); this.rt?.depthTexture?.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    const depthTexture = new THREE.DepthTexture(this.w, this.h); depthTexture.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: this.q.samples, depthTexture });
    this.mrt = new THREE.WebGLRenderTarget(this.w, this.h, o);
    this.mips = []; for (let i = 0, a = this.w >> 1, b = this.h >> 1; i < 6 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(a, b, o));
    this.ups = this.mips.map((m) => new THREE.WebGLRenderTarget(m.width, m.height, o)); this.mips.push(...this.ups); this.nm = this.ups.length; this._cut = true; this.onresize?.(w, h);
  }
  // Bien dich shader song song + ve moi vat MOT lan luc dang tai. Thieu buoc nay thi lan dau vat vao khung hinh se khung 20-40 ms.
  async warm() { const r = this.renderer, off = []; r.setRenderTarget(this.rt); await r.compileAsync(this.scene, this.camera).catch(() => {}); this.scene.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isGroup) { off.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }); this.cut(); this.render(1 / 60); for (const [o, v, f] of off) { o.visible = v; o.frustumCulled = f; } this.cut(); }
  cut() { this._cut = true; }        // goi khi camera nhay canh: tat nhoe mot khung
  render(dt = 1 / 60) {
    const r = this.renderer, c = this.camera; c.updateMatrixWorld(); r.info.reset();
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c);
    this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (this._cut) this.prevVP.copy(this.vp);
    const M = this.motion.u; M.t.value = this.rt.texture; M.d.value = this.rt.depthTexture; M.re.value.copy(this.vp).invert().premultiply(this.prevVP);
    M.amt.value = this._cut ? 0 : this.fx.blur * Math.min(2, 1 / 60 / Math.max(dt, 1e-3)); M.sd.value = (M.sd.value + 5.588) % 64; this.motion.run(r, this.mrt); this.prevVP.copy(this.vp); this._cut = false;
    let src = this.mrt; const D = this.down.u, Up = this.up.u;
    for (let i = 0; i < this.nm; i++) { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.down.run(r, this.mips[i]); src = this.mips[i]; }
    for (let i = this.nm - 2; i >= 0; i--) { Up.t.value = src.texture; Up.b.value = this.mips[i].texture; Up.px.value.set(1 / src.width, 1 / src.height); this.up.run(r, this.ups[i]); src = this.ups[i]; }
    const F = this.final.u; F.t.value = this.mrt.texture; F.b.value = src.texture; F.sd.value = this.test ? 1 : (F.sd.value + 0.173) % 10; F.asp.value = c.aspect;
    F.flash.value = this.fx.flash; F.fade.value = this.fx.fade; F.desat.value = this.fx.desat; F.ab.value = 0.006 + this.fx.speed * 0.014; this.final.run(r, null);
  }
  // Tu ha/tang do phan giai de giu ~60fps tren may yeu. Goi moi khung voi thoi gian khung that (ms).
  adapt(ms) {
    if (ms > 200) return; this._ema += (ms - this._ema) * 0.05;
    if (this._ema > 21) { this._fast = 0; if (++this._slow > 50 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale * 0.85); this._slow = 0; this._ema = 15; this.resize(); this._down = true; } }
    else { this._slow = 0; if (this._ema < 11 && this.scale < 1 && !this._down && ++this._fast > 240) { this.scale = Math.min(1, this.scale * 1.12); this._fast = 0; this.resize(); } }
  }
}
