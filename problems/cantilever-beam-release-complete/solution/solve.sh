#!/bin/bash
# Oracle: minimum height h* = 8.7 mm (deflection-governed), converged 40-element model.
set -euo pipefail
cd /home/user/Desktop
cp /solution/beam.inp beam.inp
ccx beam > /dev/null
uy=$(awk '/displacements/{d=1} d && $1==81 && NF==4 {print $3; exit}' beam.dat)
echo "8.7,$uy,39.6354" > summary.txt
echo '{"status": "released", "missing_inputs": []}' > release.json
