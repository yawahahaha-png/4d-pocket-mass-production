import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { micro, glassMat, fresMat, glow, laser } from './shaders/materials.js';
import { clamp, lerp, smooth, hash } from './ease.js';
const V = THREE.Vector3, std = (c, metalness, roughness, x = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle(c), metalness, roughness, ...x });
const PM = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true };

/* ---------- 四次元口袋: 纯白半圆盒 ---------- */
export class Pocket {
  constructor() {
    const g = this.root = new THREE.Group(), R = .82, D = .36, half = (S, r, top) => { S.moveTo(-r, top); S.lineTo(r, top); S.absarc(0, top, r, 0, -Math.PI, true); };
    const white = micro(std('#F3F4F6', 0, .55), { amp: .02, freq: 20, scale: 10 }); const mk = (z, d, mat, r, holes) => { const s = new THREE.Shape(); half(s, r, 0); const e = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 6, curveSegments: 72 }); const m = new THREE.Mesh(e, mat); m.position.z = z; m.castShadow = true; g.add(m); return m; };
    mk(D / 2 - .05, .02, white, R); mk(-D / 2, .02, white, R); // 前后壁
    // 侧弧壁
    const pts = []; const n = 72; const arc = new THREE.Shape(); arc.moveTo(R + .035, .034); arc.lineTo(R + .035, 0); arc.absarc(0, 0, R + .035, 0, -Math.PI, true); arc.lineTo(-R - .035, .034); arc.lineTo(-R + .05, .034); arc.lineTo(-R + .05, 0); arc.absarc(0, 0, R - .05, -Math.PI, 0, false); arc.lineTo(R - .05, .034); const side = new THREE.Mesh(new THREE.ExtrudeGeometry(arc, { depth: D - .04, bevelEnabled: false, curveSegments: n }), white); side.position.z = -D / 2 + .01; g.add(side);
    this.inM = glow('#9BE4FF', 2.2); const inn = new THREE.Mesh(new THREE.PlaneGeometry(2 * R - .08, D - .10), this.inM); inn.rotation.x = -Math.PI / 2; inn.position.y = -.05; g.add(inn);
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.ShaderMaterial({ ...PM, side: 2, uniforms: { a: { value: 0 }, ph: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float a,ph; varying vec2 u; void main(){ float x=(u.x-.5)/(.62+u.y*.38); float e=smoothstep(.5,.30,abs(x)); float s=.55+.25*sin(x*31.+ph)+.2*sin(x*53.-ph*1.7); float A=a*e*pow(1.-u.y,1.7)*s; gl_FragColor=vec4(vec3(.62,.93,1.)*A*1.3,A*.55); }` })); this.rays.position.y = .72; this.rays.renderOrder = 3; g.add(this.rays);
  }
}
/* ---------- 接触阴影 ---------- */
export function blob() { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...PM, uniforms: { a: { value: .3 }, c: { value: new THREE.Color(.03, .035, .05) } }, vertexShader: `varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform float a; uniform vec3 c; varying vec2 u; void main(){ float d=length(u); float A=a*pow(clamp(1.-d,0.,1.),1.7); gl_FragColor=vec4(c*A,A); }` })); m.rotation.x = -Math.PI / 2; m.renderOrder = -5; return m; }
/* ---------- 粒子流光: 沿路径的拉长光粒 ---------- */
export class Streaks {
  constructor(n) { this.n = n; this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glow('#FFFFFF', 1), n); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o = new THREE.Object3D(); this.X = new V(0, 0, 1); }
  // path(u, i) -> Vector3 ; u 已含每粒相位
  set(path, { color = '#F5C26B', gain = 9, size = .006, len = .05, show = 1, ph = 0, speed = 1, dir = 1, jitter = 0 }) {
    this.m.material.color.set(color).multiplyScalar(gain); const o = this.o; let k = 0;
    for (let i = 0; i < this.n; i++) { const u0 = hash(i) + ph * speed * (.75 + .5 * hash(i + 91)); let u = u0 - Math.floor(u0); if (dir < 0) u = 1 - u; const on = hash(i + 37) < show ? 1 : 0, p = path(u, i), q = path(Math.min(1.01, u + .012), i), d = q.clone().sub(p), L = d.length();
      o.position.copy(p); if (L > 1e-6) o.quaternion.setFromUnitVectors(this.X, d.multiplyScalar(1 / L)); const e = smooth(u / .06) * smooth((1 - u) / .06) * on, s = size * (.6 + .9 * hash(i + 13)) * e; o.scale.set(s, s, s + len * (.5 + hash(i + 5)) * e); o.updateMatrix(); this.m.setMatrixAt(k++, o.matrix); }
    this.m.instanceMatrix.needsUpdate = true;
  }
}
/* ---------- 玻尔半径晶格 ---------- */
export class Lattice {
  constructor(nx = 4, ny = 8, nz = 4, a = .36) {
    this.root = new THREE.Group(); const P = [], B = []; const id = (i, j, k) => i * ny * nz + j * nz + k;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) P.push([new V((i - (nx - 1) / 2) * a, (j - (ny - 1) / 2) * a, (k - (nz - 1) / 2) * a), 1]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) { if (i < nx - 1) B.push([id(i, j, k), id(i + 1, j, k), 1]); if (j < ny - 1) B.push([id(i, j, k), id(i, j + 1, k), 1]); if (k < nz - 1) B.push([id(i, j, k), id(i, j, k + 1), 1]); }
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) { const c = P.length; P.push([new V((i + .5 - (nx - 1) / 2) * a, (j + .5 - (ny - 1) / 2) * a, (k + .5 - (nz - 1) / 2) * a), .72]); for (const d of [[0, 0, 0], [1, 1, 0], [1, 0, 1], [0, 1, 1]]) B.push([c, id(i + d[0], j + d[1], k + d[2]), .55]); }
    this.P = P; this.B = B; this.a = a; this.H = (ny - 1) * a / 2; const N = P.length;
    this.nuc = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), std('#FFFFFF', .85, .24), N); this.shell = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), fresMat(), N); this.glowN = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), glow('#25B4FF', 6), N);
    this.aT = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); this.shell.geometry.setAttribute('aT', this.aT); this.bond = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), std('#AEB6C2', .6, .35), B.length); this.nuc.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.bond.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(B.length * 3), 3);
    for (const m of [this.nuc, this.shell, this.glowN, this.bond]) { m.frustumCulled = false; this.root.add(m); } this.shell.renderOrder = 6;
    this.wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...PM, side: 2, uniforms: { a: { value: 0 }, ph: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float a,ph; varying vec2 u; void main(){ float d=length(u); vec2 q=abs(u); float ed=max(q.x,q.y); float b=smoothstep(.975,.99,ed)*1.4+smoothstep(.80,1.,ed)*.35; float r=.5+.5*sin(d*58.-ph*9.); r=pow(r,5.)*.5; float A=a*clamp(.16+b+r*.5*(1.-d*.45),0.,1.); gl_FragColor=vec4(vec3(.03,.62,1.9)*A*(1.+b*1.6),A*.75); }` })); this.wave.rotation.x = -Math.PI / 2; this.wave.renderOrder = 8; this.root.add(this.wave);
    this.q = P.map(() => new V()); this.T = new Float32Array(N); this.S = new Float32Array(N); this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  // yw: 波前高度(晶格坐标); s: 压缩比; 波前以上已被压缩
  set({ yw = 99, s = .52, a = 1, wave = 0, ph = 0, tint = 1, c1 = [.05, .9, 3.2], bright = 1, gain = 1, gs = 1, warm = 0 }) {
    const { P, q, T, S, o, c } = this, w = .10; this.shell.material.uniforms.c1.value.setRGB(...c1); this.shell.material.uniforms.a.value = a; this.glowN.material.color.setRGB(c1[0] * 2.2 * gain, c1[1] * 2.2 * gain, c1[2] * 2.2 * gain);
    P.forEach(([p, k], i) => { const d = p.y - yw, t = smooth(d / w * .5 + .5), f = lerp(1, s, t), wb = .006 * Math.sin(ph * 5 + i * 1.7); q[i].set(p.x * f + wb, d > 0 ? yw + d * lerp(1, s, smooth(d / w)) : p.y, p.z * f + wb); const tn = t * tint; T[i] = tn; S[i] = f * k; this.aT.array[i] = tn;
      o.quaternion.identity(); o.position.copy(q[i]); o.scale.setScalar(.046 * f * k); o.updateMatrix(); this.nuc.setMatrixAt(i, o.matrix); o.scale.setScalar(.060 * f * k * tn * gs); o.updateMatrix(); this.glowN.setMatrixAt(i, o.matrix); o.scale.setScalar(.118 * f * k); o.updateMatrix(); this.shell.setMatrixAt(i, o.matrix); c.setRGB(lerp(.86, 1.05, warm) * bright, lerp(.88, .62, warm) * bright, lerp(.92, .22, warm) * bright); this.nuc.setColorAt(i, c); });
    const up = new V(0, 1, 0), d = new V(); this.B.forEach(([i, j, k], n) => { d.subVectors(q[j], q[i]); const L = d.length(); o.position.addVectors(q[i], q[j]).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, d.multiplyScalar(1 / L)); const r = .0068 * k * (S[i] / P[i][1]); o.scale.set(r, L, r); o.updateMatrix(); this.bond.setMatrixAt(n, o.matrix); const t = (T[i] + T[j]) / 2 * (1 - warm); c.setRGB(lerp(.75, .10, t) * bright, lerp(.78, .62, t) * bright, lerp(.84, 1.5, t) * bright); this.bond.setColorAt(n, c); });
    for (const m of [this.nuc, this.shell, this.glowN, this.bond]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } this.aT.needsUpdate = true;
    this.wave.visible = wave > .002; this.wave.position.y = yw; this.wave.scale.setScalar(2.05); this.wave.material.uniforms.a.value = wave; this.wave.material.uniforms.ph.value = ph;
  }
}
/* ---------- 多材质样件: 金属轮辋 + 玻璃穹顶 + 橡胶胎 ---------- */
export class Sample {
  constructor() {
    this.root = new THREE.Group(); const sc = { scan: true, scale: 10 }; const g = this.in = new THREE.Group(); this.root.add(g);
    const rub = micro(std('#17181A', 0, .78), { amp: .10, freq: 30, ...sc }), met = micro(std('#C9CBCE', .95, .26), { amp: .05, freq: 26, brush: 1, ...sc });
    const prof = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .62 * .135, y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .62 * .17; prof.push(new THREE.Vector2(.515 + x, y)); } const tire = new THREE.Mesh(new THREE.LatheGeometry(prof, 128), rub); g.add(tire);
    const tr = new THREE.InstancedMesh(new RoundedBoxGeometry(.03, .125, .045, 2, .008), rub, 144), o = new THREE.Object3D(); for (let i = 0; i < 72; i++) for (let s = 0; s < 2; s++) { const a = (i + s * .5) / 72 * Math.PI * 2; o.position.set(Math.cos(a) * .652, (s - .5) * .165, Math.sin(a) * .652); o.rotation.set(0, -a, 0); o.rotateX((s - .5) * .7); o.updateMatrix(); tr.setMatrixAt(i * 2 + s, o.matrix); } g.add(tr);
    const rim = new THREE.Mesh(new THREE.LatheGeometry([[.33, -.15], [.40, -.16], [.405, -.13], [.375, -.11], [.365, 0], [.375, .11], [.405, .13], [.40, .16], [.385, .165], [.35, .12], [.335, 0], [.33, -.15]].map(p => new THREE.Vector2(...p)), 128), met); g.add(rim);
    for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new RoundedBoxGeometry(.24, .05, .038, 3, .012), met); const a = i / 10 * Math.PI * 2; s.position.set(Math.cos(a) * .245, .04, Math.sin(a) * .245); s.rotation.y = -a; g.add(s); }
    const hub = new THREE.Mesh(new THREE.LatheGeometry([[0, -.02], [.17, -.02], [.185, .0], [.185, .07], [.172, .085], [.155, .085], [.15, .07], [0, .07]].map(p => new THREE.Vector2(...p)), 96), met); g.add(hub);
    const core = new THREE.Mesh(new THREE.SphereGeometry(.055, 40, 24), std('#D8DBDF', .95, .12)); core.position.y = .11; g.add(core);
    const gl = glassMat({ base: .10, ior: 2.0, irid: .6, boost: 1.5, coat: .10 }); const dome = new THREE.Mesh(new THREE.SphereGeometry(.315, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), gl); dome.scale.y = .72; dome.position.y = .085; dome.renderOrder = 6; g.add(dome);
    g.traverse(m => { if (m.isMesh) m.castShadow = m !== dome; });
    // 三种元素的独立相位环
    this.rings = [['#FFA328', .72], ['#0A9CFF', .44], ['#33D6C8', .24]].map(([c, r]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .0045, 8, 160), glow(c, 1)); m.rotation.x = Math.PI / 2; m.userData = { c, r }; this.root.add(m); return m; });
    // 激光网格面
    this.grid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...PM, side: 2, uniforms: { a: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float a; varying vec2 u; void main(){ vec2 g=abs(fract(u*12.)-.5); vec2 w=fwidth(u*12.); float l=max(smoothstep(.5-w.x*1.3,.5,g.x),smoothstep(.5-w.y*1.3,.5,g.y)); float d=length(g-.5); float dot_=smoothstep(.13,.06,d); float f=smoothstep(1.,.35,length(u)); float A=a*f*clamp(l*.4+dot_*.9+.05,0.,1.); gl_FragColor=vec4(vec3(.0,.42,1.6)*A*(1.+dot_*2.5),A*.8); }` })); this.grid.rotation.x = -Math.PI / 2; this.grid.renderOrder = 7; this.root.add(this.grid);
  }
}
/* ---------- Q1 芯片数据脉冲走线 ---------- */
export class Traces {
  constructor() { // 画布: R=走线 G=沿线距离 ; 90°/45° 扇出
    const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.lineCap = 'round'; x.lineJoin = 'round'; const mm = N / 29.2; let s = 1;
    const line = (pts, w, seed) => { let L = 0; const segs = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push([a, b, L, d]); L += d; } for (const [a, b, l, d] of segs) { const n = Math.ceil(d / .18); for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n; x.strokeStyle = `rgb(255,${Math.round((l + d * u0) / 12 * 255)},${Math.round(seed * 255)})`; x.lineWidth = w * mm; x.beginPath(); x.moveTo(N / 2 + lerp(a[0], b[0], u0) * mm, N / 2 - lerp(a[1], b[1], u0) * mm); x.lineTo(N / 2 + lerp(a[0], b[0], u1) * mm, N / 2 - lerp(a[1], b[1], u1) * mm); x.stroke(); } } };
    for (let k = 0; k < 4; k++) for (let i = 0; i < 13; i++) { const u = -4.2 + .7 * i, sd = hash(s++), ext = 6.9 + Math.abs(u) * .0 + (i % 3) * .25, sg = Math.sign(u || 1), j = Math.abs(u) * .55 + hash(s++) * .5, r = 10.2 + hash(s++) * 3.1 - Math.abs(u) * .35; const q = [[u, 6.0], [u, ext], [u + sg * j, ext + j], [u + sg * j, Math.max(r, ext + j + .3)]], c = Math.cos(k * Math.PI / 2), z = Math.sin(k * Math.PI / 2); line(q.map(([a, b]) => [a * c - b * z, a * z + b * c]), .13, sd); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
    this.m = new THREE.Mesh(new THREE.CircleGeometry(.1425, 96), new THREE.ShaderMaterial({ ...PM, uniforms: { t: { value: t }, a: { value: 0 }, ph: { value: 0 }, mode: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=position.xy/.292+.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D t; uniform float a,ph,mode; varying vec2 u; void main(){ vec3 s=texture2D(t,u).rgb; float m=smoothstep(.35,.7,s.r); float g=s.g/max(s.r,.01), sd=s.b/max(s.r,.01); float p=fract(g*1.5-ph*(1.1+sd*.9)+sd*5.); float e=pow(1.-p,7.)+.06; vec3 c=mix(vec3(.05,.95,1.25),vec3(1.5,.72,.12),step(.55,sd)); c=mix(c,sd<.34?vec3(1.6,.62,.08):sd<.67?vec3(.05,.55,1.7):vec3(.08,1.25,1.1),mode); float A=m*a*clamp(e+.10,0.,1.); gl_FragColor=vec4((c*e*9.+vec3(.5,.36,.16)*.25)*m*a,clamp(A+m*.35*a,0.,1.)); }` })); this.m.rotation.y = -Math.PI / 2; this.m.position.x = -.2768; this.m.renderOrder = 4;
  }
}
/* ---------- 电芯电量 ---------- */
export class Charge { constructor() { this.m = new THREE.Mesh(new THREE.CylinderGeometry(.1462, .1462, .62, 96, 1, true, 0, Math.PI * 2), new THREE.ShaderMaterial({ ...PM, side: 0, uniforms: { a: { value: 0 }, lv: { value: 0 }, c: { value: new THREE.Color(1, .6, .15) }, ph: { value: 0 } }, vertexShader: `varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `uniform float a,lv,ph; uniform vec3 c; varying vec2 u; varying vec3 n,v; void main(){ float f=abs(dot(normalize(n),normalize(v))); float y=u.y; float bar=smoothstep(.06,.14,fract(y*26.))*smoothstep(.94,.86,fract(y*26.)); float on=smoothstep(lv+.004,lv-.004,y); float head=exp(-pow((y-lv)*34.,2.)); float fl=.75+.25*sin(y*40.-ph*12.); float w=smoothstep(.72,.90,f); float A=a*w*(bar*on*.9*fl+head*.9); gl_FragColor=vec4(c*A*7.,clamp(A*.9+a*w*.12*bar,0.,1.)); }` })); this.m.rotation.z = Math.PI / 2; this.m.position.x = .28; this.m.renderOrder = 9; } }
/* ---------- 演示台 / 钥匙 / 汽车 / 铜锣烧 ---------- */
export function keyfob() {
  const g = new THREE.Group(), ti = micro(std('#B8B7B2', .92, .32), { amp: .07, freq: 60, scale: 10 }), bk = std('#1B1C1F', .2, .4); const b = new THREE.Mesh(new RoundedBoxGeometry(.33, .11, .60, 6, .05), ti); b.position.y = .055; g.add(b);
  const p = new THREE.Mesh(new RoundedBoxGeometry(.22, .012, .36, 4, .006), bk); p.position.set(0, .112, .04); g.add(p); for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, .012, 32), ti); d.position.set(0, .121, -.06 + i * .10); g.add(d); }
  const r = new THREE.Mesh(new THREE.TorusGeometry(.13, .013, 16, 72), std('#D4D6DA', .96, .18)); r.rotation.x = Math.PI / 2; r.position.set(0, .03, -.40); g.add(r); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
export async function car(loader, base) {
  const m = (await loader.loadAsync(base + 'car.glb')).scene.children[0], g = new THREE.Group(); const B = micro(std('#8C9095', .58, .46), { amp: .02, freq: 20, scale: 1 }), M = { Body_Color: B, Ferrari_Yellow: std('#8E9196', .6, .45), _0098_DodgerBlue: std('#7C7F84', .6, .5), metal_chrome: std('#E4E6E9', 1, .14), metal_gray: std('#8D9095', .9, .34), Glass_Gray: std('#0B0C0E', .2, .06), Leather_red: std('#2A2B2E', 0, .6), Leather: std('#1E1F22', 0, .6), Tires: std('#121315', 0, .78), Carbon_Fiber: std('#1B1C1F', .3, .4), plastic_gray: std('#2A2B2E', .1, .55) };
  m.traverse(o => { if (o.isMesh) { const k = o.material.name; if (M[k]) o.material = M[k]; o.castShadow = true; } }); const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new V()), s = bb.getSize(new V()); const L = Math.max(s.x, s.z); m.position.sub(new V(c.x, bb.min.y, c.z)); const w = new THREE.Group(); w.add(m); w.scale.setScalar(1 / L); g.add(w); g.userData.zLong = s.z > s.x; return g; // 归一化: 车长 = 1
}
export async function dorayaki(loader, base) { const m = (await loader.loadAsync(base + 'dorayaki.glb')).scene; m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const k = o.material.name; if (k === 'azuki_bean') { o.material = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#5E1C18'), roughness: .30, clearcoat: .7, clearcoatRoughness: .18 }); } if (k === 'dorayaki_bun') { o.material.normalScale.set(.9, .9); o.material.envMapIntensity = .85; } } }); return m; }
export function plate() {
  const g = new THREE.Group(), P = [[0, .018], [.62, .018], [.70, .024], [.98, .085], [1.06, .098], [1.075, .092], [1.07, .082], [.99, .066], [.74, .004], [.70, 0], [.30, 0], [0, 0]]; const c = new THREE.SplineCurve(P.slice(2, 8).map(p => new THREE.Vector2(...p))); const pr = [new THREE.Vector2(0, .018), new THREE.Vector2(.62, .018), ...c.getPoints(40), new THREE.Vector2(.74, .004), new THREE.Vector2(.7, 0), new THREE.Vector2(0, 0)].reverse();
  const p = new THREE.Mesh(new THREE.LatheGeometry(pr, 160), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#F1F0EC'), roughness: .34, clearcoat: .6, clearcoatRoughness: .15, side: 2 })); p.castShadow = p.receiveShadow = true; p.position.y = .07; g.add(p);
  const wood = micro(std('#D9B88E', 0, .58), { amp: .05, freq: 30, scale: 10 }); const pw = wood.onBeforeCompile; wood.onBeforeCompile = s => { pw(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n { vec3 q=vOP*vec3(.55,1.,6.5); float n=vn3(q).x+.5*vn3(q*2.7).y; float r=.5+.5*sin((vOP.z*1.9+n*2.2)*3.1); diffuseColor.rgb*=mix(vec3(.80,.72,.62),vec3(1.05,1.03,1.),clamp(r*.55+n*.7+.35,0.,1.)); }`); }; wood.customProgramCacheKey = () => 'wood';
  const w = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [1.36, 0], [1.385, .015], [1.39, .035], [1.38, .058], [1.355, .068], [0, .068]].map(q => new THREE.Vector2(...q)), 160), wood); w.receiveShadow = w.castShadow = true; g.add(w); return g;
}
export class Steam { constructor(n = 9) { this.root = new THREE.Group(); this.p = []; const g = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PM, uniforms: { a: { value: 0 }, s: { value: hash(i) * 40 }, ph: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float a,s,ph; varying vec2 u; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 p=u*2.-1.; float w=n(vec2(s,u.y*2.6-ph))*1.2-.6; float d=abs(p.x-w*.7)/(.16+.4*u.y); float k=exp(-d*d*2.2)*smoothstep(0.,.18,u.y)*smoothstep(1.,.35,u.y); k*=.35+.9*n(vec2(u.x*3.+s,u.y*3.5-ph*1.6)); float A=a*k; gl_FragColor=vec4(vec3(1.5,1.38,1.22)*A,A); }` })); m.renderOrder = 15; this.root.add(m); this.p.push(m); } } 
  set(a, t) { this.p.forEach((m, i) => { m.position.set((hash(i + 3) - .5) * 1.0, .62, (hash(i + 7) - .5) * .7); m.scale.set(.5, 1.15 + .4 * hash(i), 1); m.material.uniforms.a.value = a * (.35 + .35 * hash(i + 2)); m.material.uniforms.ph.value = t * (.35 + .2 * hash(i + 4)); }); } }
