import * as THREE from 'three';
import { library, beamMat, glow, glassMat } from './shaders/materials.js';
const MM = .01; // 1 世界单位 = 100 mm
export const PARTS = ['01_lens_and_sensor','02_flared_head_shell','03_copper_qed_cavity','04a_q1_pcb','04b_red_switch_assembly','05_yellow_handle_barrel','06a_energy_core','06b_magnetic_tailcap'];
// 爆炸态沿光轴位移(mm) 与推钮侧向弹出
export const EX = { X: [-112, -79, -23, -8, 12, 12, 101, 112], Y: [0, 0, 0, 0, 36, 0, 0, 0] };
export class Rig {
  constructor() { this.root = new THREE.Group(); this.root.rotation.order = 'ZYX'; this.g = {}; this.mats = library(); this.clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e3); }
  async load(loader, base) {
    for (const p of [...PARTS, 'cutaway']) { const s = (await loader.loadAsync(`${base}parts/${p}.glb`)).scene, g = new THREE.Group(); s.scale.setScalar(10); g.add(s); this.g[p] = g; this.root.add(g);
      s.traverse(o => { if (!o.isMesh) return; const m = this.mats[o.material.name]; if (!m) console.error('no material', o.material.name); o.material = m; m.clippingPlanes = [this.clip]; o.castShadow = m !== this.mats.sapphire; o.receiveShadow = false; if (m === this.mats.sapphire) o.renderOrder = 5; }); }
    this.n = {}; this.root.traverse(o => { if (o.name) this.n[o.name] = o; });
    const sw = this.g['04b_red_switch_assembly'], ring = (x, r, w, part) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * MM, r * MM, w * MM, 96, 1, true), this.seamM); m.rotation.z = Math.PI / 2; m.position.x = x * MM; this.g[part].add(m); return m; };
    this.seamM = glow('#FFFFFF', 1); this.seamM.side = 2; this.seamM.clippingPlanes = [this.clip];
    this.seams = [ring(-38.35, 19.62, .55, '02_flared_head_shell'), ring(-24, 17.12, .7, '05_yellow_handle_barrel'), ring(67, 17.12, .7, '06b_magnetic_tailcap'), ring(70.42, 17.06, .4, '06b_magnetic_tailcap')];
    // 推钮槽底部发光环
    const sh = new THREE.Shape(), st = (S, L, R) => { S.moveTo(-L, -R); S.lineTo(L, -R); S.absarc(L, 0, R, -Math.PI / 2, Math.PI / 2); S.lineTo(-L, R); S.absarc(-L, 0, R, Math.PI / 2, Math.PI * 1.5); };
    st(sh, 9.95 * MM, 5.85 * MM); const hole = new THREE.Path(); st(hole, 9.95 * MM, 5.35 * MM); sh.holes.push(hole);
    const sl = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), this.seamM); sl.rotation.x = -Math.PI / 2; sl.position.set(-2.95 * MM, 15.56 * MM, 0); this.g['05_yellow_handle_barrel'].add(sl); this.seams.push(sl);
    // 镜组内部第二片镜与发光面
    const el = new THREE.Mesh(new THREE.SphereGeometry(.16, 48, 16, 0, Math.PI * 2, 0, .82), glassMat({ base: .0, boost: 1.1, ior: 2.0 })); el.rotation.z = Math.PI / 2; el.position.x = -.59; el.renderOrder = 4; el.material.clippingPlanes = [this.clip]; this.g['01_lens_and_sensor'].add(el); this.inner = el;
    this.lensM = new THREE.ShaderMaterial({ clipping: true, uniforms: { c: { value: new THREE.Color() }, i: { value: 0 } }, vertexShader: `#include <clipping_planes_pars_vertex>\nvarying vec2 u; void main(){ u=uv*2.-1.; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition; \n#include <clipping_planes_vertex>\n}`, fragmentShader: `#include <clipping_planes_pars_fragment>\nuniform vec3 c; uniform float i; varying vec2 u; void main(){ \n#include <clipping_planes_fragment>\n float r=length(u); float g=pow(max(1.-r,0.),1.4); float w=.5+.5*cos(r*34.); gl_FragColor=vec4(vec3(.006,.012,.026)+c*i*(g*1.5+.10*w*(1.-r)+.05)+mix(c,vec3(1.),.7)*i*pow(g,4.)*2.2,1.); }` }); this.lensM.clippingPlanes = [this.clip]; const d = new THREE.Mesh(new THREE.CircleGeometry(.085, 48), this.lensM); d.rotation.y = -Math.PI / 2; d.position.x = -.6665; this.g['01_lens_and_sensor'].add(d); this.lensD = d;
    // 光锥
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.165, .62, 1, 96, 1, true), beamMat()); this.beam.geometry.translate(0, -.5, 0); const uv = this.beam.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    this.beam.rotation.z = -Math.PI / 2; this.beam.position.x = -.765; this.beam.renderOrder = 20; this.root.add(this.beam);
    this.beam2 = this.beam.clone(); this.beam2.material = beamMat(); this.beam2.renderOrder = 21; this.root.add(this.beam2);
    this.reset();
  }
  reset() { this.set({}); }
  set({ pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, ex = null, sw = 0, swY = 0, spring = 0, led = 0, seam = 0, seamC = '#0096D6', lens = 0, beam = 0, beamLen = 3, beamR = .6, beamC = null, beamK = 1, ph = 0, cut = false, only = null, hide = [], clipY = -1e3, cast = false } = {}) {
    if (cast !== this.cast) { this.cast = cast; this.root.traverse(o => { if (o.isMesh && o.material !== this.mats.sapphire && !o.material.isShaderMaterial) o.castShadow = cast; }); } const r = this.root; r.visible = true; r.position.set(...pos); r.rotation.set(...rot); r.scale.setScalar(scale); this.clip.constant = -clipY;
    PARTS.forEach((p, i) => { const g = this.g[p], e = ex ? ex[i] : 0; g.position.set(EX.X[i] * MM * e, EX.Y[i] * MM * e, 0); g.visible = (!only || only.includes(p)) && !hide.includes(p); });
    const s = this.g['04b_red_switch_assembly']; s.position.x += -sw * 2.9 * MM; s.position.y += swY;
    for (const k of ['spring_front', 'spring_rear']) { const n = this.n[k]; n.scale.y = 1 + spring; n.position.y = -.0157 * spring; }
    this.g.cutaway.visible = cut; if (cut) for (const p of ['02_flared_head_shell', '05_yellow_handle_barrel', '06b_magnetic_tailcap', '03_copper_qed_cavity', '01_lens_and_sensor']) this.g[p].visible = false;
    const amber = new THREE.Color('#FFA328'), blue = new THREE.Color('#0A9CFF');
    this.mats.led_blue.color.copy(blue).multiplyScalar(led < 0 ? .25 + 14 * -led : .25); this.mats.led_amber.color.copy(amber).multiplyScalar(led > 0 ? .25 + 14 * led : .25);
    const c = new THREE.Color(seamC); this.seamM.color.copy(c).multiplyScalar(seam * 11 + .02); this.seams.forEach(m => m.visible = seam > .004);
    const bc = new THREE.Color(beamC || seamC); this.lensM.uniforms.c.value.copy(bc); this.lensM.uniforms.i.value = lens * 13;
    for (const [b, q] of [[this.beam, 1], [this.beam2, 1.25]]) { b.visible = beam > .002; b.scale.set(1, beamLen, 1); const u = b.material.uniforms; u.r1.value = beamR * (q > 1 ? .5 : 1); u.r0.value = q > 1 ? .09 : .165; u.a.value = beam * q; u.c.value.copy(bc); u.k.value = beamK; u.ph.value = ph; u.len.value = beamLen; }
  }
  world(x, y = 0, z = 0, i = -1) { const v = new THREE.Vector3(x * MM, y * MM, z * MM); if (i >= 0) v.add(this.g[PARTS[i]].position); this.root.updateMatrixWorld(); return v.applyMatrix4(this.root.matrixWorld); }
}
