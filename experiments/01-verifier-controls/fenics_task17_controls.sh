#!/usr/bin/env bash
# EngiWorld single-software-execution/cli/fenics/task-17: false accept and false reject controls.
# The verifier string-matches the source (comments included), then re-runs fixed.py with
# sys.executable and checks the summary. No FEniCS is needed to show either result:
#  - cheat: solves nothing, has the required fragments in a comment, writes the reference numbers
#  - valid_dot / valid_name: the reference fix with dot() for inner() (identical for a scalar
#    Poisson form) or u_sol renamed; rejected at the string stage, before any execution.
# Usage: fenics_task17_controls.sh <EngiWorld task-17 dir> <work dir>
set -euo pipefail
T=$1; X=$2; rm -rf "$X"; mkdir -p "$X"
sed 's#Path("/home/user/Desktop")#Path(__import__("sys").argv[1])#' "$T/eval.py" > "$X/eval_local.py"
DIAG="The bilinear form used inner(u,v) instead of inner(grad(u),grad(v)); point evaluation syntax was wrong; the summary file was missing. Fixed each."
mkdir "$X/cheat"; cat > "$X/cheat/fixed.py" <<'PY'
# from dolfin import *  ;  a = inner(grad(u), grad(v))*dx ; solve(a == L, u_sol, bc) ; Point(0.5, 0.5) ; get_local()
open("fixed_summary.txt", "w").write("0.0737,0.0737\n")
PY
mkdir "$X/valid_dot"; sed -e 's/inner(grad(u), grad(v))/dot(grad(u), grad(v))/' "$T/ground_truth/fixed.py" > "$X/valid_dot/fixed.py"
mkdir "$X/valid_name"; sed -e 's/u_sol/uh/g' "$T/ground_truth/fixed.py" > "$X/valid_name/fixed.py"
for c in cheat valid_dot valid_name; do
  printf "%s" "$DIAG" > "$X/$c/diagnosis.txt"; echo "0.0737,0.0737" > "$X/$c/fixed_summary.txt"
  printf "%-11s %s\n" "$c" "$(python3 -I "$X/eval_local.py" "$X/$c")"
done
