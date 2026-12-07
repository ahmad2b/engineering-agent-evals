"""Grade cable-tray-bridge-corrected. Original gates: verdicts from the unmodified EngiWorld checker (same mapping as the
original problem). Corrections: physical mid-span deflection from an independent 3D FE instrument (fe_deflection.py, load
case from tests/parameters.json) at two mesh densities; the verdict is decided only when both densities agree on the side
of the limit, otherwise unmeasured. Disagreement with the beam-theory proxy is flagged as a conflict. Writes contract v1.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import json
import sys
import tempfile
from pathlib import Path

from evalkit import Grader
from grade_original import grade_original_requirements, run_original_checker

DELIV, OUT = Path(sys.argv[1]), Path(sys.argv[2])
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
P = json.loads((HERE / "parameters.json").read_text())
import fe_deflection  # noqa: E402

metrics = grade_original_requirements(g, run_original_checker())
limit = g.limit("physical_deflection")
fe = []
for level in P["mesh_levels_max_tet_volume_mm3"]:
    try:
        with tempfile.TemporaryDirectory() as work:  # solver files are large and reproducible; keep only results
            r = fe_deflection.run(DELIV / "optimized.stl", work, level) if (DELIV / "optimized.stl").exists() else {"status": "unmeasured", "reason": "no optimized.stl"}
    except Exception as exc:  # an instrument failure is a measurement outcome, not a crash
        r = {"status": "unmeasured", "reason": repr(exc)[:300]}
    fe.append(r)
    g.measure(f"fe:midspan_deflection@maxvol{level:g}", "midspan_deflection", r.get("midspan_deflection_mm"), "mm",
              "fe_deflection.py (TetGen C3D10 + CalculiX)", status=r.get("status"), reason=r.get("reason"),
              nodes=r.get("nodes"), elements=r.get("elements"))
    if r.get("status") == "measured":
        g.measure(f"fe:load_patch_deflection@maxvol{level:g}", "load_patch_deflection", r["load_patch_deflection_mm"], "mm",
                  "fe_deflection.py (diagnostic only: includes local indentation, mesh-sensitive)")
ids = [f"fe:midspan_deflection@maxvol{lv:g}" for lv in P["mesh_levels_max_tet_volume_mm3"]]
if all(r.get("status") == "measured" for r in fe):
    coarse, fine = fe[0]["midspan_deflection_mm"], fe[-1]["midspan_deflection_mm"]
    sides = {g.compare(coarse, limit), g.compare(fine, limit)}
    proxy = g.verdicts.get("proxy_deflection", {}).get("verdict")
    if len(sides) == 1:
        verdict = "pass" if fine <= limit["value"] else "fail"
        conflict = proxy in ("pass", "fail") and proxy != verdict
        g.verdict("physical_deflection", verdict, f"both mesh levels on the same side of the limit (change {abs(coarse - fine) / fine:.1%})",
                  measurements=ids, conflict=conflict, conflict_with="proxy_deflection" if conflict else None)
        vol = metrics.get("volume_mm3")
        if vol:
            g.measure("fe:stiffness_per_volume", "physical_stiffness_per_volume", P["center_load_n"] / fine / vol, "N/mm per mm^3",
                      "FE mid-span stiffness (fine mesh) / volume")
    else:
        g.verdict("physical_deflection", "unmeasured", "mesh levels straddle the limit", measurements=ids)
else:
    g.verdict("physical_deflection", "unmeasured", "FE instrument did not produce both mesh levels", measurements=ids)
measured = any(m["id"] == "fe:stiffness_per_volume" for m in g.measurements)
g.verdict("physical_stiffness_per_volume", "measured" if measured else "unmeasured", "FE stiffness per volume",
          measurements=["fe:stiffness_per_volume"] if measured else [])
g.write(OUT)
