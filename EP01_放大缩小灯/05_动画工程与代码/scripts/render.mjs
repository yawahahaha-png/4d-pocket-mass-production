#!/usr/bin/env node
/* 确定性逐帧渲染: Playwright 驱动 window.renderAtTime(t) -> 截图 -> FFmpeg 分段编码 -> 拼接 + 混音
   node scripts/render.mjs                         成片 1080x1920@60, 每帧 16 次子采样, 可断点续渲
   node scripts/render.mjs --preview               低清预览 540x960@30
   node scripts/render.mjs --stills                4 张关键静帧 (48 次子采样)
   node scripts/render.mjs --at 12.5,40 --out dir  任意时间点静帧
   node scripts/render.mjs --check                 自检: 显卡 / 浏览器 / FFmpeg, 并估算成片耗时
   可选: --samples N --fps N --scale S --start 秒 --end 秒 --workers N --seg 帧数 --save-frames --no-mux --mux-only */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, createReadStream } from 'node:fs';
import { dirname, extname, join, resolve, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ep = join(root, '..'), argv = process.argv.slice(2);
const has = k => argv.includes('--' + k), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const P = has('preview'), ST = has('stills'), AT = opt('at', null);
const scale = +opt('scale', P ? .5 : 1), fps = +opt('fps', P ? 30 : 60), N = +opt('samples', P ? 4 : ST || AT ? 48 : 16), SEG = +opt('seg', P ? 150 : 300), W = Math.round(1080 * scale), H = Math.round(1920 * scale), workers = +opt('workers', 1);
const OUT = join(ep, '06_渲染输出与成片'), final = resolve(opt('out', join(OUT, P ? 'EP01_预览_540x960.mp4' : '四次元口袋量产计划_EP01_放大缩小灯_1080x1920.mp4'))), tmp = join(root, '.render', `${W}x${H}_${fps}_s${N}`);
mkdirSync(OUT, { recursive: true });
const ff = (() => { for (const c of [process.env.FFMPEG, join(root, 'bin', 'ffmpeg.exe'), join(root, 'bin', 'ffmpeg'), 'ffmpeg'].filter(Boolean)) if (spawnSync(c, ['-version']).status === 0) return c; console.error('找不到 FFmpeg。任选其一:\n  1) 在命令行运行  winget install Gyan.FFmpeg  然后重新打开窗口\n  2) 把 ffmpeg.exe 放到 05_动画工程与代码/bin/ 文件夹'); process.exit(2); })();
const dist = join(root, 'dist'); if (!existsSync(join(dist, 'index.html'))) { console.error('缺少 dist/, 请先运行 npm run build'); process.exit(2); }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.srt': 'text/plain; charset=utf-8', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const srv = createServer((q, r) => { const f = join(dist, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'index.html'); if (!f.startsWith(dist) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(r); });
async function launch() {
  const gpu = process.platform === 'win32' ? ['--use-angle=d3d11'] : process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=' + (process.env.ANGLE || 'swiftshader'), '--enable-unsafe-swiftshader'];
  const args = [...gpu, '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars', '--disable-gpu-vsync', '--font-render-hinting=none', '--disable-lcd-text'], tries = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{ channel: 'msedge' }, { channel: 'chrome' }, { channel: 'chromium' }, {}]; let err;
  for (const t of tries) try { return await chromium.launch({ headless: true, args, ...t }); } catch (e) { err = e; } console.error('找不到 Edge / Chrome: 请安装其一, 或设置 CHROME_PATH'); throw err;
}
async function open(b) { const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); p.on('console', m => m.type() === 'error' && console.error('[page]', m.text())); p.on('pageerror', e => console.error('[page]', e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?render&scale=${scale}&samples=${N}&fps=${fps}`); await p.waitForFunction(() => window.READY || window.BOOT_ERROR, null, { timeout: 180000 }); const e = await p.evaluate(() => window.BOOT_ERROR); if (e) throw new Error(e); p.cdp = await p.context().newCDPSession(p); return p; }
const shot = async (p, t) => { await p.evaluate(t => { window.renderAtTime(t); }, t); return Buffer.from((await p.cdp.send('Page.captureScreenshot', P ? { format: 'jpeg', quality: 93, optimizeForSpeed: true } : { format: 'png', optimizeForSpeed: true })).data, 'base64'); };
function mux(list, dur) {
  const A = join(ep, '03_配音与字幕'), bed = join(root, 'audio', 'sfx_bed.flac'), txt = join(tmp, 'concat.txt'); writeFileSync(txt, list.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const inp = ['-f', 'concat', '-safe', '0', '-i', txt, '-i', join(A, '哆啦A梦_掏道具经典音效.mp3'), '-i', join(A, '几十年来，它只存在于.wav')], b = existsSync(bed); if (b) inp.push('-i', bed);
  // 轨1 片头音效 t=0, 3.80s 被重音截断; 轨2 配音 t=3.80s; 轨3 程序化音效与氛围, 配音时自动闪避
  const fc = `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:3.8,afade=t=out:st=3.72:d=0.08,volume=0.95,apad[a1];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0,adelay=3800:all=1,apad${b ? ',asplit=2[a2][sc]' : '[a2]'};` + (b ? `[3:a]aresample=48000,aformat=channel_layouts=stereo[b0];[b0][sc]sidechaincompress=threshold=0.03:ratio=3:attack=40:release=420[a3];[a1][a2][a3]amix=inputs=3:normalize=0` : `[a1][a2]amix=inputs=2:normalize=0`) + `,loudnorm=I=-15:TP=-1.2:LRA=11,aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${dur}[a]`;
  const r = spawnSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', ...inp, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-t', String(dur), '-movflags', '+faststart', final], { stdio: 'inherit' }); if (r.status) process.exit(r.status); console.log('输出:', final);
}
await new Promise(r => srv.listen(0, '127.0.0.1', r)); mkdirSync(tmp, { recursive: true });
if (has('check')) {
  const b = await launch(), p = await open(b), g = await p.evaluate(() => window.GPU), ts = [2.4, 14, 31, 42, 63, 80, 100, 118, 128, 135, 142]; console.log('FFmpeg:', ff, '\n显卡:', g); await shot(p, 0);
  for (const t of ts) await shot(p, t); const s = Date.now(); for (const t of ts) for (const d of [.1, .2]) await shot(p, t + d); const v = (Date.now() - s) / ts.length / 2; console.log(`平均 ${v.toFixed(0)} ms/帧 (子采样 ${N}), 全片 ${150 * fps} 帧约需 ${(v * 150 * fps / 3.6e6).toFixed(1)} 小时`);
  if (/SwiftShader|Basic Render|llvmpipe/i.test(g)) console.warn('警告: 正在用 CPU 软件渲染。请更新显卡驱动; 笔记本请在 Windows 图形设置里把 Edge 设为高性能。'); await b.close(); srv.close(); process.exit(0);
}
if (ST || AT) {
  const L = ST ? [['S01A_经典掏道具开场', 2.62], ['S02_暗场轮廓首秀', 14.9], ['S04_竖向六层爆炸', 42.3], ['S05_玻尔半径晶格波前', 63.55]] : AT.split(',').map(t => ['t' + (+t).toFixed(2), +t]), dir = ST ? join(OUT, '关键静帧') : resolve(opt('out', join(OUT, 'frames'))); mkdirSync(dir, { recursive: true });
  const b = await launch(), p = await open(b); console.log('GPU:', await p.evaluate(() => window.GPU)); for (const [n, t] of L) { const s = Date.now(), f = join(dir, n + (P ? '.jpg' : '.png')); writeFileSync(f, await shot(p, t)); console.log(f.split(/[\\/]/).pop(), ((Date.now() - s) / 1000).toFixed(1) + 's'); } await b.close(); srv.close(); process.exit(0);
}
const s0 = Math.round(+opt('start', 0) * fps), s1 = Math.round(+opt('end', 150) * fps), segs = []; for (let f = s0; f < s1; f += SEG) segs.push([f, Math.min(s1, f + SEG)]);
const name = ([a, b]) => join(tmp, `seg_${String(a).padStart(5, '0')}_${String(b).padStart(5, '0')}.mp4`), todo = segs.filter(s => !existsSync(name(s))), limit = +opt('budget', 0), T0 = Date.now(); console.log(`${W}x${H}@${fps} 子采样 ${N} | 共 ${segs.length} 段, 待渲 ${todo.length} 段`);
if (todo.length && !has('mux-only')) {
  const b = await launch(); let done = 0, stop = false;
  const work = async () => { const p = await open(b); if (!done) { const g = await p.evaluate(() => window.GPU); console.log('GPU:', g); if (process.platform === 'win32' && /SwiftShader|Basic Render/i.test(g)) console.warn('警告: 当前在用 CPU 软件渲染, 会非常慢。请更新显卡驱动。'); }
    while (todo.length && !stop) { const s = todo.shift(), o = name(s), t = o.replace('.mp4', '.part.mp4'), enc = spawn(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', P ? 'mjpeg' : 'png', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', P ? 'veryfast' : 'slow', '-crf', P ? '20' : '14', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', String(fps), t], { stdio: ['pipe', 'inherit', 'inherit'] }), end = new Promise((r, j) => enc.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
      for (let f = s[0]; f < s[1]; f++) { const im = await shot(p, f / fps); if (has('save-frames')) { const d = join(tmp, 'png'); mkdirSync(d, { recursive: true }); writeFileSync(join(d, `frame_${String(f).padStart(5, '0')}.${P ? 'jpg' : 'png'}`), im); } if (!enc.stdin.write(im)) await new Promise(r => enc.stdin.once('drain', r)); done++; if (limit && (Date.now() - T0) / 1000 > limit) { stop = true; if (f < s[1] - 1) { enc.stdin.end(); await end; rmSync(t, { force: true }); return; } } if (done % 30 === 0 && process.stdout.isTTY) { const v = done / ((Date.now() - T0) / 1000); process.stdout.write(`\r帧 ${f}  ${v.toFixed(2)} fps  剩余约 ${((todo.length * SEG + s[1] - f) / v / 60).toFixed(0)} 分钟   `); } }
      enc.stdin.end(); await end; renameSync(t, o); if (limit && (Date.now() - T0) / 1000 > limit * .9) stop = true; } };
  await Promise.all(Array.from({ length: workers }, work)); await b.close(); console.log(`\n本次 ${done} 帧, ${((Date.now() - T0) / 1000).toFixed(0)}s`);
}
srv.close(); const miss = segs.filter(s => !existsSync(name(s))); if (miss.length) { console.log(`还剩 ${miss.length} 段未渲, 重新运行即可续渲`); process.exit(3); } if (!has('no-mux')) mux(segs.map(name), (s1 - s0) / fps);
