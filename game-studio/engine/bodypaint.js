// "Son" nguoi bang shader trong toa do DUNG NGHI (vRest): mat, moi, long may, chan toc, duong chi, day giay... net o moi khoang cach ma khong ton luoi.
// Moi net ve deu tu loc rang cua theo co pixel (gPx): nhin xa thi nhat dan dung ti le, khong thanh vet den nhu deo kinh ram.
import * as THREE from 'three';
import { REST, FACE, HAIRLINE, COLLAR } from './body.js';
import { canvasTexture } from './textures.js';
import { rng } from './math.js';

const g = (n) => Number(n).toFixed(5), v3 = (...a) => `vec3(${a.map(g).join()})`, vv = (v) => v3(v.x, v.y, v.z);
// Nhieu = texture 3D 32^3 (mot lan doc) chu KHONG tinh bam trong shader: ham bam inline ~40 cho lam trinh bien dich D3D mat them 2-3 giay luc khoi dong.
let TN; const noise3 = () => { if (TN) return TN; const n = 32, r = rng(11), d = new Uint8Array(n ** 3); for (let i = 0; i < d.length; i++) d[i] = r() * 256; TN = new THREE.Data3DTexture(d, n, n, n); TN.format = THREE.RedFormat; TN.minFilter = TN.magFilter = THREE.LinearFilter; TN.wrapS = TN.wrapT = TN.wrapR = THREE.RepeatWrapping; TN.unpackAlignment = 1; TN.needsUpdate = true; return TN; };
const MY = FACE.mouthY, U = REST.el.clone().sub(REST.sh).normalize();

const COMMON = /* glsl */`
  varying vec3 vRest; varying float vM; varying mat3 vR2V; uniform vec4 uFace,uTone; uniform vec3 uC[8]; uniform highp sampler3D tN;   // uC: da, toc, mong mat, vien, soc mu, diem nhan, hinh in x2 (mau la uniform nen moi nguoi dung chung mot shader). uFace: nham mat, ha mieng, nhin ngang, nhin doc. uTone.x: do gang suc (do mat, mo hoi), uTone.y: nu cuoi
  float gSSS=0.,gRough=.8,gPx=.001; vec3 gC0=vec3(0.),gEmit=vec3(0.);
  float vn(vec3 p){ vec3 i=floor(p),f=p-i; return textureLod(tN,(i+f*f*(3.-2.*f)+.5)/32.,0.).r; }
  float line(float d,float w){ float e=max(gPx*.5,1e-6); return clamp((min(d+e,w)-max(d-e,-w))/(2.*e),0.,1.); }   // vach rong 2w: ti le phu dung cua pixel
  float inside(float d){ return clamp(d/max(gPx,1e-6)+.5,0.,1.); }
  float blob(vec3 p,vec3 c,vec3 r){ p=(p-c)/r; return exp(-dot(p,p)); }
  float smx(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
  float openD(vec3 p){ return smx((${g(COLLAR.y)}+${g(COLLAR.k)}*p.z-p.y)*.915,(length(vec2(p.x/${g(COLLAR.a)},(p.z-${g(COLLAR.z)})/${g(COLLAR.c)}))-1.)*${g(COLLAR.a)},${g(COLLAR.r)}); }
  float hairline(vec3 p){ float f=atan(abs(p.x),-(p.z-.012)),y=${g(HAIRLINE[0][1])}; ${HAIRLINE.slice(1).map(([a, y], i) => `y=mix(y,${g(y)},smoothstep(${g(HAIRLINE[i][0])},${g(a)},f));`).join('')} return y; }`;

const PAINT = (K) => /* glsl */`
  vec3 eyes(vec3 p,float a,float sx,vec3 c,vec3 V,vec3 L){
    const vec3 E=${v3(...FACE.eye)}; float lx=a-E.x, ly=p.y-E.y-lx*.060, t=lx/.0152;
    float up=.0046*(1.-.10*uTone.y)*(1.-pow(abs(t*.96+.04),2.4)), lo=.0042*(1.-.42*uTone.y)*(1.-t*t); up=mix(up,-lo+.0002,uFace.x); float du=ly-up, xa=smoothstep(.0011,.0036,gPx);   // xa: 0 khi can mat, 1 khi moi pixel ~4 mm. O co do mat that doc thanh khe toi, khong phai hai dom trang
    c*=1.-(.12+.10*xa)*exp(-pow(lx/.020,2.)-pow((ly-.0060)/.0070,2.));                                       // hoc mat hoi toi
    c*=1.-.34*line(du-.0040-.0010*t,.00045)*smoothstep(-1.02,-.55,t)*smoothstep(1.22,.80,t);           // nep mi
    c*=1.-(.13+.10*uTone.y)*exp(-pow((ly+lo+.0042)/.0022,2.))*smoothstep(1.1,.3,abs(t));                             // quang duoi mat
    float k=inside(min(up-ly,ly+lo))*step(abs(t),1.);
    if(k>0.){ // cau mat: do tia that nen trong den nam SAU khe mi, nhin nghieng van dung
      vec3 ro=vec3(a,p.yz)-E, rd=-V; const vec3 s=vec3(.70,1.,1.); vec3 o=ro*s,d=rd*s; float A=dot(d,d),Bq=dot(o,d),Cq=dot(o,o)-${g((FACE.eyeR) ** 2)},D=Bq*Bq-A*Cq; vec3 h=ro+rd*(D>0.?(-Bq-sqrt(D))/A:-Bq/A), n=normalize(h*s*s);
      vec2 q=h.xy-vec2(uFace.z*sx,uFace.w)*.0040-rd.xy/max(.35,abs(rd.z))*.0009; float r=length(q);
      vec3 w=vec3(.61,.545,.485)*(1.-.40*smoothstep(.45,1.,abs(t)))*(1.-.46*xa); w=mix(w,vec3(.55,.25,.21),smoothstep(-.78,-1.,t)*.8);
      vec3 ir=mix(${K.iris}*.45,${K.iris}*1.9,smoothstep(.0020,.0046,r))*(.70+.6*vn(vec3(atan(q.y,q.x)*6.,r*500.,3.))); ir=mix(ir,vec3(.010,.007,.006),smoothstep(.0045,.0061,r)); ir=mix(vec3(.003),ir,inside(r-.0021));
      vec3 e=mix(ir,w,inside(r-.0060)); e*=mix(.34,1.,smoothstep(-.0004,.0034,up-ly))*mix(.78,1.,smoothstep(0.,.0014,ly+lo));   // bong mi tren do xuong cau mat
      vec2 b=q/.0082; vec3 nc=r<.0064?normalize(vec3(b,-sqrt(max(.05,1.-dot(b,b))))):n, rf=reflect(-V,nc);                          // giac mac loi: dom sang song dong
      gEmit+=k*(vec3(1.,.93,.84)*pow(max(dot(rf,L),0.),900.)*2.2+vec3(.80,.90,1.)*(smoothstep(.940,.975,dot(rf,normalize(vec3(-.40*sx,.60,-.72))))*.62+.016*smoothstep(-.1,.6,rf.y)))*smoothstep(.0002,.0020,up-ly)*mix(1.,.12,inside(r-.0066))*(1.-.75*xa);
      c=mix(c,e,k); gRough=mix(gRough,.46,k); gSSS*=1.-k; }
    float th=mix(.0005,.00105,smoothstep(-1.,.8,t))+gPx*.13*xa; c=mix(c,vec3(.014,.010,.009),line(du-th*.4,th)*smoothstep(1.13,1.0,abs(t))*.96);   // vien mi tren + long mi
    c=mix(c,vec3(.10,.05,.04),line(ly+lo+.0002,.00035)*smoothstep(1.02,.7,abs(t))*.55); return c; }

  vec3 face(vec3 p,float a,float sx,vec3 c,vec3 V,vec3 L,float n2){
    float fr=smoothstep(-.030,-.055,p.z), y=p.y;
    // ba vung mau cua mat that: tran nga vang, giua mat hong, ham nga xanh
    c*=mix(vec3(1.),vec3(1.02,1.01,.95),smoothstep(1.685,1.715,y)*fr);
    float fl=blob(vec3(a,p.yz),vec3(.044,1.630,-.066),vec3(.020,.016,.03))*(.50+uTone.x*.55)+blob(p,vec3(0.,1.621,-.113),vec3(.013,.010,.014))*(.50+uTone.x*.25)+smoothstep(.0665,.0720,a)*smoothstep(1.606,1.615,y)*smoothstep(1.682,1.672,y)*smoothstep(-.012,-.002,p.z)*(.45+uTone.x*.3);
    fl+=.35*uTone.y*blob(vec3(a,p.yz),vec3(.040,1.627,-.070),vec3(.016,.012,.03)); c=mix(c,c*vec3(1.10,.76,.70),min(fl,1.)); float bd=smoothstep(1.611,1.601,y)*smoothstep(1.536,1.552,y)*smoothstep(.012,-.022,p.z); c=mix(c,c*vec3(.80,.83,.86),bd*.40*(.65+.7*n2));
    c*=1.-.30*smoothstep(1.558,1.538,y)*smoothstep(1.462,1.515,y)*smoothstep(.012,-.022,p.z);                                      // bong duoi cam
    c*=1.-.45*smoothstep(1.25,.55,length((vec2(p.z-.0125,y-1.6400)*mat2(.985,.17,-.17,.985))/vec2(.0085,.0130)))*smoothstep(.0690,.0725,a);   // long loa tai
    if(fr>0.){
      float sm=uTone.y; c=eyes(p,a,sx,c,V,L);
      float bx=(a-.0105)/.0420, yc=1.6796+.0040*smoothstep(-.05,.62,bx)-.0062*smoothstep(.58,1.06,bx), th=mix(.0036,.0008,smoothstep(.35,1.04,bx))*smoothstep(-.14,.20,bx), st=vn(vec3((a*.80-(y-yc)*mix(1.6,.5,smoothstep(0.,.5,bx)))*1250.,y*180.,2.));   // long may: soi moc cheo ra ngoai
      float br=smoothstep(-.0011-gPx*.5,.0017+gPx*.5,th+gPx*.10*smoothstep(.0011,.0036,gPx)*step(.0009,th)-abs(y-yc)*mix(1.,.86,step(y,yc))+(st-.5)*min(.0030,th*1.05)*smoothstep(.0026,.0012,gPx))*step(-.14,bx)*step(bx,1.04)*mix(.42,.90,smoothstep(-.12,.26,bx))*smoothstep(1.04,.90,bx); float bxa=smoothstep(.0011,.0036,gPx); br=min(1.,br*(1.+.45*bxa)); c=mix(c,${K.hair}*mix(.60,.45,bxa),br*mix(.66+.34*st,1.,bxa)); gRough=mix(gRough,.95,br); gSSS*=1.-.7*br;
      c*=1.-.80*smoothstep(1.15,.70,length((vec2(a,p.z)-vec2(.0072,-.0985))/vec2(.0042,.0064)))*smoothstep(1.6175,1.6140,y)*smoothstep(1.6060,1.6085,y);         // lo mui
      { float dy=1.618-y; c*=1.-(.16+.17*sm)*exp(-pow((a-.0215-.0052*sm-dy*.55+dy*dy*sm*7.)/(.0030+.0016*sm*smoothstep(.0,.024,dy)),2.))*smoothstep(1.592-.008*sm,1.600+.006*sm,y)*smoothstep(1.622,1.612-.004*sm,y); }                    // ranh mui ma
      // moi: vien cung than Cupid o tren, moi duoi day hon va bat sang hon. Ha mieng: khe mo ra trong toa do nghi nen mep luon tron (khong xe luoi)
      float op=uFace.y, hw=.0250+.0066*sm, w=a/hw, my=${g(MY)}+mix(.0024*smoothstep(.35,1.,w)*(1.-op*.6),.0078*w*w-.0010,sm)-.0007*exp(-pow(a/.0040,2.)), sh=1.-pow(min(w/.93,1.),2.4), mt=my+.0010*op*sh, mb=my-.0105*op*sh;
      float yu=mt+.0076*(1.-.20*sm)*(1.-pow(min(w,1.),1.7))-.0013*(1.-.4*sm)*exp(-pow(a/.0032,2.)), yl=mb-.0088*(1.-.24*sm)*(1.-pow(min(w,1.),2.3)), lip=smoothstep(-.0010,.0012,min(yu-y,y-yl))*step(w,1.);
      c=mix(c,c*mix(vec3(.88,.55,.52),vec3(.74,.43,.41),step(my-.004*op,y)),lip*.80); gRough=mix(gRough,.36,lip*step(y,my)*.8);
      c*=1.-.22*exp(-pow((y-yl+.0016)/.0022,2.))*smoothstep(.8,.3,w);                                                             // bong duoi moi duoi
      c=mix(c,vec3(.050,.016,.014),line(y-my,.00055)*smoothstep(1.06,.92,w)*.78*(1.-op));
      if(op>.01){ float m=inside(min(mt-y,y-mb))*step(w,.93); vec3 rd=-V; vec2 q=vec2(a,y)+rd.xy/max(.4,abs(rd.z))*.0060; // khoang mieng + ham rang lui sau moi 6 mm
        float ty=${g(MY)}+.0002+mix(.0010,.0030,sm)*pow(abs(q.x)/.02,2.), te=inside(min(ty-q.y,q.y-ty+.0068-.0012*pow(abs(q.x)/.016,2.)))*smoothstep(.0215+.0050*sm,.0170+.0050*sm,abs(q.x)), gapT=line(fract(q.x/.0078+.5)-.5,.022)*.22;
        vec3 mc=mix(vec3(.030,.008,.008),vec3(.21,.060,.055),smoothstep(-.0065,-.0105,y-my)*smoothstep(.75,.3,w)); mc=mix(mc,vec3(.66,.625,.56)*(1.-gapT)*mix(.45,1.,smoothstep(.0,.0035,mt-y))*mix(.35,1.,smoothstep(.85,.35,w)),te); c=mix(c,mc,m); gSSS*=1.-m; gRough=mix(gRough,.35,m*te); }
    }
    ${K.helmet ? `{ float zc=mix(-.040,-.012,smoothstep(1.550,1.640,y)); c=mix(c,vec3(.020,.021,.024),line(p.z-zc,.0060)*step(y,1.665)*step(1.545,y)); }` : `{ float f=y-hairline(p), st=vn(vec3(atan(p.x,-(p.z-.012))*90.,y*160.,p.z*160.)); c=mix(c,${K.hair},smoothstep(-.0065,.0030,f+(st-.5)*.0090)*mix(mix(.92,.70,smoothstep(-.005,.035,p.z)),.93,smoothstep(1.695,1.730,y))); }`}
    return c; }

  vec3 skin(vec3 p,float a,float sx,vec3 c,vec3 V,vec3 L){
    gSSS=1.; gRough=.54; float n=vn(p*62.), n2=vn(p*300.); c*=.945+.11*n; c=mix(c,c*vec3(1.05,.93,.90),(n2-.5)*.7*smoothstep(.0040,.0010,gPx));
    if(p.y>1.38&&a<.13){ c=face(p,a,sx,c,V,L,n2); c*=1.-.50*smoothstep(-.012,.004,openD(p))*step(p.y,1.53); }   // da khuat duoi co ao
    else if(p.y>.80){ vec3 q=vec3(a,p.yz)-${vv(REST.sh)}; float t=dot(q,${vv(U)}); c*=1.-.62*smoothstep(${g(K.cut.sleeve + 0.030)},${g(K.cut.sleeve - 0.004)},t);                                        // bong ong tay do xuong
      vec3 e=vec3(a,p.yz)-${vv(REST.el)}; c=mix(c,c*vec3(1.0,.84,.78),.45*exp(-dot(e-vec3(0.,0.,.022),e-vec3(0.,0.,.022))/.0007)); vec3 h=vec3(a,p.yz)-${vv(REST.wr)}; float hd=smoothstep(.050,.085,length(h)); c=mix(c,c*vec3(1.05,.86,.80),hd*.45); }
    else { c*=1.-.58*smoothstep(${g(K.cut.shortHem - 0.060)},${g(K.cut.shortHem + 0.004)},p.y); vec3 k=vec3(a,p.yz)-vec3(.125,.507,-.055); c=mix(c,c*vec3(1.02,.82,.76),.50*exp(-dot(k,k)/.0011)); c*=1.-.30*smoothstep(.185,${g(K.cut.sock)},p.y); }
    float sw=uTone.x*smoothstep(.35,.75,vn(p*38.+4.)); gRough=mix(gRough,.34,sw*.75); return c; }

  vec3 shirt(vec3 p,float a,float sx,vec3 c,vec3 N){
    gRough=.90; float fine=smoothstep(.0018,.0006,gPx); c*=.975+.05*vn(p*vec3(48.,36.,48.)); c*=1.+fine*.10*(vn(p*1300.)-.5);
    vec3 q=vec3(a,p.yz)-${vv(REST.sh)}; float t=dot(q,${vv(U)}), rr=length(q-${vv(U)}*t), sl=smoothstep(.055,.075,t)*step(rr,.095);
    c*=1.-.26*(line(t-${g(K.cut.sleeve - 0.0200)},.0006)+line(t-${g(K.cut.sleeve - 0.0165)},.0006))*sl; c*=1.-.86*smoothstep(${g(K.cut.sleeve - 0.0012)},${g(K.cut.sleeve + 0.0012)},t)*smoothstep(${g(K.cut.sleeveR - 0.0035)},${g(K.cut.sleeveR - 0.0085)},rr)*sl;   // hai duong chi; mieng ong tay toi
    float hy=p.y-${g(K.cut.shirtHem)}-.004*sin(p.x*21.+1.); c*=1.-.24*(line(hy-.0200,.0006)+line(hy-.0165,.0006))*(1.-sl);
    c*=1.-.20*line(dot(q,vec3(0.,0.,1.))+.004,.0005)*step(p.y,1.30)*smoothstep(.13,.14,a)*(1.-sl);                                // duong may suon
    c*=mix(.62,1.,smoothstep(.012,.085,length(vec3(a,p.yz)-vec3(.176,1.312,.002))));                                              // toi duoi nach
    if(a<.125&&p.y>1.38){ float cr=openD(p); c*=1.-.26*line(cr-.0150,.0009); c*=1.-.10*step(cr,.0125)*step(.5,fract(atan(p.x,p.z)*70.))*fine; }   // bo co det gan
    ${K.print ? `if(p.z>.03&&p.y>1.10&&p.y<1.42){ vec2 s=p.xy-vec2(0.,1.275); float r=length(s), gap=s.y<.01?inside(abs(fract((s.y+.1)*36.)-.5)*.0278-.006):1.; c=mix(c,mix(${K.print[0]},${K.print[1]},smoothstep(-.06,.07,s.y))*(.93+.14*vn(p*400.)),inside(.088-r)*gap); }` : ''}
    ${K.bib ? `if(p.z<-.045&&a<.0925&&abs(p.y-1.1500)<.0700){ vec2 u=vec2(.5-p.x/.185,(p.y-1.0800)/.1400); vec4 b=texture2D(tBib,u); float e=inside(min(.0925-a,.0700-abs(p.y-1.1500))); c=mix(c,b.rgb*(.97+.05*vn(p*120.)),e); gRough=mix(gRough,.62,e); }` : ''}
    float ws=uTone.x*smoothstep(.42,.72,vn(p*vec3(9.,7.,9.))+.42*exp(-pow((a-.02)/.07,2.)-pow((p.y-1.33)/.12,2.))-.12); c*=1.-.24*ws; return c; }   // mo hoi tham ao

  vec3 pants(vec3 p,float a,vec3 c){ gRough=.88; c*=.93+.14*vn(p*vec3(52.,40.,52.)); c*=1.+.12*smoothstep(.0018,.0006,gPx)*(vn(p*1250.)-.5);
    ${K.cut.shorts ? `float hy=p.y-${g(K.cut.shortHem)}-(.125-a)*.10-.003*sin(p.z*40.+p.x*9.); c*=1.-.30*(line(hy-.0200,.0006)+line(hy-.0160,.0006)); float rr=length(vec2(a-.1225,p.z+.002)); c*=1.-.85*smoothstep(.0014,-.0010,hy)*smoothstep(.0905,.0850,rr);
      float st=line(p.z-.004+(.80-p.y)*.02,.0085)*step(.150,a)*step(p.y,.93); ${K.accent ? `c=mix(c,${K.accent},st*.95);` : 'c*=1.+st*.5;'}` : `c*=1.-.30*line(p.z-.004,.0006)*step(.150,a); c*=1.-.6*smoothstep(.0905,.0875,p.y);`}
    c*=1.-.40*exp(-pow(a/.018,2.))*smoothstep(.90,.82,p.y); return c; }

  vec3 shoe(vec3 p,float a,vec3 c){ gRough=.70; float s=(.0905-p.z)/.2725, dot1=smoothstep(.30,.22,length(fract(vec2(p.z+a*.5,p.y+a*.3)*230.)-.5)); c*=1.-.28*dot1*smoothstep(.0016,.0007,gPx)*smoothstep(.55,.62,s);   // luoi thoang o mui
    c=mix(c,c*.52,smoothstep(.0012,-.0012,p.y-.0225-.0150*smoothstep(.56,.80,s)+.0060*smoothstep(.90,1.,s))*.8+smoothstep(.255,.235,s)*step(p.y,.082)*.75);                                                           // op mui, op got
    float ey=max(abs(a-.1478)-.0215,max(p.z+.0200,-.1060-p.z)); c*=mix(1.,.70,line(ey,.0034)*step(.045,p.y)); c*=mix(1.,1.10,inside(-ey-.0034)*step(.045,p.y));   // nep xo day, luoi ga
    float side=smoothstep(.0255,.031,abs(a-.1475)); c=mix(c,${K.trim},side*line((p.y-.050)-(s-.42)*.24,.0042)*smoothstep(.26,.30,s)*smoothstep(.66,.60,s)+side*line((p.y-.038)-(s-.42)*.24,.0024)*smoothstep(.26,.30,s)*smoothstep(.62,.57,s));   // hai vach hong
    c*=1.-.78*smoothstep(.026,.018,length(vec2(a-.145,(p.z-.024)*.8)))*step(.070,p.y); return c; }
  vec3 sole(vec3 p,float a,vec3 c){ gRough=.80; c=mix(c,${K.trim},line(p.y-.0150-.006*smoothstep(-.11,-.18,p.z),.0016)); c=mix(c,vec3(.035,.034,.036),inside(.0052+.0125*smoothstep(-.112,-.185,p.z)+.008*smoothstep(.052,.092,p.z)-p.y)); return c; }
  float strand(vec3 p,float k){ float a=atan(p.x,-(p.z-.012))*.085, m=p.y*40.; return mix(vn(vec3(a*520.,m,1.)),vn(vec3((p.z*.9-p.x*.42)*520.,p.x*36.,4.)),k); }
  vec3 hair(vec3 p,vec3 c){ gRough=.58; float k=smoothstep(1.712,1.742,p.y), up=p.y-hairline(p), n=strand(p,k); c*=.60+.76*n;
    float f=(1.-smoothstep(1.700,1.730,p.y))*smoothstep(.055,.0,up); c=mix(c,${K.skin}*.50,f*mix(f,1.,.45)*(.32+.58*vn(p*vec3(1300.,700.,1300.)))); return c; }   // hai ben cat sat: lo da dau lom dom

  mat3 gM1=mat3(0.),gM2=mat3(0.); vec2 gA=vec2(0.);
  float relief(vec3 p){ return vn(gM1*p)*gA.x+vn(gM2*p)*gA.y; }   // do go ghe vi mo (met): lo chan long, soi vai, soi toc. Tan so dat theo vat lieu o cuoi paintBody
  vec3 paintBody(vec3 c,vec3 Vv,vec3 Nv){
    vec3 p=vRest; float a=abs(p.x), sx=p.x<0.?-1.:1.; gPx=max(length(dFdx(p)),length(dFdy(p))); vec3 m=vec3(sx,1.,1.), V=normalize(Vv*vR2V)*m, L=vec3(0.,1.,0.);
    #if NUM_DIR_LIGHTS > 0
      L=normalize(directionalLights[0].direction*vR2V)*m;
    #endif
    if(vM<.5) c=skin(p,a,sx,c,V,L); else if(vM<1.5) c=shirt(p,a,sx,c,Nv*vR2V); else if(vM<2.5) c=pants(p,a,c); else if(vM<3.5) c=shoe(p,a,c); else if(vM<4.5) c=sole(p,a,c); else if(vM<5.5) c=hair(p,c);
    else if(vM<6.5){ gRough=.92; c*=.86+.20*smoothstep(-.4,.4,sin(atan(p.z-.012,a-.142)*46.)); c=mix(c,${K.trim},line(p.y-${g(K.cut.sock - 0.010)},.0022)); }
    else if(vM<7.5){ gRough=.72; c*=.90+.2*vn(p*300.); }
    else if(vM<8.5){ gRough=.26; ${K.helmet ? `float e=p.y-1.640+p.z*.36; c=mix(c,${K.stripe},line(p.x,.0215)); vec2 h=vec2((a-.050)/.0105,(p.z-.010-.034*floor((p.z-.010)/.034+.5))/.0105); c=mix(c,vec3(.012),inside((1.-length(h))*.0105)*step(1.745,p.y)); c=mix(c,vec3(.03),inside(.0075-e)); gRough=mix(gRough,.7,inside(.0075-e));` : ''} }
    else { gRough=.85; c*=.84+.30*smoothstep(-.2,.2,sin((p.x+p.z)*2600.))*smoothstep(.0012,.0005,gPx); }
    if(vM<.5){ gM1=mat3(460.); gM2=mat3(1150.); gA=vec2(.00008,.00004); } else if(vM<2.5||(vM>5.5&&vM<6.5)){ gM1=mat3(820.); gM2=mat3(130.,0.,0.,0.,95.,0.,0.,0.,130.); gA=vec2(.00013,.0005); }
    else if(vM<5.5&&vM>4.5){ vec2 t=normalize(vec2(-(p.z-.012),p.x)); float k=smoothstep(1.712,1.742,p.y); t=normalize(mix(t,vec2(-.42,.9),k)); gM1=mat3(t.x*520.,0.,0.,0.,40.,0.,t.y*520.,0.,0.); gA=vec2(.00060*(1.-3.6*k*(1.-k)),0.); }
    return c; }`;

export function bodyMaterial(look, cut) {
  const K = { cut, skin: 'uC[0]', hair: 'uC[1]', iris: 'uC[2]', trim: 'uC[3]', stripe: 'uC[4]', accent: look.accent && 'uC[5]', helmet: !!look.helmet, print: look.print && ['uC[6]', 'uC[7]'], bib: !!look.bib }, uC = { value: [look.skin, look.hair, look.iris, look.trim, look.stripe, look.accent || '#fff', look.print?.[0] || '#fff', look.print?.[1] || '#fff'].map((h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); }) };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), uFace = { value: new THREE.Vector4() }, uTone = { value: new THREE.Vector4() }, paint = PAINT(K), S = THREE.ShaderChunk;
  const tBib = look.bib && { value: canvasTexture(740, 560, (c) => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 740, 560); c.fillStyle = look.accent || look.shirt; c.fillRect(0, 0, 740, 118); c.fillRect(0, 512, 740, 48); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = '700 70px Bahnschrift, "Segoe UI", sans-serif'; c.fillText(look.bib[1] || '', 370, 64); c.fillStyle = '#16232d'; c.font = '700 372px Bahnschrift, "Segoe UI", sans-serif'; c.fillText(look.bib[0], 370, 332); for (const [x, y] of [[26, 26], [714, 26], [26, 534], [714, 534]]) { c.fillStyle = '#c9ccd0'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } }) };
  const swap = (t, a, b) => { if (!t.includes(a)) throw new Error('bodypaint: three.js doi ten doan shader: ' + a.slice(0, 60)); return t.replace(a, b); };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFace, uTone, uC, tN: { value: noise3() } }, tBib ? { tBib } : {});
    s.vertexShader = swap(swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute float aM; varying vec3 vRest; varying float vM; varying mat3 vR2V; uniform vec4 uFace;'), '#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
      #ifdef USE_SKINNING
        vR2V=normalMatrix*mat3(skinMatrix);
      #else
        vR2V=normalMatrix;
      #endif`), '#include <begin_vertex>', `#include <begin_vertex>
      vRest=position; vM=aM;
      if(uFace.y>.001&&aM<.5&&position.y>1.51&&position.y<1.62){ // ha mieng = quay ham quanh khop thai duong ham
        float w=smoothstep(1.606,1.566,position.y)*smoothstep(-.005,-.045,position.z)*smoothstep(1.516,1.552,position.y), t=uFace.y*.10*w; vec2 d=position.yz-vec2(1.640,.004); transformed.yz=vec2(1.640,.004)+vec2(d.x*cos(t)+d.y*sin(t),d.y*cos(t)-d.x*sin(t)); }`);
    let f = swap(s.fragmentShader, '#include <common>', '#include <common>\n' + COMMON + (tBib ? '\nuniform sampler2D tBib;' : ''));
    // Da: anh sang lan qua mep toi, do lan xa hon xanh (tan xa duoi be mat). Bong tu do o mep toi duoc noi long => het soc luoi tren tay.
    f = swap(f, '#include <lights_physical_pars_fragment>', swap(S.lights_physical_pars_fragment, 'vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
      if(gSSS>0.){ vec3 w=vec3(.23,.145,.10); reflectedLight.directDiffuse+=gSSS*max(vec3(0.),clamp((dot(geometryNormal,directLight.direction)+w)/(1.+w),0.,1.)-dotNL)*directLight.color*BRDF_Lambert(diffuseSkin); }`).replace('void RE_Direct_Physical', 'vec3 diffuseSkin=vec3(0.);\nvoid RE_Direct_Physical'));
    f = swap(f, '#include <lights_fragment_begin>', swap(swap(S.lights_fragment_begin, 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); gC0=directLight.color;'), 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_RECT', 'directLight.color=mix(directLight.color,gC0,gSSS*.65*smoothstep(.30,.02,dot(geometryNormal,directLight.direction))); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_RECT'));
    f = swap(f, 'void main() {', paint + '\nvoid main() {');
    f = swap(f, '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=paintBody(diffuseColor.rgb,normalize(vViewPosition),normalize(vNormal)); diffuseSkin=diffuseColor.rgb;');
    f = swap(f, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=gRough;');
    f = swap(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(gPx<.0024&&(vM<2.5||(vM>4.5&&vM<6.5))){ const float e=.0004; vec3 p=vRest; float h=relief(p); vec3 d=(vec3(relief(p+vec3(e,0.,0.)),relief(p+vec3(0.,e,0.)),relief(p+vec3(0.,0.,e)))-h)/e*smoothstep(.0024,.0008,gPx), n0=normal*vR2V; normal=normalize(vR2V*(n0-(d-n0*dot(d,n0)))); }`);
    f = swap(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gEmit;'); s.fragmentShader = f;
  };
  const key = 'nguoi' + JSON.stringify(K); m.customProgramCacheKey = () => key; m.userData = { face: uFace.value, tone: uTone.value }; return m;
}
