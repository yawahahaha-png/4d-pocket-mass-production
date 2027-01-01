# 放大缩小灯 Pro 零件包（蓝图版）

- 8 个 `.glb`，单位米，装配坐标；物镜朝 -X，推钮朝 +Y，直接加载即为合拢状态。
- `cutaway.glb`：沿 Z=0 剖开的外壳件，S07 能量镜头使用，由 `src/make_cutaway.py` 生成。
- 重新生成：`src/build.sh`（Sculta 0.6.0，Windows 用 Git Bash）；复验：`python src/verify.py`。结果见 `acceptance.json`。

## 外形以正交蓝图为准，与 01 规范文字的差异
| 项目 | 规范文字 | 现模型（蓝图） |
|---|---|---|
| 灯头 X 区间 | -84 至 -36 | -84 至 -24，颈环 r20.2 加倒角 |
| 握柄 | Ø34，X -36 至 58 | Ø34.8，X -24 至 67，前端另有螺纹止口到 -30 |
| 尾盖 | 26 mm，R4.5，滚花 | 17 mm，R6.5，单道沟槽，无滚花 |
| 推钮 | 22 × 9，凸出 4.2 | 24.3 × 10.6，凸出约 2.2，行程 ±2.9 |
| 物镜 | Ø51.6 | Ø33.6，外围为滚花环与阶梯钛圈 |
| LED | X=13 | X=16.9 与 21.2 |

内部避让：谐振腔锥面缩到 Ø52 至 Ø31；电芯顶部铣避让槽；母排嵌入电芯 0.3 mm。

## 子节点
switch_button / spring_front / spring_rear / led_blue / led_amber / sapphire_lens / raman_ring / q1_chip / copper_busbars / cell
