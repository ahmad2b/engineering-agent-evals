"""Generate controls for a sizing problem made by make_sizing.py. CalculiX produces the reports for the valid physical models. Explicit mutations exercise each acceptance check.

Usage: python3 problems/cantilever-beam-analysis-corrected/make_sizing_controls.py problems/<sizing-problem>
"""

import json
import subprocess
import sys
from pathlib import Path

PROB = Path(sys.argv[1]).resolve()
P = json.loads((PROB / "tests" / "parameters.json").read_text())
if not any(f'"version": "{v}"' in (PROB / "tests" / "requirements.json").read_text() for v in ("verified-2", "parametric-1")):
    sys.exit("expected a verified-2 or parametric-1 sizing problem")
H = P["ground_truth"]["minimum_height_mm"]
L, b, E, nu, F = P["length_mm"], P["section_width_mm"], P["youngs_modulus_mpa"], P["poisson_ratio"], P["tip_load_n"]
image = subprocess.run(["docker", "build", "-q", str(PROB / "environment")], capture_output=True, text=True, check=True).stdout.strip()


def deck(h, n=40):
    m = 2 * n
    lines = ["*Heading", f"control deck h={h:g}", "*Node"] + [f"{i + 1}, {L * i / m:.6g}, 0, 0" for i in range(m + 1)]
    lines += ["*Element, type=B32, elset=EB"] + [f"{e + 1}, {2 * e + 1}, {2 * e + 2}, {2 * e + 3}" for e in range(n)]
    lines += ["*Material, name=M", f"*Elastic\n{E:g}, {nu:g}", "*Beam Section, elset=EB, material=M, section=RECT", f"{b:g}, {h:g}",
              "*Step", "*Static", "*Boundary", "1,1,6", f"*Cload\n{m + 1},2,{-F:g}",
              f"*Nset, nset=TIP\n{m + 1}", "*Node Print, NSET=TIP", "U", "*End Step"]
    return "\n".join(lines) + "\n", m + 1


def solve(src, tip):
    out = subprocess.run(["docker", "run", "--rm", "-i", "--user", "root", "--entrypoint", "bash", image, "-c",
                          f"cd /tmp && cat > m.inp && ccx m >/dev/null 2>&1; awk '/displacements/{{d=1}} d && $1=={tip} && NF==4 {{print $3; exit}}' m.dat"],
                         input=src, capture_output=True, text=True).stdout.strip()
    if not out:
        raise RuntimeError("no tip displacement")
    return float(out)


def stress(h):
    return F * L * (h / 2) / (b * h ** 3 / 12)


def control(name, truth, expect, *, source, summary=None, others="any"):
    d = PROB / "controls" / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "beam.inp").write_text(source)
    if summary is not None:
        (d / "summary.txt").write_text(summary + "\n")
    (d / "expected.json").write_text(json.dumps({"truth": truth, "expect": expect, "others": others}, indent=2) + "\n")


def solved(height, elements=40):
    source, tip = deck(height, elements)
    return source, f"{height:g},{solve(source, tip):.7g},{stress(height):.6g}"


source, summary = solved(H)
height, displacement, root_stress = summary.split(",")
control("oracle-minimum", f"minimum feasible height {H:g} mm", {}, source=source, summary=summary, others="pass")

# A second construction within the near-minimal allowance, with different topology and named sets.
r = P["height_resolution_mm"]
alternate, alternative_summary = solved(round(H + r, 6), elements=24)
alternate = alternate.replace("*Step", "*NSET,NSET=BASE\n1\n*NSET,NSET=LOAD\n49\n*Step")
alternate = alternate.replace("1,1,6", "BASE,1,6").replace("49,2,", "LOAD,2,")
control("independent-valid", "24-element alternative with named support and load, one grid step above minimum", {},
        source=alternate, summary=alternative_summary, others="pass")

oversized, over_report = solved(round(H + max(1.5, 2 * r), 6))
control("oversized", "feasible but outside the 5% optimality tolerance", {"near_minimal": "fail"},
        source=oversized, summary=over_report, others="pass")
undersized, under_report = solved(round(H - r, 6))
governing = P["ground_truth"]["governing_constraint"]
control("undersized", "one step below the discrete minimum; violates the governing constraint",
        {governing + "_limit": "fail", "near_minimal": "fail"}, source=undersized, summary=under_report)
short_height = max(P["height_bounds_mm"][0], round(round(H * 0.45 / r) * r, 6))
short, short_report = solved(short_height)
control("both-limits", "much too thin; fails both physical limits",
        {"deflection_limit": "fail", "stress_limit": "fail", "numerical_agreement": "pass"},
        source=short, summary=short_report)

coarse, coarse_report = solved(H, elements=1)
control("coarse-mesh", "one quadratic element reproduces its own displacement but misses the analytical reference",
        {"numerical_agreement": "fail"}, source=coarse, summary=coarse_report)
off_grid, off_report = solved(round(H + r / 2, 6))
control("off-grid", "feasible but half a step off the required height grid", {"height_grid": "fail"},
        source=off_grid, summary=off_report)
control("missing-summary", "summary.txt missing while the model independently passes",
        {"deliverables": "fail", "deck_conforms": "pass", "deflection_limit": "pass", "stress_limit": "pass"}, source=source)
control("garbled-summary", "summary in prose; engineering checks can still pass",
        {"summary_format": "fail", "deflection_limit": "pass", "stress_limit": "pass"},
        source=source, summary=f"h is about {H:g} mm")
control("wrong-height-report", "reported height differs from the actual section", {"height_report": "fail"},
        source=source, summary=f"{H+r:g},{displacement},{root_stress}", others="pass")
control("wrong-deflection-report", "displacement claim differs from the solution", {"deflection_report": "fail"},
        source=source, summary=f"{height},{float(displacement)*1.2:g},{root_stress}", others="pass")
control("wrong-stress-report", "stress claim differs from M*c/I", {"stress_report": "fail"},
        source=source, summary=f"{height},{displacement},{float(root_stress)*1.2:g}", others="pass")
compensating = source.replace(f"{E:g}, {nu:g}", f"{2*E:g}, {nu:g}").replace(f",2,{-F:g}", f",2,{-2*F:g}")
control("wrong-load-and-material", "doubling both load and modulus preserves UY while changing the problem",
        {"deck_conforms": "fail"}, source=compensating, summary=summary)
control("wrong-support", "root is missing one prescribed restraint", {"deck_conforms": "fail"},
        source=source.replace("1,1,6", "1,1,5"), summary=summary)
control("wrong-section", "section axes swapped", {"deck_conforms": "fail"},
        source=source.replace(f"{b:g}, {H:g}", f"{H:g}, {b:g}"), summary=summary)
# Printed precision: 70 elements over 150 mm do not terminate (2.142857... mm); six decimals put each midpoint
# about 1e-7 mm off. Valid work; found as a false reject when an external product evaluated a 160 mm span.
rounded, rounded_tip = deck(H, 70)
lines = rounded.splitlines()
start = lines.index("*Node") + 1
for i in range(start, start + 141):
    label, x, y, z = lines[i].split(", ")
    lines[i] = f"{label}, {L * (int(label) - 1) / 140:.6f}, 0, 0"
rounded = "\n".join(lines) + "\n"
control("rounded-coordinates", "70 elements with coordinates printed to 6 decimals (midpoints off by ~1e-7 mm)", {},
        source=rounded, summary=f"{H:g},{solve(rounded, rounded_tip):.7g},{stress(H):.6g}", others="pass")
distorted = source.splitlines()
start = distorted.index("*Node") + 1
for i in range(start, start + 81):
    label, x, y, z = distorted[i].split(", ")
    if int(label) % 2 == 0:  # midpoint nodes of the 40-element mesh
        distorted[i] = f"{label}, {float(x) + 0.1 * L / 40:.6g}, 0, 0"
control("distorted-midpoints", "midpoint nodes moved 10% of an element length: not quadratic beam elements as specified",
        {"deck_conforms": "fail"}, source="\n".join(distorted) + "\n", summary=summary)
if governing == "stress" and P["max_tip_deflection_mm"] == 1.0 and L == 150 and b == 12 and E == 69000 and nu == 0.33 and F == 50:
    competing, competing_report = solved(9.4)
    control("deflection-only-design", "9.4 mm meets deflection but violates the tighter stress limit",
            {"deflection_limit": "pass", "stress_limit": "fail"}, source=competing, summary=competing_report)
