// 把仓库里的模型、字幕、音频同步到 public/assets (英文文件名, 避免路径编码问题)
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ep = join(root, '..');
const M = join(ep, '04_3D模型资产'), A = join(ep, '03_配音与字幕'), out = join(root, 'public', 'assets');
mkdirSync(join(out, 'parts'), { recursive: true }); mkdirSync(join(out, 'draco'), { recursive: true });
const parts = ['01_lens_and_sensor','02_flared_head_shell','03_copper_qed_cavity','04a_q1_pcb','04b_red_switch_assembly','05_yellow_handle_barrel','06a_energy_core','06b_magnetic_tailcap','cutaway'];
for (const p of parts) cpSync(join(M, 'scalelight_parts', p + '.glb'), join(out, 'parts', p + '.glb'));
cpSync(join(M, 'car_ferrari.glb'), join(out, 'car.glb')); cpSync(join(M, 'dorayaki.glb'), join(out, 'dorayaki.glb'));
cpSync(join(A, '放大缩小灯Pro_中英双语字幕.srt'), join(out, 'subs.srt'));
cpSync(join(A, '几十年来，它只存在于.wav'), join(out, 'voice.wav')); cpSync(join(A, '哆啦A梦_掏道具经典音效.mp3'), join(out, 'intro.mp3'));
const bed = join(root, 'audio', 'sfx_bed.flac'); if (existsSync(bed)) cpSync(bed, join(out, 'sfx_bed.flac'));
const d = join(root, 'node_modules/three/examples/jsm/libs/draco/gltf'); if (existsSync(d)) cpSync(d, join(out, 'draco'), { recursive: true });
console.log('assets synced');
