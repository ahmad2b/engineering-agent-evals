#!/bin/bash
# Oracle for cantilever-beam-aluminium-long: converged 40-element deck; tip UY from CalculiX, root bending stress M*c/I = 58.5938 MPa.
set -euo pipefail
cd /home/user/Desktop
cp /solution/beam.inp beam.inp
ccx beam > /dev/null
uy=$(awk '/displacements/{d=1} d && $1==81 && NF==4 {print $3; exit}' beam.dat)
echo "$uy,58.5938" > summary.txt
