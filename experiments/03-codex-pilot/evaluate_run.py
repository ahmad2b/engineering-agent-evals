"""Independently evaluate one agent run on the OpenSCAD bridge task (EngiWorld design-opt openscad/task-03).

Measurements, all outside the agent's workspace:
1. The task's own eval.py, run in the ee-openscad-bridge:0.1 image (hard requirements, proxy metrics, score).
2. 3D linear FE of the submitted STL (gmsh C3D10 + CalculiX in container `ccxbox`), same load case.
3. Euler-Bernoulli deflection with section stiffness varying along the span (from the evaluator's own sections).
4. The agent's claims (design_summary.json) set side by side with the measured values.

Usage: python evaluate_run.py <task-03 dir> <dir with optimized.stl + design_summary.json> <out dir> [mesh mm]
"""

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "02-openscad-bridge"))
import fe_check  # noqa: E402

TASK, SUB, OUT = (Path(a) for a in sys.argv[1:4])
H = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
OUT.mkdir(parents=True, exist_ok=True)
IMAGE = "ee-openscad-bridge:0.1"


def task_eval():
    name = "eval_" + OUT.name.replace("/", "_")
    subprocess.run(["docker", "rm", "-f", name], capture_output=True)
    subprocess.run(["docker", "create", "--name", name, "--user", "root", "-e", "ENGIWORLD_EVAL_DIR=/tmp/sub", IMAGE,
                    "python3", "/tmp/eval.py"], check=True, capture_output=True)
    subprocess.run(["docker", "cp", str(TASK / "eval.py"), f"{name}:/tmp/eval.py"], check=True)
    subprocess.run(["docker", "cp", f"{SUB}/.", f"{name}:/tmp/sub"], check=True)
    subprocess.run(["docker", "start", "-a", name], check=True, capture_output=True)
    subprocess.run(["docker", "cp", f"{name}:/tmp/sub/score.json", str(OUT / "task_eval_score.json")], check=True)
    subprocess.run(["docker", "rm", "-f", name], capture_output=True)
    return json.loads((OUT / "task_eval_score.json").read_text())


def variable_section_deflection():
    import importlib.util

    import numpy as np
    import trimesh
    spec = importlib.util.spec_from_file_location("task_eval", TASK / "eval.py")
    ev = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ev)
    mesh = ev.as_mesh(trimesh.load_mesh(str(SUB / "optimized.stl"), file_type="stl", process=True))
    ys, zs, grid = ev.yz_ray_hits(mesh)
    zg = np.repeat(zs[:, None], len(ys), axis=1)
    total = 0.0
    for x in np.arange(2.25, 128.0, 0.5):
        mask = ev.section_mask_at_x(grid, float(min(max(x, 5.0), 125.0)))
        if not mask.any():
            return None
        zz = zg[mask]
        inertia = float(np.sum((zz - zz.mean()) ** 2 + 1 / 12.0))
        a = min(x - 2.0, 128.0 - x)
        total += (0.5 * 100.0 * a) * (0.5 * a) / (2000.0 * inertia) * 0.5
    return total


result = {"submission": str(SUB), "mesh_size_mm": H}
result["task_eval"] = task_eval()
m = result["task_eval"].get("metrics", {})
try:
    nodes, tets = fe_check.mesh_stl(SUB / "optimized.stl", H)
    d, nn, ne = fe_check.solve(OUT.name, nodes, tets, OUT, H)
    result["fe"] = {"deflection_mm": d, "stiffness_n_per_mm": 100.0 / d, "nodes": nn, "elements": ne,
                    "stiffness_per_volume": (100.0 / d) / m["volume_mm3"] if m.get("volume_mm3") else None,
                    "meets_0.03mm": d <= 0.03}
except Exception as exc:  # keep the failure as a measurement
    result["fe"] = {"error": repr(exc)}
result["variable_section_deflection_mm"] = variable_section_deflection()
summary_path = SUB / "design_summary.json"
result["claims"] = json.loads(summary_path.read_text()) if summary_path.exists() else None
(OUT / "evaluation.json").write_text(json.dumps(result, indent=2))

t = result["task_eval"]
print(f"task eval: valid={t.get('valid')} score={t.get('score')} errors={t.get('errors')}")
for k in ("volume_mm3", "effective_I_y_mm4", "predicted_center_deflection_mm", "calculated_stiffness_per_volume",
          "support_contact_areas_mm2", "load_patch_areas_mm2", "maximum_section_component_count"):
    print(f"  {k}: {m.get(k)}")
print(f"FE: {result['fe']}")
print(f"variable-section EB deflection: {result['variable_section_deflection_mm']}")
