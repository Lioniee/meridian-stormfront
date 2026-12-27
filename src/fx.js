import * as THREE from 'three';
import {U, COMMON} from './glsl.js';
import {DEPTH} from './models.js';
const PM = {uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide};
export class FX {
  constructor(scene) {
    // --- billboards. type 0 smoke, 1 fire, 2 spark, 3 flash, 4 spray
    const N = this.N = 2600, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aP = at('aP', 4); this.aV = at('aV', 4); this.aC = at('aC', 4); this.p = []; this.free = [];
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({...PM, vertexShader: COMMON + `attribute vec4 aP,aV,aC;varying vec2 vU;flat varying vec4 vC;flat varying float vL,vT,vS;flat varying vec3 vW;
      void main(){vU=position.xy;vC=aC;vL=aV.w;vT=floor(aC.w);vS=fract(aC.w);vec4 e=viewMatrix*vec4(aP.xyz,1.);vec2 q=position.xy;if(vT==2.){vec3 v=mat3(viewMatrix)*aV.xyz;float l=length(v.xy)+1e-4;vec2 d=v.xy/l;q=d*q.y*(1.+min(l*.035,6.))+vec2(-d.y,d.x)*q.x;}else{float a=vS*6.283+vL*(vS-.5)*1.6;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;}
       e.xy+=q*aP.w;vW=(aP.xyz);gl_Position=projectionMatrix*e;}`,
      fragmentShader: COMMON + DEPTH + `varying vec2 vU;flat varying vec4 vC;flat varying float vL,vT,vS;flat varying vec3 vW;void main(){float r=length(vU);if(r>1.)discard;vec4 n=texture2D(tNoise,vU*.13+vS*7.+vL*.03);float dist=distance(vW,uCam);vec4 o;
       if(vT==2.){float k=smoothstep(1.,.0,abs(vU.x))*smoothstep(1.,.2,abs(vU.y));o=vec4(vC.rgb*k*k*(1.-vL),0.);}
       else if(vT==3.){float k=pow(1.-r,2.5);o=vec4(vC.rgb*k*(1.-vL)*(1.-vL),0.);}
       else{vec3 N=vec3(vU,sqrt(max(0.,1.-r*r)));N=normalize(N+vec3(n.r-.5,n.b-.5,0.)*1.6);vec3 L=mat3(viewMatrix)*uSun;float li=sat(dot(N,L)*.55+.42);float dn=smoothstep(1.,.25,r+(n.b-.5)*.95+(n.r-.5)*.7+vL*.30)*smoothstep(1.,.72,r);
        vec3 sm=vC.rgb*(sunCol()*li*.34+mix(vec3(.26,.33,.45),vec3(.10,.12,.15),uStorm)*.9);float a=dn*(vT==1.?smoothstep(1.,.35,vL)*.9:pow(1.-vL,1.4)*.62*smoothstep(0.,.06,vL));if(vT==4.)a*=.75;
        if(vT==1.){float h=sat((1.-vL*2.1)*1.15-(n.g-.35)*.95+(1.-r)*.35);vec3 f=vec3(7.5,1.9,.30)*pow(h,2.)+vec3(5.,3.2,1.3)*pow(h,7.);sm=sm*sat(1.-h)*.9+f;}
        o=vec4(sm*a,a);}
       vec3 rd=(vW-uCam)/dist;vec3 fg=applyFog(vec3(0),uCam,rd,dist);float T=exp(-dist*mix(4e-5,1e-4,uStorm));o.rgb=o.rgb*T+fg*o.a*(1.-T);
       float sf=soft(vT<2.||vT==4.?6.:1.)*(vT==2.?1.:smoothstep(4.,mix(14.,70.,step(vT,1.5)),dist));gl_FragColor=o*sf;}`}));
    m.frustumCulled = false; m.layers.set(1); m.renderOrder = 10; scene.add(m); this.g = g;
    // --- camera-facing ribbons
    const K = this.K = 64, R = this.R = 100; this.tr = []; const rg = this.rg = new THREE.BufferGeometry(), ra = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(K * R * 2 * k), k).setUsage(THREE.DynamicDrawUsage); rg.setAttribute(n, a); return a; };
    this.rP = ra('position', 3); this.rD = ra('aD', 3); this.rA = ra('aA', 4); const ix = []; for (let k = 0; k < K; k++) for (let i = 0; i < R - 1; i++) { const a = (k * R + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } rg.setIndex(ix); this.uW = {value: 0};
    const rm = new THREE.Mesh(rg, new THREE.ShaderMaterial({...PM, vertexShader: COMMON + `attribute vec3 aD;attribute vec4 aA;varying vec4 vA;varying vec3 vW;varying float vS;void main(){vec3 v=normalize(position-uCam);vec3 s=normalize(cross(aD,v)+1e-6);vA=aA;vS=sign(aA.x);vW=position+s*aA.x;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader: COMMON + DEPTH + `varying vec4 vA;varying vec3 vW;varying float vS;void main(){float x=abs(vS);if(vA.y<.002)discard;float dist=distance(vW,uCam);float n=texture2D(tNoise,vec2(vA.z*.012,vS*.09)).b,n2=texture2D(tNoise,vec2(vA.z*.006,vS*.04+.3)).r;float a=smoothstep(1.,.15,x+(n-.5)*1.1+(n2-.5)*.8)*vA.y*smoothstep(.97,.75,x)*mix(.12,1.,smoothstep(12.,75.,dist));float hot=vA.w;vec3 c=(sunCol()*(.20+.10*n)+mix(vec3(.30,.37,.50),vec3(.12,.14,.17),uStorm)*.75);float T=exp(-dist*mix(4e-5,1e-4,uStorm));vec3 fg=applyFog(vec3(0),uCam,(vW-uCam)/dist,dist);c=c*T+fg*(1.-T);gl_FragColor=(vec4(c*a,a)+vec4(vec3(9.,3.,.8)*hot*smoothstep(.8,.0,x)*smoothstep(15.,90.,dist),0.))*soft(2.);}`}));
    rm.frustumCulled = false; rm.layers.set(1); rm.renderOrder = 9; scene.add(rm);
    // --- tracers
    const B = this.B = 420, bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]); const ba = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(B * k), k).setUsage(THREE.DynamicDrawUsage); bg.setAttribute(n, a); return a; }; this.bP = ba('aP', 3); this.bV = ba('aV', 3); this.bC = ba('aC', 3); this.bg = bg;
    const bm = new THREE.Mesh(bg, new THREE.ShaderMaterial({...PM, vertexShader: COMMON + `attribute vec3 aP,aV,aC;varying vec2 vU;varying vec3 vC;void main(){vU=position.xy;vC=aC;vec3 p=aP-aV*.013*(1.-position.y);float d=distance(p,uCam);vec3 s=normalize(cross(aV,p-uCam)+1e-6);p+=s*position.x*max(.10,d*.0011);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: COMMON + DEPTH + `varying vec2 vU;varying vec3 vC;void main(){float k=pow(1.-abs(vU.x),2.)*vU.y*vU.y;gl_FragColor=vec4(vC*k*soft(.5),0.);}`}));
    bm.frustumCulled = false; bm.layers.set(1); scene.add(bm);
  }
  add(type, pos, vel, size, grow, life, color, drag = 1, grav = 0) { if (this.p.length >= this.N) this.p.shift(); this.p.push({t: type, x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z, s: size, g: grow, l: life, a: 0, c: color, d: drag, gr: grav, r: Math.random() * .98}); }
  trail(width, grow, life, alpha, hot = 0) { let t = this.tr.length < this.K ? {} : this.tr.reduce((a, b) => (a.dead && !b.dead ? a : (!a.dead && b.dead) ? b : (a.pts[0]?.a ?? 9) > (b.pts[0]?.a ?? 9) ? a : b)); if (this.tr.length < this.K) this.tr.push(t); Object.assign(t, {pts: [], w: width, g: grow, life, al: alpha, hot, dead: false, len: 0, gap: 0}); return t; }
  emit(t, p, a = 1, step = 14) { const q = t.pts[0]; if (t.pts[1] && Math.hypot(p.x - t.pts[1].x, p.y - t.pts[1].y, p.z - t.pts[1].z) < step) { q.x = p.x; q.y = p.y; q.z = p.z; q.al = a; return; } t.len += step; t.pts.unshift({x: p.x, y: p.y, z: p.z, a: 0, al: a, u: t.len}); if (t.pts.length > this.R) t.pts.pop(); }
  update(dt, wind = 0) {
    const P = this.p; let n = 0; const A = this.aP.array, W = this.aV.array, C = this.aC.array; let j = 0;
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.a += dt; if (p.a >= p.l) continue; const k = Math.exp(-p.d * dt); p.vx *= k; p.vy = p.vy * k - p.gr * dt; p.vz *= k; p.x += (p.vx + wind) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0 && p.t === 2) p.a = p.l; P[j++] = p; const o = n * 4, f = p.a / p.l; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = p.s + p.g * (1 - Math.exp(-p.a * 2.2)) + p.g * .25 * p.a; W[o] = p.vx; W[o + 1] = p.vy; W[o + 2] = p.vz; W[o + 3] = f; C[o] = p.c[0]; C[o + 1] = p.c[1]; C[o + 2] = p.c[2]; C[o + 3] = p.t + p.r; n++; }
    P.length = j; this.g.instanceCount = n; this.aP.needsUpdate = this.aV.needsUpdate = this.aC.needsUpdate = true;
    const X = this.rP.array, D = this.rD.array, Q = this.rA.array, R = this.R; Q.fill(0);
    this.tr.forEach((t, k) => { const pt = t.pts; for (const p of pt) p.a += dt; while (pt.length && pt[pt.length - 1].a > t.life) pt.pop(); const m = pt.length; for (let i = 0; i < R; i++) { const p = pt[Math.min(i, m - 1)]; if (!p) break; const a = pt[Math.max(0, Math.min(i, m - 1) - 1)], b = pt[Math.min(m - 1, i + 1)], o = (k * R + i) * 2, w = t.w + t.g * Math.sqrt(p.a), al = i >= m - 1 ? 0 : t.al * p.al * (1 - p.a / t.life) * Math.min(1, i < 1 ? .6 : 1); for (let s = 0; s < 2; s++) { const v = o + s, v3 = v * 3, v4 = v * 4; X[v3] = p.x; X[v3 + 1] = p.y; X[v3 + 2] = p.z; D[v3] = a.x - b.x; D[v3 + 1] = a.y - b.y; D[v3 + 2] = a.z - b.z; Q[v4] = s ? w : -w; Q[v4 + 1] = al; Q[v4 + 2] = p.u; Q[v4 + 3] = t.dead ? 0 : t.hot * Math.max(0, 1 - p.a * 9); } } });
    this.rP.needsUpdate = this.rD.needsUpdate = this.rA.needsUpdate = true;
  }
  tracers(list) { let n = 0; for (const b of list) { if (n >= this.B) break; this.bP.setXYZ(n, b.p.x, b.p.y, b.p.z); this.bV.setXYZ(n, b.v.x, b.v.y, b.v.z); this.bC.setXYZ(n, ...b.c); n++; } this.bg.instanceCount = n; this.bP.needsUpdate = this.bV.needsUpdate = this.bC.needsUpdate = true; }
  explode(pos, s = 1, vel = new THREE.Vector3()) {
    const r = () => Math.random() - .5, v = new THREE.Vector3(), q = new THREE.Vector3(); this.add(3, pos, v, 24 * s, 24 * s, .22, [26, 14, 6]); this.add(3, pos, v, 80 * s, 20 * s, .13, [4, 2.6, 1.6]);
    for (let i = 0; i < 16; i++) { v.set(r(), r(), r()).normalize().multiplyScalar((14 + Math.random() * 32) * s).addScaledVector(vel, .35); q.copy(pos).addScaledVector(v, .05); this.add(1, q, v, (5 + Math.random() * 5) * s, 13 * s, .9 + Math.random() * .8, [.16, .14, .13], 1.6, -3); }
    for (let i = 0; i < 12; i++) { v.set(r(), r() * .8 + .15, r()).multiplyScalar(46 * s).addScaledVector(vel, .3); this.add(0, pos, v, 8 * s, 24 * s, 3 + Math.random() * 3.5, [.17, .16, .16], 1.5, -2.5); }
    for (let i = 0; i < 38; i++) { v.set(r(), r(), r()).normalize().multiplyScalar((60 + Math.random() * 170) * Math.sqrt(s)).addScaledVector(vel, .5); this.add(2, pos, v, (.35 + Math.random() * .5) * Math.sqrt(s), 0, .7 + Math.random() * 1.3, [28, 11, 3], .8, 26); }
  }
  splash(pos, s = 1) { const v = new THREE.Vector3(); for (let i = 0; i < 9; i++) { v.set((Math.random() - .5) * 14 * s, (14 + Math.random() * 26) * s, (Math.random() - .5) * 14 * s); this.add(4, pos, v, 1.6 * s, 5 * s, .9 + Math.random() * .7, [1.3, 1.35, 1.4], .7, 26); } }
  sparks(pos, vel, n = 7) { const v = new THREE.Vector3(); this.add(3, pos, v, 5, 3, .1, [16, 10, 5]); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(90).addScaledVector(vel, .7); this.add(2, pos, v, .22, 0, .25 + Math.random() * .4, [26, 13, 4], 1, 20); } }
}
