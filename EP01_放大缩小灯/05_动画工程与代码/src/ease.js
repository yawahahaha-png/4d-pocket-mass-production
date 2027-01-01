// 缓动库: 全片禁止匀速线性, 所有通道都从这里取曲线
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export function bezier(x1, y1, x2, y2) {
  const f = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) { const v = f(x1, x2, t); if (Math.abs(v - x) < 1e-6) break; v < x ? lo = t : hi = t; t = (lo + hi) / 2; } return f(y1, y2, t); };
}
export const apple = bezier(0.16, 1, 0.3, 1);
export const inOut = bezier(0.65, 0, 0.35, 1);
export const expoOut = x => x >= 1 ? 1 : x <= 0 ? 0 : 1 - 2 ** (-10 * x);
export const expoInOut = x => x <= 0 ? 0 : x >= 1 ? 1 : x < .5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2;
export const quartInOut = x => { x = clamp(x); return x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2; };
export const quartIn = x => clamp(x) ** 4;
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const backOut = s => x => { x = clamp(x); return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2; };
// 时间段取值: seg(t, 起点, 时长, 曲线)
export const seg = (t, a, d, e = apple) => e(clamp((t - a) / d));
// 机械棘轮: 预备微退 3% -> 急推 -> 过冲 4% -> 阻尼落位
export function detent(t, t0, d = .5) {
  const p = (t - t0) / d; if (p <= 0) return 0; if (p >= 1) return 1;
  if (p < .2) return -.03 * Math.sin(p / .2 * Math.PI / 2);
  if (p < .48) return lerp(-.03, 1.04, 1 - (1 - (p - .2) / .28) ** 3);
  const q = (p - .48) / .52; return 1 + .04 * Math.cos(q * Math.PI * 2.5) * (1 - q) ** 2;
}
export const pulse = (t, t0, a = .06, b = .5) => t < t0 ? 0 : t < t0 + a ? (t - t0) / a : Math.exp(-(t - t0 - a) / b * 3);
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
