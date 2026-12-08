"""Instance derivation for the cantilever sizing problem type (contract engineering-evals/instance@1).

One implementation of "inputs -> trusted parameters and requirements" for this type, used by:
  - make_sizing.py (generating problem folders; the oracle runs in the environment image), and
  - the evaluator, as tests/instance.py of a parameterised sizing type (the oracle runs with the verifier's own ccx).
Derived references (the discrete minimum, the governing constraint) are computed here, never taken from a caller.
An instance is rejected if no feasible height exists inside the bounds, if the minimum sits at a bound, or if a
converged 40-element CalculiX model at the minimum disagrees with the closed form by more than 1%.
"""

import json
import math
import subprocess
import tempfile
from pathlib import Path

INPUT_KEYS = ("length_mm", "section_width_mm", "youngs_modulus_mpa", "poisson_ratio", "tip_load_n",
              "max_tip_deflection_mm", "max_root_stress_mpa")
FIXED_KEYS = ("height_bounds_mm", "height_resolution_mm", "near_minimal_tolerance_rel")


def deflection(h, p):
    L, b, E, nu, F = p["length_mm"], p["section_width_mm"], p["youngs_modulus_mpa"], p["poisson_ratio"], p["tip_load_n"]
    I, G, k = b * h ** 3 / 12, E / (2 * (1 + nu)), 10 * (1 + nu) / (12 + 11 * nu)
    return F * L ** 3 / (3 * E * I) + F * L / (k * G * b * h)


def stress(h, p):
    return p["tip_load_n"] * p["length_mm"] * (h / 2) / (p["section_width_mm"] * h ** 3 / 12)


def ground_truth(p):
    """Discrete minimum height and governing constraint; ValueError if the instance has no proper solution."""
    lo, hi = p["height_bounds_mm"]
    res = p["height_resolution_mm"]
    ok = lambda h: deflection(h, p) <= p["max_tip_deflection_mm"] and stress(h, p) <= p["max_root_stress_mpa"]  # noqa: E731
    if not ok(hi):
        raise ValueError("infeasible: no height within the bounds meets both limits")
    a, b = lo, hi
    for _ in range(80):
        m = (a + b) / 2
        a, b = (a, m) if ok(m) else (m, b)
    h_star = round(math.ceil(b / res - 1e-9) * res, 6)
    while ok(round(h_star - res, 6)):
        h_star = round(h_star - res, 6)
    while not ok(h_star):
        h_star = round(h_star + res, 6)
    if h_star <= lo + res or h_star >= hi - res:
        raise ValueError(f"degenerate: the minimum {h_star:g} mm lies at a height bound")
    governing = "deflection" if deflection(h_star - res, p) > p["max_tip_deflection_mm"] else "stress"
    return {"minimum_height_mm": h_star, "governing_constraint": governing,
            "tip_deflection_at_minimum_mm": deflection(h_star, p), "root_stress_at_minimum_mpa": stress(h_star, p),
            "method": "closed form (Timoshenko + M*c/I), bisection, rounded up to resolution"}


def deck(h, p, n=40):
    L, b, E, nu, F = p["length_mm"], p["section_width_mm"], p["youngs_modulus_mpa"], p["poisson_ratio"], p["tip_load_n"]
    m = 2 * n
    lines = ["*Heading", f"Cantilever {L:g} mm, {b:g} x {h:g} mm, {n} B32 elements", "*Node"]
    lines += [f"{i + 1}, {L * i / m:.6g}, 0, 0" for i in range(m + 1)]
    lines += ["*Element, type=B32, elset=EB"] + [f"{e + 1}, {2 * e + 1}, {2 * e + 2}, {2 * e + 3}" for e in range(n)]
    lines += ["*Material, name=M", f"*Elastic\n{E:g}, {nu:g}", "*Beam Section, elset=EB, material=M, section=RECT", f"{b:g}, {h:g}",
              "*Step", "*Static", "*Boundary", "1,1,6", f"*Cload\n{m + 1},2,{-F:g}", f"*Nset, nset=TIP\n{m + 1}",
              "*Node Print, NSET=TIP", "U", "*End Step"]
    return "\n".join(lines) + "\n", m + 1


def local_ccx(source, tip):
    """Tip UY from the ccx on this machine (the verifier image's own CalculiX)."""
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "m.inp").write_text(source)
        subprocess.run(["ccx", "m"], cwd=tmp, capture_output=True, timeout=120, check=True)
        lines = (Path(tmp) / "m.dat").read_text().splitlines()
    on = False
    for line in lines:
        on = on or "displacements" in line
        fields = line.split()
        if on and len(fields) == 4 and fields[0] == str(tip):
            return float(fields[2])
    raise ValueError("oracle: CalculiX produced no tip displacement")


def oracle(p, truth, solve):
    source, tip = deck(truth["minimum_height_mm"], p)
    fe = abs(solve(source, tip))
    closed = deflection(truth["minimum_height_mm"], p)
    if abs(fe - closed) / closed > 0.01 or fe > p["max_tip_deflection_mm"]:
        raise ValueError(f"oracle disagrees (CalculiX {fe:.5f} vs closed form {closed:.5f})")
    return fe, source


def requirements(p, name, version):
    lo, hi = p["height_bounds_mm"]
    res, tol = p["height_resolution_mm"], p["near_minimal_tolerance_rel"]
    dmax, smax = p["max_tip_deflection_mm"], p["max_root_stress_mpa"]

    def requirement(rid, statement, depends=(), *, kind="gate", limit=None):
        out = {"id": rid, "statement": statement, "kind": kind, "origin": "correction-1", "depends_on": list(depends)}
        if limit:
            out["limit"] = limit
        return out

    def within(reference, tolerance, unit, kind="relative"):
        return {"op": "within", "reference": reference, "tolerance": tolerance, "tolerance_kind": kind, "unit": unit}

    verify, solve, report = ("deck_conforms",), ("numerical_agreement",), ("summary_format",)
    return {"contract": "engineering-evals/requirements@1", "problem": {"name": name, "version": version},
            "requirements": [
        requirement("deliverables", "Nonempty beam.inp and summary.txt"),
        requirement("summary_format", "One line with three finite values: positive height, negative tip UY, positive stress",
                    ("deliverables",), kind="reporting"),
        requirement("deck_conforms", "Deck models the specified mesh, section, material, support and tip load"),
        requirement("height_grid", f"Section height within {lo:g}–{hi:g} mm and on the {res:g} mm grid", verify,
                    limit={"op": "between", "quantity": "section_height", "low": lo, "high": hi, "unit": "mm"}),
        requirement("numerical_agreement", "Mesh resolves tip displacement within 2% of Timoshenko theory", ("height_grid",),
                    limit=within("analytical_tip_uy", 0.02, "mm")),
        requirement("deflection_limit", f"Re-solved tip deflection magnitude <= {dmax:g} mm", solve,
                    limit={"op": "<=", "quantity": "tip_deflection_magnitude", "value": dmax, "unit": "mm"}),
        requirement("stress_limit", f"Root extreme-fibre bending stress <= {smax:g} MPa from verified section and load",
                    ("height_grid",), limit={"op": "<=", "quantity": "root_bending_stress", "value": smax, "unit": "MPa"}),
        requirement("near_minimal", f"Verified section height is between the discrete minimum and {tol:.0%} above it",
                    verify, limit={"op": "between", "quantity": "height_excess_ratio", "low": 0, "high": tol, "unit": "ratio"}),
        requirement("height_report", "Reported height within 0.001 mm of the deck height", report + verify,
                    kind="reporting", limit=within("deck_height", 0.001, "mm", "absolute")),
        requirement("deflection_report", "Reported tip UY within 1% of CalculiX re-solve", report + solve,
                    kind="reporting", limit=within("solved_tip_uy", 0.01, "mm")),
        requirement("stress_report", "Reported root stress within 1% of M*c/I from the verified model",
                    report + ("height_grid",), kind="reporting", limit=within("analytical_stress", 0.01, "MPa")),
    ], "not_measured": ["manufacturability or standard stock sizes", "buckling", "local 3D stress concentrations"]}


def parameters(inputs, fixed, solve):
    """Trusted parameters for an instance, with its oracle-checked ground truth."""
    p = {k: float(inputs[k]) for k in INPUT_KEYS}
    p.update({k: fixed[k] for k in FIXED_KEYS})
    if any(not math.isfinite(v) for v in p.values() if isinstance(v, float)) or not -1 < p["poisson_ratio"] < 0.5 or min(
            p[k] for k in INPUT_KEYS if k != "poisson_ratio") <= 0:
        raise ValueError("invalid physical inputs")
    truth = ground_truth(p)
    p["ground_truth"] = truth
    truth["oracle_tip_deflection_mm"], source = oracle(p, truth, solve)
    return p, source


def derive(effective, tests):
    """Evaluator hook: write parameters.json and requirements.json for the caller's instance."""
    base = json.loads((Path(tests) / "parameters.json").read_text())
    problem = json.loads((Path(tests) / "requirements.json").read_text())["problem"]
    p, _ = parameters(effective, base, local_ccx)
    truth = p["ground_truth"]
    files = {"parameters.json": json.dumps(p, indent=2) + "\n",
             "requirements.json": json.dumps(requirements(p, problem["name"], problem["version"]), indent=2) + "\n"}
    return files, {"method": truth["method"], "minimum_height_mm": truth["minimum_height_mm"],
                   "governing_constraint": truth["governing_constraint"],
                   "oracle": f"40-element CalculiX at the minimum: {truth['oracle_tip_deflection_mm']:.6g} mm vs closed form "
                             f"{truth['tip_deflection_at_minimum_mm']:.6g} mm (within 1%)"}
