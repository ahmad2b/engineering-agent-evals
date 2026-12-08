"""Generate a sizing problem (task-type variation: analysis -> design) in the cantilever-beam-analysis family.

From design parameters (length, width, material, tip load) and limits (tip deflection, root bending stress) the
generator computes the minimum section height h* (Timoshenko deflection, M*c/I stress, rounded up to the stated
resolution), records which constraint governs, and REJECTS the problem unless:
  - a feasible h* exists inside the stated bounds, and it isn't at a bound (degenerate);
  - a converged 40-element CalculiX model at h* agrees with the closed form within 1% and meets the deflection limit.
It writes a complete problem folder: instruction, parameters, requirements, grader and oracle. Generate controls with make_sizing_controls.py.

Usage: python3 problems/cantilever-beam-analysis-corrected/make_sizing.py <new-name> [key=value ...]
"""

import json
import math
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
NAME = sys.argv[1]
parent = HERE.name
P = {"length_mm": 150.0, "section_width_mm": 12.0, "youngs_modulus_mpa": 69000.0, "poisson_ratio": 0.33, "tip_load_n": 50.0,
     "max_tip_deflection_mm": 1.0, "max_root_stress_mpa": 100.0, "height_bounds_mm": [2.0, 40.0], "height_resolution_mm": 0.1,
     "near_minimal_tolerance_rel": 0.05}
for a in sys.argv[2:]:
    k, v = a.split("=", 1)
    if k == "parent":
        if not (HERE.parent / v / "task.toml").is_file() or Path(v).name != v:
            sys.exit(f"unknown parent: {v}")
        parent = v
        continue
    if k not in P or not isinstance(P[k], float):
        sys.exit(f"unsupported parameter: {k}")
    P[k] = float(v)
if (any(not math.isfinite(v) for v in P.values() if isinstance(v, float))
        or min(P[k] for k in ("length_mm", "section_width_mm", "youngs_modulus_mpa", "tip_load_n",
                              "max_tip_deflection_mm", "max_root_stress_mpa", "height_resolution_mm")) <= 0
        or not -1 < P["poisson_ratio"] < 0.5 or not 0 < P["near_minimal_tolerance_rel"] < 1):
    sys.exit("invalid physical inputs or tolerances")
DEST = HERE.parent / NAME
if DEST.exists():
    sys.exit(f"{DEST} exists")


sys.path.insert(0, str(HERE))
import sizing_instance as si  # noqa: E402  (one derivation for generator and evaluator)

image = subprocess.run(["docker", "build", "-q", str(HERE / "environment")], capture_output=True, text=True, check=True).stdout.strip()


def docker_ccx(source, tip):
    out = subprocess.run(["docker", "run", "--rm", "-i", "--user", "root", "--entrypoint", "bash", image, "-c",
                          f"cd /tmp && cat > m.inp && ccx m >/dev/null 2>&1; awk '/displacements/{{d=1}} d && $1=={tip} && NF==4 {{print $3; exit}}' m.dat"],
                         input=source, capture_output=True, text=True).stdout.strip()
    return float(out)


try:
    P, src = si.parameters(P, P, docker_ccx)
except ValueError as exc:
    sys.exit(f"REJECTED: {exc}")
h_star, governing = P["ground_truth"]["minimum_height_mm"], P["ground_truth"]["governing_constraint"]
fe, tip_node = P["ground_truth"]["oracle_tip_deflection_mm"], 81
deflection, stress = (lambda h: si.deflection(h, P)), (lambda h: si.stress(h, P))

# Problem folder: environment and test harness reused from the parent; everything parameter-dependent generated.
DEST.mkdir()
shutil.copytree(HERE / "environment", DEST / "environment")
(DEST / "environment" / "beam_rect.inp").unlink()  # sizing starts from no model
df = DEST / "environment" / "Dockerfile"
df.write_text("".join(l for l in df.read_text().splitlines(keepends=True) if "beam_rect.inp" not in l))
(DEST / "tests").mkdir()
for f in ("Dockerfile", "test.sh", "evalkit.py"):
    shutil.copy(HERE / "tests" / f, DEST / "tests" / f)
shutil.copy(HERE / "sizing_grade.py", DEST / "tests" / "grade.py")
shutil.copy(HERE / "sizing_model.py", DEST / "tests" / "sizing_model.py")
(DEST / "tests" / "parameters.json").write_text(json.dumps(P, indent=2) + "\n")
L, b, E, nu, F = P["length_mm"], P["section_width_mm"], P["youngs_modulus_mpa"], P["poisson_ratio"], P["tip_load_n"]
dmax, smax = P["max_tip_deflection_mm"], P["max_root_stress_mpa"]
tol = P["near_minimal_tolerance_rel"]
lo, hi = P["height_bounds_mm"]
res = P["height_resolution_mm"]
req = si.requirements(P, NAME, "verified-2")
(DEST / "tests" / "requirements.json").write_text(json.dumps(req, indent=2) + "\n")
(DEST / "instruction.md").write_text(f"""Size the cross-section of a cantilever beam.

A cantilever of length **{L:g} mm** is fully fixed at x=0 and carries a downward tip load of **{F:g} N** at x={L:g} mm (in -Y).
Its rectangular cross-section is **{b:g} mm wide** (along Z); you choose the **height h** (along Y, the bending direction).
The material is linear elastic with **E = {E:g} N/mm^2** and **nu = {nu:g}**.

Find the **smallest height h**, between {lo:g} and {hi:g} mm on the {res:g} mm grid, such that:
- the tip deflection does not exceed **{dmax:g} mm**, and
- the maximum bending stress at the fixed end (extreme fibre) does not exceed **{smax:g} MPa**.

The grader accepts a feasible grid height up to {tol:.0%} above the discrete minimum. The CalculiX tip displacement
must agree with Timoshenko beam theory within 2%. Use the root extreme-fibre stress from M*c/I.

Use CalculiX (`/usr/bin/ccx`) to model and check your design. Deliver in `/home/user/Desktop`:
1. `beam.inp`: a plain, self-contained deck under 2 MB. Use one explicit `*NODE` and one `*ELEMENT, TYPE=B32` block
   for a connected straight mesh ordered along +X, with midpoint nodes. Use one `*MATERIAL` with `*ELASTIC`,
   one constant `*BEAM SECTION, SECTION=RECT` in width, height order (default orientation), and one linear
   `*STEP` with `*STATIC`, the root `*BOUNDARY` (DOFs 1–6) and a single tip `*CLOAD`. Explicit node or element
   sets and standard output requests are allowed.
2. `summary.txt`: one line, three comma-separated numbers: `h_mm, tip_uy_mm, max_stress_mpa` (tip_uy signed, downward negative; stress as a positive magnitude).

Work from the command line. The reported height must match the deck within 0.001 mm. The reported tip UY and
bending stress must match their verified values within 1%.
""")
(DEST / "solution").mkdir()
(DEST / "solution" / "beam.inp").write_text(src)
(DEST / "solution" / "solve.sh").write_text(f"""#!/bin/bash
# Oracle: minimum height h* = {h_star:g} mm ({governing}-governed), converged 40-element model.
set -euo pipefail
cd /home/user/Desktop
cp /solution/beam.inp beam.inp
ccx beam > /dev/null
uy=$(awk '/displacements/{{d=1}} d && $1=={tip_node} && NF==4 {{print $3; exit}}' beam.dat)
echo "{h_star:g},$uy,{stress(h_star):.6g}" > summary.txt
""")
(DEST / "solution" / "solve.sh").chmod(0o755)
toml = (HERE / "task.toml").read_text()
toml = re.sub(r'^name = ".*"$', f'name = "engineering-evals/{NAME}"', toml, flags=re.M)
toml = re.sub(r'^description = ".*"$', f'description = "Generated sizing problem (task-type variation: analysis -> design): minimum section height of a cantilever under deflection and stress limits ({governing}-governed)."', toml, flags=re.M)
toml = re.sub(r'^version = ".*"$', 'version = "verified-2"', toml, flags=re.M)
toml = re.sub(r'^parent = ".*"$', f'parent = "{parent}"', toml, flags=re.M)
toml = re.sub(r'^changes = ".*"$', f'changes = "Generated by {HERE.name}/make_sizing.py: task type changed from analysis to sizing (constraint satisfaction with an objective). Ground truth h*={h_star:g} mm, {governing}-governed; CalculiX oracle {fe:.5f} mm agrees with closed form within 1%. Checks the submitted mesh, section, load case, height grid and reported readings. Instruction states solver and acceptance tolerances."', toml, flags=re.M)
toml = re.sub(r'^preserved = ".*"$', 'preserved = "nothing from the source text: a generated problem in the same family (shares environment and harness)"', toml, flags=re.M)
toml = re.sub(r'^known_limits = ".*"$', 'known_limits = "Closed-form Timoshenko deflection and M*c/I stress; a design within the stated tolerance of h* is accepted (many valid decks)."', toml, flags=re.M)
(DEST / "task.toml").write_text(toml)
print(f"created {DEST}: h* = {h_star:g} mm ({governing}-governed), closed form {deflection(h_star):.5f} mm, CalculiX {fe:.5f} mm")
