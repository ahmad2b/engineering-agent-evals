"""Grade cable-tray-bridge (original). Runs the unmodified EngiWorld checker and records its findings per requirement
(tests/requirements.json). Nothing is re-judged: every verdict is the original checker's. Writes result contract v1.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import json
import os
import subprocess
import sys
from pathlib import Path

from evalkit import Fail, Grader

DELIV, OUT = Path(sys.argv[1]), Path(sys.argv[2])
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
INSTRUMENT = "engiworld_eval.py (original, 1 mm raster beam proxy)"
# Error-message prefixes of the original checker, per requirement.
PREFIXES = {
    "solid": ["solid:"], "envelope": ["bounds_", "support_contact_z"], "min_spans": ["bbox_axis"], "volume_range": ["volume:"],
    "support_contact": ["support_"], "load_patches": ["load_patch_"], "connected_sections": ["load_path:"],
    "min_I": ["effective_I_y:"], "proxy_deflection": ["predicted_deflection:"], "proxy_stress": ["predicted_bending_stress:"],
    "summary_file": ["design_summary:"],
}
MEASURES = {  # requirement -> (metric key, quantity, unit)
    "volume_range": ("volume_mm3", "volume", "mm^3"), "support_contact": ("support_contact_areas_mm2", "support_contact_area_each", "mm^2"),
    "load_patches": ("load_patch_areas_mm2", "load_patch_area_each", "mm^2"),
    "connected_sections": ("maximum_section_component_count", "max_section_components", "count"),
    "min_I": ("effective_I_y_mm4", "effective_I_y", "mm^4"), "proxy_deflection": ("predicted_center_deflection_mm", "proxy_center_deflection", "mm"),
    "proxy_stress": ("predicted_max_bending_stress_mpa", "proxy_bending_stress", "MPa"),
}


def run_original_checker():
    env = dict(os.environ, ENGIWORLD_EVAL_DIR=str(DELIV))
    subprocess.run([sys.executable, str(HERE / "engiworld_eval.py")], env=env, capture_output=True, text=True, timeout=500)
    path = DELIV / "score.json"
    return json.loads(path.read_text()) if path.exists() else {"valid": False, "score": 0.0, "errors": ["checker wrote no score.json"], "metrics": {}}


def grade_original_requirements(g, orig):
    m, errors = orig.get("metrics", {}), orig.get("errors", [])
    for rid, (key, quantity, unit) in MEASURES.items():
        g.measure(f"proxy:{key}", quantity, m.get(key), unit, INSTRUMENT)
    g.measure("proxy:calculated_stiffness_per_volume", "proxy_stiffness_per_volume", m.get("calculated_stiffness_per_volume"), "N/mm per mm^3", INSTRUMENT)
    g.measure("proxy:raw_efficiency_score", "proxy_efficiency_vs_reference", m.get("raw_efficiency_score"), "ratio (clamped at 1)", INSTRUMENT)
    for rid, prefixes in PREFIXES.items():
        cited = [f"proxy:{MEASURES[rid][0]}"] if rid in MEASURES else []
        hits = [e for e in errors if any(e.startswith(p) for p in prefixes)]
        if not m and rid != "summary_file":
            g.verdict(rid, "unmeasured", "original checker produced no metrics", evidence="; ".join(errors))
        else:
            g.verdict(rid, "fail" if hits else "pass", "original checker", evidence="; ".join(hits) or None, measurements=cited)
    g.diagnostics["original_checker"] = {"valid": orig.get("valid"), "score": orig.get("score"), "errors": errors}
    return m


if __name__ == "__main__":
    metrics = grade_original_requirements(g, run_original_checker())
    g.verdict("stiffness_per_volume", "measured" if metrics else "unmeasured", "original checker (proxy)",
              measurements=["proxy:calculated_stiffness_per_volume"])
    g.write(OUT)
