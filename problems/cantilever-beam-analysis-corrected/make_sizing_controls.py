"""Generate controls for a sizing problem made by make_sizing.py. Each control's deck is solved with CalculiX in the
problem's environment image, so reported numbers are self-consistent unless the control is about inconsistency.

Usage: python3 problems/cantilever-beam-analysis-corrected/make_sizing_controls.py problems/<sizing-problem>
"""

import json
import subprocess
import sys
from pathlib import Path

PROB = Path(sys.argv[1]).resolve()
P = json.loads((PROB / "tests" / "parameters.json").read_text())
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


def control(name, h_deck, h_reported, truth, expect, others="any", summary=None, with_summary=True):
    d = PROB / "controls" / name
    d.mkdir(parents=True, exist_ok=True)
    src, tip = deck(h_deck)
    (d / "beam.inp").write_text(src)
    if with_summary:
        uy = solve(src, tip)
        (d / "summary.txt").write_text(summary or f"{h_reported:g},{uy:.6f},{stress(h_reported):.4f}")
    (d / "expected.json").write_text(json.dumps({"truth": truth, "expect": expect, "others": others}, indent=2))
    print(name, "ok")


r = lambda x: round(x, 1)  # noqa: E731
control("oracle-minimum", H, H, f"minimum feasible height {H:g} mm", {}, others="pass")
control("oversized", r(H + 1.5), r(H + 1.5), "feasible but 1.5 mm taller than necessary", {"near_minimal": "fail", "deflection_limit": "pass", "stress_limit": "pass"})
control("undersized", r(H - 1.0), r(H - 1.0), "1 mm below the minimum: violates the governing constraint",
        {P["ground_truth"]["governing_constraint"] + "_limit": "fail"})
control("height-mismatch", r(H + 1.5), H, "summary claims h* but the deck models a taller section", {"deck_uses_reported_height": "fail"})
control("missing-summary", H, H, "summary.txt not delivered", {"deliverables": "fail"}, with_summary=False)
control("garbled-summary", H, H, "summary in prose", {"summary_format": "fail"}, summary=f"h is about {H:g} mm")
if P["ground_truth"]["governing_constraint"] == "stress":
    # The design that is optimal if only deflection were checked (from the deflection-governed sibling).
    control("deflection-only-design", 9.4, 9.4, "optimal for deflection alone (9.4 mm) but over the stress limit",
            {"deflection_limit": "pass", "stress_limit": "fail"})
