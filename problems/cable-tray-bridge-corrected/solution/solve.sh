#!/bin/bash
# Reference solution for the corrected version: three 4.5 mm webs with 11 mm top flanges.
# Passes every original gate (volume about 94,200 mm^3); FE mid-span deflection about 0.028 mm.
set -euo pipefail
cd /home/user/Desktop
cp /solution/reference.scad optimized.scad
openscad -o optimized.stl optimized.scad
cat > design_summary.json <<'JSON'
{"case_id": "quant-cli-openscad-parametric-task-03-ubuntu", "token": "EWQSCAD03",
 "design": "base plate, three 4.5 mm full-height longitudinal webs, 11 mm top flange strips over each web"}
JSON
