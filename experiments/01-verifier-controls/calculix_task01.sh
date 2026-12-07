#!/usr/bin/env bash
# EngiWorld single-software-execution/cli/calculix/task-01:
#  1. reproduce the reference result with CalculiX 2.21 (Ubuntu 24.04 package) in Docker
#  2. mesh-refinement study of the same cantilever against beam theory
#  3. run the task's eval.py on positive and negative controls
# Usage: calculix_task01.sh <EngiWorld task-01 dir> <work dir>
set -euo pipefail
TASK=$1; W=$2; mkdir -p "$W"
docker rm -f ccxbox >/dev/null 2>&1 || true
docker run -d --name ccxbox ubuntu:24.04 sleep 3600 >/dev/null
docker exec ccxbox bash -c "apt-get update -qq >/dev/null && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq calculix-ccx >/dev/null 2>&1; mkdir -p /w"

echo "== mesh study (n = number of B32 elements; n=1 is the reference model)"
for n in 1 4 10 40; do
  python3 - "$n" > "$W/b$n.inp" <<'EOF'
import sys
n=int(sys.argv[1]); L=100.0; m=2*n
print("*Node")
for i in range(m+1): print(f"{i+1}, {L*i/m}, 0, 0")
print("*Element, type=B32, elset=EB")
for e in range(n): print(f"{e+1}, {2*e+1}, {2*e+2}, {2*e+3}")
print(f"*Nset, nset=TIP\n{m+1}\n*Material, name=Steel\n*Elastic\n210000.0, 0.3")
print("*Beam Section, elset=EB, material=Steel, section=RECT\n10.0, 10.0")
print(f"*Step\n*Static\n*Boundary\n1,1,6\n*Cload\n{m+1},2,-100.0\n*Node Print, NSET=TIP\nU\n*El Print, ELSET=EB\nS\n*End Step")
EOF
  docker cp "$W/b$n.inp" ccxbox:/w/ >/dev/null
  m=$((2*n+1))
  docker exec -w /w ccxbox bash -c "ccx b$n >/dev/null 2>&1; awk -v m=$m '/displacements/{d=1} d && \$1==m && NF==4 {u=\$3; d=0} /stresses/{s=1} s && NF==8 {v=\$3<0?-\$3:\$3; if(v>mx)mx=v} END{print \"n=$n tip_uy=\" u \"  max|sxx|=\" mx}' b$n.dat"
done
python3 -c "E=210000;I=10**4/12;P=100;L=100;print('beam theory: tip=%.4f mm, root bending stress=%.1f MPa'%(P*L**3/(3*E*I),P*L/(10**3/6)))"

echo "== verifier controls"
sed 's#Path("/home/user/Desktop")#Path(__import__("sys").argv[1])#' "$TASK/eval.py" > "$W/eval_local.py"
mk(){ mkdir -p "$W/$1"; printf "%s" "$2" > "$W/$1/beam.inp"; printf "%s" "$3" > "$W/$1/summary.txt"; }
GT=$(cat "$TASK/ground_truth/beam.inp")
mk pos "$GT" "-0.143082,27.2614"
mk junk_inp "x" "-0.143082,27.2614"
mk converged "$GT" "-0.190953,46.95"
mk beam_theory "$GT" "-0.1905,60.0"
mk wrong_sign "$GT" "0.143082,27.2614"
for c in pos junk_inp converged beam_theory wrong_sign; do printf "%-12s %s\n" "$c" "$(python3 -I "$W/eval_local.py" "$W/$c")"; done
docker rm -f ccxbox >/dev/null
