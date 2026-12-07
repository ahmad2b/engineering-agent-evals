"""Grade cable-tray-bridge (original). Runs the unmodified EngiWorld checker and records its findings as
separate requirements, measurements and verdicts. Nothing is re-judged: every verdict here is the
original checker's, split per requirement. Quantities the original never measures are listed as unmeasured.

Usage: python3 grade.py <deliverables dir> <output dir>
Writes result.json (full record) and reward.json (numeric mirror for Harbor only; not for reporting).
"""

import json
import os
import subprocess
import sys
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
    ("summary_file", "reporting", "Write design_summary.json (schema not stated in the instruction; the checker requires case_id, token, design)", ["design_summary:"]),
    ("stiffness_per_volume", "objective", "Maximise 48*E*I_min/L^3 divided by volume (proxy)", []),
]
NOT_MEASURED = [
    "physical stiffness or deflection (only the beam-theory proxy is computed)",
    "geometry outside the sampled sections x<5 and x>125 mm",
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
verdicts = []
for rid, kind, _, prefixes in REQUIREMENTS:
    if kind == "objective":
        verdicts.append({"requirement": rid, "verdict": "measured" if m else "unmeasured",
                         "value": m.get("calculated_stiffness_per_volume"), "basis": "original checker"})
        continue
    if not m and rid != "summary_file":
        verdicts.append({"requirement": rid, "verdict": "unmeasured", "basis": "original checker produced no metrics"})
        continue
    hits = [e for e in errors if any(e.startswith(p) for p in prefixes)]
    verdicts.append({"requirement": rid, "verdict": "fail" if hits else "pass", "evidence": hits, "basis": "original checker"})

result = {
    "problem": "cable-tray-bridge",
    "version": "original",
    "grader": "tests/grade.py v1",
    "requirements": [{"id": r, "kind": k, "statement": s, "origin": "original"} for r, k, s, _ in REQUIREMENTS],
    "measurements": measurements,
    "verdicts": verdicts,
    "not_measured": NOT_MEASURED,
    "original_checker": {"valid": orig.get("valid"), "score": orig.get("score"), "errors": errors},
}
(OUT / "result.json").write_text(json.dumps(result, indent=2))
(OUT / "reward.json").write_text(json.dumps({"original_valid": 1.0 if orig.get("valid") else 0.0,
                                             "original_score": float(orig.get("score") or 0.0)}))
print(json.dumps({"valid": orig.get("valid"), "score": orig.get("score"), "errors": errors}))
