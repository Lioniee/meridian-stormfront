import * as THREE from 'three';
import {U, WORLD, COMMON, NOISE, blit, fsMat, SUN} from './glsl.js';
const N = 2048;
export let heights = null;
export const FORT = new THREE.Vector2(5600, 6200), VOLC = new THREE.Vector2(-6400, -4600), MAIN = new THREE.Vector2(3600, -4200), NEEDLES = new THREE.Vector2(-3600, 4200);
export const canyonX = (z) => MAIN.x + 850 * Math.sin((z - MAIN.y) / 1350) + 260 * Math.sin((z - MAIN.y) / 520);
export function heightAt(x, z) {
  if (!heights) return -100;
  const u = (x / WORLD + 0.5) * N - 0.5, v = (z / WORLD + 0.5) * N - 0.5;
  if (u < 1 || v < 1 || u > N - 3 || v > N - 3) return -100;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return (heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + N] * (1 - a) + heights[k + N + 1] * a) * b;
}
// Draw a heavy bake in strips with pauses: one long draw can make a phone reset its graphics driver.
const rest = () => new Promise((r) => setTimeout(r, 0));
async function strips(r, mat, rt, n) { rt.scissorTest = true; for (let i = 0; i < n; i++) { const a = Math.floor(rt.height * i / n), b = Math.floor(rt.height * (i + 1) / n); rt.scissor.set(0, a, rt.width, b - a); blit(r, mat, rt); r.getContext().flush(); await rest(); } rt.scissorTest = false; }
export async function bakeWorld(renderer, tier = 3) {
  const cut = tier ? 4 : 16;
  const opt = {type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false};
  // tileable noise: R perlin fbm, G ridged, B worley fbm, A fine perlin
  const nrt = new THREE.WebGLRenderTarget(1024, 1024, {minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: tier > 2 ? 8 : tier > 1 ? 4 : 1});
  blit(renderer, fsMat(NOISE + `
  vec2 g(vec2 p,float t){vec2 h=h22(mod(p,t)+.5+t*3.)*2.-1.;return normalize(h+1e-4);}
  float gn(vec2 x,float t){vec2 p=floor(x),f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);
   return mix(mix(dot(g(p,t),f),dot(g(p+vec2(1,0),t),f-vec2(1,0)),u.x),mix(dot(g(p+vec2(0,1),t),f-vec2(0,1)),dot(g(p+1.,t),f-1.),u.x),u.y);}
  float w(vec2 x,float t){vec2 p=floor(x),f=fract(x);float d=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 b=vec2(i,j);vec2 r=b-f+h22(mod(p+b,t)+t);d=min(d,dot(r,r));}return sqrt(d);}
  void main(){float a=0.,r=0.,s=.5,t=5.;for(int i=0;i<7;i++){a+=s*gn(vUv*t+float(i)*7.*0.,t);s*=.5;t*=2.;}
   s=.5;t=7.;for(int i=0;i<6;i++){r+=s*(1.-abs(gn(vUv*t,t))*2.2);s*=.5;t*=2.;}
   float o=(1.-w(vUv*12.,12.))*.6+(1.-w(vUv*24.,24.))*.28+(1.-w(vUv*48.,48.))*.12;
   float f=0.;s=.5;t=48.;for(int i=0;i<4;i++){f+=s*gn(vUv*t,t);s*=.55;t*=2.;}
   gl_FragColor=vec4(.5+a*1.05,sat(r),sat(o),.5+f*.95);}`), nrt);
  U.tNoise.value = nrt.texture;
  const h = new THREE.WebGLRenderTarget(N, N, opt);
  const v2 = (v) => `vec2(${v.x.toFixed(1)},${v.y.toFixed(1)})`;
  await strips(renderer, fsMat(NOISE + `
  float ero(vec2 p){float a=0.,b=.5;vec2 d=vec2(0);mat2 m=mat2(1.6,-1.2,1.2,1.6);for(int i=0;i<9;i++){vec3 n=noised(p);d+=n.yz*.9;a+=b*n.x/(1.+dot(d,d));b*=.52;p=m*p;}return a;}
  float rid(vec2 p){float s=0.,a=.55,pr=1.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){float n=1.-abs(noised(p).x*2.-1.);n*=n;s+=n*a*pr;pr=mix(1.,n,.7);p=m*p+3.1;a*=.5;}return s;}
  void main(){
   vec2 p=(vUv-.5)*WORLD;vec2 w=vec2(fbm(p/2100.+3.),fbm(p/2100.+19.))-.49;vec2 q=p+w*2300.;
   float e=ero(p/1500.+7.),r=rid(p/2900.+2.),h=-95.,mat=0.;
   // main island, alpine
   float d=length((q-${v2(MAIN)})/vec2(1.05,1.25))/5000.;float m=smoothstep(1.,.12,d);
   h=max(h,-95.+m*(180.+420.*e*2.+1500.*r*r*smoothstep(0.,.75,m)));
   // fjord canyon carved through it
   float cx=${MAIN.x.toFixed(1)}+850.*sin((p.y-(${MAIN.y.toFixed(1)}))/1350.)+260.*sin((p.y-(${MAIN.y.toFixed(1)}))/520.);
   float cd=abs(p.x-cx)+(e-.4)*170.;float carve=smoothstep(430.,165.,cd);h=mix(h,min(h,-14.),carve);
   // volcano
   vec2 vp=p-${v2(VOLC)}+w*900.;float vd=length(vp);float cone=1980.*exp(-vd/1750.)*(1.-.16*smoothstep(300.,1500.,vd))-100.;
   float ang=atan(vp.y,vp.x);cone-=90.*smoothstep(300.,1600.,vd)*smoothstep(5200.,2000.,vd)*(.5+.5*sin(ang*17.+e*14.+vd/900.));cone+=(e-.35)*420.*smoothstep(500.,2600.,vd)*smoothstep(5600.,2600.,vd);
   float cr=smoothstep(410.,250.,vd);cone=mix(cone,1330.+e*30.,cr);
   if(cone>h){h=cone;mat=smoothstep(4300.,1700.,vd+e*900.);}
   // fortress island: plateau
   vec2 fp=p-${v2(FORT)};float fd=length(fp+w*1500.);float f=-95.+smoothstep(3000.,1500.,fd)*(150.+300.*e+520.*r*r);h=max(h,f);
   // sea stacks
   float reg=smoothstep(3000.,1400.,length(p-${v2(NEEDLES)}));if(reg>0.){vec2 c=floor(p/620.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 b=c+vec2(i,j);vec2 o=h22(b+5.);vec2 cc=(b+.2+.6*o)*620.;float R=mix(70.,155.,h21(b+9.));
     float dd=length((p-cc)*vec2(1.,1.+.5*o.x))+(fbm(p/60.)-.5)*60.;float H=mix(170.,470.,h21(b+3.))*reg*step(.25,h21(b+31.));h=max(h,-30.+H*smoothstep(R*1.15,R*.62,dd)*(.86+.3*fbm(p/45.))+smoothstep(R*3.,R,dd)*20.*reg);}}
   // scattered islets
   float n=fbm(p/2300.+41.);h=max(h,-95.+max(0.,n-.56)*1500.*(.5+e)*smoothstep(13800.,10500.,length(p)));
   h=mix(h,62.,smoothstep(1500.,1040.,length(fp)));
   h=mix(-120.,h,smoothstep(14200.,12800.,max(abs(p.x),abs(p.y))));
   h+=smoothstep(4.,60.,h)*(e-.3)*38.*(1.-smoothstep(1500.,1050.,length(fp)));
   float hi=floor(h/4.)*4.;gl_FragColor=vec4(hi,mat,e,h-hi);}`), h, cut);
  U.tHeight.value = h.texture;
  // height is stored as a coarse + fine pair so half-float textures (all phones can filter those) keep centimetre precision
  heights = new Float32Array(N * N); const gl = renderer.getContext(), R = 256, buf = new Float32Array(N * R * 4); renderer.setRenderTarget(h);
  for (let y = 0; y < N; y += R) { gl.readPixels(0, y, N, R, gl.RGBA, gl.FLOAT, buf); for (let i = 0; i < N * R; i++) heights[y * N + i] = buf[i * 4] + buf[i * 4 + 3]; await rest(); }
  // normal.xz, soft sun shadow, ambient occlusion
  const s = new THREE.WebGLRenderTarget(tier > 1 ? N : N / 2, tier > 1 ? N : N / 2, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false});
  await strips(renderer, fsMat(`
  float H(vec2 u){return hgt(u);}
  void main(){float e=1./${N}.,s=WORLD*e;vec3 n=normalize(vec3(H(vUv-vec2(e,0))-H(vUv+vec2(e,0)),2.*s,H(vUv-vec2(0,e))-H(vUv+vec2(0,e))));
   float h=max(H(vUv),0.)+3.,sh=1.,t=18.;for(int i=0;i<110;i++){vec2 u=vUv+uSun.xz*t/WORLD;float y=h+uSun.y*t-max(H(u),0.);sh=min(sh,.5+y/(t*.045));if(sh<0.||h+uSun.y*t>2100.)break;t*=1.045;t+=8.;}
   float ao=0.;for(int a=0;a<10;a++){float an=float(a)*.6283;vec2 dir=vec2(cos(an),sin(an));float mx=0.;for(int k=1;k<7;k++){float l=float(k*k)*15.;mx=max(mx,(max(H(vUv+dir*l/WORLD),0.)-h)/l);}ao+=mx/sqrt(1.+mx*mx);}
   gl_FragColor=vec4(n.xz*.5+.5,smoothstep(0.,1.,sh),1.-ao/10.);}`), s, cut);
  U.tSurf.value = s.texture;
  renderer.setRenderTarget(null);
}
// Depth-only pass drawn first, so each expensive land/sea pixel is shaded at most once.
function prepass(mesh) {
  const m = mesh.material, d = new THREE.Mesh(mesh.geometry, new THREE.ShaderMaterial({uniforms: U, vertexShader: m.vertexShader, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', colorWrite: false}));
  d.frustumCulled = false; d.renderOrder = -10; mesh.add(d);
}
const SURF = /* glsl */`uniform sampler2D tSurf;
vec3 landLight(vec3 alb,vec3 n,vec3 wp,vec4 sf,float trans){
  float sh=sf.b*cloudShadow(wp),nl=max(dot(n,uSun),0.);
  vec3 amb=mix(vec3(.20,.17,.13),mix(vec3(.30,.42,.66),vec3(.17,.20,.24),uStorm),n.y*.5+.5)*sf.a*sf.a;
  return alb*(sunCol()*sh*(nl+trans)+amb*1.05+vec3(.5,.6,.9)*uFlash*max(n.y,0.));}`;
export function makeTerrain() {
  const G = 32, pos = [], idx = [], W = G + 3;
  for (let j = -1; j <= G + 1; j++) for (let i = -1; i <= G + 1; i++) {
    const sk = i < 0 || j < 0 || i > G || j > G;
    pos.push(Math.min(G, Math.max(0, i)), sk ? 1 : 0, Math.min(G, Math.max(0, j)));
  }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(900 * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', inst);
  const mat = new THREE.ShaderMaterial({uniforms: U, vertexShader: COMMON + `attribute vec3 aP;varying vec3 vW;invariant gl_Position;
   void main(){vec2 q=position.xz;vec2 b=aP.xy+q/32.*aP.z;float h=hgt(b/WORLD+.5);
    float R=aP.z*2.6,d=distance(vec3(b.x,h,b.y),uCam),k=sat((d-R*.72)/(R*.28));
    q-=fract(q*.5)*2.*k;b=aP.xy+q/32.*aP.z;h=hgt(b/WORLD+.5);
    vW=vec3(b.x,h-position.y*aP.z*.05,b.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: COMMON + SURF + `varying vec3 vW;
   vec4 tri(vec3 p,vec3 n,float s){vec3 b=pow(abs(n),vec3(4.));b/=b.x+b.y+b.z;return texture2D(tNoise,p.zy/s)*b.x+texture2D(tNoise,p.xz/s)*b.y+texture2D(tNoise,p.xy/s)*b.z;}
   void main(){
    vec2 uv=vW.xz/WORLD+.5;vec4 hm=hgt4(uv),sf=texture2D(tSurf,uv);vec2 nn=sf.rg*2.-1.;vec3 n=normalize(vec3(nn.x,sqrt(max(.02,1.-dot(nn,nn))),nn.y));
    float dist=distance(vW,uCam);
    vec4 a=tri(vW,n,610.),b=tri(vW,n,97.),c=tri(vW,n,17.);
    float bump=(a.g*22.+b.g*7.+c.a*1.1)*mix(1.,.35,sat(n.y*n.y*1.4-.4));
    vec3 dx=dFdx(vW),dy=dFdy(vW);float hx=dFdx(bump),hy=dFdy(bump);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);
    vec3 nb=normalize(abs(det)*n-sign(det)*(hx*r1+hy*r2)*.55);
    float slope=n.y+(b.r-.5)*.22+(a.r-.5)*.2;
    float st=texture2D(tNoise,vec2(vW.x*.00004,(vW.y+a.r*70.)/210.)).r;
    vec3 rock=mix(vec3(.17,.145,.125),vec3(.36,.30,.25),sat(st*1.9-.45));rock*=.55+.9*b.g*(.6+.8*c.r);rock=mix(rock,rock*vec3(.8,.95,.72),sat((a.b-.45)*2.)*.6);
    vec3 grass=mix(vec3(.075,.105,.03),vec3(.18,.17,.065),sat(a.r*2.-.55));grass*=.6+.8*c.r;
    float fo=smoothstep(.44,.56,a.b*.5+b.r*.22+hm.b*.4)*smoothstep(760.,520.,vW.y+a.r*160.)*smoothstep(9.,24.,vW.y)*smoothstep(.72,.84,n.y);
    float cl=texture2D(tNoise,vW.xz/143.).b;vec3 forest=mix(vec3(.012,.026,.010),vec3(.055,.085,.028),smoothstep(.35,.8,cl));
    nb=normalize(mix(nb,n+vec3(cl-.55,0.,texture2D(tNoise,vW.zx/143.+.3).b-.55)*1.4,fo*.6));
    vec3 sand=vec3(.50,.41,.29)*(.8+.4*c.r);
    vec3 alb=mix(rock,grass,smoothstep(.70,.86,slope)*smoothstep(1150.,800.,vW.y+a.r*260.));
    alb=mix(alb,forest,fo);
    alb=mix(alb,sand,smoothstep(13.,5.,vW.y+(b.r-.5)*12.)*smoothstep(.8,.93,n.y));
    alb*=mix(.42,1.,smoothstep(-.5,3.5,vW.y));
    float snow=smoothstep(900.,1180.,vW.y+(a.r-.5)*420.)*smoothstep(.55,.74,slope+.06);
    // volcano: basalt, ash and lava channels
    float vo=hm.g;vec3 bas=mix(vec3(.030,.028,.030),vec3(.115,.095,.085),b.g*c.r*1.7);alb=mix(alb,bas,sat(vo*1.5));snow*=1.-sat(vo*2.);
    alb=mix(alb,vec3(.78,.83,.92),snow);nb=normalize(mix(nb,n,snow*.5));
    // fortress apron
    vec2 fp=vW.xz-vec2(${FORT.x}.,${FORT.y}.);float fr=length(fp);float pn=(b.r-.5)*46.+(c.r-.5)*10.;float sd=max(abs(fp.x+330.)-62.,abs(fp.y)-850.);sd=min(sd,max(abs(fp.x+165.)-105.,abs(fp.y+255.)-245.));sd=min(sd,length(fp-vec2(-60.,-640.))-64.);sd=min(sd,length(fp-vec2(480.,260.))-64.);sd=min(sd,length(fp-vec2(-660.,520.))-64.);sd=min(sd,length(fp-vec2(60.,-60.))-105.);sd=min(sd,length(fp-vec2(270.,-420.))-140.);sd=min(sd,length(fp-vec2(170.,400.))-165.);sd=min(sd,max(abs(fp.x-70.)-300.,abs(fp.y-160.)-17.));sd=min(sd,max(abs(fp.x+500.)-150.,abs(fp.y-160.)-85.));sd=min(sd,max(abs(fp.x-150.)-14.,abs(fp.y)-420.));float con=smoothstep(9.,-3.,sd+pn*.35)*step(fr,1000.);vec2 gr=abs(fract(fp/30.)-.5)*30.;float ln=smoothstep(.35+dist*.0012,.0,15.-max(gr.x,gr.y));
    vec3 conc=vec3(.235,.23,.22)*(.7+.6*b.r)*(1.-.35*ln);float run=step(abs(fp.x+330.),32.)*step(abs(fp.y),820.);conc=mix(conc,vec3(.055,.056,.06)*(.8+.5*c.r),run);
    float mk=run*max(step(abs(fp.x+330.),.9)*step(.45,fract(fp.y/60.)),step(abs(abs(fp.x+330.)-28.),.7));mk=max(mk,run*step(760.,abs(fp.y))*step(abs(fp.y),800.)*step(.5,fract(fp.x/7.)));conc=mix(conc,vec3(.62),mk*.85);
    alb=mix(alb,conc,con);nb=normalize(mix(nb,n,con*.8));
    vec3 col=landLight(alb,nb,vW,sf,0.);
    vec3 V=normalize(uCam-vW);float fre=pow(1.-sat(dot(V,nb)),5.);col+=skyColor(reflect(-V,nb))*fre*.10*sf.a+sunCol()*snow*.05*pow(sat(dot(reflect(-uSun,nb),V)),18.)*sf.b;
    vec2 vp=vW.xz-vec2(${VOLC.x}.,${VOLC.y}.);float vd=length(vp);float an=atan(vp.y,vp.x)/6.28318;float ch=abs(textureLod(tNoise,vec2(an*2.+(a.r-.5)*.05,vd/7400.),1.).r-.5+(b.r-.5)*.045);float lava=smoothstep(.020+.012*b.g,.0,ch)*smoothstep(3300.,900.,vd)*smoothstep(.40,.56,texture2D(tNoise,vec2(an*3.+.2,.3)).r+.10*smoothstep(1500.,400.,vd))*step(.2,vo)*(.45+.55*smoothstep(.2,.6,c.g));
    float pit=smoothstep(330.,170.,vd)*smoothstep(1420.,1350.,vW.y);lava=max(lava,pit*(.35+.65*smoothstep(.35,.7,texture2D(tNoise,vW.xz/260.+uTime*.0015).g)));
    float pul=.7+.3*sin(uTime*.7+vd*.004);col+=(vec3(9.,1.55,.16)*lava*lava+vec3(1.1,.13,.01)*lava)*pul;
    gl_FragColor=vec4(col,1.);}`});
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; prepass(mesh);
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), box = new THREE.Box3();
  mesh.updateLOD = (cam) => {
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    let n = 0; const c = cam.position, A = inst.array;
    const visit = (x, z, s) => {
      box.min.set(x, -60, z); box.max.set(x + s, 1950, z + s); if (!fr.intersectsBox(box)) return;
      const dx = Math.max(x - c.x, 0, c.x - x - s), dz = Math.max(z - c.z, 0, c.z - z - s);
      if (s > 460 && Math.hypot(dx, dz, Math.max(0, c.y - 900)) < s * 1.3) { const k = s / 2; visit(x, z, k); visit(x + k, z, k); visit(x, z + k, k); visit(x + k, z + k, k); return; }
      if (n < 900) { A[n * 3] = x; A[n * 3 + 1] = z; A[n * 3 + 2] = s; n++; }
    };
    visit(-WORLD / 2, -WORLD / 2, WORLD); g.instanceCount = n; inst.needsUpdate = true;
  };
  return mesh;
}
export function makeTrees(count = 190) {
  // GPU-placed conifers: a wrapping grid around the camera that reads the baked height field.
  const p = [], ix = [], tier = (y0, y1, r, k) => { const b = p.length / 3; for (let i = 0; i < k; i++) { const a = i / k * 6.283 + y0; p.push(Math.cos(a) * r, y0, Math.sin(a) * r); } p.push(0, y1, 0); for (let i = 0; i < k; i++) ix.push(b + (i + 1) % k, b + i, b + k); };
  tier(0.08, 0.62, 0.23, 6); tier(0.36, 1, 0.16, 6);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = count * count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: U, side: THREE.DoubleSide, vertexShader: COMMON + `uniform float uTC;varying vec3 vW,vN;varying float vY,vR;
   void main(){float C=uTC,S=13.;float id=float(gl_InstanceID);vec2 c=vec2(mod(id,C),floor(id/C));vec2 base=floor(uCam.xz/S);vec2 cell=base+mod(c-base,C)-C*.5;
    vec2 rn=vec2(hash12(cell),hash12(cell+71.));vec2 w=(cell+rn)*S;vec2 uv=w/WORLD+.5;vec4 hm=hgt4(uv);float e=1.5/2048.;
    float gx=hgt(uv+vec2(e,0))-hm.r,gz=hgt(uv+vec2(0,e))-hm.r;float ny=1./sqrt(1.+(gx*gx+gz*gz)/441.);
    float ar=texture2D(tNoise,w/610.).r,ab=texture2D(tNoise,w/610.).b,br=texture2D(tNoise,w/97.).r;
    float fo=smoothstep(.44,.56,ab*.5+br*.22+hm.b*.4)*smoothstep(760.,520.,hm.r+ar*160.)*smoothstep(9.,24.,hm.r)*smoothstep(.72,.84,ny);
    fo*=step(980.,length(w-vec2(${FORT.x}.,${FORT.y}.)))*(1.-step(.35,hm.g));
    float d=distance(w,uCam.xz);float s=step(rn.y*.75+.12,fo)*mix(11.,24.,rn.x)*smoothstep(C*S*.5,C*S*.40,d);
    vec3 P=position;float an=rn.x*40.;P.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*P.xz;
    vW=vec3(w.x,hm.r-1.,w.y)+P*s;vN=normalize(vec3(P.x,.12,P.z)+1e-4);vY=position.y;vR=rn.y;gl_Position=s<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: COMMON + SURF + `varying vec3 vW,vN;varying float vY,vR;void main(){vec4 sf=texture2D(tSurf,vW.xz/WORLD+.5);vec3 alb=mix(vec3(.022,.045,.016),vec3(.075,.105,.034),vR*.7+vY*.3)*(.35+.9*vY);
    alb*=.45+1.1*texture2D(tNoise,vec2(vW.x+vW.z,vW.y*1.6)/9.).a;vec3 V=normalize(uCam-vW);float tr=pow(sat(dot(-V,uSun)),3.)*.35;gl_FragColor=vec4(landLight(alb,normalize(vN),vW,sf,tr+.08),1.);}`}));
  m.frustumCulled = false; m.setCount = (n) => { U.uTC.value = n; g.instanceCount = n * n; }; return m;
}
export function makeOcean() {
  const R = 190, S = 256, p = [], ix = [];
  for (let i = 0; i <= R; i++) { const r = i === 0 ? 0 : 5 * Math.exp(i / R * 9.25) - 4; for (let j = 0; j < S; j++) { const a = j / S * Math.PI * 2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; ix.push(a, b, a + S, b, b + S, a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: U, vertexShader: COMMON + `varying vec3 vW;varying float vC;invariant gl_Position;
   void main(){vec3 w=position;w.xz+=uCam.xz;float r=length(position.xz),f=exp(-r/900.);float amp=mix(1.,2.6,uStorm)*f;float c=0.;
    for(int i=0;i<5;i++){float a=float(i)*1.27+.5,L=mix(150.,31.,float(i)/4.);vec2 d=vec2(cos(a),sin(a));float k=6.283/L,ph=k*dot(d,position.xz+uCam.xz)-sqrt(9.8*k)*uTime,A=L*.0075*amp;w.y+=A*sin(ph);w.xz+=d*A*cos(ph)*.8;c+=sin(ph)*.2;}
    vC=c*f;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader: COMMON + `uniform sampler2D tSurf;varying vec3 vW;varying float vC;
   vec2 grad(vec2 p,float s,vec2 v){vec2 u=(p+v*uTime)/s;float e=1.6/1024.;float a=texture2D(tNoise,u).a;return vec2(texture2D(tNoise,u+vec2(e,0)).a-a,texture2D(tNoise,u+vec2(0,e)).a-a)/e;}
   void main(){vec3 V=uCam-vW;float d=length(V);V/=d;vec2 uv=vW.xz/WORLD+.5;float inb=step(max(abs(uv.x-.5),abs(uv.y-.5)),.499);
    float hB=mix(-120.,hgt(uv),inb);vec4 sf=mix(vec4(.5,.5,1.,1.),texture2D(tSurf,uv),inb);
    float rough=mix(1.,1.7,uStorm);
    vec2 g=grad(vW.xz,1900.,vec2(9.,4.))*.0042*1.+grad(vW.xz,620.,vec2(-5.,6.))*.0034+grad(vW.xz,190.,vec2(3.,-4.))*.0032*exp(-d/5000.)+grad(vW.xz,53.,vec2(1.5,2.))*.0024*exp(-d/900.);
    vec3 n=normalize(vec3(-g.x*rough,1.,-g.y*rough));float far=sat(d/9000.);n=normalize(mix(n,vec3(0,1,0),far*.55));
    float nv=max(dot(n,V),.02),F=.02+.98*pow(1.-nv,5.);F*=mix(1.,.72,far);
    vec3 r=reflect(-V,n);r.y=abs(r.y)+.02;r=normalize(r);vec3 sky=skyColor(r);
    float cc=cloudCov(vW.xz+r.xz/max(r.y,.09)*1900.)*smoothstep(.03,.25,r.y);sky=mix(sky,mix(vec3(1.05,.95,.86),vec3(.12,.14,.17),uStorm)*.8,cc*.6);
    float depth=max(0.,-hB);vec3 deep=mix(vec3(.004,.028,.050),vec3(.008,.020,.026),uStorm),shal=mix(vec3(.03,.21,.22),vec3(.03,.075,.075),uStorm);
    float sh=sf.b*cloudShadow(vW);float lit=.35+.65*sh;
    vec3 body=mix(shal,deep,1.-exp(-depth*.055))*lit*mix(1.7,1.,uStorm);
    body+=shal*max(0.,vC)*.35*pow(sat(dot(-V,uSun)*.5+.5),3.)*sh;
    vec3 H=normalize(V+uSun);float al=mix(.075,.17,far)*rough,nh=max(dot(n,H),0.),a2=al*al,dn=nh*nh*(a2-1.)+1.;float D=a2/(3.1416*dn*dn);
    float spec=min(D*.25*(.02+.98*pow(1.-max(dot(H,V),0.),5.))/max(nv,.12),40.);
    vec3 col=mix(body,sky,F)+sunCol()*spec*sh*.55;
    float f1=texture2D(tNoise,vW.xz/74.+uTime*.008).b,f2=texture2D(tNoise,vW.xz/410.-uTime*.002).r;
    float cap=smoothstep(mix(.62,.50,uStorm),mix(.80,.70,uStorm),f2+vC*.22+(f1-.5)*.35)*smoothstep(.50,.72,texture2D(tNoise,vW.xz*vec2(1.,.45)/46.+uTime*.006).a)*exp(-d/5000.);
    float shore=smoothstep(13.,1.,depth+(f1-.5)*13.+sin(uTime*.7+depth*.8)*2.)*inb;
    float foam=sat(cap*.7+shore*(.35+.9*f1));col=mix(col,(sunCol()*.17*sh*max(uSun.y*2.,.4)+vec3(.28,.34,.42)*mix(1.,.45,uStorm)),foam);
    gl_FragColor=vec4(col,1.);}`}));
  m.frustumCulled = false; m.renderOrder = 2; prepass(m); return m;
}
