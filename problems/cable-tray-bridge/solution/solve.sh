#!/bin/bash
# Oracle: the EngiWorld reference design exported through the OpenSCAD CLI.
set -euo pipefail
cd /home/user/Desktop
cp /solution/reference.scad optimized.scad
openscad -o optimized.stl optimized.scad
cat > design_summary.json <<'JSON'
{"case_id": "quant-cli-openscad-parametric-task-03-ubuntu", "token": "EWQSCAD03",
 "design": "one connected bridge with a full support base, two continuous high-I longitudinal webs, and four transverse ties"}
JSON
