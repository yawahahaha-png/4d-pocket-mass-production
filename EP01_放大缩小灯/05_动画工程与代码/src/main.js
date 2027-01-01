import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Studio } from './studio.js';
import { Rig } from './scaleLightRig.js';
import * as sets from './sets.js';
import { parseSRT } from './srt.js';
import { buildShots, Director } from './timeline.js';
import { HUD } from './hudOverlay.js';
import './style.css';
const Q = new URLSearchParams(location.search), base = './assets/', renderMode = Q.has('render');
async function boot() {
  const scale = +(Q.get('scale') || 1), W = Math.round(1080 * scale), H = Math.round(1920 * scale), N0 = +(Q.get('samples') || 1), fps = +(Q.get('fps') || 60);
  const stage = document.getElementById('stage'); stage.style.transform = `scale(${renderMode ? scale : 1})`;
  const cue = parseSRT(await (await fetch(base + 'subs.srt')).text()), T = buildShots(cue);
  const st = new Studio(document.getElementById('gl'), W, H, { msaa: +(Q.get('msaa') ?? (N0 >= 4 ? 0 : 4)) }), sc = st.scene;
  const loader = new GLTFLoader(), dr = new DRACOLoader(); dr.setDecoderPath(base + 'draco/'); loader.setDRACOLoader(dr);
  const w = { T, rig: new Rig() }; await w.rig.load(loader, base); sc.add(w.rig.root);
  w.pocket = new sets.Pocket(); w.lattice = new sets.Lattice(); w.sample = new sets.Sample(); w.streaks = new sets.Streaks(520); w.traces = new sets.Traces(); w.charge = new sets.Charge(); w.steam = new sets.Steam(); w.fob = sets.keyfob(); w.plate = sets.plate();
  w.car = await sets.car(loader, base); w.dora = await sets.dorayaki(loader, base); w.blobA = sets.blob(); w.blobB = sets.blob(); w.blobC = sets.blob(); w.blobB.material.uniforms.c.value.set('#10151C');
  w.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, side: 2 })); w.floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: .25, color: 0x0a0e14, depthWrite: false })); w.floor.rotation.x = -Math.PI / 2; w.floor.receiveShadow = true; w.floor.renderOrder = -6;
  w.rig.g['04a_q1_pcb'].add(w.traces.m); w.rig.root.add(w.charge.m, w.streaks.m);
  sc.add(w.pocket.root, w.lattice.root, w.sample.root, w.steam.root, w.fob, w.plate, w.car, w.dora, w.blobA, w.blobB, w.blobC, w.disc, w.floor);
  w.sets = { pocket: w.pocket.root, lattice: w.lattice.root, sample: w.sample.root, steam: w.steam.root, fob: w.fob, plate: w.plate, car: w.car, dora: w.dora, blobA: w.blobA, blobB: w.blobB, blobC: w.blobC, disc: w.disc, floor: w.floor, streaks: w.streaks.m, traces: w.traces.m, charge: w.charge.m };
  const D = new Director(st, w), hud = new HUD(document.getElementById('hud'), cue, T, st, w, D); await document.fonts.ready; await hud.fonts();
  // 唯一确定性入口: 任意 t 直接出画, 不依赖 rAF 累加
  window.renderAtTime = (t, samples = N0) => { const sh = D.shot(t); st.render(x => D.apply(x, sh), t, samples, fps); hud.update(t, sh); const g = st.renderer.getContext(); g.finish(); return sh.id; };
  window.TIMELINE = T; window.CUES = cue; const g = st.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); window.GPU = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown';
  window.renderAtTime(0); window.READY = true; if (!renderMode) (await import('./player.js')).player(T);
}
boot().catch(e => { console.error(e.stack || e); window.BOOT_ERROR = String(e.stack || e); });
