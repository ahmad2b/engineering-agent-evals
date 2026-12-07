"""Derive a parameter variant of cantilever-beam-analysis-corrected.

The variant is a new problem folder: the parent is copied unchanged, then only parameter-dependent files are
regenerated from the new tests/parameters.json (the single authoritative source):
  - environment/beam_rect.inp   2-node B32 template with the new length, material and section
  - solution/beam.inp           40-element converged deck for the oracle (summary computed when the oracle runs)
  - instruction.md              parent text plus a "Variation" section stating the new values (takes precedence)
  - task.toml                   name, version, parent and changes; family and split are inherited
The grader is not edited: it derives its references from parameters.json. Controls must then be generated and
validated (python3 scripts/check_controls.py problems/<name>).

Usage: python3 problems/cantilever-beam-analysis-corrected/make_variant.py <new-name> key=value [...]
       keys: length_mm section_width_mm section_height_mm youngs_modulus_mpa poisson_ratio tip_load_n
"""

import json
import re
import shutil
import sys
from pathlib import Path

PARENT = Path(__file__).resolve().parent
NAME = sys.argv[1]
CHANGES = dict(a.split("=", 1) for a in sys.argv[2:])
DEST = PARENT.parent / NAME
if DEST.exists():
    sys.exit(f"{DEST} exists")

params = json.loads((PARENT / "tests" / "parameters.json").read_text())
old = {k: params[k] for k in CHANGES}
for k, v in CHANGES.items():
    if k not in params or k == "tolerances":
        sys.exit(f"unknown parameter {k}")
    params[k] = float(v)

shutil.copytree(PARENT, DEST, ignore=shutil.ignore_patterns("make_variant.py", "results.json", "controls", "__pycache__"))
(DEST / "tests" / "parameters.json").write_text(json.dumps(params, indent=2) + "\n")
L, b, h, E, nu, F = (params[k] for k in ("length_mm", "section_width_mm", "section_height_mm", "youngs_modulus_mpa", "poisson_ratio", "tip_load_n"))


def deck(n, title):
    m = 2 * n
    lines = ["*Heading", title, "*Node"] + [f"{i + 1}, {L * i / m:.6g}, 0.0, 0.0" for i in range(m + 1)]
    lines += ["*Element, type=B32, elset=Beam_Elements"] + [f"{e + 1}, {2 * e + 1}, {2 * e + 2}, {2 * e + 3}" for e in range(n)]
    lines += [f"*Nset, nset=TIP\n{m + 1}", "*Material, name=Material", f"*Elastic\n{E:g}, {nu:g}",
              "*Beam Section, elset=Beam_Elements, material=Material, section=RECT", f"{b:g}, {h:g}"]
    return lines


template = ["*Heading", "Rectangular beam - CalculiX section test", "*Node", "1, 0.0, 0.0, 0.0", f"2, {L:g}, 0.0, 0.0",
            "*Element, type=B32, elset=Beam_Elements", "1, 1, 2", "*Material, name=Material", "*Elastic", f"{E:g}, {nu:g}",
            "*Beam Section, elset=Beam_Elements, material=Material, section=RECT", f"{b:g}, {h:g}",
            "*Step", "*Static", "*Node File", "U", "*El File", "S, E", "*End Step"]
(DEST / "environment" / "beam_rect.inp").write_text("\n".join(template) + "\n")
ref = deck(40, f"Cantilever {L:g} mm, {b:g}x{h:g} mm, E={E:g}, 40 quadratic B32 elements")
ref += ["*Step", "*Static", "*Boundary", "1,1,6", f"*Cload\n{81},2,{-F:g}", "*Node Print, NSET=TIP", "U",
        "*El Print, ELSET=Beam_Elements", "S", "*End Step"]
(DEST / "solution" / "beam.inp").write_text("\n".join(ref) + "\n")
stress = F * L * (h / 2) / (b * h ** 3 / 12)
(DEST / "solution" / "solve.sh").write_text(f"""#!/bin/bash
# Oracle for {NAME}: converged 40-element deck; tip UY from CalculiX, root bending stress M*c/I = {stress:.6g} MPa.
set -euo pipefail
cd /home/user/Desktop
cp /solution/beam.inp beam.inp
ccx beam > /dev/null
uy=$(awk '/displacements/{{d=1}} d && $1==81 && NF==4 {{print $3; exit}}' beam.dat)
echo "$uy,{stress:.6g}" > summary.txt
""")
(DEST / "solution" / "solve.sh").chmod(0o755)

desc = ", ".join(f"{k} {old[k]:g} -> {params[k]:g}" for k in CHANGES)
(DEST / "instruction.md").write_text((PARENT / "instruction.md").read_text() + f"""

## Variation in this version ({NAME})

This problem is a variation of `{PARENT.name}`. The text above is unchanged; where it states other values, the following take precedence. The supplied `beam_rect.inp` already uses them.

- Beam length: **{L:g} mm** (fixed end at x=0, load at x={L:g} mm; "node 3 at 50,0,0" becomes the mid-length node at x={L / 2:g} mm)
- Rectangular section: **{b:g} mm wide x {h:g} mm high** (bending about the axis parallel to the width; load in -Y)
- Material: **E = {E:g} N/mm^2, nu = {nu:g}**
- Tip load: **FY = {-F:g} N**
""")
toml = (PARENT / "task.toml").read_text()
toml = re.sub(r'^name = ".*"$', f'name = "engineering-evals/{NAME}"', toml, flags=re.M)
toml = re.sub(r'^description = ".*"$', f'description = "Variation of {PARENT.name}: {desc}."', toml, flags=re.M)
toml = re.sub(r'^version = ".*"$', 'version = "variation-1"', toml, flags=re.M)
toml = re.sub(r'^parent = ".*"$', f'parent = "{PARENT.name}"', toml, flags=re.M)
toml = re.sub(r'^changes = ".*"$', f'changes = "Parameters changed ({desc}); environment deck, oracle deck and a Variation section regenerated by {PARENT.name}/make_variant.py. Grader unchanged: references derive from tests/parameters.json."', toml, flags=re.M)
toml = re.sub(r'^preserved = ".*"$', 'preserved = "instruction.md begins with the parent text unchanged; tests/ identical to the parent except parameters.json and requirements.json problem name"', toml, flags=re.M)
toml = re.sub(r'^known_limits = ".*"$', 'known_limits = "References are analytical (Timoshenko tip deflection, M*c/I root stress) from tests/parameters.json; the oracle is a converged 40-element B32 model."', toml, flags=re.M)
(DEST / "task.toml").write_text(toml)
req = json.loads((PARENT / "tests" / "requirements.json").read_text())
req["problem"] = {"name": NAME, "version": "variation-1"}
(DEST / "tests" / "requirements.json").write_text(json.dumps(req, indent=2) + "\n")
print(f"created {DEST}: {desc}")
