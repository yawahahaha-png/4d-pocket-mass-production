// 解析 .srt -> [{i, t0, t1, zh, en}], 统一加片头前置偏移
export const LEAD = 3.80;
const ts = s => { const m = s.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/); return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000; };
export function parseSRT(txt) {
  return txt.replace(/\r/g, '').trim().split(/\n\s*\n/).map(b => {
    const L = b.split('\n'), [a, c] = L[1].split('-->');
    return { i: +L[0], t0: ts(a) + LEAD, t1: ts(c) + LEAD, zh: L[2] || '', en: L[3] || '' };
  });
}
