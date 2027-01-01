# EP01《放大缩小灯 Pro》进度与交接

> 更新：2027-01-01。新账号接手时，先读本文件，再读 `PROMPT_FOR_OPUS_5_6.md`。

## 一、状态
| 阶段 | 状态 | 说明 |
|---|---|---|
| Phase 1 零件建模（蓝图版） | 完成 | 8 件水密，总长 168.00 mm，推钮行程内 0 干涉 |
| Phase 2 摄影棚与关键静帧 | 已出图，最后一轮微调后待重出 | `06_渲染输出与成片/关键静帧/` |
| Phase 3 150 秒动画、字幕、Bento | 完成 | 25 个分镜段，由 `.srt` 驱动 |
| Phase 4 低清预览 | 进行中 | `06_渲染输出与成片/EP01_预览_540x960.mp4` |
| Phase 4 Windows 一键渲染 | 脚本完成，未在 Windows 实机测试 | `05_动画工程与代码/一键渲染_Windows.bat` |
| 1080×1920 @ 60fps 成片 | 待在 Windows 上渲染 | 输出到 `06_渲染输出与成片/` |

## 二、Windows 上出成片
1. 安装 Node.js 22 LTS；命令行运行 `winget install Gyan.FFmpeg`，或把 `ffmpeg.exe` 放到 `05_动画工程与代码/bin/`。
2. 双击 `05_动画工程与代码/一键渲染_Windows.bat`。它会先自检显卡并估算耗时，再开始渲染。
3. 中途可以关窗口，再次双击会从未完成的段继续。
4. 浏览器用系统自带的 Edge，不需要另外下载。

常用命令（在 `05_动画工程与代码/` 下）：
```
npm run dev                                       浏览器实时预览，带声音，可拖动（先 npm install）
node scripts/render.mjs --check                   自检与耗时估算
node scripts/render.mjs --start 34 --end 48 --out test.mp4   只渲一段
node scripts/render.mjs --samples 24 --workers 2  更细的景深与运动模糊，双进程
node scripts/render.mjs --stills                  重出 4 张关键静帧
node scripts/render.mjs --at 23.5,77.6            任意时间点静帧
node scripts/render.mjs --preview                 低清预览
node scripts/render.mjs --mux-only                只重新混音封装
```
改了 `src/` 以后：先 `npm run build`，再删除 `.render/` 里受影响的分段（文件名是起止帧号），最后重新渲染。

## 三、文件树
```
EP01_放大缩小灯/
├─ PROGRESS.md
├─ 04_3D模型资产/
│  ├─ scalelight_parts/   8 个 .glb、cutaway.glb、acceptance.json、README.md、src/、preview/
│  ├─ dorayaki.glb        由 make_dorayaki.py 生成
│  └─ car_ferrari.glb     漆面在 src/sets.js 的 car() 里改为哑光银灰
├─ 05_动画工程与代码/
│  ├─ 一键渲染_Windows.bat
│  ├─ dist/               已构建好的页面，渲染直接使用
│  ├─ audio/              make_sfx.py、sfx_bed.flac（第三轨）
│  ├─ scripts/            render.mjs、sync-assets.mjs、make_fonts.py
│  └─ src/
│     ├─ main.js          入口，window.renderAtTime(t)
│     ├─ timeline.js      全部镜头的机位、动作、灯光
│     ├─ hudOverlay.js    排版、引线标注、双语字幕、Bento
│     ├─ studio.js        渲染管线、环境光、景深与运动模糊
│     ├─ scaleLightRig.js 产品装配、爆炸、推钮、接缝光、光束
│     ├─ sets.js          口袋、晶格、多材质样件、走线、汽车、铜锣烧
│     ├─ shaders/         materials.js、final.js
│     └─ ease.js、srt.js、player.js、style.css、fonts/
└─ 06_渲染输出与成片/
```

## 四、关键参数
- 时间：字幕时间码统一 +3.80 s，总长 150 s。镜头边界由字幕条号换算，见 `timeline.js` 的 `buildShots()`；换字幕文件后自动重排。
- 单位：场景 1 单位 = 100 mm。竖直构图的镜头用 `span`（画面高度对应的场景高度）和 `focal`（等效焦距）描述。
- 缓动：`apple` = cubic-bezier(0.16, 1, 0.3, 1)；爆炸层间延迟 60 ms；推钮用 `detent()`，预退 3%，过冲 4%。
- 景深与运动模糊：每帧 N 次子采样，快门 180°。成片默认 16 次，静帧 48 次；少于 8 次时不开景深。
- 字幕区底部雾化：`mist: [起点 y, 终点 y, 强度]`，让产品在字幕处溶入背景，做法来自 `08` 参考图。
- 安全区：顶 160，底 340，右 150（px）。
- 混音：片头音效 0 至 3.80 s；配音 3.80 s 入轨；第三轨在配音时自动压低；整体响度目标 -15 LUFS。

## 五、接力待办
1. 重出静帧；2. 渲完预览并混音；3. 检查转场与音画同步；4. 在 Windows 上出成片。
