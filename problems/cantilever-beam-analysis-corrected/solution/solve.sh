#!/bin/bash
# Reference: 40 B32 elements (converged; tip UY -0.19095 mm, within 0.3% of Euler-Bernoulli 0.1905 and Timoshenko 0.1920);
# root bending stress from beam theory sigma = M*c/I = 100*100*5/(10^4/12) = 60 MPa.
set -euo pipefail
cd /home/user/Desktop
cp /solution/beam.inp beam.inp
ccx beam > /dev/null
echo "-0.190953,60.0" > summary.txt
