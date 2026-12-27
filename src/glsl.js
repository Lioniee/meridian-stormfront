// Shared uniforms + GLSL used by every world shader so sky, fog, water, terrain and clouds agree.
import * as THREE from 'three';
export const SUN = new THREE.Vector3(-0.72, 0.36, -0.6).normalize();
export const WORLD = 28672; // terrain extent in metres
export const U = {
  uSun: {value: SUN}, uTime: {value: 0}, uStorm: {value: 0}, uFlash: {value: 0}, uCam: {value: new THREE.Vector3()},
  tNoise: {value: null}, tHeight: {value: null}, tSurf: {value: null}, tCloud3: {value: null},
  uTC: {value: 190}, tDepth: {value: null}, uRes: {value: new THREE.Vector2(1, 1)}, uNF: {value: new THREE.Vector2(2, 60000)},
};
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D; precision highp sampler2D;
uniform vec3 uSun,uCam; uniform float uTime,uStorm,uFlash; uniform sampler2D tNoise,tHeight;
vec4 hgt4(vec2 u){vec4 t=texture2D(tHeight,u);return vec4(t.r+t.a,t.gb,1.);}float hgt(vec2 u){vec4 t=texture2D(tHeight,u);return t.r+t.a;}
#define WORLD ${WORLD.toFixed(1)}
float sat(float x){return clamp(x,0.,1.);}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 sunCol(){return mix(vec3(5.6,4.15,2.75),vec3(.95,.95,1.02),uStorm);}
vec3 skyColor(vec3 d){
  float h=max(d.y,0.),mu=dot(d,uSun),s=pow(sat(mu*.5+.5),3.);
  vec3 zen=mix(vec3(.055,.15,.37),vec3(.10,.20,.40),s);
  vec3 hor=mix(vec3(.38,.52,.74),vec3(1.12,.86,.60),s);
  vec3 c=mix(hor,zen,1.-exp(-h*4.2));
  c+=vec3(1.5,.92,.48)*(pow(sat(mu),16.)*.26*exp(-h*1.2)+pow(sat(mu),60.)*.42);
  vec3 st=mix(vec3(.17,.20,.235),vec3(.045,.06,.085),1.-exp(-h*3.));
  st+=vec3(.42,.30,.18)*pow(sat(mu),5.)*exp(-h*7.)*.8;
  return mix(c,st,uStorm)+vec3(.45,.55,.8)*uFlash*.35;
}
float cloudCov(vec2 p){
  vec2 w=vec2(uTime*7.,uTime*3.);
  float a=texture2D(tNoise,(p+w)/31000.+.13).r,b=texture2D(tNoise,(p+w)/9700.+.41).r;
  float n=a*.62+b*.38;
  return smoothstep(mix(.50,.24,uStorm),mix(.68,.52,uStorm),n);
}
float cloudShadow(vec3 p){vec2 q=p.xz+uSun.xz/uSun.y*max(0.,1900.-p.y);return 1.-cloudCov(q)*mix(.72,.5,uStorm)*step(p.y,2600.);}
// Aerial perspective: height-integrated haze, wavelength dependent
vec3 applyFog(vec3 col,vec3 ro,vec3 rd,float d){
  float k=1./1500.,a=max(rd.y,-1.)*k;float od=exp(-max(ro.y,0.)*k)*(abs(a*d)>1e-3?(1.-exp(-a*d))/a:d);
  od=min(od,2e5);
  vec3 T=exp(-od*mix(vec3(2.6,3.9,6.2)*1e-5,vec3(8.5,9.,9.5)*1e-5,uStorm));
  vec3 fd=normalize(vec3(rd.x,max(rd.y,.015),rd.z));
  return col*T+skyColor(fd)*(1.-T);
}`;
export const NOISE = /* glsl */`
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 noised(vec2 x){vec2 p=floor(x),w=fract(x);vec2 u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.);
 float a=h21(p),b=h21(p+vec2(1,0)),c=h21(p+vec2(0,1)),d=h21(p+vec2(1,1));float k0=a,k1=b-a,k2=c-a,k4=a-b-c+d;
 return vec3(k0+k1*u.x+k2*u.y+k4*u.x*u.y,du*vec2(k1+k4*u.y,k2+k4*u.x));}
float fbm(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){s+=a*noised(p).x;p=m*p;a*=.5;}return s;}`;
export const FSV = `out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`.replace('out', 'varying');
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
quad.frustumCulled = false;
const qcam = new THREE.Camera();
export function blit(r, mat, rt) { quad.material = mat; r.setRenderTarget(rt); r.render(quad, qcam); }
export const fsMat = (frag, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({vertexShader: FSV, fragmentShader: COMMON + 'varying vec2 vUv;\n' + frag, uniforms: {...U, ...uniforms}, depthTest: false, depthWrite: false, ...extra});
