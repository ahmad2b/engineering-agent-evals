"""Grade cable-tray-bridge-corrected. Original gates: verdicts from the unmodified EngiWorld checker, split per
requirement. Corrections: physical mid-span deflection from an independent 3D FE instrument (fe_deflection.py)
at two mesh densities; the verdict is decided only when both densities agree on the side of the limit,
otherwise it is unmeasured. Disagreement between the proxy and FE deflection verdicts is flagged as a conflict.

Usage: python3 grade.py <deliverables dir> <output dir>
Writes result.json (full record) and reward.json (numeric mirror for Harbor only; not for reporting).
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

DELIV, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
HERE = Path(__file__).resolve().parent

# Requirements as the instruction states them (original wording condensed; ids are ours).
REQUIREMENTS = [
    ("solid", "gate", "One watertight, winding-consistent, edge-connected positive-volume solid", ["solid:"]),
    ("envelope", "gate", "Inside x=[0,130], y=[0,38], z=[0,45] mm with the underside at z=0", ["bounds_", "support_contact_z"]),
    ("min_spans", "gate", "Bounding spans at least [124,32,36] mm", ["bbox_axis"]),
    ("volume_range", "gate", "Volume between 52000 and 98000 mm^3", ["volume:"]),
    ("support_contact", "gate", "Each support zone x=[0,5] and [125,130] has >= 170 mm^2 of z=0 contact", ["support_"]),
    ("load_patches", "gate", "Each top load patch has >= 20 mm^2 of bearing area at z>=40", ["load_patch_"]),
    ("connected_sections", "gate", "Every sampled Y-Z section is one connected load path", ["load_path:"]),
    ("min_I", "gate", "Minimum sampled I_y >= 75000 mm^4", ["effective_I_y:"]),
    ("proxy_deflection", "gate", "Euler-Bernoulli centre deflection P*L^3/(48*E*I_min) <= 0.03 mm", ["predicted_deflection:"]),
    ("proxy_stress", "gate", "Calculated bending stress <= 12 MPa", ["predicted_bending_stress:"]),
    ("summary_file", "reporting", "design_summary.json with case_id, token and design text (stated in correction 1)", ["design_summary:"]),
    ("physical_deflection", "gate", "3D linear-elastic FE mid-span deflection <= 0.03 mm (correction 2)", []),
    ("physical_stiffness_per_volume", "objective", "Maximise FE mid-span stiffness divided by volume (correction 3)", []),
]
ORIGIN = {"summary_file": "correction-1", "physical_deflection": "correction-2", "physical_stiffness_per_volume": "correction-3"}
LIMIT = 0.03
MESH_LEVELS = (6.0, 3.0)  # TetGen max tet volume, mm^3: coarse, fine
NOT_MEASURED = [
    "strength, buckling and local stresses (FE reports stiffness only)",
    "accuracy of any metrics the agent reports in design_summary.json",
]


def run_original_checker():
    env = dict(os.environ, ENGIWORLD_EVAL_DIR=str(DELIV))
    subprocess.run([sys.executable, str(HERE / "engiworld_eval.py")], env=env, capture_output=True, text=True, timeout=500)
    path = DELIV / "score.json"
    return json.loads(path.read_text()) if path.exists() else {"valid": False, "score": 0.0, "errors": ["checker wrote no score.json"], "metrics": {}}


orig = run_original_checker()
m = orig.get("metrics", {})
measurements = [
    {"id": k, "value": m[k], "unit": u, "instrument": "engiworld_eval.py (original, 1 mm raster beam proxy)"}
    for k, u in (("volume_mm3", "mm^3"), ("bbox_mm", "mm"), ("support_contact_areas_mm2", "mm^2"),
                 ("load_patch_areas_mm2", "mm^2"), ("maximum_section_component_count", "count"),
                 ("effective_I_y_mm4", "mm^4"), ("predicted_center_deflection_mm", "mm"),
                 ("predicted_max_bending_stress_mpa", "MPa"), ("calculated_stiffness_per_volume", "N/mm per mm^3"),
                 ("raw_efficiency_score", "ratio to reference (clamped at 1)"))
    if k in m
]
errors = orig.get("errors", [])

sys.path.insert(0, str(HERE))
import fe_deflection  # noqa: E402

fe = []
stl = DELIV / "optimized.stl"
for level in MESH_LEVELS:
    try:
        with tempfile.TemporaryDirectory() as work:  # solver files are large and reproducible; keep only results
            fe.append(fe_deflection.run(stl, work, level) if stl.exists() else {"status": "unmeasured", "reason": "no optimized.stl"})
    except Exception as exc:  # an instrument failure is a measurement outcome, not a crash
        fe.append({"status": "unmeasured", "reason": repr(exc)[:300]})
for level, r in zip(MESH_LEVELS, fe):
    if r.get("status") == "measured":
        measurements.append({"id": f"fe_midspan_deflection_mm@maxvol{level:g}", "value": r["midspan_deflection_mm"], "unit": "mm",
                             "instrument": "fe_deflection.py (TetGen C3D10 + CalculiX)", "nodes": r["nodes"], "elements": r["elements"]})
        measurements.append({"id": f"fe_load_patch_deflection_mm@maxvol{level:g}", "value": r["load_patch_deflection_mm"], "unit": "mm",
                             "instrument": "fe_deflection.py", "note": "diagnostic only: includes local indentation, mesh-sensitive"})
    else:
        measurements.append({"id": f"fe_midspan_deflection_mm@maxvol{level:g}", "value": None, "unit": "mm",
                             "instrument": "fe_deflection.py", "status": "unmeasured", "reason": r.get("reason")})
measured = [r for r in fe if r.get("status") == "measured"]
fe_verdict, fe_value, fe_note = "unmeasured", None, "instrument did not produce both mesh levels"
if len(measured) == len(MESH_LEVELS):
    coarse, fine = (r["midspan_deflection_mm"] for r in measured)
    change = abs(coarse - fine) / fine
    if (coarse <= LIMIT) == (fine <= LIMIT):
        fe_verdict, fe_value = ("pass" if fine <= LIMIT else "fail"), fine
        fe_note = f"both mesh levels on the same side of {LIMIT} mm (fine {fine:.4f}, coarse {coarse:.4f}, change {change:.1%})"
    else:
        fe_note = f"mesh levels straddle the limit (fine {fine:.4f}, coarse {coarse:.4f}); not decided"
verdicts = []
for rid, kind, _, prefixes in REQUIREMENTS:
    if rid == "physical_deflection":
        proxy_pass = not any(e.startswith("predicted_deflection:") for e in errors) if m else None
        conflict = fe_verdict in ("pass", "fail") and proxy_pass is not None and (fe_verdict == "pass") != proxy_pass
        verdicts.append({"requirement": rid, "verdict": fe_verdict, "value": fe_value, "basis": fe_note,
                         "conflict": conflict,
                         **({"conflict_with": "proxy_deflection (beam-theory proxy disagrees)"} if conflict else {})})
        continue
    if kind == "objective":
        vol = m.get("volume_mm3")
        value = (100.0 / fe_value) / vol if (fe_value and vol) else None
        verdicts.append({"requirement": rid, "verdict": "measured" if value else "unmeasured", "value": value,
                         "unit": "N/mm per mm^3", "basis": "FE mid-span stiffness (fine mesh) / volume"})
        continue
    if not m and rid != "summary_file":
        verdicts.append({"requirement": rid, "verdict": "unmeasured", "basis": "original checker produced no metrics"})
        continue
    hits = [e for e in errors if any(e.startswith(p) for p in prefixes)]
    verdicts.append({"requirement": rid, "verdict": "fail" if hits else "pass", "evidence": hits, "basis": "original checker"})

result = {
    "problem": "cable-tray-bridge-corrected",
    "version": "corrected-1",
    "grader": "tests/grade.py v1",
    "requirements": [{"id": r, "kind": k, "statement": s, "origin": ORIGIN.get(r, "original")} for r, k, s, _ in REQUIREMENTS],
    "measurements": measurements,
    "verdicts": verdicts,
    "not_measured": NOT_MEASURED,
    "original_checker": {"valid": orig.get("valid"), "score": orig.get("score"), "errors": errors},
}
(OUT / "result.json").write_text(json.dumps(result, indent=2))
gates = [v for v in verdicts if v["requirement"] in {r for r, k, _, _ in REQUIREMENTS if k in ("gate", "reporting")}]
all_gates_pass = all(v["verdict"] == "pass" for v in gates)
(OUT / "reward.json").write_text(json.dumps({"all_gates_pass": 1.0 if all_gates_pass else 0.0,
                                             "original_valid": 1.0 if orig.get("valid") else 0.0}))
print(json.dumps({"all_gates_pass": all_gates_pass, "physical_deflection": fe_verdict, "fe_mm": fe_value, "errors": errors}))
