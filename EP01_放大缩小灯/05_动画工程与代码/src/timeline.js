import * as THREE from 'three';
import { clamp, lerp, mix3, apple, inOut, expoOut, expoInOut, quartInOut, quartIn, smooth, backOut, seg, detent, pulse, hash } from './ease.js';
import { hex } from './studio.js';
import { EX, PARTS } from './scaleLightRig.js';
import { laser, coatU } from './shaders/materials.js';
const PI = Math.PI, BLUE = '#0A8FE0', AMB = '#FF9A1F', V = THREE.Vector3;
const WHITE = ['#FBFBFC', '#E9EAED'], DARK = ['#0B0D10', '#060709'], BLACK = ['#000000', '#000000'], SKY = ['#0A5C9E', '#1799D6'], WARM = ['#FCFBF8', '#EEEAE3'];

// 由字幕条号换算镜头边界, 换字幕文件即自动重排
export function buildShots(cue) {
  const c = n => cue[n - 1].t0, e = n => cue[n - 1].t1;
  const T = { cut: 3.8, s1c: c(3), s2a: c(4), s2b: c(5), s2c: c(7), s3: c(9), s4: c(12), s5a: c(16), s5b: c(18), s5c: c(19), s5d: c(22), s6a: c(23), s6b: c(24), s6c: c(26), s7a: c(29), s7b: c(31), s7c: c(34), s7d: c(37), s8: c(39), s9a: c(42), s9b: c(44), s10a: c(46), bento: e(47), fin: e(47) + 3.55, end: 150, c, e };
  const S = [['S01A', 0], ['S01B', T.cut], ['S01C', T.s1c], ['S02A', T.s2a], ['S02B', T.s2b], ['S02C', T.s2c], ['S03', T.s3], ['S04', T.s4], ['S05A', T.s5a], ['S05B', T.s5b], ['S05C', T.s5c], ['S05D', T.s5d], ['S06A', T.s6a], ['S06B', T.s6b], ['S06C', T.s6c], ['S07A', T.s7a], ['S07B', T.s7b], ['S07C', T.s7c], ['S07D', T.s7d], ['S08', T.s8], ['S09A', T.s9a], ['S09B', T.s9b], ['S10A', T.s10a], ['S10B', T.bento], ['S10C', T.fin]];
  T.shots = S.map(([id, t0], i) => ({ id, t0, t1: i + 1 < S.length ? S[i + 1][1] : T.end })); return T;
}
const VERT = -PI / 2; // 镜头朝上
export class Director {
  constructor(studio, W) { this.s = studio; this.w = W; this.T = W.T; }
  shot(t) { const L = this.T.shots; for (let i = L.length - 1; i >= 0; i--) if (t >= L[i].t0 - 1e-6) return L[i]; return L[0]; }
  base() { return { bg: WHITE, bgB: WHITE, mask: null, env: 'light', envI: 1, envR: 0, lm: 1, thr: 6, bloom: 1, expo: 1, rig: null, wm: [0, 0], wmx: 0, spot: null, burst: 0, show: {}, flash: 0, fc: '#FFFFFF', vig: 0, fade: 0, shadow: 0, mist: [1340, 1500, .94], mistT: [0, 1, 0], coat: 1, keyPos: [1.6, 5, 2.2] }; }
  // t: 子采样时间; sh: 由画面帧时间锁定的镜头 (运动模糊不会跨切点)
  apply(t, sh) {
    const q = this.base(), x = clamp(t, sh.t0, sh.t1); this[sh.id](x, x - sh.t0, sh.t1 - sh.t0, q); const { s, w } = this, U = s.U;
    const B = (k, a) => { U[k + '0'].value.copy(hex(a[0])); U[k + '1'].value.copy(hex(a[1])); }; B('bgA', q.bg); B('bgB', q.bgB);
    const m = q.mask; U.maskR.value = m ? m.r : 1e5; U.maskSoft.value = m ? m.soft : 1; U.maskType.value = m ? m.type : 0; if (m?.c) U.maskC.value.set(...m.c);
    U.burst.value = q.burst; if (q.burst) { U.burstRot.value = q.burstRot; U.burstGain.value = q.burstGain ?? 1; U.burstC.value.set(...q.burstC); U.ringR.value.set(...q.rings); U.ringA.value = q.ringA; U.bubbles.value = q.bubbles; }
    U.wmA.value.set(...q.wm); U.wm1.value.set(1085 + q.wmx, 1130, 178, 474); U.wm2.value.set(-30 - q.wmx * 1.4, 560, 300, 150); U.wmCol.value.copy(hex(q.lm > .5 ? '#DFE1E5' : '#16191E'));
    U.spot.value.set(...(q.spot ? q.spot.slice(0, 4) : [540, 960, 800, 0])); U.spotCol.value.copy(hex(q.spot?.[4] || '#FFFFFF')); U.lightMode.value = q.lm; U.bloom.value = q.bloom; U.expo.value = q.expo; U.flash.value = q.flash; U.flashCol.value.copy(hex(q.fc)); U.vig.value = q.vig; U.fade.value = q.fade; U.mist.value.set(...q.mist); U.mistT.value.set(...q.mistT); coatU.uCoat.value = q.coat; s.mBright.uniforms.thr.value = q.thr;
    const sc = s.scene; sc.environment = s.env[q.env]; sc.environmentIntensity = q.envI; sc.environmentRotation.set(q.envX || 0, q.envR, 0); s.key.intensity = q.key ?? (q.shadow ? 2.2 : 0); s.key.color.set(q.keyC || '#FFFFFF');
    w.rig.root.visible = !!q.rig; if (q.rig) w.rig.set(q.rig); for (const k in w.sets) w.sets[k].visible = !!q.show[k]; if (q.post) q.post(); this.q = q; return q;
  }
  /* ===== S01 经典掏道具 -> 径向坍缩暗场 ===== */
  S01A(t, u, d, q) {
    const pop = 1.15, r = backOut(1.5)(clamp((t - pop) / .95)), rs = expoOut((t - pop) / .55), b = smooth((t - pop) / .22), hit2 = pulse(t, 2.85, .05, .7), w = this.w, out = quartIn((t - 3.52) / .28);
    q.bg = SKY; q.lm = 0; q.mist = [1340, 1500, 0]; q.env = 'light'; q.envI = 1.02; q.thr = 7; q.bloom = .7; q.vig = .55;
    q.cam = { tgt: [0, 0, 0], span: 4.3 - .12 * seg(t, pop, 2.6), focal: 50, az: 0, el: .10, ap: .0 };
    const pin = backOut(1.3)(clamp((t - .12) / .7)), sq = 1 - .10 * smooth((t - .88) / .2) * (1 - smooth((t - 1.10) / .10)) + .09 * pulse(t, pop, .04, .32), shake = Math.sin(t * 46) * .012 * smooth((t - .62) / .2) * (1 - smooth((t - 1.05) / .12));
    w.pocket.root.position.set(shake, lerp(-2.9, -.97, pin) - .05 * seg(t, pop, 1.4) - 2.4 * out, 0); w.pocket.root.rotation.set(.13, -.36 + .05 * Math.sin(t * 1.5), .10 * (1 - pin) + .035); w.pocket.root.scale.set(.98 / Math.sqrt(sq), .98 * sq, .98);
    w.pocket.inM.color.set('#9BE4FF').multiplyScalar(1.4 + 5 * smooth((t - .6) / .6) + 3 * hit2); w.pocket.rays.material.uniforms.a.value = .25 * smooth((t - .6) / .5) + .75 * b; w.pocket.rays.material.uniforms.ph.value = t * 1.1;
    const fl = .035 * Math.sin((t - pop) * 2.1) * smooth((t - 2) / .6); w.blobA.position.set(.05, -2.02, -.1); w.blobA.scale.set(2.1 * pin, .8, 1); w.blobA.material.uniforms.a.value = .42 * pin * (1 - out); w.blobA.material.uniforms.c.value.set('#04335F');
    q.show = { pocket: 1, blobA: 1 };
    if (t > pop - .02) q.rig = { pos: [lerp(.0, .04, r), lerp(-1.18, .30, r) + fl, .05], rot: [lerp(2.6, .55, rs) + .04 * Math.sin(t * 1.7), lerp(-.3, .62, rs), lerp(-1.3, .68, rs) + .02 * Math.sin(t * 1.3)], scale: lerp(.16, 1.06, clamp(r, 0, 1.2)), clipY: t < pop + .30 ? -1.02 : -1e3, led: 0, lens: .05 * b };
    Object.assign(q, { burst: Math.max(.10 * smooth((t - .5) / .6), b) * (1 + .22 * hit2), burstRot: .16 * (t - pop) + .35 * seg(t, pop, 1.8), burstGain: 1.05, burstC: [540, 1100], ringA: .95 * b * (1 - .0 * u), bubbles: backOut(1.2)(clamp((t - pop - .12) / .8)), rings: [442 * backOut(1.1)(clamp((t - pop) / .75)), 322 * backOut(1.1)(clamp((t - pop - .07) / .75)), t > 2.85 ? 330 + 900 * expoOut((t - 2.85) / 1.1) : 0, 330 + 1300 * expoOut((t - pop) / 1.1)] });
    q.ringA *= 1; if (t > pop) q.flash = .55 * pulse(t, pop, .02, .22);
    // 硬切前的向内坍缩: 暗场自边缘收拢
    const k = clamp((t - 3.50) / .30); if (k > 0) { q.bgB = DARK; q.mask = { type: 0, r: lerp(1300, 0, k ** 2.2), soft: 3, c: [540, 1100] }; q.envI = lerp(1.02, .25, k); q.bubbles *= 1 - k; }
  }
  heroPose(t, k = 0) { return { pos: [.04, .30 - .30 * k, .05], rot: [.55 + .04 * Math.sin(t * 1.7), .62, .68 + .02 * Math.sin(t * 1.3)], scale: 1.06 }; }
  S01B(t, u, d, q) {
    const k = seg(t, 3.8, 5.2, inOut); q.coat = .45; Object.assign(q, { bg: DARK, lm: 0, env: 'dark', thr: 3.2, bloom: .8, vig: .3 });
    q.envI = lerp(.9, .62, seg(t, 3.8, 1)) + .9 * pulse(t, 3.8, .03, .5); q.envR = lerp(-.55, .75, seg(t, 4.0, 5, inOut));
    q.cam = { tgt: [0, .0 + .1 * (1 - k), 0], span: lerp(4.18, 3.15, k), focal: lerp(50, 105, k), az: lerp(0, -.10, k), el: lerp(.10, .04, k), ap: .02 * k }; q.rig = { ...this.heroPose(t, k), seam: 0 }; q.spot = [540, 1050, 900, .10 * k, '#1B2733'];
  }
  S01C(t, u, d, q) {
    const on = seg(t, this.T.s1c + 1.05, 1.3, smooth), k = seg(t, sh0(this, 'S01C'), d + .4, bezSlow);
    Object.assign(q, { bg: DARK, lm: 0, env: 'hero', thr: 3.2, bloom: .9, vig: .35 }); q.envI = lerp(.16, .80, seg(t, this.T.s1c + .2, 2.0, smooth)); q.envR = lerp(.9, -.35, k);
    q.cam = { tgt: [lerp(-.50, .02, k), lerp(.02, .08, k), .1], span: lerp(.92, 1.25, k), focal: 135, az: lerp(-.55, -.18, k), el: lerp(.16, .46, k), ap: .05, focus: -.16 }; q.rig = { rot: [.35, 0, 0], seam: .55 * on * (1 + .6 * pulse(t, this.T.s1c + 1.05, .05, .6)), seamC: BLUE, led: -.5 * on };
  }
  /* ===== S02 首秀 ===== */
  S02A(t, u, d, q) {
    const k = seg(t, sh0(this, 'S02A'), d, bezSlow), z = seg(t, sh0(this, 'S02A'), 1.6); Object.assign(q, { bg: DARK, lm: 0, env: 'hero', thr: 3.2, bloom: .8, vig: .35 }); q.envI = .92; q.envR = lerp(-.7, .42, k); q.spot = [540, 900, 900, .14, '#26323F'];
    q.cam = { tgt: [0, 0, 0], span: lerp(1.9, 3.45, z), focal: 105, az: lerp(-.30, .02, k), el: lerp(.02, .14, k), ap: .03, focus: lerp(.5, 0, seg(t, sh0(this, 'S02A') + .3, 1.2, inOut)), sy: -.02, sx: .05 }; q.rig = { pos: [0, .02 * Math.sin(t), 0], rot: [.50, .55, .92], scale: 1, seam: .30, seamC: BLUE, led: -.3, lens: .05 };
    const w = clamp((t - (sh0(this, 'S02A') + d - .30)) / .30); if (w > 0) { q.bgB = WHITE; q.mask = { type: 1, r: lerp(2250, -260, inOut(w)), soft: 170 }; if (w > .55) { q.env = 'light'; q.lm = 1; } }
  }
  S02B(t, u, d, q) {
    const a = sh0(this, 'S02B'), k = seg(t, a, d + 1, bezSlow), roll = seg(t, this.T.c(6) - .15, 1.3), drop = pulse(t, this.T.c(6) + .05, .12, .5); q.wm = [seg(t, a, 1.4), seg(t, a + .2, 1.4)]; q.wmx = 120 * (1 - seg(t, a, 2.4)); q.envR = lerp(-.4, .25, k);
    q.cam = { tgt: [0, 0, 0], span: lerp(3.0, 2.86, k), focal: 105, az: .0, el: .04, ap: .012, sx: .30, sy: .08 }; q.rig = { pos: [0, -.05 * drop, 0], rot: [.55 + roll * PI * 2, .16, VERT], seam: .32, seamC: AMB, led: .2 };
  }
  S02C(t, u, d, q) {
    const a = sh0(this, 'S02C'), k = seg(t, a, d + .5, bezSlow), f = seg(t, a + 1.35, 1.5, inOut); q.wm = [.7, 0]; q.envR = lerp(.75, -.5, k); q.env = 'hero'; q.envI = 1.0; q.bg = ['#FAFAFB', '#E6E8EB'];
    q.cam = { tgt: [-.70, lerp(-.02, .0, k), 0], span: lerp(1.16, 1.42, k), focal: 135, az: lerp(-.98, -1.24, k), el: lerp(.22, .10, k), ap: .085, focus: lerp(-.34, -.05, f), sy: .25, sx: -.13 }; q.mist = [1080, 1260, .96]; q.rig = { rot: [lerp(.25, .0, k), 0, .04], seam: .35, seamC: BLUE, lens: .06 + .16 * f, beamC: BLUE };
  }
  /* ===== S03 推钮微距 ===== */
  sw(t) { const T = this.T, f = detent(t, T.c(10) + .42, .5), b = detent(t, T.c(11) + .42, .5); return f - 2 * b; }
  S03(t, u, d, q) {
    const a = sh0(this, 'S03'), T = this.T, k = seg(t, a, 2.6), sl = seg(t, a + 1, d, bezSlow), f0 = T.c(10) + .58, b0 = T.c(11) + .58, s = this.sw(t), fwd = smooth((t - f0) / .08) * (1 - smooth((t - b0) / .08)), bwd = smooth((t - b0) / .08), sk = (pulse(t, f0, .01, .12) + pulse(t, b0, .01, .12));
    q.env = 'hero'; q.envI = 1.02; q.envR = lerp(.55, -.25, sl); q.wm = [.8, 0]; q.bg = ['#FAFAFB', '#E7E9EC'];
    q.cam = { tgt: [lerp(.10, .045, k) + .0012 * sk * Math.sin(t * 190), .165 + .0012 * sk * Math.cos(t * 230), .02], span: lerp(1.5, .86, k) - .05 * sl, focal: 135, az: lerp(-.72, -.30, k) + .10 * sl, el: lerp(.42, .74, k), ap: .05, focus: -.03, sy: .30 }; q.mist = [1120, 1330, .97];
    q.rig = { rot: [.10, 0, .05], sw: s, led: fwd * (1 + 1.2 * pulse(t, f0, .03, .5)) - bwd * (1 + 1.2 * pulse(t, b0, .03, .5)), seam: .18 + .5 * (pulse(t, f0, .03, .9) + pulse(t, b0, .03, .9)) + .18 * (fwd + bwd), seamC: bwd > .5 ? BLUE : AMB };
  }
  /* ===== S04 竖向爆炸 ===== */
  explode(t) { const T = this.T, a = T.c(13) - .05, b = T.c(15) + 2.35; return PARTS.map((_, i) => { const o = [7, 6, 5, 4, 2, 3, 1, 0][i]; return apple((t - a - i * .06) / 1.9) * (1 - expoInOut((t - b - o * .055) / .85)); }); }
  S04(t, u, d, q) {
    const a = sh0(this, 'S04'), T = this.T, up = seg(t, a, 1.9, inOut), ex = this.explode(t), m = ex[5], cr = seg(t, T.c(13) + .25, 2.9, inOut), wide = seg(t, T.c(14) - .35, 1.5), close = seg(t, T.c(15) + 2.5, 1.5, inOut), hit = T.c(15) + 3.42, fl = pulse(t, hit, .05, .9), sl = seg(t, a, d, bezSlow);
    q.wm = [1, .0]; q.wmx = -40 * sl; q.envR = lerp(-.5, .5, sl); q.envI = 1;
    const e0 = lerp(1.5, 3.1, up), cy = lerp(0, lerp(.95, -.85, cr), smooth(m * 1.4) * (1 - wide)); q.cam = { tgt: [0, cy * (1 - close), 0], span: lerp(lerp(lerp(e0, 3.35, smooth(m)), 5.45, wide), 2.95, close), focal: 85, az: lerp(-.3, .02, up) + .10 * Math.sin(sl * 3), el: lerp(.30, .07, up), ap: .012, sy: lerp(.02, .115, wide) * (1 - close) + .05 * close, sx: -.36 * close };
    const sp = m * .25 + .16 * Math.sin((t - T.c(13)) * 17) * Math.exp(-Math.max(0, t - T.c(13) - .25) * 2.6) * smooth(m * 3); q.rig = { rot: [lerp(.10, .55, up) + .10 * sl, lerp(0, .40, up) * (1 - .5 * close), lerp(.05, VERT + .14, up) - .10 * close], ex, spring: Math.max(-.12, sp - .12 * m), seam: .15 + .9 * fl + .25 * close, seamC: AMB, led: .3, lens: .05 * m };
  }
  /* ===== S05 玻尔半径 ===== */
  S05A(t, u, d, q) {
    const a = sh0(this, 'S05A'), k = seg(t, a, d + .5, bezSlow), z = seg(t, a, 2.0), on = seg(t, this.T.c(17) - .2, 1.6, smooth); q.wm = [1, 0]; q.envR = lerp(.5, -.3, k);
    q.cam = { tgt: [-.40, 0, 0], span: lerp(2.6, 1.98, z) - .12 * k, focal: 100, az: lerp(-.42, .12, z) + .06 * k, el: lerp(.20, .10, k), ap: .03, sy: .02, sx: -.02 }; q.rig = { rot: [0, 0, .30], cut: true, seam: .3 + .5 * on, seamC: BLUE, lens: .12 + .6 * on, beam: .0 }; q.show = { streaks: on > .01 };
    q.post = () => { const L = this.w.streaks; L.m.parent !== this.w.rig.root && this.w.rig.root.add(L.m); L.set((v, i) => { const A = hash(i * 3) * PI * 2 + v * 9 * (hash(i + 2) > .5 ? 1 : -1), x = lerp(-.63, -.40, v), r = lerp(.19, .09, v) * (.55 + .4 * hash(i + 9)); return new V(x, Math.cos(A) * r, Math.sin(A) * r * .9); }, { color: '#1AA0FF', gain: 10, size: .0032, len: .016, show: .8 * on, ph: (t - a) * .28 }); };
  }
  S05B(t, u, d, q) {
    const a = sh0(this, 'S05B'), k = seg(t, a, 2.3), g = clamp((t - a - 1.9) / (d - 1.9)), go = g ** 2.1; q.wm = [1 - go, 0]; q.envR = lerp(-.3, .9, seg(t, a, d, bezSlow)); q.env = 'hero'; q.envI = 1.05;
    q.cam = { tgt: [lerp(-.50, -.34, go), 0, 0], span: lerp(lerp(1.35, 1.02, k), .05, go), focal: lerp(100, 42, go), az: lerp(lerp(.35, -.62, k), -PI / 2, inOut(g)), el: lerp(lerp(.5, .26, k), 0, inOut(g)), ap: .03 * (1 - g), focus: -.05, sy: .24 * (1 - inOut(g)) }; q.mist = [lerp(1080, 1500, go), lerp(1290, 1700, go), .96 * (1 - go)]; q.rig = { rot: [t * .22, 0, 0], only: ['03_copper_qed_cavity'], lens: 0, seamC: BLUE };
    q.show = { disc: 1 }; q.post = () => { const D = this.w.disc; D.position.set(-.33, 0, 0); D.rotation.y = -PI / 2; D.material.color.set('#2AB4FF').multiplyScalar(.6 + 5 * smooth(g * 1.3)); D.scale.setScalar(.10); }; q.flash = expoInOut((t - a - d + .42) / .42); q.fc = '#0C86CF'; q.bloom = 1 + 1.5 * g;
  }
  lat(t) { const T = this.T; return { yw: lerp(1.52, -1.62, quartInOut((t - T.c(20) + .1) / 4.2)) }; }
  S05C(t, u, d, q) {
    const a = sh0(this, 'S05C'), T = this.T, k = seg(t, a, d + 1, bezSlow), L = this.w.lattice, { yw } = this.lat(t), run = smooth((t - T.c(20) + .1) / .5) * (1 - smooth((t - T.c(20) - 3.9) / .4)); Object.assign(q, { bg: ['#0A0C10', '#050608'], lm: 0, env: 'hero', thr: 2.6, bloom: .95, vig: .45 }); q.envI = .75; q.envR = lerp(0, .8, k); q.flash = .9 * (1 - seg(t, a, .55)); q.fc = '#0C86CF'; q.spot = [540, 1000, 820, .35, '#0C1C2C'];
    q.cam = { tgt: [0, .02, 0], span: lerp(lerp(2.5, 4.95, seg(t, a, 2.4)), 4.55, k), focal: lerp(50, 85, seg(t, a, 2.4)), az: lerp(-.2, .55, k), el: lerp(.02, .24, seg(t, a, 3)), ap: .045, sy: .0 }; q.show = { lattice: 1, streaks: run > .01 };
    L.root.position.set(0, 0, 0); L.root.rotation.set(0, lerp(.35, .95, k), 0); L.root.scale.setScalar(1);
    q.post = () => { L.set({ yw, s: .54, wave: seg(t, T.c(19) + 1.0, 1.2, smooth) * (1 - smooth((t - T.c(20) - 4.0) / .5)), ph: t, tint: 1, a: 1 }); const S = this.w.streaks; S.m.parent !== this.s.scene && this.s.scene.add(S.m); S.set((v, i) => { const A = hash(i * 7) * PI * 2, r = .42 + 1.25 * v, y = yw + .03 + (hash(i + 4) * .5) * v + .12 * Math.sin(v * 5 + i); return new V(Math.cos(A + v * .8) * r, y, Math.sin(A + v * .8) * r); }, { color: '#F5B95A', gain: 9, size: .006, len: .045, show: run * .8, ph: (t - a) * .55 }); };
  }
  sc22(t) { const a = this.T.c(22); return -2 * quartInOut((t - a - .25) / 1.55) + 4 * quartInOut((t - a - 2.15) / 2.1); } // log10 倍率
  S05D(t, u, d, q) {
    const a = sh0(this, 'S05D'), L = this.w.lattice, lg = this.sc22(t), sc = 10 ** (lg * (lg < 0 ? .36 : .26)), am = smooth(lg / 1.2); Object.assign(q, { bg: ['#0A0C10', '#050608'], lm: 0, env: 'hero', thr: 2.6, bloom: .95, vig: .45 }); q.envI = .75; q.envR = .8 + .3 * seg(t, a, d, bezSlow); q.spot = [540, 900, 760, .4, '#0C1C2C']; q.spot[4] = am > .5 ? '#2A1C0A' : '#0C1C2C'; q.spot[3] = .4 * Math.abs(am - .5) * 2;
    q.cam = { tgt: [0, 0, 0], span: 4.0, focal: 85, az: .55 + .1 * seg(t, a, d, bezSlow), el: .24, ap: .05, sy: -.09 }; q.show = { lattice: 1 }; L.root.position.set(0, 0, 0); L.root.rotation.set(0, .95 + .55 * seg(t, a, d, bezSlow), 0); L.root.scale.setScalar(sc * .80); q.post = () => L.set({ yw: -9, s: 1, wave: 0, ph: t, tint: .85, c1: [lerp(.05, 1.5, am), lerp(.9, .5, am), lerp(3.2, .05, am)], gs: 1 - am, warm: am, bright: 1 }); q.bloom = lerp(.95, .55, am); q.mistT = [330, 640, .93 * am];
    q.flash = .9 * expoInOut((t - a - d + .4) / .4); q.fc = '#FBFBFC';
  }
  /* ===== S06 拉曼 + Q1 ===== */
  sample(t, { tilt = .62, spin = 0, s = 1, rings = 0, scan = 0, y = 9, pos = [0, 0, 0] }) { const S = this.w.sample; S.root.position.set(...pos); S.root.rotation.set(tilt, 0, -.16); S.in.rotation.y = spin; S.in.scale.setScalar(s); S.grid.material.uniforms.a.value = scan; S.grid.position.set(0, 0, 0); S.grid.visible = scan > .002; S.grid.position.y = y; laser.uScanY.value = 99; laser.uScanA.value = 0;
    S.rings.forEach((r, i) => { const on = seg(t, this.T.s6c + .15 + i * .12, 1.0), ph = Math.sin(t * 2.6 + i * 2.09); r.visible = rings * on > .01; r.scale.setScalar(s * (1 + .012 * ph) * lerp(1.35, 1, on)); r.position.y = s * (.235 + i * .045 + .055 * ph); r.material.color.set(r.userData.c).multiplyScalar(lerp(.1, 5.5, rings * on)); }); }
  S06A(t, u, d, q) {
    const a = sh0(this, 'S06A'), k = seg(t, a, d + 1, bezSlow), z = seg(t, a, 1.8), sc = smooth((t - a - .9) / .5) * (1 - smooth((t - a - 4.0) / .4)), y = lerp(.42, -.34, quartInOut((t - a - 1.0) / 3.1)); q.wm = [1, 0]; q.envR = lerp(-.6, .5, k); q.flash = 1 - seg(t, a, .5); q.fc = '#FBFBFC'; q.shadow = 0;
    q.cam = { tgt: [0, 0, 0], span: lerp(2.3, 2.95, z), focal: 100, az: lerp(-.5, .08, z) + .08 * k, el: .22, ap: .03, sy: .02, sx: -.02 }; q.show = { sample: 1, blobA: 1 }; const B = this.w.blobA; B.position.set(0, -.86, 0); B.scale.set(1.9, 1.0, 1); B.material.uniforms.a.value = .22; B.material.uniforms.c.value.set('#1B2430'); q.post = () => { this.sample(t, { spin: .5 + .5 * k, scan: sc, y }); laser.uScanY.value = y * .86; laser.uScanA.value = sc; };
  }
  S06B(t, u, d, q) {
    const a = sh0(this, 'S06B'), T = this.T, z = seg(t, a, 1.8), k = seg(t, a, d + .6, bezSlow), b = seg(t, T.c(25) - .15, 1.5), on = seg(t, a + .5, 1.0, smooth); q.wm = [.8 * b, 0]; q.env = 'hero'; q.envI = 1.15; q.envR = lerp(-1.9, -1.1, k); q.thr = 5; q.bloom = .9;
    q.cam = { tgt: [-.285, lerp(-.005, 0, k), 0], span: lerp(lerp(.60, .30, z), .66, b), focal: 135, az: -PI / 2 + lerp(.62, .30, k), el: lerp(-.10, .30, z) - .10 * k, ap: lerp(.055, .03, b), focus: lerp(-.16, 0, seg(t, a + .2, 1.3, inOut)), sy: lerp(.12, -.16, b), roll: lerp(.14, 0, z) }; q.mist = [lerp(1060, 1380, b), lerp(1270, 1530, b), .96]; q.rig = { only: ['04a_q1_pcb'] }; q.show = { traces: 1 }; q.post = () => { const n = this.w.traces.m.material.uniforms; n.a.value = on; n.ph.value = (t - a) * .55 + 1.1 * Math.max(0, t - T.c(25)) ** 1.25; n.mode.value = 0; };
  }
  S06C(t, u, d, q) {
    const a = sh0(this, 'S06C'), T = this.T, k = seg(t, a, d + 1, bezSlow), s = lerp(1, .46, backOut(.7)(clamp((t - T.c(27) - .25) / 1.5))), z = seg(t, a, 1.6); q.wm = [1, 0]; q.envR = lerp(.5, -.4, k);
    q.cam = { tgt: [0, .02, 0], span: lerp(3.3, 2.95, z), focal: 100, az: lerp(.6, .0, z) - .12 * k, el: lerp(.45, .24, z), ap: .025, sy: .10 }; q.show = { sample: 1, blobA: 1 }; const B = this.w.blobA; B.position.set(0, -.86, 0); B.scale.set(1.9 * s, 1.0 * s, 1); B.material.uniforms.a.value = lerp(.10, .22, s); B.material.uniforms.c.value.set('#1B2430'); q.post = () => this.sample(t, { spin: 1.1 + .6 * k, rings: 1, s });
  }
  /* ===== S07 能量闭环 ===== */
  flow(t, dir, show, color, ph, gain = 9) { const S = this.w.streaks; S.m.parent !== this.w.rig.root && this.w.rig.root.add(S.m); S.set((v, i) => { const A = hash(i * 7) * PI * 2, R = Math.sqrt(hash(i + 50)); let x, y, z;
      if (v < .42) { const k = v / .42; x = lerp(-2.1, -.77, k); const r = lerp(.52, .15, k) * R; y = Math.cos(A) * r; z = Math.sin(A) * r; } else if (v < .62) { const k = (v - .42) / .2; x = lerp(-.77, -.32, k); const r = lerp(.15, .075, k) * R; y = Math.cos(A) * r; z = Math.sin(A) * r * .6 + .012; } else if (v < .72) { const k = smooth((v - .62) / .1); x = lerp(-.32, -.04, (v - .62) / .1); y = lerp(Math.cos(A) * .07 * R, (hash(i + 3) - .5) * .026, k); z = lerp(.02, .152, k); } else { const k = (v - .72) / .28; x = lerp(-.04, .58, k); y = (hash(i + 3) - .5) * .026; z = .152; } return new V(x, y, z); }, { color, gain: gain * .6, size: .0042, len: .034, show, ph, dir }); }
  S07rig(t) { const T = this.T, sw = -1 + 2 * detent(t, T.c(34) + .35, .5); return { rot: [0, .10, VERT], cut: true, hide: [], sw }; }
  S07A(t, u, d, q) {
    const a = sh0(this, 'S07A'), T = this.T, z = seg(t, a, 2), k = seg(t, a, d + 9, bezSlow), on = seg(t, a + .7, 1.4, smooth), f = seg(t, a + 1.8, 1.6, smooth); q.wm = [1, 0]; q.envR = lerp(-.6, .1, k); q.cam = { tgt: [0, 0, 0], span: lerp(2.5, 3.02, z), focal: 70, az: lerp(-.5, .10, z) + .06 * k, el: lerp(.18, .07, z), ap: .014, sx: .32, sy: -.10 };
    q.rig = { ...this.S07rig(t), seam: .35, seamC: BLUE, lens: .5 * on, beam: .62 * on, beamLen: 2.0, beamR: .34, beamC: BLUE, beamK: .8, ph: t * .7, led: -.8 }; q.show = { streaks: f > .01, charge: 1 }; q.post = () => { this.flow(t, 1, f, '#F0A030', (t - a) * .34); this.chg(.06 + .10 * seg(t, T.c(30), 4, inOut), f, AMB, t); };
  }
  chg(lv, a, c, t) { const n = this.w.charge.m.material.uniforms; n.lv.value = lv; n.a.value = a; n.c.value.set(c); n.ph.value = t; }
  lv31(t) { const T = this.T; return lerp(.16, .942, smooth((t - T.c(31) - .6) / (T.c(33) + 1.6 - T.c(31) - .6))); }
  S07B(t, u, d, q) {
    const a = sh0(this, 'S07B'), T = this.T, z = seg(t, a, 2.2), cd = seg(t, T.c(32) - .2, 3.0, inOut), k = seg(t, a, d, bezSlow); q.wm = [1, 0]; q.envR = lerp(.1, .6, k); q.cam = { tgt: [0, lerp(.02, -.16, cd) * z, 0], span: lerp(3.0, lerp(2.55, 2.2, cd), z), focal: 85, az: lerp(.14, .30, k), el: lerp(.07, .13, k), ap: .022, sx: .34, sy: lerp(-.10, .04, cd) };
    q.rig = { ...this.S07rig(t), seam: .35, seamC: AMB, lens: .5, beam: .6, beamLen: 2.0, beamR: .34, beamC: BLUE, beamK: .8, ph: t * .7, led: -.8 }; q.show = { streaks: 1, charge: 1 }; q.post = () => { this.flow(t, 1, 1, '#F0A030', (t - T.s7a) * .34); this.chg(this.lv31(t), 1, AMB, t); };
  }
  S07C(t, u, d, q) {
    const a = sh0(this, 'S07C'), T = this.T, z = seg(t, a, 2.0, inOut), hit = T.c(34) + .5, on = smooth((t - hit) / .1), p = seg(t, T.c(35) - .3, 1.6, smooth), up = seg(t, T.c(35), 2.4, inOut), g = backOut(1.0)(clamp((t - T.c(36) - .15) / 2.1)), k = seg(t, a, d, bezSlow), L = this.w.lattice; q.wm = [1, 0]; q.envR = lerp(.6, .0, k);
    q.cam = { tgt: [lerp(.05, 0, up), lerp(lerp(-.16, .02, z), .62, up), 0], span: lerp(lerp(2.2, 1.45, z), 3.75, up), focal: 85, az: lerp(.30, .02, up), el: lerp(.13, .05, up), ap: .02 * (1 - up) + .012, sx: lerp(.34, .22, up), sy: lerp(.04, .06, up) };
    q.rig = { ...this.S07rig(t), seam: .3 + .5 * pulse(t, hit, .03, .8), seamC: on > .5 ? AMB : BLUE, lens: lerp(.2, .9, p), beam: .72 * p, beamLen: 1.9, beamR: .48, beamC: AMB, beamK: .75, ph: -t * .9, led: on > .5 ? 1 : -.8 }; q.show = { streaks: 1, charge: 1, lattice: up > .02 };
    q.post = () => { this.flow(t, on > .5 ? -1 : 1, lerp(1 - on, 1, p), '#F5A020', (t - T.s7a) * .36 * 1, 7); this.chg(lerp(.942, .36, seg(t, T.c(35) - .2, 5, inOut)), 1, AMB, t); if (up > .02) { L.root.position.set(0, 1.52, 0); L.root.rotation.set(.1, .5 + k * 1.1, 0); L.root.scale.setScalar(lerp(.10, .36, g) * smooth(up * 2)); L.set({ yw: -9, s: 1, ph: t, tint: .8, c1: [1.6, .55, .04], bright: .8, gs: 0, warm: 1 }); } };
  }
  S07D(t, u, d, q) {
    const a = sh0(this, 'S07D'), T = this.T, b = T.c(38) - .12, A = t >= b, v = t - (A ? b : a), z = seg(v, 0, 1.1), k = seg(v, 0, 3, bezSlow), col = A ? AMB : BLUE; q.wm = [0, 0]; q.envR = A ? lerp(.4, -.4, k) : lerp(-.4, .4, k); q.bg = A ? ['#FDFBF7', '#F1E9DC'] : ['#F8FBFD', '#DFE8EF']; q.spot = [540, 1080, 620, .5 * z, A ? '#FFE2B0' : '#BFE2F8']; q.flash = .5 * (1 - seg(v, 0, .3));
    q.cam = { tgt: [0, 0, 0], span: A ? lerp(3.7, 2.95, z) - .08 * k : lerp(2.7, 3.05, z) + .08 * k, focal: 100, az: A ? .25 : -.25, el: .10, ap: .015, sy: .02 }; q.rig = { rot: [.5, .22 * (A ? 1 : -1), A ? VERT - .62 : VERT - .24], pos: [A ? .02 : .30, A ? -.52 : -.62, 0], seam: .9 + .35 * Math.sin(v * 5), seamC: col, lens: .9, beam: .75 * z, beamLen: 2.4, beamR: .62, beamC: col, beamK: .75, ph: A ? -v : v, sw: A ? 1 : -1, led: A ? 1 : -1 };
    q.show = { streaks: 1 }; q.post = () => { const S = this.w.streaks; S.m.parent !== this.w.rig.root && this.w.rig.root.add(S.m); S.set((n, i) => { const g = hash(i * 7) * PI * 2, R = Math.sqrt(hash(i + 50)), x = lerp(-2.6, -.78, n), r = lerp(.56, .14, n) * R; return new V(x, Math.cos(g) * r, Math.sin(g) * r); }, { color: A ? '#F39A18' : '#1496EE', gain: 9, size: .006, len: .05, ph: v * .8 + 2, dir: A ? -1 : 1, show: z }); };
  }
  /* ===== S08 缩小汽车 ===== */
  carK(t) { return expoInOut((t - this.T.c(40) + .55) / 2.5); }
  S08(t, u, d, q) {
    const a = sh0(this, 'S08'), T = this.T, W = this.w, z = seg(t, a, 2.0), c = this.carK(t), L = lerp(2.75, .70, c), k = seg(t, a, d, bezSlow), bm = smooth((t - a - 1.1) / .5) * (1 - .6 * smooth((t - T.c(41) - .6) / .8)), kf = backOut(1.0)(clamp((t - T.c(40) - 1.0) / 1.0)), cl = seg(t, T.c(40) + .2, 3.4, inOut);
    q.wm = [.9, 0]; q.envR = lerp(-.5, .5, k); q.shadow = 1; q.key = 1.5; q.keyPos = [2.0, 5, 2.6]; q.envI = .9; q.cam = { tgt: [lerp(0, .13, cl), lerp(.66, .30, cl), 0], span: lerp(lerp(4.0, 4.6, z), 2.15, cl), focal: 85, az: lerp(.35, .62, k), el: lerp(.16, .30, cl), ap: lerp(.02, .035, cl), sy: lerp(.02, .30, cl) };
    const sw = -detent(t, a + .55, .5); q.rig = { pos: [lerp(.66, .62, cl), lerp(lerp(3.0, 2.02, seg(t, a, 1.5)), 1.50, cl), lerp(0, -.20, cl)], rot: [.55, -.12, 1.17], sw, led: -smooth((t - a - .7) / .1), seam: .3, seamC: BLUE, lens: .9 * bm, beam: .78 * bm, beamLen: lerp(1.95, 1.25, cl), beamR: lerp(1.25, .50, c), beamC: BLUE, beamK: .7, ph: t * .8 };
    q.show = { car: 1, floor: 1, fob: kf > .01, blobA: 1, blobB: kf > .01 }; W.car.scale.setScalar(L); W.car.position.set(lerp(0, -.10, c), 0, lerp(0, .0, c)); W.car.rotation.y = lerp(-.55, -.85, k) + c * .0 + .0; W.fob.position.set(.50, lerp(-.25, 0, kf), .20); W.fob.rotation.y = -.5 + .4 * (1 - kf); W.fob.scale.setScalar(Math.max(.001, .92 * clamp(kf)));
    W.blobA.position.set(W.car.position.x, .002, 0); W.blobA.scale.set(L * 1.25, L * 1.25, 1); W.blobA.material.uniforms.a.value = lerp(.75, .5, c); W.blobA.material.uniforms.c.value.set('#10151C'); W.blobB.position.set(.50, .002, .20); W.blobB.scale.set(.62, .95, 1); W.blobB.material.uniforms.a.value = .55 * clamp(kf); q.post = () => { W.floor.material.opacity = .26; };
  }
  /* ===== S09 放大铜锣烧 ===== */
  doraK(t) { return backOut(1.1)(clamp((t - this.T.c(43) + 1.25) / 2.0)); }
  S09A(t, u, d, q) {
    const a = sh0(this, 'S09A'), W = this.w, z = seg(t, a, 1.8), g = this.doraK(t), s = lerp(.15, .76, g), k = seg(t, a, d, bezSlow), bm = smooth((t - a - 1.0) / .5) * (1 - .55 * smooth((t - this.T.c(43) - 1.4) / .8)), cl = seg(t, this.T.c(43) - .6, 3.2, inOut); q.bg = WARM; q.env = 'warm'; q.envI = .92; q.envR = lerp(.5, -.3, k); q.shadow = 1; q.key = 1.9; q.keyC = '#FFE9C8'; q.keyPos = [-2.6, 4.2, 1.6]; q.wm = [.7, 0];
    q.cam = { tgt: [0, lerp(.62, .42, cl), 0], span: lerp(lerp(3.1, 4.0, z), 3.5, cl), focal: 85, az: lerp(-.25, .18, k), el: lerp(.52, .36, z) - .05 * cl, ap: .035, sy: lerp(.08, .24, cl) }; q.mist = [lerp(1240, 1040, cl), lerp(1440, 1230, cl), .96];
    q.rig = { pos: [lerp(1.7, lerp(.56, .62, cl), z), lerp(2.6, lerp(1.86, 1.84, cl), z), -.15], rot: [.55, -.10, .98], sw: detent(t, a + .55, .5), led: smooth((t - a - .7) / .1), seam: .35, seamC: AMB, lens: .9 * bm, beam: .72 * bm, beamLen: 1.5, beamR: .80, beamC: AMB, beamK: .62, ph: -t * .8 };
    q.show = { dora: 1, plate: 1, floor: 1, blobA: 1, steam: 1 }; W.dora.position.set(0, .088, 0); W.dora.scale.setScalar(s); W.dora.rotation.y = .4 + .5 * k; W.plate.position.set(0, 0, 0); W.plate.scale.setScalar(1); W.blobA.position.set(0, .002, 0); W.blobA.scale.set(3.5, 3.5, 1); W.blobA.material.uniforms.a.value = .42; W.blobA.material.uniforms.c.value.set('#3A2A18'); q.post = () => { W.floor.material.opacity = .22; W.steam.root.position.set(0, .15, 0); W.steam.root.rotation.y = q.cam.az; W.steam.set(.34 * smooth((g - .6) / .4), t); };
  }
  S09B(t, u, d, q) {
    const a = sh0(this, 'S09B'), W = this.w, z = seg(t, a, 2.4), k = seg(t, a, d, bezSlow); q.env = 'light'; q.envR = lerp(-.5, .4, k); q.shadow = 1; q.key = 1.4; q.keyPos = [-2.2, 5, 2.6]; q.wm = [1, 0]; q.cam = { tgt: [0, .60, 0], span: lerp(2.7, 4.15, z) - .1 * k, focal: 85, az: lerp(-.30, .10, k), el: lerp(.10, .17, z), ap: .03, sy: -.085 }; q.mist = [1400, 1530, .94];
    q.rig = { pos: [0, .841, -.35], rot: [.5, 0, VERT], seam: .45, seamC: AMB, lens: .15, led: .6, sw: 1, cast: true }; q.show = { car: 1, dora: 1, floor: 1, blobA: 1, blobB: 1, blobC: 1 }; W.car.scale.setScalar(.66); W.car.position.set(-.47, 0, .38); W.car.rotation.y = -.72; W.dora.scale.setScalar(.40); W.dora.position.set(.47, -.003, .30); W.dora.rotation.y = .8;
    const b = (m, x, y, sx, sy, o) => { m.position.set(x, .002, y); m.scale.set(sx, sy, 1); m.material.uniforms.a.value = o; m.material.uniforms.c.value.set('#141A22'); }; b(W.blobA, -.47, .38, .85, .85, .6); b(W.blobB, .47, .30, 1.1, 1.1, .6); b(W.blobC, 0, -.35, .62, .62, .7); q.post = () => { W.floor.material.opacity = .22; };
  }
  /* ===== S10 发售 ===== */
  S10A(t, u, d, q) { const a = sh0(this, 'S10A'), z = seg(t, a, 2.2), k = seg(t, a, d, bezSlow), h = pulse(t, this.T.c(47), .05, 1); q.wm = [1, 1]; q.envR = lerp(-.7, .35, k); q.cam = { tgt: [0, 0, 0], span: lerp(2.3, 3.0, z), focal: 105, az: lerp(-.35, 0, z), el: .07, ap: .02, sy: -.02 }; q.rig = { pos: [0, .015 * Math.sin(t * 1.3), 0], rot: [lerp(-.6, .55, z), .58, .80], seam: .4 + .6 * h, seamC: AMB, lens: .12 + .3 * h, beamC: AMB, led: .8, sw: 1 }; }
  S10B(t, u, d, q) { const a = sh0(this, 'S10B'); q.wm = [.6 * seg(t, a, 1), .6 * seg(t, a, 1)]; q.cam = { tgt: [0, 0, 0], span: 3, focal: 100, az: 0, el: 0 }; }
  S10C(t, u, d, q) { const a = sh0(this, 'S10C'), k = seg(t, a, d + .5, bezSlow), on = seg(t, a + .12, 1.6, smooth); Object.assign(q, { bg: BLACK, lm: 0, env: 'dark', thr: 3, bloom: .6 }); q.coat = .22; q.mist = [1340, 1500, 0]; q.envI = .36 * on; q.envR = lerp(-.45, .05, k); q.envX = .1; q.cam = { tgt: [0, 0, 0], span: lerp(3.5, 3.3, k), focal: 105, az: -.06, el: .03, ap: .01, sy: .27 }; q.rig = { rot: [.5, .46, .70], seam: 0 }; q.fade = smooth((t - (a + d - .5)) / .45); }
}
const bezSlow = x => { x = clamp(x); return 1 - (1 - x) ** 1.9; };
const sh0 = (D, id) => D.T.shots.find(s => s.id === id).t0;
