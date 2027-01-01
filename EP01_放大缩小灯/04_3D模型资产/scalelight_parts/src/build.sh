#!/usr/bin/env bash
# 用法: bash build.sh   (需要 Node 18+; SCULTA 可覆盖命令)
set -u; cd "$(dirname "$0")"; S="${SCULTA:-npx -y sculta-3d@0.6.0}"; rc=0
for p in 01_lens_and_sensor 02_flared_head_shell 03_copper_qed_cavity 04a_q1_pcb 04b_red_switch_assembly 05_yellow_handle_barrel 06a_energy_core 06b_magnetic_tailcap; do
  echo "=== $p"; cat 00_params.sculta $p.sculta | $S eval --strict --scene --out ../$p.glb - || rc=1
done; exit $rc
