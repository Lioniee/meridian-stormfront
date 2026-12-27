import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {U, COMMON} from './glsl.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Loft superellipse sections [z,halfW,top,bottom,y,exponent] with Catmull-Rom interpolation. */
export function loft(S, seg = 40, sub = 6, x = 0) {
  const R = []; for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < sub; k++) { const g = (j) => S[Math.min(S.length - 1, Math.max(0, j))]; R.push(S[0].map((_, c) => c === 0 ? S[i][0] + (S[i + 1][0] - S[i][0]) * k / sub : cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], k / sub))); } R.push(S[S.length - 1]);
  const p = [], ix = []; for (const [z, w, t, b, y, e] of R) for (let j = 0; j < seg; j++) { const a = j / seg * 6.28319, c = Math.cos(a), s = Math.sin(a), q = 2 / e; p.push(x + Math.max(w, 0.004) * Math.sign(c) * Math.abs(c) ** q, y + Math.max(s > 0 ? t : b, 0.004) * Math.sign(s) * Math.abs(s) ** q, z); }
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; ix.push(a, a + seg, b, b, a + seg, b + seg); }
  for (const [o, f] of [[0, 1], [(R.length - 1) * seg, 0]]) { const c = p.length / 3; const r = R[f ? 0 : R.length - 1]; p.push(x, r[4], r[0]); for (let j = 0; j < seg; j++) { const a = o + j, b = o + (j + 1) % seg; f ? ix.push(c, a, b) : ix.push(c, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Airfoil surface from four corner points. up = thickness direction. */
export function wing(rL, rT, tL, tT, t0, t1, up = V(0, 1, 0), n = 12) {
  const pf = []; for (let i = 0; i <= n; i++) { const x = 0.5 - 0.5 * Math.cos(i / n * Math.PI); pf.push([x, 1.8 * (0.2969 * Math.sqrt(x) * 0.8 - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.0036 * x ** 4 + 0.05 * x * (1 - x))]); }
  const loop = [...pf.map(([x, y]) => [x, y]), ...pf.slice(1, -1).reverse().map(([x, y]) => [x, -y * 0.75])], m = loop.length, sp = 8, p = [], ix = [];
  for (let s = 0; s <= sp; s++) { const k = s / sp, L = rL.clone().lerp(tL, k), T = rT.clone().lerp(tT, k), th = (t0 + (t1 - t0) * k); for (const [x, y] of loop) { const q = L.clone().lerp(T, x).addScaledVector(up, y * th * 5); p.push(q.x, q.y, q.z); } }
  for (let s = 0; s < sp; s++) for (let j = 0; j < m; j++) { const a = s * m + j, b = s * m + (j + 1) % m; ix.push(a, a + m, b, b, a + m, b + m); }
  const e = sp * m; for (let j = 1; j < m - 1; j++) ix.push(e, e + j + 1, e + j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  // guarantee outward winding regardless of side
  const N = g.attributes.normal, c = g.attributes.position; let d = 0; const mid = rL.clone().add(tT).multiplyScalar(0.5); for (let i = 0; i < c.count; i++) d += (V().fromBufferAttribute(c, i).sub(mid)).dot(V().fromBufferAttribute(N, i)); if (d < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); } return g;
}
export const mirror = (g) => { const m = g.clone().scale(-1, 1, 1), I = m.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } m.computeVertexNormals(); return m; };
const strip = (g) => { const o = g.index ? g : mergeVertices(g); const r = new THREE.BufferGeometry(); r.setAttribute('position', o.attributes.position); r.setAttribute('normal', o.attributes.normal); r.setIndex(o.index); return r; };
export const merge = (l) => mergeGeometries(l.map(strip));
/** Standard PBR + object-space procedural panel lines, rivets, wear and camouflage. */
export function hullMat({a = '#7d8791', b = '#616b75', c = '#8e979f', cell = 1.3, line = 0.012, camo = 0.16, rough = 0.42, metal = 0.35, wear = 0.5, lights = 0, bolt = 1}) {
  const m = new THREE.MeshStandardMaterial({roughness: rough, metalness: metal, side: THREE.DoubleSide}), q = (h) => { const k = new THREE.Color(h); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  m.onBeforeCompile = (s) => {
    s.uniforms.tNoise = U.tNoise; s.uniforms.uTime = U.uTime; m.userData.s = s;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
     varying vec3 vO,vON;uniform sampler2D tNoise;uniform float uTime;float pH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
     vec4 panel(vec2 p){float C=${cell.toFixed(3)};float row=floor(p.y/C);p.x+=pH(vec2(row,3.))*C*2.;float W=C*mix(1.1,2.6,pH(vec2(row,7.)));float col=floor(p.x/W);vec2 f=vec2(p.x-col*W,p.y-row*C);vec2 e=min(f,vec2(W,C)-f);float d=min(e.x,e.y);float aa=max(fwidth(d),1e-4);
      float l=smoothstep(${line.toFixed(4)}+aa,${line.toFixed(4)},d)*min(1.,${(line * 3).toFixed(4)}/aa);vec2 r=vec2(mod(e.x<e.y?p.y:p.x,C*.075)-C*.0375,d-C*.045);float rv=smoothstep(C*.011,C*.006,length(r))*${bolt.toFixed(1)}*smoothstep(C*.02,C*.005,aa);return vec4(l,pH(vec2(col,row)),rv,0.);}
     vec4 gP;vec3 gN1;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
     vec3 an=abs(vON);vec2 pu=an.y>max(an.x,an.z)?vO.xz:(an.x>an.z?vO.yz:vO.xy);gP=panel(pu);vec3 bw=pow(an,vec3(3.));bw/=bw.x+bw.y+bw.z;float S=${(1 / (cell * 9)).toFixed(5)};
     gN1=texture2D(tNoise,vO.zy*S).rgb*bw.x+texture2D(tNoise,vO.xz*S).rgb*bw.y+texture2D(tNoise,vO.xy*S).rgb*bw.z;vec3 n2=texture2D(tNoise,pu*S*vec2(1.,7.)).rgb;
     float cm=smoothstep(.5-.04,.5+.04,texture2D(tNoise,vO.xz*S*${camo.toFixed(3)}+.2).r+(vO.y)*S*.3);
     vec3 base=mix(${q(a)},${q(b)},cm);base=mix(base,${q(c)},smoothstep(.2,-.7,vON.y)*.8);
     base*=.90+.18*gP.y;base*=mix(1.,.62+.7*n2.r,${wear.toFixed(2)});base*=1.-gP.x*.62-gP.z*.35;diffuseColor.rgb*=base;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(gN1.b-.5)*.35+(gP.y-.5)*.16+gP.x*.3,.12,1.);`)
      .replace('#include <emissivemap_fragment>', lights ? `#include <emissivemap_fragment>
     {vec2 w=an.x>an.z?vO.zy:vO.xy;vec2 g=w/vec2(${lights.toFixed(2)},${(lights * 1.3).toFixed(2)});vec2 f=abs(fract(g)-.5);float on=step(.90,pH(floor(g)+3.))*step(an.y,.5);totalEmissiveRadiance+=vec3(1.,.72,.38)*on*step(f.x,.17)*step(f.y,.13)*2.2;}` : '#include <emissivemap_fragment>');
  };
  m.customProgramCacheKey = () => [a, b, c, cell, line, camo, wear, lights, bolt].join(); return m;
}
export const fxLayer = (o) => { o.traverse((c) => c.layers.set(1)); return o; };
const DEPTH = `uniform sampler2D tDepth;uniform vec2 uRes,uNF;float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}float soft(float r){float s=lin(texture2D(tDepth,gl_FragCoord.xy/uRes).r),f=lin(gl_FragCoord.z);return clamp((s-f)/r,0.,1.);}`;
export {DEPTH};
export function plume(len, r) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 24, 24, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), p = {value: 0};
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...U, uP: p}, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uP,uTime;varying float vZ;varying vec3 vN,vE;varying mat4 vM;void main(){vM=modelViewMatrix;vZ=position.z;float w=${r.toFixed(3)}*mix(.92,.16,pow(vZ,1.25))*(1.+.10*sin(vZ*26.));vec3 q=vec3(position.xy*w,vZ*${len.toFixed(2)}*(.25+.75*uP)*(1.+.06*sin(uTime*71.)));vec4 e=modelViewMatrix*vec4(q,1.);vE=e.xyz;vN=normalMatrix*vec3(position.xy,0.);gl_Position=projectionMatrix*e;}`,
    fragmentShader: COMMON + DEPTH + `uniform float uP;varying float vZ;varying vec3 vN,vE;varying mat4 vM;void main(){vec3 ax=normalize(mat3(vM)*vec3(0.,0.,1.));float al=abs(dot(ax,normalize(vE)));float f=mix(pow(abs(dot(normalize(vN),normalize(vE))),1.6),.62,smoothstep(.75,1.,al));float d=pow(sat(sin(vZ*38.-1.2)),3.)*exp(-vZ*3.);vec3 c=mix(vec3(1.5,1.9,5.),vec3(6.,1.7,.55),smoothstep(.0,.6,vZ));c=c*(exp(-vZ*3.4)*.55+d*1.7)+vec3(8.,6.,5.)*exp(-vZ*16.);gl_FragColor=vec4(c*f*uP*soft(.4),1.);}`}));
  m.userData.p = p; m.layers.set(1); m.frustumCulled = false; return m;
}
let gT; const glowTex = () => { if (gT) return gT; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, '#6b6b6b'); g.addColorStop(.45, '#8a8a8a'); g.addColorStop(.72, '#fff'); g.addColorStop(.86, '#777'); g.addColorStop(1, '#0a0a0a'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); x.stroke(); } gT = new THREE.CanvasTexture(c); return gT; };
const mats = {};
const M = (k, f) => mats[k] || (mats[k] = f());
const dark = () => M('dark', () => new THREE.MeshStandardMaterial({color: 0x0a0b0d, roughness: 0.8, metalness: 0.2, side: THREE.DoubleSide}));
const steel = () => M('steel', () => hullMat({a: '#4b4640', b: '#39352f', c: '#4b4640', cell: 0.32, line: 0.012, rough: 0.34, metal: 0.92, wear: 0.9, bolt: 0}));
const white = () => M('white', () => new THREE.MeshStandardMaterial({color: 0xc9cdd0, roughness: 0.35, metalness: 0.1}));
export function missileGeo(L = 3, r = 0.09) {
  const b = loft([[-L / 2, 0.01, 0.01, 0.01, 0, 2], [-L / 2 + 0.2, r * 0.75, r * 0.75, r * 0.75, 0, 2], [-L / 2 + 0.5, r, r, r, 0, 2], [L / 2, r, r, r, 0, 2]], 12, 2), f = [];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; for (const [z, s, c] of [[L * 0.36, 0.3, 0.34], [-L * 0.16, 0.2, 0.3]]) f.push(new THREE.BoxGeometry(s, 0.012, c).translate(r + s / 2, 0, z).rotateZ(a)); }
  return merge([b, ...f]);
}
/** Fighter. type 'A' = twin-tail hero, 'B' = canard-delta interceptor. */
export function buildFighter(type = 'A', hero = false) {
  const G = new THREE.Group(), A = type === 'A', seg = hero ? 56 : 28, sub = hero ? 8 : 4;
  const skin = A ? M('skinA' , () => hullMat({a: '#75828e', b: '#53606d', c: '#93a0aa', cell: 1.12, line: 0.0075, camo: 0.33, rough: 0.40, metal: 0.42, wear: 0.42})) : M('skinB', () => hullMat({a: '#34302f', b: '#4c332c', c: '#3b3a3c', cell: 1.2, line: 0.008, camo: 0.4, rough: 0.44, metal: 0.4, wear: 0.55}));
  const add = (g, m = skin, p = G) => { const o = new THREE.Mesh(g, m); o.castShadow = hero; o.receiveShadow = hero; p.add(o); return o; };
  const P = [];
  P.push(loft([[-9.9, .02, .02, .02, -.16, 2], [-9.2, .22, .19, .18, -.14, 2], [-8, .5, .43, .36, -.1, 2.05], [-6.4, .82, .68, .5, -.03, 2.1], [-4.6, 1.06, .86, .62, 0, 2.2], [-2.4, 1.3, .92, .72, .02, 2.5], [0, 1.62, .9, .78, .03, 2.9], [3, 1.78, .8, .76, .05, 3.2], [5.8, 1.72, .62, .66, .06, 3.2], [8, 1.42, .34, .44, .06, 3], [9.3, .95, .1, .16, .06, 2.6]], seg, sub));
  const intake = loft([[-3.5, .60, .62, .60, -.12, 5], [-2.4, .68, .70, .68, -.08, 5], [0, .74, .74, .74, -.02, 4], [3, .80, .74, .74, 0, 3], [6, .82, .78, .78, .02, 2.2], [8.5, .74, .74, .74, .04, 2]], seg * 0.7 | 0, sub, 1.62);
  { const p = intake.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < -2) { const k = (-2 - z) / 1.5; p.setZ(i, z + k * (p.getY(i) < 0 ? 0.95 : -0.1) * Math.abs(p.getY(i)) - k * (p.getX(i) - 1.62) * -0.5); } if (z > 3) p.setX(i, p.getX(i) - 0.62 * Math.min(1, (z - 3) / 4)); } intake.computeVertexNormals(); }
  P.push(intake, mirror(intake));
  const inn = loft([[-3.44, .53, .54, .52, -.12, 5], [-3.1, .53, .54, .52, -.12, 5]], 24, 1, 1.62); { const p = inn.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getY(i) < 0 ? 0.62 : -0.07) * Math.abs(p.getY(i)) + (p.getX(i) - 1.62) * 0.5 - 0.07); } add(merge([inn, mirror(inn)]), dark());
  const pair = (g) => P.push(g, mirror(g));
  pair(wing(V(.75, .12, -6.1), V(.75, .12, 1.5), V(2.45, .1, -1.2), V(2.45, .1, 1.5), .07, .05)); // LERX / chine
  const surf = {};
  if (A) {
    pair(wing(V(2.1, .08, -1.7), V(2.1, .08, 4.35), V(7.05, -.06, 3.0), V(7.05, -.06, 4.2), .2, .045));
    pair(wing(V(7.02, -.06, 2.95), V(7.02, -.06, 4.3), V(7.5, -.05, 3.75), V(7.5, -.05, 4.25), .025, .008));
    for (const s of [1, -1]) {
      const mk = (g, piv, name) => { g.translate(-piv.x, -piv.y, -piv.z); const o = new THREE.Group(); if (s < 0) g = mirror(g); o.position.set(piv.x * s, piv.y, piv.z); add(g, skin, o); G.add(o); surf[name + (s > 0 ? 'R' : 'L')] = o; };
      mk(wing(V(2.15, .07, 4.4), V(2.15, .07, 5.55), V(6.9, -.06, 4.25), V(6.9, -.06, 4.75), .022, .012), V(2.15, .06, 4.45), 'flap');
      mk(wing(V(1.75, .05, 6.7), V(1.75, .05, 9.6), V(4.75, .02, 9.1), V(4.75, .02, 10.35), .045, .014), V(1.8, .05, 8.2), 'stab');
      const up = V(Math.cos(.47), Math.sin(-.47) * -1 * -1, 0); // tail thickness axis
      P.push((() => { const g = wing(V(1.55, .5, 4.3), V(1.55, .5, 7.3), V(2.98, 3.3, 7.05), V(2.98, 3.3, 8.05), .045, .014, up); return s < 0 ? mirror(g) : g; })());
      mk(wing(V(1.6, .6, 7.35), V(1.6, .6, 8.35), V(2.95, 3.22, 8.1), V(2.95, 3.22, 8.65), .02, .01, up), V(1.6, .6, 7.35), 'rud');
    }
  } else {
    pair(wing(V(1.7, .02, -1.4), V(1.7, .02, 7.6), V(6.3, -.12, 5.9), V(6.3, -.12, 7.5), .11, .02));
    pair(wing(V(1.1, .3, -4.9), V(1.1, .3, -3.2), V(3.4, .5, -2.9), V(3.4, .5, -2.2), .03, .01));
    P.push(wing(V(0, .7, 2.6), V(0, .7, 8.4), V(0, 4, 7.4), V(0, 4, 9.1), .07, .016, V(1, 0, 0)));
    pair(wing(V(1.35, -.4, 5.4), V(1.35, -.4, 8), V(2.2, -1.5, 6.8), V(2.2, -1.5, 8.1), .03, .01, V(1, .6, 0)));
  }
  add(merge(P));
  // canopy, frame, cockpit, pilot
  const can = loft([[-6.75, .05, .03, .05, .52, 2], [-6.2, .34, .36, .2, .5, 2], [-5.3, .52, .66, .2, .56, 2], [-4.3, .54, .72, .2, .64, 2], [-3.2, .46, .54, .2, .72, 2], [-2.1, .2, .16, .2, .84, 2]], 36, 7);
  const glass = M('glass' + type, () => new THREE.MeshPhysicalMaterial({color: A ? 0x5a4218 : 0x2a1408, metalness: 0.55, roughness: 0.055, transparent: true, opacity: 0.74, envMapIntensity: 1.6}));
  add(can, glass).renderOrder = 5;
  if (hero) {
    add(merge([new THREE.BoxGeometry(.62, .5, 2.6).translate(0, .52, -4.6), new THREE.BoxGeometry(.4, .7, .16).rotateX(-.3).translate(0, .85, -3.6), new THREE.BoxGeometry(.5, .16, .3).translate(0, .82, -5.7)]), dark());
    add(new THREE.SphereGeometry(.155, 20, 14).translate(0, 1.07, -4.15), white()); add(new THREE.SphereGeometry(.135, 20, 14).scale(1, .7, 1).translate(0, 1.06, -4.21), M('visor', () => new THREE.MeshStandardMaterial({color: 0x111111, roughness: .08, metalness: .9})));
    add(new THREE.CapsuleGeometry(.2, .3, 4, 10).translate(0, .75, -4.1), M('suit', () => new THREE.MeshStandardMaterial({color: 0x3a3f2c, roughness: .9})));
    const hoop = new THREE.TorusGeometry(.545, .022, 6, 30, Math.PI).scale(1, 1.25, 1).translate(0, .6, -5.15); add(hoop, dark());
  }
  // nozzles with overlapping petals
  const nz = [], X = A ? [1, -1] : [1, -1];
  for (const s of X) { const x = s * 1.0; for (let i = 0; i < 16; i++) { const g = new THREE.BoxGeometry(.31, .035, 1.35); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const q = (p.getZ(k) + .675) / 1.35; p.setX(k, p.getX(k) * (1 - q * .28)); p.setY(k, p.getY(k) + .74 - q * .19 + (i % 2) * .018); } g.computeVertexNormals(); nz.push(g.rotateZ(i / 16 * 6.283).translate(x, .04, 9.05)); } }
  add(merge(nz), steel());
  const glow = M('noz', () => new THREE.MeshBasicMaterial({color: new THREE.Color(9, 2.6, .7)})); G.userData.glow = new THREE.MeshBasicMaterial({color: 0x000000, map: glowTex()}); void glow;
  for (const s of X) { add(new THREE.CircleGeometry(.66, 24).translate(s * 1.0, .04, 9.0), G.userData.glow); }
  G.userData.plumes = X.map((s) => { const p = plume(hero ? 8.5 : 9, .55); p.position.set(s * 1.0, .04, 9.35); G.add(p); return p; });
  // stores
  if (hero || !A) { const mg = missileGeo(3.1, .095), wm = M('msl', () => new THREE.MeshStandardMaterial({color: 0xb9bec2, roughness: .38, metalness: .25})); G.userData.stores = []; const yy = A ? -.55 : -.6; for (const [x, z] of [[3.3, 2.1], [4.7, 2.7]]) for (const s of [1, -1]) { add(new THREE.BoxGeometry(.09, .4, 1.5).translate(x * s, yy + .3, z + .3), skin); const m = add(mg, wm); m.position.set(x * s, yy, z); m.rotation.z = .785; G.userData.stores.push(m); } }
  // formation + nav lights
  const nav = (c, x, y, z) => { const m = add(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(...c)})); m.position.set(x, y, z); return m; };
  if (A) { nav([9, .3, .2], -7.3, -.04, 3.9); nav([.3, 8, 1], 7.3, -.04, 3.9); }
  G.userData.surf = surf; return G;
}
const box = (w, h, d, x, y, z, tx = 1, tz = 1) => { const g = new THREE.BoxGeometry(w, h, d); if (tx !== 1 || tz !== 1) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tx); p.setZ(i, p.getZ(i) * tz); } const q = g.toNonIndexed(); q.computeVertexNormals(); return q.translate(x, y, z); } return g.translate(x, y, z); };
const cyl = (r0, r1, h, x, y, z, s = 16) => new THREE.CylinderGeometry(r1, r0, h, s).translate(x, y, z);
const nm = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; const r = new THREE.BufferGeometry(); r.setAttribute('position', q.attributes.position); r.setAttribute('normal', q.attributes.normal); return r; }));
function hullShape(L, W, H, bow, flare) { // ship hull, bow at -Z
  const S = 40, K = 10, p = [], ix = []; for (let i = 0; i <= S; i++) { const u = i / S, z = (u - .5) * L, bw = Math.pow(Math.min(1, u / bow), .62), st = 1 - .18 * Math.max(0, (u - .85) / .15); for (let k = 0; k <= K; k++) { const v = k / K, y = -6 + v * (H + 6), f = Math.pow(v, .45) * (1 - flare * (1 - v)); const w = W / 2 * bw * st * f * (u < bow ? .55 + .45 * v ** (1.4 - u / bow) : 1); p.push(w, y, z - (1 - bw) * v * L * .02); } }
  const W1 = K + 1; for (let i = 0; i < S; i++) for (let k = 0; k < K; k++) { const a = i * W1 + k; ix.push(a, a + 1, a + W1, a + 1, a + W1 + 1, a + W1); }
  const n = p.length / 3; for (let i = 0; i < n; i++) p.push(-p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); const e = ix.length; for (let i = 0; i < e; i += 3) ix.push(ix[i] + n, ix[i + 2] + n, ix[i + 1] + n);
  for (let i = 0; i < S; i++) { const a = i * W1 + K, b = a + W1; ix.push(a, a + n, b, b, a + n, b + n); } for (let k = 0; k < K; k++) { const a = S * W1 + k; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
const wakeMat = () => M('wake', () => new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, vertexShader: `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: COMMON + `varying vec2 vU;varying vec3 vW;void main(){float x=abs(vU.x-.5)*2.,z=1.-vU.y;float w=.16+z*.75;float n=texture2D(tNoise,vW.xz/60.+vec2(0.,uTime*.02)).b,n2=texture2D(tNoise,vW.xz/19.).b;float ed=smoothstep(w,w-.12,x)*(.35+.65*smoothstep(w-.35,w-.05,x));float a=ed*smoothstep(.3,.75,n*.6+n2*.5+(1.-z)*.35)*pow(1.-z,1.3);gl_FragColor=vec4(sunCol()*.15+vec3(.25,.31,.38)*mix(1.,.4,uStorm),a*.85);}`}));
const wake = (w, l, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l, 1, 1).rotateX(-Math.PI / 2), wakeMat()); m.position.set(0, 1.6, z); m.renderOrder = 4; return m; };
export function turret(s = 1, barrels = 1, len = 8) { const g = new THREE.Group(), h = new THREE.Group(), m = M('gun', () => hullMat({a: '#59626a', b: '#4b545c', c: '#454c52', cell: 1.6, line: .03, rough: .55, metal: .4, wear: .5})); g.add(new THREE.Mesh(cyl(2.4 * s, 2.2 * s, 1.2 * s, 0, .6 * s, 0, 20), m)); h.add(new THREE.Mesh(box(3.6 * s, 2.3 * s, 4.6 * s, 0, 1.3 * s, .3 * s, .62, .6), m)); const b = []; for (let i = 0; i < barrels; i++) b.push(cyl(.2 * s, .16 * s, len * s, (i - (barrels - 1) / 2) * 1.1 * s, 0, 0, 10).rotateX(-Math.PI / 2).translate(0, 1.4 * s, -len * s / 2 - 1.2 * s)); h.add(new THREE.Mesh(nm(b), m)); h.position.y = 1.1 * s; g.add(h); g.userData.head = h; return g; }
export function buildDestroyer() {
  const G = new THREE.Group(), m = M('dd', () => hullMat({a: '#525a60', b: '#454c53', c: '#5a6267', cell: 5, line: .05, camo: .3, rough: .55, metal: .3, wear: .7, bolt: 0, lights: 2.2}));
  G.add(new THREE.Mesh(nm([hullShape(162, 20, 9, .38, .32), box(15, 9, 34, 0, 13.5, -18, .72, .8), box(12, 6, 20, 0, 20, -16, .7, .7), box(13, 7, 40, 0, 12.5, 28, .78, .92), box(8, 7, 12, 0, 18.5, 18, .7, .8), box(5, 16, 5, 0, 29, -12, .3, .3), box(16, .8, 1, 0, 33, -12), box(10, .6, .8, 0, 36, -12), cyl(.3, .15, 14, 0, 42, -12, 8), box(12, 1.4, 14, 0, 9.6, -46), box(12, 1, 12, 0, 16.3, 42), cyl(2, 2, 3, 0, 25, 18), new THREE.SphereGeometry(2.4, 20, 12).translate(0, 26, -22), box(.4, 1, 60, 8.6, 9.6, 30), box(.4, 1, 60, -8.6, 9.6, 30)]), m));
  const t = turret(1.35, 1, 8); t.position.set(0, 9, -56); const c = turret(.7, 2, 5); c.position.set(0, 16.8, 40); G.add(t, c); G.userData.turrets = [t, c]; G.add(wake(70, 420, 280)); return G;
}
export function buildCarrier() {
  const G = new THREE.Group(), m = M('cv', () => hullMat({a: '#6b757d', b: '#646e76', c: '#59626a', cell: 7, line: .06, camo: .3, rough: .6, metal: .25, wear: .7, bolt: 0, lights: 3}));
  const sh = new THREE.Shape(); [[-14, -165], [14, -165], [22, -120], [30, -60], [38, -30], [38, 95], [28, 120], [28, 163], [-20, 163], [-24, 140], [-39, 100], [-39, -35], [-26, -75], [-20, -120]].forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z));
  const deck = new THREE.ExtrudeGeometry(sh, {depth: 3, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, 17, 0);
  G.add(new THREE.Mesh(nm([hullShape(320, 42, 17, .3, .3), deck, box(56, 6, 210, 0, 14, 10, 1.15, 1.02), box(13, 14, 34, 29, 27, 30, .85, .9), box(11, 8, 22, 29, 38, 26, .8, .8), box(14, 3, 18, 29, 34.5, 25), box(4, 20, 4, 29, 51, 28, .4, .4), box(15, .8, 1, 29, 54, 28), box(9, 6, .8, 29, 47, 20), cyl(.3, .2, 14, 29, 67, 28, 8), new THREE.SphereGeometry(2.6, 16, 10).translate(29, 45, 36)]), m));
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const x = c.getContext('2d'); x.fillStyle = '#26292c'; x.fillRect(0, 0, 512, 2048); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() > .5 ? '90,92,94' : '8,8,9'},${Math.random() * .10})`; x.fillRect(Math.random() * 512, Math.random() * 2048, 2 + Math.random() * 6, 8 + Math.random() * 60); }
  x.strokeStyle = '#c9c7bd'; x.lineWidth = 4; const L = (a, b, d, e, dash = []) => { x.setLineDash(dash); x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); }; L(70, 420, 340, 2000); L(180, 330, 440, 1960); L(125, 380, 390, 1980, [34, 24]); L(250, 30, 250, 700, [40, 16]); L(330, 30, 340, 760, [40, 16]); x.strokeStyle = '#a03027'; L(60, 520, 90, 1900); for (let i = 0; i < 4; i++) { x.strokeStyle = '#0b0b0c'; L(200, 1450 + i * 80, 420, 1410 + i * 80); } x.setLineDash([]); x.fillStyle = '#c9c7bd'; x.font = 'bold 130px sans-serif'; x.save(); x.translate(300, 180); x.fillText('71', -60, 0); x.restore();
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; const dg = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).translate(0, 20.15, 0), uv = dg.attributes.uv, dp = dg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (dp.getX(i) + 40) / 80, 1 - (dp.getZ(i) + 165) / 330); G.add(new THREE.Mesh(dg, new THREE.MeshStandardMaterial({map: T, roughness: .85, metalness: .05})));
  const jet = buildFighter('A'); for (const q of jet.userData.plumes) jet.remove(q); jet.traverse((o) => { o.userData = {}; }); const ps = [[24, -20, 2.2], [24, -2, 2.2], [24, 75, 2.3], [24, 92, 2.3], [-28, 88, -.6], [-28, 68, -.6], [17, 140, 2.8]]; for (const [px, pz, r] of ps) { const j = jet.clone(); j.position.set(px, 22.2, pz); j.rotation.y = r; G.add(j); }
  G.add(wake(120, 620, 430)); return G;
}
export function buildSAM() { const G = new THREE.Group(), m = M('sam', () => hullMat({a: '#5b5a45', b: '#434534', c: '#4c4c3d', cell: 1.8, line: .03, camo: .5, rough: .7, metal: .2, wear: .8})); G.add(new THREE.Mesh(nm([box(5, 2.2, 13, 0, 2, 0, .9, .95), box(4.6, 2.6, 3, 0, 3.6, -5.4, .8, .7), ...[-4.5, -1.6, 1.6, 4.5].flatMap((z) => [2.3, -2.3].map((x) => cyl(1.05, 1.05, .9, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(x, 1.05, z))), new THREE.CylinderGeometry(16, 19, 3, 6).translate(0, -1, 0)]), m)); const h = new THREE.Group(), t = []; for (const x of [-1.2, 1.2]) for (const y of [0, 2]) t.push(cyl(.85, .85, 9.5, x, 0, 0, 14).rotateX(-Math.PI / 2).translate(0, y, -1)); h.add(new THREE.Mesh(nm(t), m)); h.position.set(0, 4.4, 3); h.children[0].rotation.x = .75; G.add(h); G.userData.head = h; G.scale.setScalar(1.7); return G; }
export function buildRadar() { const G = new THREE.Group(), m = M('rad', () => hullMat({a: '#8b9196', b: '#7c8389', c: '#6a7177', cell: 4, line: .05, rough: .6, metal: .2, wear: .8, bolt: 0, lights: 3})); G.add(new THREE.Mesh(nm([box(38, 14, 30, 0, 7, 0, .9, .9), box(18, 34, 18, 0, 26, 0, .6, .6), cyl(9, 8, 4, 0, 45, 0, 24)]), m)); const d = new THREE.Mesh(new THREE.SphereGeometry(32, 40, 12, 0, 6.283, 0, .85).rotateX(-1.57).translate(0, 0, 26), M('dish', () => { const q = hullMat({a: '#c9ced1', b: '#bfc4c8', c: '#9aa0a5', cell: 4, line: .07, rough: .5, metal: .3, wear: .5, bolt: 0}); return q; })), h = new THREE.Group(); h.add(d, new THREE.Mesh(nm([cyl(.5, .5, 24, 0, 0, 0, 8).rotateX(1.57).translate(0, 0, -14), new THREE.SphereGeometry(2, 12, 8).translate(0, 0, -26)]), m)); h.position.y = 58; h.rotation.x = .35; G.add(h); G.userData.head = h; return G; }
export function buildBase() { // hangars, tanks, towers, launch silo ring
  const G = new THREE.Group(), m = M('base', () => hullMat({a: '#77797a', b: '#6a6c6d', c: '#5c5e5f', cell: 5, line: .06, rough: .8, metal: .1, wear: .9, bolt: 0, lights: 4})), l = [];
  for (let i = 0; i < 6; i++) l.push(new THREE.CylinderGeometry(23, 23, 52, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 * 0).translate(-150, -2, -420 + i * 66));
  for (let i = 0; i < 5; i++) l.push(cyl(15, 15, 16, 250 + (i % 2) * 42, 8, -500 + i * 40, 28), cyl(15, 2, 3, 250 + (i % 2) * 42, 17.5, -500 + i * 40, 28));
  l.push(box(70, 22, 40, 120, 11, 420, .95, .95), box(40, 16, 60, 220, 8, 360), box(26, 9, 80, 60, 4.5, 520), box(90, 12, 28, -520, 6, 100), box(60, 18, 30, -540, 9, 220, .9, .9), cyl(5, 4, 46, -260, 23, 40, 16), cyl(9, 11, 8, -260, 50, 40, 12), cyl(.4, .2, 18, -260, 62, 40, 6));
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; l.push(box(6, 11, 224, 0, 5.5, 0, .6, 1).rotateY(a + 1.571 * 0).translate(Math.cos(a) * 945, 0, Math.sin(a) * -945).rotateY(0)); }
  G.add(new THREE.Mesh(nm(l), m)); const li = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(9, 5, 1.6)}), 60), o = new THREE.Matrix4(); for (let i = 0; i < 60; i++) li.setMatrixAt(i, o.makeTranslation(-330 + (i % 2 ? 36 : -36), 1.5, -820 + (i >> 1) * 56)); li.frustumCulled = false; G.add(li); return G;
}
export function buildBoss() { // LEVIATHAN: 460 m flying fortress
  const G = new THREE.Group(), m = M('boss', () => hullMat({a: '#3d4349', b: '#2e3338', c: '#4a4f54', cell: 8, line: .08, camo: .25, rough: .5, metal: .5, wear: .7, bolt: 0})), mL = M('bossL', () => hullMat({a: '#454b51', b: '#363b40', c: '#4a4f54', cell: 5, line: .07, camo: .25, rough: .55, metal: .45, wear: .7, bolt: 0, lights: 2.6})), P = [];
  P.push(loft([[-172, 2, 1, 2, -3, 2], [-160, 17, 6, 9, -2, 2.6], [-126, 35, 13, 16, 0, 3], [-70, 49, 18, 21, 1, 3.7], [0, 55, 20, 23, 2, 4], [70, 50, 17, 18, 4, 3.6], [115, 36, 11, 11, 6, 3], [136, 22, 5, 5, 8, 2.6]], 56, 7));
  P.push(loft([[-150, 2, 2, 3, -14, 2.5], [-132, 9, 6, 14, -16, 3], [-60, 15, 8, 22, -18, 4], [20, 15, 8, 20, -18, 4], [66, 5, 5, 8, -14, 3]], 28, 5));
  const pr = (g) => P.push(g, mirror(g)); pr(wing(V(40, 0, -104), V(40, 0, 110), V(150, 6, 22), V(150, 6, 114), 17, 8)); pr(wing(V(149, 6, 21), V(149, 6, 114), V(248, -16, 102), V(248, -16, 130), 8, 1.5)); pr(wing(V(150, 6, 48), V(150, 6, 118), V(174, 74, 108), V(174, 74, 132), 5, 1.4, V(1, 0, 0))); pr(wing(V(56, -12, 24), V(56, -12, 104), V(78, -66, 84), V(78, -66, 108), 5, 1.2, V(1, 0, 0))); pr(wing(V(30, 2, -150), V(30, 2, -112), V(86, -10, -104), V(86, -10, -90), 4, 1));
  P.push(loft([[-60, 5, 2, 8, 20, 4], [-50, 11, 14, 8, 20, 4], [-20, 13, 17, 8, 20, 4], [22, 10, 9, 8, 20, 4], [44, 4, 2, 6, 20, 4]], 28, 5));
  G.add(new THREE.Mesh(merge(P), m)); G.add(new THREE.Mesh(nm([box(17, 3.2, 1.5, 0, 33.6, -47), box(34, 1, 2, 0, 41, -8), cyl(.8, .3, 26, 0, 48, -8, 8), cyl(7, 7, 3, 0, 38.5, 8, 24)]), mL)); { const d = []; for (const q of [1, -1]) d.push(box(16, 5, 74, 27 * q, 22, -18, .75, .94), box(9, 9, 26, 24 * q, 27, 6, .7, .8), box(12, 4, 60, 60 * q, 8, -8, .7, .9), box(5, 5, 22, 100 * q, 9, 30, .6, .8), cyl(.5, .2, 20, 26 * q, 38, 8, 6), cyl(3.4, 3.4, 5, 40 * q, 22, 42, 16), cyl(3.4, 3.4, 5, 40 * q, 22, 54, 16)); for (let i = 0; i < 9; i++) d.push(box(70, 1.1, 1.6, 0, 21.4 - Math.abs(i - 4) * .55, -112 + i * 9 + (i > 4 ? 0 : 0), .9, .6)); G.add(new THREE.Mesh(nm(d), mL)); }; G.userData.engines = []; G.userData.turrets = [];
  const rm = () => new THREE.MeshBasicMaterial({color: new THREE.Color(1.2, 3.4, 9)});
  for (const [x, y, z] of [[-126, 14, 78], [-84, 13, 66], [84, 13, 66], [126, 14, 78]]) { const e = new THREE.Group(); e.position.set(x, y - 8, z); e.add(new THREE.Mesh(loft([[-46, 9, 9, 9, 0, 2.4], [-40, 11.5, 11.5, 11.5, 0, 2.3], [-6, 13, 13, 13, 0, 2.1], [28, 11, 11, 11, 0, 2], [44, 8.5, 8.5, 8.5, 0, 2]], 32, 5), m)); e.add(new THREE.Mesh(new THREE.CircleGeometry(8.6, 32).rotateY(Math.PI).translate(0, 0, -46.3), dark())); const bl = []; for (let i = 0; i < 18; i++) bl.push(new THREE.BoxGeometry(8, 1.4, .4).rotateX(.6).translate(4.2, 0, 0).rotateZ(i / 18 * 6.283)); const fan = new THREE.Mesh(nm(bl), steel()); fan.position.z = -46.8; e.add(fan); const gl = rm(); e.add(new THREE.Mesh(new THREE.CircleGeometry(8, 32).translate(0, 0, 44.3), gl)); const ring = new THREE.Mesh(new THREE.TorusGeometry(12.9, .9, 8, 48).translate(0, 0, -4), gl); e.add(ring); const p = plume(75, 8); p.position.z = 44.5; p.userData.p.value = .8; e.add(p); G.add(e); G.userData.engines.push({g: e, fan, gl, plume: p, pos: e.position}); }
  const bc = new THREE.MeshBasicMaterial({color: new THREE.Color(14, .9, .35)}), bg = []; for (const q of [1, -1]) for (const [x, y, z] of [[248, -15, 116], [174, 75, 121], [78, -67, 96], [150, 9, 24], [40, 22, -70], [55, 14, 40]]) bg.push(new THREE.SphereGeometry(1.5, 8, 6).translate(x * q, y, z)); const bm = new THREE.Mesh(nm(bg), bc); G.add(bm); G.userData.beacon = bc;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 9, 32, 1).translate(0, 25, 62), new THREE.MeshBasicMaterial({color: 0x000000})); G.add(core); G.userData.core = core; core.visible = false;
  for (const [x, y, z, f] of [[0, 15.5, -126, 1], [-100, 9, 4, 1], [100, 9, 4, 1], [0, 18.5, 96, 1], [-36, -20, -20, -1], [36, -20, -20, -1]]) { const t = turret(2.4, 2, 7); t.position.set(x, y, z); t.scale.y = f; G.add(t); G.userData.turrets.push(t); }
  return G;
}
export function buildArch(w, h, r) { const c = new THREE.CatmullRomCurve3([V(-w, -60, 0), V(-w * .92, h * .5, 8), V(-w * .5, h * .95, -10), V(0, h * 1.05, 6), V(w * .55, h * .93, 0), V(w * .95, h * .45, -8), V(w * 1.05, -60, 0)]), g = new THREE.TubeGeometry(c, 90, r, 28), p = g.attributes.position, n = g.attributes.normal; const f = (x, y, z) => Math.sin(x * .05 + z * .07) * Math.sin(y * .06 + 1) + .5 * Math.sin(x * .13 + 2) * Math.sin(y * .15 + z * .11) + .3 * Math.sin(y * .33 + x * .21); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = f(x, y, z) * r * .3 + r * .55 * Math.pow(Math.abs(x) / w, 3); p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d); } g.computeVertexNormals(); const m = M('rock', () => { const q = hullMat({a: '#5f5348', b: '#6f6254', c: '#40372f', cell: 60, line: .001, camo: .6, rough: .95, metal: 0, wear: 1, bolt: 0}); return q; }); return new THREE.Mesh(g, m); }
