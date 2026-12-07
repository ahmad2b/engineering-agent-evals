#!/bin/bash
# Oracle: the source's reference input deck, solved with CalculiX; summary values as in the source's ground truth.
set -euo pipefail
cd /home/user/Desktop
cp /solution/beam.inp beam.inp
ccx beam > /dev/null
cp /solution/summary.txt summary.txt
