import * as THREE from 'three';
import {U, blit, fsMat, SUN} from './glsl.js';
// 64^3 tileable Perlin-Worley volume
function cloudTex() {
  const S = 64, d = new Uint8Array(S * S * S * 2), rnd = (x, y, z, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453; return s - Math.floor(s); };
  const mk = (c) => { const a = new Float32Array(c * c * c * 3); for (let z = 0, i = 0; z < c; z++) for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) for (let k = 0; k < 3; k++) a[i++] = rnd(x, y, z, k + c); return a; };
  const wor = (c) => { const pt = mk(c); return (x, y, z) => { x *= c; y *= c; z *= c; const X = x | 0, Y = y | 0, Z = z | 0; let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (((Z + k + c) % c) * c * c + ((Y + j + c) % c) * c + (X + i + c) % c) * 3; const a = X + i + pt[o] - x, b = Y + j + pt[o + 1] - y, e = Z + k + pt[o + 2] - z, q = a * a + b * b + e * e; if (q < m) m = q; } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const val = (c) => { const pt = mk(c), h = (x, y, z) => pt[(((z % c) * c + (y % c)) * c + (x % c)) * 3], s = (t) => t * t * (3 - 2 * t); return (x, y, z) => { x *= c; y *= c; z *= c; const X = x | 0, Y = y | 0, Z = z | 0, a = s(x - X), b = s(y - Y), e = s(z - Z), l = (p, q, t) => p + (q - p) * t; return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), a), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), a), b), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), a), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), a), b), e); }; };
  const w4 = wor(4), w8 = wor(8), w14 = wor(14), v5 = val(5), v10 = val(10), v20 = val(20);
  for (let z = 0, i = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = x / S, b = y / S, c = z / S, p = v5(a, b, c) * 0.55 + v10(a, b, c) * 0.3 + v20(a, b, c) * 0.15, wa = w4(a, b, c), wb = w8(a, b, c), wc = w14(a, b, c), W = wa * 0.6 + wb * 0.28 + wc * 0.12;
    d[i++] = 255 * Math.min(1, Math.max(0, W * 0.72 + p * 0.42 - 0.1)); d[i++] = 255 * (wb * 0.6 + wc * 0.4);
  }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const HF = {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false};
export class Post {
  constructor(r, cloudScale = 0.42, msaa = 4) {
    this.r = r; this.cs = cloudScale; this.msaa = msaa; U.tCloud3.value = cloudTex();
    const m4 = () => ({value: new THREE.Matrix4()});
    this.cam = {uIPV: m4(), uPPV: m4(), uPV: m4()}; this.frame = {value: 0}; this.first = true;
    const RAY = `uniform mat4 uIPV,uPPV,uPV;uniform sampler2D tDepth;uniform vec2 uNF;float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
     vec3 ray(vec2 uv){vec4 p=uIPV*vec4(uv*2.-1.,1.,1.);return p.xyz/p.w-uCam;}float sceneDist(vec2 uv,vec3 R){float z=texture2D(tDepth,uv).r;if(z>=.999999)return 1e6;vec4 p=uIPV*vec4(uv*2.-1.,z*2.-1.,1.);return distance(p.xyz/p.w,uCam);}`;
    this.cloudM = fsMat(RAY + `uniform sampler3D tCloud3;uniform float uFrame;uniform sampler2D tHist;
     const float B=1250.,T=3050.;
     float dens(vec3 p,bool det){float h=(p.y-B)/(T-B);if(h<0.||h>1.)return 0.;float c=cloudCov(p.xz);if(c<.01)return 0.;
       float ty=mix(.55,1.,texture2D(tNoise,p.xz/17000.).b);float g=smoothstep(0.,.10,h)*smoothstep(ty,ty*.35,h);
       vec3 q=(p+vec3(uTime*9.,0.,uTime*4.))/2300.;float n=texture(tCloud3,q).r;float d=sat((n*g-(1.-c*.86))/max(c*.86,.05));if(d<=0.)return 0.;
       if(det){float e=texture(tCloud3,q*5.3+vec3(0.,-uTime*.008,0.)).g,e2=texture(tCloud3,q*17.).g;float m=mix(e*.7+e2*.3,1.-e,sat(h*3.)*.25);d=sat(d-m*.34*(1.-d*.8));}
       return d*mix(1.,1.5,uStorm);}
     float hg(float m,float g){return (1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.0796;}
     void main(){vec3 rd=normalize(ray(vUv)),ro=uCam;float sd=sceneDist(vUv,rd);
      float t0,t1;float a=(B-ro.y)/rd.y,b=(T-ro.y)/rd.y;if(ro.y<B){t0=a;t1=b;if(rd.y<=0.){t0=1.;t1=0.;}}else if(ro.y>T){t0=b;t1=a;if(rd.y>=0.){t0=1.;t1=0.;}}else{t0=0.;t1=rd.y>0.?b:a;}
      t1=min(min(t1,sd),34000.);vec4 o=vec4(0,0,0,1);float wd=0.,ws=0.;
      if(t1>t0){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.61803);float t=t0+(20.+t0*.0125)*j;
       float mu=dot(rd,uSun);float ph=mix(hg(mu,.72),hg(mu,-.22),.42)+hg(mu,.93)*.05;vec3 sc=sunCol()*mix(1.,.42,uStorm);
       for(int i=0;i<STEPS;i++){if(t>t1||o.a<.015)break;vec3 p=ro+rd*t;float st=(20.+t*.0125)*COARSE;float d=dens(p,true);
        if(d>.002){float od=0.,l=40.;vec3 q=p;for(int k=0;k<LSTEPS;k++){q+=uSun*l;od+=dens(q,k<2)*l;l*=1.75;}
         float h=(p.y-B)/(T-B);float be=exp(-od*.0072),be2=exp(-od*.0016)*.32;float pw=1.-exp(-d*3.2-.25);
         vec3 L=sc*(max(be,be2))*ph*9.*mix(pw,1.,sat(mu*.5+.5))+mix(mix(vec3(.20,.27,.40),vec3(.50,.62,.86),h),mix(vec3(.030,.036,.046),vec3(.115,.135,.165),h),uStorm)*.78;
         L+=vec3(.6,.75,1.2)*uFlash*3.*exp(-abs(h-.35)*2.);
         float sg=d*.0125,tr=exp(-sg*st);vec3 lc=applyFog(L,ro,rd,t);o.rgb+=o.a*(1.-tr)*lc;wd+=t*o.a*(1.-tr);ws+=o.a*(1.-tr);o.a*=tr;t+=st;}
        else t+=st*2.;}
      }
      float D=ws>.001?wd/ws:20000.;
      vec4 pp=uPPV*vec4(ro+rd*D,1.);vec2 pu=pp.xy/pp.w*.5+.5;
      if(uFrame>.5&&pp.w>0.&&all(greaterThan(pu,vec2(0)))&&all(lessThan(pu,vec2(1)))){vec4 hi=texture2D(tHist,pu);float k=.86;k*=1.-sat(length(hi-o)*.35);o=mix(o,hi,k);}
      gl_FragColor=o;}`, {...this.cam, uFrame: this.frame, tHist: {value: null}}); this.cloudM.defines = {STEPS: 100, LSTEPS: 5, COARSE: '1.'};
    this.compM = fsMat(RAY + `uniform sampler2D tScene,tClouds;uniform vec2 uCR;
     void main(){vec3 rd=normalize(ray(vUv));float d=sceneDist(vUv,rd);vec3 c;
      if(d>9e5){c=skyColor(rd);float mu=dot(rd,uSun);vec2 ci=rd.xz/max(rd.y,.04);float cr=texture2D(tNoise,ci*.055+uTime*.0002+vec2(ci.y*.03,0.)).r*texture2D(tNoise,ci*vec2(.21,.05)).r;c+=vec3(1.,.88,.74)*smoothstep(.24,.52,cr)*.42*smoothstep(.05,.3,rd.y)*(1.-uStorm)*(.6+pow(sat(mu),4.));
       c+=vec3(1.,.82,.58)*smoothstep(.99988,.99996,mu)*190.*(1.-uStorm);}
      else c=applyFog(texture2D(tScene,vUv).rgb,uCam,rd,d);
      // depth-aware upsample of the cloud buffer
      vec2 px=1./uCR;vec4 cl=vec4(0);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1),float(i>>1))-.5;vec2 u=vUv+o*px*1.1;float q=1./(.02+abs(min(sceneDist(u,rd),4e4)-min(d,4e4))/max(d*.2,60.));cl+=texture2D(tClouds,u)*q;w+=q;}
      cl/=w;c=c*cl.a+cl.rgb;gl_FragColor=vec4(min(c,vec3(220.)),1.);}`, {...this.cam, tScene: {value: null}, tClouds: {value: null}, uCR: {value: new THREE.Vector2()}});
    this.down = fsMat(`uniform sampler2D t;uniform vec2 px;uniform float uFirst;vec3 s(float x,float y){vec3 c=min(texture2D(t,vUv+vec2(x,y)*px).rgb,vec3(60.));if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-1.25)/max(l,1e-3);}return c;}
     void main(){vec3 c=s(0.,0.)*.125+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125;gl_FragColor=vec4(c,1.);}`, {t: {value: null}, px: {value: new THREE.Vector2()}, uFirst: {value: 0}});
    this.up = fsMat(`uniform sampler2D t;uniform vec2 px;vec3 s(float x,float y){return texture2D(t,vUv+vec2(x,y)*px).rgb;}void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.*.92,1.);}`, {t: {value: null}, px: {value: new THREE.Vector2()}}, {blending: THREE.AdditiveBlending, transparent: true});
    this.fx = {uSunS: {value: new THREE.Vector3()}, uBoost: {value: 0}, uHurt: {value: 0}, uExp: {value: 1}, uRain: {value: 0}, uFade: {value: 0}, uAsp: {value: 1}, uSat: {value: 1}, uVel: {value: new THREE.Vector2(.5, .5)}};
    this.fin = fsMat(`uniform sampler2D tScene,tB,tG,tDepth;uniform vec3 uSunS;uniform float uBoost,uHurt,uExp,uRain,uFade,uAsp,uSat;uniform vec2 uVel;
     vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
     void main(){vec2 uv=vUv,c=uv-.5;
      // canopy rain: refracting droplets that streak with airspeed
      if(uRain>.01){for(int L=0;L<2;L++){float s=L==0?17.:31.;vec2 p=c*vec2(uAsp,1.)*s;float r=length(p)+.001;vec2 dir=p/r;p-=dir*uTime*(L==0?3.2:6.)*.6;vec2 g=floor(p),f=fract(p)-.5;float h=hash12(g+float(L)*9.);vec2 o=(vec2(hash12(g+3.),hash12(g+7.))-.5)*.6;vec2 q=f-o;q=vec2(dot(q,dir)*.45,dot(q,vec2(-dir.y,dir.x)));float m=smoothstep(.13,.0,length(q))*step(.72,h)*uRain*smoothstep(.12,.55,length(c));uv+=q*m*.10;}}
      c=uv-.5;vec2 vd=uv-uVel;float am=uBoost*dot(vd,vd);vec3 col=vec3(0);float jit=hash12(gl_FragCoord.xy+uTime);
      float ca=.0011*dot(c,c)*4.+uHurt*.006;
      if(am>.0008){for(int i=0;i<8;i++){float k=(float(i)+jit)/8.;col+=texture2D(tScene,uv-vd*k*am*.22).rgb;}col/=8.;}
      else col=vec3(texture2D(tScene,uv+c*ca).r,texture2D(tScene,uv).g,texture2D(tScene,uv-c*ca).b);
      col+=texture2D(tB,uv).rgb*.085;
      if(uSunS.z>0.){vec2 sd=(uSunS.xy-uv);vec3 g=vec3(0);for(int i=0;i<RAYS;i++){float k=(float(i)+jit)/float(RAYS);g+=texture2D(tG,uv+sd*k*.9).rgb*(1.-k);}
       float vis=0.;for(int i=0;i<8;i++){float a=float(i)*.785;vis+=step(.999999,texture2D(tDepth,uSunS.xy+vec2(cos(a),sin(a))*.006*vec2(1./uAsp,1.)).r);}vis/=8.;vis*=smoothstep(.5,3.,texture2D(tG,uSunS.xy).g);
       float ed=smoothstep(1.1,.35,length(uSunS.xy-.5))*uSunS.z*(1.-uStorm);col+=g/float(RAYS)*.16*ed;
       vec2 ax=(uv-.5)*vec2(uAsp,1.),sa=(uSunS.xy-.5)*vec2(uAsp,1.);vec3 fl=vec3(0);
       for(int i=0;i<6;i++){float k=-.35-float(i)*.32,r=.035+.045*fract(float(i)*.37);float d=length(ax-sa*k);fl+=mix(vec3(1.,.5,.2),vec3(.3,.8,.7),fract(float(i)*.41))*smoothstep(r,r*.82,d)*(.35+.65*smoothstep(r*.4,r,d))*.035;}
       float st=abs(ax.y-sa.y);fl+=vec3(.4,.6,1.)*exp(-st*130.)*exp(-abs(ax.x-sa.x)*2.6)*.16;col+=fl*vis*ed;}
      col*=uExp;col=aces(col*1.12);float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,uSat*mix(1.10,.86,uStorm));
      col=mix(col*vec3(.965,.99,1.045),col*vec3(1.03,1.005,.955),smoothstep(.1,.75,l));
      float v=1.-dot(c*vec2(.95,1.),c)*.85;col*=v;col=mix(col,vec3(.62,.03,.01)*(l+.12),uHurt*smoothstep(.12,.6,dot(c,c)*1.9));
      col+=(hash12(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.011;col=mix(col,vec3(0),uFade);
      gl_FragColor=vec4(pow(max(col,0.),vec3(1./2.2)),1.);}`, {tScene: {value: null}, tB: {value: null}, tG: {value: null}, ...this.fx}); this.fin.defines = {RAYS: 14};
  }
  quality(t) { this.cs = t.cloud; this.msaa = t.msaa; Object.assign(this.cloudM.defines, {STEPS: t.steps, LSTEPS: t.light, COARSE: (100 / t.steps).toFixed(3)}); this.fin.defines.RAYS = t.rays; this.cloudM.needsUpdate = this.fin.needsUpdate = true; this.w = 0; }
  size(w, h) {
    w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    for (const t of this.all || []) t.dispose();
    this.main = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, samples: this.msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
    this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.comp = new THREE.WebGLRenderTarget(w, h, HF);
    const cw = Math.max(4, w * this.cs | 0), ch = Math.max(4, h * this.cs | 0); this.c = [new THREE.WebGLRenderTarget(cw, ch, HF), new THREE.WebGLRenderTarget(cw, ch, HF)];
    this.b = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.b.push(new THREE.WebGLRenderTarget(a, b, HF)); }
    this.all = [this.main, this.comp, ...this.c, ...this.b]; this.frame.value = 0; U.uRes.value.set(w, h); U.tDepth.value = this.main.depthTexture; this.compM.uniforms.uCR.value.set(cw, ch);
  }
  render(scene, cam, dt) {
    const r = this.r, C = this.cam; cam.updateMatrixWorld();
    C.uPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); C.uIPV.value.copy(C.uPV.value).invert(); U.uNF.value.set(cam.near, cam.far); U.uCam.value.copy(cam.position);
    cam.layers.set(0); r.shadowMap.autoUpdate = true; r.autoClear = true; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    this.c.reverse(); this.cloudM.uniforms.tHist.value = this.c[1].texture; blit(r, this.cloudM, this.c[0]);
    this.compM.uniforms.tScene.value = this.main.texture; this.compM.uniforms.tClouds.value = this.c[0].texture; blit(r, this.compM, this.comp);
    cam.layers.set(1); r.shadowMap.autoUpdate = false; r.autoClear = false; r.setRenderTarget(this.comp); r.render(scene, cam); r.autoClear = true;
    let src = this.comp; this.b.forEach((t, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; blit(r, this.down, t); src = t; });
    r.autoClear = false; for (let i = 5; i > 0; i--) { const u = this.up.uniforms, t = this.b[i]; u.t.value = t.texture; u.px.value.set(1 / t.width, 1 / t.height); blit(r, this.up, this.b[i - 1]); } r.autoClear = true;
    const s = new THREE.Vector3().copy(SUN).multiplyScalar(5000).add(cam.position).project(cam), f = this.fx; const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    f.uSunS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, fwd.dot(SUN) > 0.1 ? 1 : 0); f.uAsp.value = this.w / this.h;
    const u = this.fin.uniforms; u.tScene.value = this.comp.texture; u.tB.value = this.b[0].texture; u.tG.value = this.b[2].texture; blit(r, this.fin, null);
    C.uPPV.value.copy(C.uPV.value); this.frame.value++;
  }
}
