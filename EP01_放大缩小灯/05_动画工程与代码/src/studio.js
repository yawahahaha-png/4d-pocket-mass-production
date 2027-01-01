import * as THREE from 'three';
import { quadVS, blendFS, brightFS, blurFS, finalFS } from './shaders/final.js';
import { halton } from './ease.js';
const V3 = THREE.Vector3;
const mat = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...extra });
export const hex = h => { const c = parseInt(h.slice(1), 16); return new V3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); };

export class Studio {
  constructor(canvas, w, h, { msaa = 4 } = {}) {
    this.w = w; this.h = h;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(w, h, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.localClippingEnabled = true;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    r.getContext().getExtension('EXT_float_blend');
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.sampleRT = new THREE.WebGLRenderTarget(w, h, { ...o, samples: msaa });
    this.accRT = new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.FloatType, depthBuffer: false });
    this.bl = [4, 8, 16, 32].map(k => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), { ...o, depthBuffer: false })));
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(20, 1080 / 1920, .05, 60);
    this.qs = new THREE.Scene(); this.qc = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs.add(this.quad);
    this.mBlend = mat(blendFS, { tA: null, w: 1 }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mBright = mat(brightFS, { tA: null, thr: 5 }); this.mBlur = mat(blurFS, { tA: null, d: new THREE.Vector2() });
    const z4 = () => new THREE.Vector4();
    this.mFinal = mat(finalFS, { tFG: null, tB0: this.bl[0][0].texture, tB1: this.bl[1][0].texture, tB2: this.bl[2][0].texture, tB3: this.bl[3][0].texture, bgA0: new V3(), bgA1: new V3(), bgB0: new V3(), bgB1: new V3(), maskC: new THREE.Vector2(540, 960), maskR: 1e5, maskSoft: 2, maskType: 0, burst: 0, burstRot: 0, burstGain: 1, burstC: new THREE.Vector2(540, 1120), ringR: z4(), ringA: 0, bubbles: 0, wm1: z4(), wm2: z4(), wmA: new THREE.Vector2(), wmCol: hex('#E2E4E7'), spotCol: new V3(1, 1, 1), spot: new THREE.Vector4(540, 960, 800, 0), lightMode: 1, bloom: 1, expo: 1, flash: 0, flashCol: new V3(1, 1, 1), fade: 0, vig: 0, mist: new V3(1340, 1500, .94), mistT: new V3(0, 1, 0) });
    this.U = this.mFinal.uniforms;
    this.key = new THREE.DirectionalLight(0xffffff, 0); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); Object.assign(this.key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 14 }); this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .01; this.key.shadow.radius = 3;
    this.scene.add(this.key, this.key.target); this.env = this.makeEnvs();
  }
  makeEnvs() {
    const P = new THREE.PMREMGenerator(this.renderer), out = {};
    const build = (bg, L, sigma = .012) => { const s = new THREE.Scene(); s.background = new THREE.Color(...bg);
      for (const [w, h, x, y, z, i, c = [1, 1, 1]] of L) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * i, c[1] * i, c[2] * i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
      return P.fromScene(s, sigma, .1, 100).texture; };
    // 高调柔光棚: 大面积顶光 + 两侧条形柔光箱 + 黑旗压出金属轮廓
    out.light = build([.25, .255, .265], [[9, 4, 0, 7, 1, 4.0], [2.6, 9, -7, 1, 3.2, 3.9], [1.7, 9, 7, .5, 2.6, 3.0], [3.0, 5, .6, 2.2, 8, 1.15], [10, 5, 0, 1, -9, .9], [1.5, 9, -3.9, 0, 7.6, .03], [2.0, 9, 4.6, 0, 7.0, .03], [12, 4, 0, -8, 0, .6], [12, 1.1, 0, -3.4, 7, .04]]);
    // 暗场: 细条轮廓光
    out.dark = build([.010, .011, .014], [[.7, 9, -7, 1, -1.2, 15, [.86, .93, 1]], [.55, 9, 7, 1, -1.8, 12, [1, .96, .9]], [5, .8, 0, 7.5, -1.5, 8], [1.1, 7, -5.2, 1.6, 5.4, 1.5], [6, .35, 1, -4, 5, .5]]);
    // 首秀: 暗底上的完整产品光
    out.hero = build([.05, .052, .058], [[7, 2.4, -1, 6, 2.6, 7], [2.4, 6, -6, 1.5, 4.6, 3.6], [1, 7, 7, 1, -1.4, 9], [1, 7, -7.4, .6, -1.6, 8, [.9, .95, 1]], [2, 5, 4.6, .5, 6, 1.4], [9, .5, 0, -2.4, 6, .9]]);
    out.warm = build([.36, .33, .29], [[9, 4, 0, 7, 1, 3.8, [1, .97, .92]], [3, 7, -7, 2, 3, 4.6, [1, .92, .80]], [1.6, 9, 7, .5, 3, 2], [9, 4, 0, 1, -9, 1.2, [1, .96, .9]], [1.2, 9, 3.8, 0, 7.5, .06], [12, 4, 0, -8, 0, 1, [1, .9, .76]]]);
    return out;
  }
  pass(m, target, clear = true) { const r = this.renderer; this.quad.material = m; r.setRenderTarget(target); if (clear) r.clear(); r.render(this.qs, this.qc); }
  setCam(c, lx = 0, ly = 0, jx = 0, jy = 0) {
    const k = this.cam; k.fov = THREE.MathUtils.radToDeg(2 * Math.atan(18 / c.focal)); const d = c.span / 2 / Math.tan(Math.atan(18 / c.focal));
    const ce = Math.cos(c.el), dir = new V3(Math.sin(c.az) * ce, Math.sin(c.el), Math.cos(c.az) * ce), T = new V3(...c.tgt);
    k.position.copy(T).addScaledVector(dir, d); k.near = Math.max(.02, d * .05); k.far = d + 30; k.up.set(0, 1, 0); k.lookAt(T); if (c.roll) k.rotateZ(c.roll); k.updateMatrixWorld(); k.updateProjectionMatrix();
    const e = k.projectionMatrix.elements, f = Math.max(.05, d + (c.focus || 0)); // focus: 相对目标点的对焦偏移
    if (c.sx) e[8] -= c.sx; if (c.sy) e[9] -= c.sy; // 画面内平移构图 (NDC)
    if (lx || ly) { const m = k.matrixWorld.elements; k.position.x += m[0] * lx + m[4] * ly; k.position.y += m[1] * lx + m[5] * ly; k.position.z += m[2] * lx + m[6] * ly; k.updateMatrixWorld(); e[8] -= e[0] * lx / f; e[9] -= e[5] * ly / f; }
    e[8] += jx / this.w * 2; e[9] += jy / this.h * 2; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); this.dist = d;
  }
  // N 次子采样: 时间(快门 180°) × 光圈圆盘 × 亚像素抖动 -> 物理景深、运动模糊与抗锯齿一次完成
  render(apply, t, N, fps) {
    const r = this.renderer, lens = N >= 8 ? 1 : 0, sh = .5 / fps; r.setClearColor(0, 0);
    if (N > 1) { r.setRenderTarget(this.accRT); r.clear(); }
    for (let i = 0; i < N; i++) {
      const st = apply(t + (N > 1 ? ((i + .5) / N - .5) * sh : 0)), c = st.cam;
      let lx = 0, ly = 0, jx = 0, jy = 0;
      if (N > 1) { const u = halton(i + 1, 2), v = halton(i + 1, 3) * Math.PI * 2, R = Math.sqrt(u) * (c.ap || 0) * lens; lx = R * Math.cos(v); ly = R * Math.sin(v); jx = halton(i + 1, 5) - .5; jy = halton(i + 1, 7) - .5; }
      this.setCam(c, lx, ly, jx, jy);
      if (st.shadow) { r.shadowMap.needsUpdate = true; const k = this.key; k.position.set(...st.keyPos); if (N > 1) { k.position.x += (halton(i + 1, 3) - .5) * .9; k.position.z += (halton(i + 1, 2) - .5) * .9; } k.target.position.set(0, 0, 0); k.target.updateMatrixWorld(); }
      r.setRenderTarget(this.sampleRT); r.clear(); r.render(this.scene, this.cam);
      if (N > 1) { this.mBlend.uniforms.tA.value = this.sampleRT.texture; this.mBlend.uniforms.w.value = 1 / N; this.pass(this.mBlend, this.accRT, false); }
    }
    const src = N > 1 ? this.accRT.texture : this.sampleRT.texture;
    if (this.U.bloom.value > 0) { this.mBright.uniforms.tA.value = src; this.pass(this.mBright, this.bl[0][0]);
      this.bl.forEach(([a, b], i) => { if (i) { this.mBlur.uniforms.tA.value = this.bl[i - 1][0].texture; this.mBlur.uniforms.d.value.set(0, 0); this.pass(this.mBlur, a); }
        for (let k = 0; k < 2; k++) { this.mBlur.uniforms.tA.value = a.texture; this.mBlur.uniforms.d.value.set((1 + k) / a.width, 0); this.pass(this.mBlur, b); this.mBlur.uniforms.tA.value = b.texture; this.mBlur.uniforms.d.value.set(0, (1 + k) / a.height); this.pass(this.mBlur, a); } }); }
    const st = apply(t); this.setCam(st.cam); this.U.tFG.value = src; this.pass(this.mFinal, null); return st;
  }
  project(v) { const p = v.clone().project(this.cam); return [(p.x * .5 + .5) * 1080, (.5 - p.y * .5) * 1920, p.z]; }
}
