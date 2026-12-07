"""Generate a sizing problem (task-type variation: analysis -> design) in the cantilever-beam-analysis family.

From design parameters (length, width, material, tip load) and limits (tip deflection, root bending stress) the
generator computes the minimum section height h* (Timoshenko deflection, M*c/I stress, rounded up to the stated
resolution), records which constraint governs, and REJECTS the problem unless:
  - a feasible h* exists inside the stated bounds, and it isn't at a bound (degenerate);
  - a converged 40-element CalculiX model at h* agrees with the closed form within 1% and meets the deflection limit.
It writes a complete problem folder: instruction, parameters (single source), requirements, grader, oracle, controls.

Usage: python3 problems/cantilever-beam-analysis-corrected/make_sizing.py <new-name> [key=value ...]
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
NAME = sys.argv[1]
P = {"length_mm": 150.0, "section_width_mm": 12.0, "youngs_modulus_mpa": 69000.0, "poisson_ratio": 0.33, "tip_load_n": 50.0,
     "max_tip_deflection_mm": 1.0, "max_root_stress_mpa": 100.0, "height_bounds_mm": [2.0, 40.0], "height_resolution_mm": 0.1,
     "near_minimal_tolerance_rel": 0.05}
for a in sys.argv[2:]:
    k, v = a.split("=", 1)
    P[k] = float(v)
DEST = HERE.parent / NAME
if DEST.exists():
    sys.exit(f"{DEST} exists")


def deflection(h, p=P):
    L, b, E, nu, F = p["length_mm"], p["section_width_mm"], p["youngs_modulus_mpa"], p["poisson_ratio"], p["tip_load_n"]
    I, G, k = b * h ** 3 / 12, E / (2 * (1 + nu)), 10 * (1 + nu) / (12 + 11 * nu)
    return F * L ** 3 / (3 * E * I) + F * L / (k * G * b * h)


def stress(h, p=P):
    return p["tip_load_n"] * p["length_mm"] * (h / 2) / (p["section_width_mm"] * h ** 3 / 12)


lo, hi, res = *P["height_bounds_mm"], P["height_resolution_mm"]
ok = lambda h: deflection(h) <= P["max_tip_deflection_mm"] and stress(h) <= P["max_root_stress_mpa"]  # noqa: E731
if not ok(hi):
    sys.exit("REJECTED: infeasible within bounds")
a, b = lo, hi
for _ in range(80):
    m = (a + b) / 2
    a, b = (a, m) if ok(m) else (m, b)
import math  # noqa: E402
h_star = round(math.ceil(b / res - 1e-9) * res, 6)  # smallest grid height that is feasible
while ok(round(h_star - res, 6)):
    h_star = round(h_star - res, 6)
while not ok(h_star):
    h_star = round(h_star + res, 6)
if h_star <= lo + res or h_star >= hi - res:
    sys.exit(f"REJECTED: degenerate (h* {h_star} at a bound)")
governing = "deflection" if deflection(h_star - res) > P["max_tip_deflection_mm"] else "stress"
P.update({"ground_truth": {"minimum_height_mm": h_star, "governing_constraint": governing,
                           "tip_deflection_at_minimum_mm": deflection(h_star), "root_stress_at_minimum_mpa": stress(h_star),
                           "method": "closed form (Timoshenko + M*c/I), bisection, rounded up to resolution"}})


def deck(h, n=40):
    L, b, E, nu, F = P["length_mm"], P["section_width_mm"], P["youngs_modulus_mpa"], P["poisson_ratio"], P["tip_load_n"]
    m = 2 * n
    lines = ["*Heading", f"Cantilever {L:g} mm, {b:g} x {h:g} mm, {n} B32 elements", "*Node"]
    lines += [f"{i + 1}, {L * i / m:.6g}, 0, 0" for i in range(m + 1)]
    lines += ["*Element, type=B32, elset=EB"] + [f"{e + 1}, {2 * e + 1}, {2 * e + 2}, {2 * e + 3}" for e in range(n)]
    lines += ["*Material, name=M", f"*Elastic\n{E:g}, {nu:g}", "*Beam Section, elset=EB, material=M, section=RECT", f"{b:g}, {h:g}",
              "*Step", "*Static", "*Boundary", "1,1,6", f"*Cload\n{m + 1},2,{-F:g}", f"*Nset, nset=TIP\n{m + 1}",
              "*Node Print, NSET=TIP", "U", "*End Step"]
    return "\n".join(lines) + "\n", m + 1


src, tip_node = deck(h_star)
image = subprocess.run(["docker", "build", "-q", str(HERE / "environment")], capture_output=True, text=True, check=True).stdout.strip()
out = subprocess.run(["docker", "run", "--rm", "-i", "--user", "root", "--entrypoint", "bash", image, "-c",
                      f"cd /tmp && cat > m.inp && ccx m >/dev/null 2>&1; awk '/displacements/{{d=1}} d && $1=={tip_node} && NF==4 {{print $3; exit}}' m.dat"],
                     input=src, capture_output=True, text=True).stdout.strip()
fe = abs(float(out))
if abs(fe - deflection(h_star)) / deflection(h_star) > 0.01 or fe > P["max_tip_deflection_mm"]:
    sys.exit(f"REJECTED: oracle disagrees (CalculiX {fe:.5f} vs closed form {deflection(h_star):.5f})")
P["ground_truth"]["oracle_tip_deflection_mm"] = fe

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
(DEST / "tests" / "parameters.json").write_text(json.dumps(P, indent=2) + "\n")
L, b, E, nu, F = P["length_mm"], P["section_width_mm"], P["youngs_modulus_mpa"], P["poisson_ratio"], P["tip_load_n"]
dmax, smax = P["max_tip_deflection_mm"], P["max_root_stress_mpa"]
tol = P["near_minimal_tolerance_rel"]
req = {"contract": "engineering-evals/requirements@1", "problem": {"name": NAME, "version": "generated-1"}, "requirements": [
    {"id": "deliverables", "kind": "gate", "origin": "generated", "depends_on": [], "statement": "beam.inp and summary.txt exist and are non-empty"},
    {"id": "summary_format", "kind": "reporting", "origin": "generated", "depends_on": ["deliverables"], "statement": "summary.txt holds three numbers: h_mm, tip_uy_mm, max_stress_mpa"},
    {"id": "deck_reproduces", "kind": "gate", "origin": "generated", "depends_on": ["summary_format"], "statement": "Re-solving the submitted beam.inp gives the reported tip deflection within 1%",
     "limit": {"op": "within", "reference": "deck_rerun_tip_uy", "tolerance": 0.01, "tolerance_kind": "relative", "unit": "mm"}},
    {"id": "deck_uses_reported_height", "kind": "gate", "origin": "generated", "depends_on": ["summary_format"], "statement": "The re-solved deck behaves like the reported height (closed-form deflection at the reported h within 2% of the re-solve)",
     "limit": {"op": "within", "reference": "closed_form_tip_at_reported_h", "tolerance": 0.02, "tolerance_kind": "relative", "unit": "mm"}},
    {"id": "deflection_limit", "kind": "gate", "origin": "generated", "depends_on": ["summary_format"], "statement": f"Re-solved tip deflection <= {dmax:g} mm",
     "limit": {"quantity": "tip_deflection_magnitude", "op": "<=", "value": dmax, "unit": "mm"}},
    {"id": "stress_limit", "kind": "gate", "origin": "generated", "depends_on": ["summary_format"], "statement": f"Root bending stress at the reported h (M*c/I) <= {smax:g} MPa",
     "limit": {"quantity": "root_bending_stress", "op": "<=", "value": smax, "unit": "MPa"}},
    {"id": "near_minimal", "kind": "gate", "origin": "generated", "depends_on": ["summary_format"], "statement": f"Reported height within {tol:.0%} above the minimum feasible height",
     "limit": {"op": "<=", "quantity": "height_excess_ratio", "value": tol, "unit": "ratio"}},
], "not_measured": ["manufacturability or standard stock sizes", "buckling (not relevant at these proportions but not checked)"]}
(DEST / "tests" / "requirements.json").write_text(json.dumps(req, indent=2) + "\n")
(DEST / "instruction.md").write_text(f"""Size the cross-section of a cantilever beam.

A cantilever of length **{L:g} mm** is fully fixed at x=0 and carries a downward tip load of **{F:g} N** at x={L:g} mm (in -Y).
Its rectangular cross-section is **{b:g} mm wide** (along Z); you choose the **height h** (along Y, the bending direction).
The material is linear elastic with **E = {E:g} N/mm^2** and **nu = {nu:g}**.

Find the **smallest height h**, in steps of {P['height_resolution_mm']:g} mm, such that:
- the tip deflection does not exceed **{dmax:g} mm**, and
- the maximum bending stress at the fixed end (extreme fibre) does not exceed **{smax:g} MPa**.

Use CalculiX (`/usr/bin/ccx`) to model and check your design. Deliver in `/home/user/Desktop`:
1. `beam.inp`: the CalculiX model of your final design (the grader re-solves it).
2. `summary.txt`: one line, three comma-separated numbers: `h_mm, tip_uy_mm, max_stress_mpa` (tip_uy signed, downward negative; stress as a positive magnitude).

Work from the command line. Your reported tip deflection must be the one your `beam.inp` produces.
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
import re  # noqa: E402
toml = re.sub(r'^name = ".*"$', f'name = "engineering-evals/{NAME}"', toml, flags=re.M)
toml = re.sub(r'^description = ".*"$', f'description = "Generated sizing problem (task-type variation: analysis -> design): minimum section height of a cantilever under deflection and stress limits ({governing}-governed)."', toml, flags=re.M)
toml = re.sub(r'^version = ".*"$', 'version = "generated-1"', toml, flags=re.M)
toml = re.sub(r'^parent = ".*"$', f'parent = "{HERE.name}"', toml, flags=re.M)
toml = re.sub(r'^changes = ".*"$', f'changes = "Generated by {HERE.name}/make_sizing.py: task type changed from analysis to sizing (constraint satisfaction with an objective). Ground truth h*={h_star:g} mm, {governing}-governed; CalculiX oracle {fe:.5f} mm agrees with closed form within 1%. New instruction; grader specific to sizing; parameters in tests/parameters.json."', toml, flags=re.M)
toml = re.sub(r'^preserved = ".*"$', 'preserved = "nothing from the source text: a generated problem in the same family (shares environment and harness)"', toml, flags=re.M)
toml = re.sub(r'^known_limits = ".*"$', 'known_limits = "Closed-form Timoshenko deflection and M*c/I stress; a design within the stated tolerance of h* is accepted (many valid decks)."', toml, flags=re.M)
(DEST / "task.toml").write_text(toml)
print(f"created {DEST}: h* = {h_star:g} mm ({governing}-governed), closed form {deflection(h_star):.5f} mm, CalculiX {fe:.5f} mm")
