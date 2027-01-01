// 本地预览播放器: 以音频时钟驱动 renderAtTime, 可拖动
export function player(T) {
  const fit = () => { const s = Math.min(innerWidth / 1080, (innerHeight - 56) / 1920), e = document.getElementById('stage').style; e.transform = `scale(${s})`; e.left = (innerWidth - 1080 * s) / 2 + 'px'; }; fit(); addEventListener('resize', fit);
  const ui = document.createElement('div'); ui.id = 'ui'; ui.innerHTML = '<button>播放</button><input type="range" min="0" max="149.98" step="0.01" value="0"><span>0.00</span>'; document.body.append(ui); const [b, r, s] = ui.children, mk = f => Object.assign(new Audio('./assets/' + f), { preload: 'auto' }), A = mk('intro.mp3'), V = mk('voice.wav'), F = mk('sfx_bed.flac'); let on = false, t = 0, c0 = 0, w0 = 0;
  const sync = () => { A.currentTime = Math.min(t, 8); V.currentTime = Math.max(0, t - 3.8); F.currentTime = t; }, stop = () => { on = false; b.textContent = '播放'; [A, V, F].forEach(a => a.pause()); };
  b.onclick = () => { if (on) return stop(); on = true; b.textContent = '暂停'; sync(); c0 = performance.now(); w0 = t; if (t < 3.8) A.play(); if (t >= 3.8) V.play(); F.play().catch(() => {}); loop(); };
  const show = () => { window.renderAtTime(t); r.value = t; s.textContent = t.toFixed(2); }; r.oninput = () => { stop(); t = +r.value; show(); };
  const loop = () => { if (!on) return; const p = t; t = w0 + (performance.now() - c0) / 1000; if (p < 3.8 && t >= 3.8) { A.pause(); V.currentTime = 0; V.play(); } if (t >= 149.98) { t = 149.98; show(); return stop(); } show(); requestAnimationFrame(loop); }; show();
}
