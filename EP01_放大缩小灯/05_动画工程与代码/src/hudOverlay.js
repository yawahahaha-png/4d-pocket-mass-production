import * as THREE from 'three';
import { clamp, lerp, apple, inOut, expoOut, smooth, seg, backOut, pulse } from './ease.js';
const NS = 'http://www.w3.org/2000/svg';
const ln = (...a) => a.map(s => `<span class="l"><i>${s}</i></span>`).join('');
export class HUD {
  constructor(root, cue, T, st, w, D) {
    Object.assign(this, { root, cue, T, st, w, D, it: [], ld: [] }); this.svg = document.createElementNS(NS, 'svg'); this.svg.id = 'lead'; root.append(this.svg);
    const c = T.c, e = T.e, S = id => T.shots.find(s => s.id === id).t0, W1 = S('S02B') - .12;
    // 左上标签
    for (const [a, b, s] of [[W1, S('S03') - .05, 'EP 01'], [S('S03'), S('S04') - .05, '交互'], [S('S04'), S('S05A') - .05, '结构'], [S('S05A'), S('S05C') - .30, '原理'], [S('S06A') + .1, S('S07A') - .05, '芯片'], [S('S07A'), S('S08') - .05, '能量'], [S('S08'), S('S09A') - .05, '缩小'], [S('S09A'), S('S09B') - .05, '放大'], [S('S09B'), S('S10A') - .05, '尺度'], [S('S10A'), S('S10C') - .02, 'EP 01']]) this.add('tab', s, a, b, 'tab');
    for (const [a, b] of [[W1 + .1, S('S05C') - .35], [S('S06A') + .15, S('S06B') - .1], [c(25) + .2, S('S07A') - .1], [S('S09B') + .1, S('S10A') - .1]]) this.add('ttl', ln('放大缩小灯', 'Pro'), a, b, 'mask');
    // S01
    this.add('big', ln('放大缩小灯'), 1.32, 3.50, 'pop', 'left:0;width:1080px;top:196px;text-align:center;font-size:132px;line-height:160px;letter-spacing:.02em;color:#fff');
    this.add('', ln('四次元口袋量产计划　EP01'), 4.5, S('S02A') - .1, 'mask', 'left:0;width:1080px;top:200px;text-align:center;font-size:26px;letter-spacing:.24em;font-weight:500;color:var(--sub)');
    // S02
    this.add('big', ln('放大缩小灯', 'Pro'), c(4) + 1.55, S('S02B') - .25, 'mask', 'left:72px;top:262px;font-size:158px;line-height:172px;letter-spacing:-.02em');
    this.dim = this.add('big', '<span class="l"><i id="d168">168</i></span>', c(5) - .05, c(6) - .12, 'mask', 'left:60px;top:660px;font-size:212px;line-height:220px'); this.add('', ln('毫米　整机全长'), c(5) + .1, c(6) - .12, 'mask', 'left:74px;top:900px;font-size:36px;font-weight:700');
    this.add('big', '<span class="l"><i id="d218">218</i></span>', c(6) - .05, c(7) - .1, 'mask', 'left:60px;top:660px;font-size:212px;line-height:220px'); this.add('', ln('克　整机重量'), c(6) + .1, c(7) - .1, 'mask', 'left:74px;top:900px;font-size:36px;font-weight:700');
    this.dl = this.line(c(5) + .1, c(7) - .15);
    this.rb('便携式', '量子光学仪器', 'OPTICS', c(8) + .1, S('S03') - .1, 1160);
    // S03
    const f = c(10) + .5, b = c(11) + .5; this.rb('熟悉的直觉', '一推即达', 'SLIDE', c(9) + .5, c(10) - .05, 1160);
    this.pill('放大 (+)', '#FFA228', f, c(11) + .38, 300); this.pill('缩小 (-)', '#1AA0FF', b, S('S04') - .05, 300);
    this.lead('+ 放大', '向前推', () => w.rig.world(-13.2, 15.3, 8.3), [120, 1236], f - .25, S('S04') - .1, 'l', t => t < b ? 1 : .35); this.lead('- 缩小', '向后推', () => w.rig.world(8.4, 15.3, 8.3), [640, 1236], b - .25, S('S04') - .1, 'r');
    // S04
    const L0 = c(14) + .05, L1 = c(15) + 2.3, lab = (z, s, p, xy, i, side) => this.lead(z, s, p, xy, L0 + i * .16, L1 + i * .05, side);
    lab('蓝宝石物镜', '拉曼探测环', () => w.rig.world(-76, -16, 24, 0), [78, 400], 0, 'l'); lab('五级钛灯头', '喇叭形收口', () => w.rig.world(-66, 25, 20, 1), [700, 520], 1, 'r'); lab('QED 谐振腔', '无氧铜螺旋散热', () => w.rig.world(-52, -16, 12, 2), [78, 690], 2, 'l');
    lab('Q1 波前芯片', '0.8 ms 拉曼建模', () => w.rig.world(-28, 10, 8, 3), [700, 800], 3, 'r'); lab('暖金握柄', '推钮与双微弹簧', () => w.rig.world(20, -12, 12, 5), [78, 1010], 4, 'l'); lab('固态储能核心', '铜母排与磁吸尾盖', () => w.rig.world(38, 12, 8, 6), [690, 1210], 5, 'r');
    this.rb('五级航空', '钛金属机身', 'GRADE 5', c(15) + 3.0, S('S05A') - .1, 1160);
    // S05
    this.chap('01', '玻尔半径调制', ['不改写物理定律，只精细调控它。', '让原子自己变小，或者变大。'], S('S05A') + .15, S('S05B') - .1, 318);
    this.rb('真空极化', 'QED 谐振腔', 'CAVITY', S('S05B') + .25, S('S05C') - .75, 1180);
    this.add('fx', '<span>a<sub>0</sub></span><span>=</span><span class="fr"><u>4πε<sub>0</sub>ħ<sup>2</sup></u><u>m<sub>e</sub>e<sup>2</sup></u></span>', S('S05C') + .7, S('S05D') - .1, 'fade', 'left:0;width:1080px;top:176px');
    this.add('', ln('介电常数波前'), c(19) + 1.4, c(20) - .1, 'mask', 'left:72px;top:366px;font-size:32px;font-weight:700'); this.add('', ln('玻尔半径同步收缩'), c(20) + .3, c(21) - .1, 'mask', 'left:72px;top:366px;font-size:32px;font-weight:700'); this.add('', ln('化学键长等比收缩'), c(21) + .05, S('S05D') - .1, 'mask', 'left:72px;top:366px;font-size:32px;font-weight:700');
    this.cnt = this.add('big', '<span class="l"><i id="kc">1.00×</i></span>', c(22) + .05, S('S06A') - .3, 'mask', 'left:0;width:1080px;text-align:center;top:216px;font-size:210px;line-height:236px;font-variant-numeric:tabular-nums'); this.add('', ln('无损等比缩放'), c(22) + .25, S('S06A') - .3, 'mask', 'left:0;width:1080px;text-align:center;top:482px;font-size:38px;font-weight:700');
    // S06
    this.chap('02', '多材质拉曼建模', ['一束激光点阵，同时读懂金属、玻璃与橡胶。'], S('S06A') + .25, S('S06B') - .1, 318);
    const sp = (x, y, z) => () => w.sample.in.localToWorld(new THREE.Vector3(x, y, z)); this.lead('玻璃', '穹顶', () => w.sample.root.localToWorld(new THREE.Vector3(.02, .22, .03)), [640, 660], c(23) + 1.5, S('S06B') - .1, 'r'); this.lead('金属', '轮辋', () => w.sample.root.localToWorld(new THREE.Vector3(-.36, .14, .12)), [84, 700], c(23) + 1.2, S('S06B') - .1, 'l'); this.lead('橡胶', '胎面', () => w.sample.root.localToWorld(new THREE.Vector3(.36, .10, .50)), [690, 1330], c(23) + 1.9, S('S06B') - .1, 'r');
    this.add('big', '<span class="l"><i>0.8<small style="font-size:.42em;letter-spacing:0;margin-left:.12em">ms</small></i></span>', c(25) + .05, S('S06C') - .1, 'mask', 'left:60px;top:308px;font-size:290px;line-height:290px'); this.q1 = this.add('', ln('Q1 波前计算芯片'), c(25) + .35, S('S06C') - .1, 'mask', 'left:76px;top:610px;font-size:42px;font-weight:700'); this.rb('全新', 'Q1 波前芯片', 'SILICON', c(24) + .5, c(25) - .15, 1180);
    for (const [z, col, x, i] of [['橡胶', '#FFA228', 76, 0], ['金属', '#0A8FE0', 356, 1], ['玻璃', '#1FB9AA', 636, 2]]) { const o = this.add('', `<svg width="250" height="92" style="display:block"><path fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round"/></svg><span class="l" style="font-size:30px;font-weight:700;line-height:44px"><i>${z}相位</i></span>`, c(26) + .2 + i * .1, S('S07A') - .1, 'mask', `left:${x}px;top:318px;width:250px`); o.dyn = (t, el) => { let d = ''; for (let k = 0; k <= 60; k++) { const u = k / 60, env = Math.sin(u * Math.PI) ** .7; d += `${k ? 'L' : 'M'}${(4 + u * 242).toFixed(1)} ${(46 + 34 * env * Math.sin(u * (16 + i * 5) - t * (3.2 + i * .5) + i * 2.09)).toFixed(1)}`; } const p = el.querySelector('path'); p.setAttribute('d', d); const L = 1000, k = seg(t, o.t0, 1.1); p.setAttribute('stroke-dasharray', L); p.setAttribute('stroke-dashoffset', L * (1 - k)); }; }
    this.rb('多材质', '同步缩放', 'IN PHASE', c(27) + .05, c(28) - .05, 1180); this.rb('内应力', '0.00 MPa', 'NO TEAR', c(28) + .02, S('S07A') - .1, 1180);
    // S07
    this.chap('03', '双向光能回收', ['相位共轭光路，让结合能原路返回。'], S('S07A') + .2, S('S07B') - .1, 318);
    this.lead('无氧铜母排', '回收通道', () => w.rig.world(12, 0, 15), [84, 1130], c(30) + .5, S('S07B') - .1, 'l'); this.lead('QED 谐振腔', '相位共轭镜', () => w.rig.world(-52, -14, 2), [84, 830], c(30) + .15, S('S07B') - .1, 'l');
    this.pct = this.add('big', '<span class="l"><i id="pc">0.0%</i></span>', c(31) + .1, S('S07C') - .1, 'mask', 'left:60px;top:326px;font-size:148px;line-height:160px;font-variant-numeric:tabular-nums'); this.add('', ln('双向光能回收'), c(31) + .4, S('S07C') - .1, 'mask', 'left:74px;top:504px;font-size:42px;font-weight:700'); this.lead('反向充电', '固态储能核心', () => w.rig.world(50, 0, 15), [84, 1160], c(33), S('S07C') - .1, 'l');
    this.add('', ln('Bio-Lock', '0.1 ms 活体自动切断'), c(32) + .2, S('S07C') - .1, 'mask', 'left:76px;top:590px;font-size:24px;line-height:36px;font-weight:500;color:var(--sub)');
    this.pill('放大 (+)', '#FFA228', c(34) + .5, S('S07D') - .1, 300); this.lead('泵浦光', '储能反向释放', () => w.rig.world(-108, -16, 10), [84, 860], c(35) + .9, S('S07D') - .1, 'l'); this.lead('晶格重新撑开', '玻尔半径恢复', () => w.lattice.root.position.clone().add(new THREE.Vector3(-.16, .05, .1)), [84, 560], c(36) + .5, S('S07D') - .1, 'l');
    const two = (a, s, t0, t1) => { this.add('big', ln(s), t0, t1, 'mask', 'left:54px;top:300px;font-size:300px;line-height:330px;letter-spacing:-.03em'); this.add('', ln(a), t0 + .12, t1, 'mask', 'left:76px;top:640px;font-size:48px;font-weight:300;color:var(--sub)'); }; two('缩小，是在', '蓄能', c(37) + .05, c(38) - .14); two('放大，是在', '释放', c(38) - .05, S('S08') - .05);
    // S08 / S09
    this.pill('缩小 (-)', '#1AA0FF', S('S08') + .45, S('S09A') - .05, 300); this.mm = this.add('big', '<span class="l"><i id="mm">4500</i></span>', c(40) - .5, S('S09A') - .05, 'mask', 'left:64px;top:404px;font-size:150px;line-height:160px;font-variant-numeric:tabular-nums'); this.add('', ln('毫米　车长'), c(40) - .35, S('S09A') - .05, 'mask', 'left:74px;top:570px;font-size:34px;font-weight:700'); this.rb('告别', '找车位', '1:64', c(41) + .1, S('S09A') - .1, 1160);
    this.pill('放大 (+)', '#FFA228', S('S09A') + .45, S('S09B') - .05, 300); this.rb('一份甜点', '整个下午', 'AFTERNOON', c(43) + .7, S('S09B') - .1, 1160);
    this.add('big', ln('物理世界', '的尺度'), c(44) + .05, c(45) - .05, 'mask', 'left:66px;top:318px;font-size:150px;line-height:172px;letter-spacing:-.02em'); this.add('big', ln('由你掌握'), c(45) - .02, S('S10A') - .05, 'mask', 'left:66px;top:318px;font-size:188px;line-height:210px;letter-spacing:-.02em');
    // S10
    this.add('big', ln('放大缩小灯', 'Pro'), c(46) + .05, S('S10B') - .1, 'mask', 'left:66px;top:300px;font-size:166px;line-height:182px;letter-spacing:-.02em'); this.rb('现已', '开放预订', 'PRO', c(47) - .05, S('S10B') - .1, 1160);
    const cards = [['5 级', '', '航空钛金属', '整机 218 g', 'z'], ['QED', '', '真空极化谐振腔', '无氧铜螺旋散热', 'k'], ['0.8', 'ms', 'Q1 波前芯片', '拉曼光谱建模'], ['94.2', '%', '双向光能回收', '相位共轭光路', 'k'], ['0.01–100', '×', '无损等比缩放', '玻尔半径调制', 'n'], ['0.1', 'ms', 'Bio-Lock', '活体自动切断', 'k']];
    this.bento = this.add('bento', cards.map(([v, u, a, b, k]) => `<div class="card ${k === 'k' ? 'k' : ''}"><div class="v ${k === 'n' ? 'z' : ''}">${v}${u ? `<small>${u}</small>` : ''}</div><div class="c">${a}<span>${b}</span></div><div class="sh"></div></div>`).join(''), S('S10B') + .02, S('S10C'), 'none');
    this.bento.dyn = (t, el) => [...el.children].forEach((n, i) => { const k = expoOut((t - S('S10B') - .08 - i * .07) / .95), s = lerp(.92, 1, k); n.style.opacity = clamp(k * 1.4); n.style.transform = `translateY(${(1 - k) * 46}px) scale(${s})`; n.lastChild.style.transform = `translateX(${lerp(-62, 62, inOut(clamp((t - S('S10B') - .95 - i * .09) / 1.15)))}%)`; });
    const F = S('S10C'); this.add('big', ln('放大缩小灯 Pro'), F + .75, T.end + 1, 'mask', 'left:0;width:1080px;text-align:center;top:1120px;font-size:92px;line-height:112px;letter-spacing:-.01em'); this.add('', ln('现已开放预订'), F + .95, T.end + 1, 'mask', 'left:0;width:1080px;text-align:center;top:1246px;font-size:36px;font-weight:300;letter-spacing:.14em;color:#C9CED6');
    this.add('', '受限于热力学第二定律，所有缩放态将在约 24 小时后自然退相干复原。<br>请务必在复原前，将您的车辆从大衣口袋中取出。', F + 1.25, T.end + 1, 'fade', 'left:0;width:1080px;text-align:center;top:1480px;font-size:21px;line-height:36px;color:#7E858F');
    // 双语字幕
    this.sub = document.createElement('div'); this.sub.className = 'it sub'; this.sub.innerHTML = '<div class="zh"></div><div class="en"></div>'; root.append(this.sub); this.dark = false;
  }
  async fonts() { await Promise.all([300, 500, 700, 900].flatMap(w => [document.fonts.load(`${w} 40px Mont`, 'A0'), document.fonts.load(`${w} 40px HS`, '放')])); }
  add(cls, html, t0, t1, fx, style = '') { const el = document.createElement('div'); el.className = 'it ' + cls; el.innerHTML = html; el.style.cssText = style; el.style.display = 'none'; this.root.append(el); const o = { el, t0, t1, fx, li: [...el.querySelectorAll('.l>i,.num>i')] }; this.it.push(o); return o; }
  rb(a, b, x, t0, t1, top) { return this.add('rb', `<span class="l a"><i>${a}</i></span><span class="l b"><i>${b}</i></span><span class="l"><i class="box">${x}</i></span>`, t0, t1, 'mask', `top:${top}px`); }
  chap(n, h, d, t0, t1, top) { return this.add('chap', `<div class="n"><span class="num"><i>${n}</i></span><div class="h">${ln(h)}</div></div><div class="d">${ln(...d)}</div>`, t0, t1, 'mask', `top:${top}px`); }
  pill(s, c, t0, t1, top) { const o = this.add('pill', `<b style="background:${c};box-shadow:0 0 14px ${c}"></b>模式 · ${s}`, t0, t1, 'pop', `top:${top}px;transform-origin:0 50%`); o.dyn = (t, el) => { el.firstChild.style.opacity = .55 + .45 * Math.cos((t - t0) * 5.2); }; return o; }
  lead(z, s, p, xy, t0, t1, side, dim) { const o = this.add('lab', ln(`<span class="t">${z}</span>`) + ln(`<span class="s">${s}</span>`), t0 + .22, t1, 'mask', `left:${xy[0]}px;top:${xy[1]}px;width:300px`); const g = document.createElementNS(NS, 'g'); g.innerHTML = '<path fill="none" stroke="currentColor" stroke-width="2"/><circle r="6" fill="currentColor"/><circle r="12" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".45"/>'; this.svg.append(g); const L = { g, p, xy, t0, t1, side, o, dim }; this.ld.push(L); return L; }
  line(t0, t1) { const g = document.createElementNS(NS, 'g'); g.innerHTML = '<path fill="none" stroke="currentColor" stroke-width="2.5"/>'; this.svg.append(g); return { g, t0, t1 }; }
  update(t, sh) {
    const q = this.D.q, { T, w, st } = this, $ = id => this.root.querySelector('#' + id), dark = q.lm < .5; if (dark !== this.dark) { this.dark = dark; this.root.className = dark ? 'dark' : ''; } this.svg.style.color = dark ? '#F5F6F7' : '#0A0A0A';
    for (const o of this.it) { const on = t >= o.t0 && t < o.t1; if (on !== o.on) { o.on = on; o.el.style.display = on ? '' : 'none'; } if (!on) continue; const k = apple((t - o.t0) / .95), x = o.t1 > T.end ? 0 : inOut(clamp((t - o.t1 + .30) / .30)), s = o.el.style;
      if (o.fx === 'tab') { s.transform = `translateY(${-100 * (1 - apple((t - o.t0) / .85)) - 100 * x}%)`; } else if (o.fx === 'pop') { const b = backOut(1.4)(clamp((t - o.t0) / .55)); s.opacity = clamp((t - o.t0) / .12) * (1 - x); s.transform = `scale(${lerp(.72, 1, b) - .06 * x})`; } else if (o.fx === 'fade') { s.opacity = k * (1 - x); s.transform = `translateY(${18 * (1 - k)}px)`; }
      else if (o.fx === 'mask') { o.li.forEach((n, i) => { const e = apple((t - o.t0 - i * .07) / .95); n.style.transform = `translateY(${104 * (1 - e) - 104 * x}%)`; }); s.opacity = 1; }
      if (o.dyn) o.dyn(t, o.el); }
    // 3D 锚定引线
    for (const L of this.ld) { const on = t >= L.t0 && t < L.t1; L.g.style.display = on ? '' : 'none'; if (!on) continue; const [px, py] = st.project(L.p()), k = apple((t - L.t0) / .9), x = inOut(clamp((t - L.t1 + .3) / .3)), y = L.xy[1] - 10, W = L.o.el.firstChild.firstChild.offsetWidth || 180, W2 = Math.max(W, L.o.el.children[1].firstChild.offsetWidth || 0), ex = L.side === 'l' ? L.xy[0] + W2 + 14 : L.xy[0] - 14, far = L.side === 'l' ? L.xy[0] : L.xy[0] + W2; const ml = L.xy[1] + 34; const mx = L.side === 'l' ? Math.max(ex + 10, px - Math.abs(py - ml) * .6) : Math.min(ex - 10, px + Math.abs(py - ml) * .6);
      const P = L.g.children; P[0].setAttribute('d', `M${px} ${py}L${mx} ${ml}L${ex} ${ml}`); const len = Math.hypot(mx - px, ml - py) + Math.abs(ex - mx) + 2; P[0].setAttribute('stroke-dasharray', len); P[0].setAttribute('stroke-dashoffset', len * (1 - k)); for (const c of [P[1], P[2]]) { c.setAttribute('cx', px); c.setAttribute('cy', py); } P[2].setAttribute('r', 12 + 5 * Math.sin(t * 4)); L.g.style.opacity = clamp((t - L.t0) / .15) * (1 - x) * (L.dim ? L.dim(t) : 1); if (L.dim) L.o.el.style.opacity = L.dim(t); }
    // 168 mm 尺寸线
    { const L = this.dl, on = t >= L.t0 && t < L.t1 && sh.id === 'S02B'; L.g.style.display = on ? '' : 'none'; if (on) { const a = st.project(w.rig.world(-84, 0, 0)), b = st.project(w.rig.world(84, 0, 0)), x = a[0] - 222, k = apple((t - L.t0) / 1.2), m = (a[1] + b[1]) / 2, h = (b[1] - a[1]) / 2 * k; L.g.firstChild.setAttribute('d', `M${x - 16} ${m - h}h32M${x - 16} ${m + h}h32M${x} ${m - h}V${m + h}`); L.g.style.opacity = 1 - inOut(clamp((t - L.t1 + .3) / .3)); } }
    // 动态数字
    const r = (a, d) => expoOut((t - a) / d); if (this.dim.on) $('d168').textContent = Math.round(168 * r(T.c(5), 1.2)); { const n = $('d218'); if (t >= T.c(6) - .1 && t < T.c(7)) n.textContent = Math.round(218 * r(T.c(6), 1.2)); }
    if (this.cnt.on) { const v = 10 ** this.D.sc22(t); $('kc').textContent = (v < 10 ? v.toFixed(2) : v < 99.5 ? v.toFixed(1) : '100') + '×'; } if (this.pct.on) { const v = clamp((this.D.lv31(t) - .16) / .782) * 94.2; $('pc').textContent = v.toFixed(1) + '%'; } if (this.mm.on) { const L = lerp(2.75, .70, clamp(this.D.carK(t))), k = (L - .70) / 2.05; $('mm').textContent = Math.round(70 * (4500 / 70) ** k); }
    if (this.q1.on) this.q1.el.style.letterSpacing = lerp(.0, .10, apple((t - this.q1.t0) / 3.5)) + 'em';
    // 字幕
    const c = this.cue.find(c => t >= c.t0 && t < c.t1 - .02), s = this.sub; if (!c) s.style.opacity = 0; else { if (this.cur !== c.i) { this.cur = c.i; s.children[0].textContent = c.zh; s.children[1].textContent = c.en; } const k = smooth((t - c.t0) / .16), x = smooth((t - c.t1 + .14) / .12); s.style.opacity = k * (1 - x); s.style.transform = `translateY(${8 * (1 - k)}px)`; }
  }
}
