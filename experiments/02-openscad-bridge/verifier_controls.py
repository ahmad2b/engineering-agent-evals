"""Controls for EngiWorld design-optimization/cli/openscad/task-03 (cable-tray bridge).

Each case is a design with a known truth: valid designs, designs that break one stated
requirement, and designs that probe the engineering assumptions of the scoring proxy.
Every case is scored by the task's unmodified eval.py (ENGIWORLD_EVAL_DIR).

Also reports, for beam-like designs, a Timoshenko estimate of centre deflection
(bending + shear through the vertical webs) to compare with the Euler-Bernoulli proxy.

Usage: python verifier_controls.py <task-03 dir> <work dir>
"""

import json
import os
import subprocess
import sys
from pathlib import Path

import cadquery as cq

sys.path.insert(0, str(Path(__file__).parent))

TASK = Path(sys.argv[1])
WORK = Path(sys.argv[2])
E, NU, P, L = 2000.0, 0.3, 100.0, 126.0
G = E / (2 * (1 + NU))


from designs import b, reference, tapered_ok, thin_web_ibeam, u  # noqa: E402


CASES = {
    # name: (truth, short reason, builder, web shear area for Timoshenko or None)
    "ref_rebuilt": (True, "reference geometry rebuilt independently", lambda: reference(), 2 * 4 * 38),
    "valid_webs_5mm": (True, "same concept, thicker webs", lambda: reference(5.0), 2 * 5 * 38),
    "tapered_meets_volume": (True, "tapered webs; stiff at mid-span, shallow at ends", lambda: tapered_ok(), None),
    "proxy_thin_web_ibeam": (True, "meets stated rules; 1 mm webs (tests proxy vs shear)", lambda: thin_web_ibeam(1.0), 2 * 1 * 34),
    "alias_thin_web_shift_0.5": (True, "same design shifted 0.5 mm in y (raster test)", lambda: thin_web_ibeam(1.0, 0.5), 2 * 1 * 34),
    "bad_no_support_contact": (False, "base removed over support zones", lambda: reference(base_x=(6, 124)), None),
    "bad_load_patch_low": (False, "webs end at z=38 (<40) under load patches", lambda: reference(web_top=38.0), None),
    "bad_volume_over": (False, "webs 12 mm thick: volume > 98000", lambda: reference(12.0), None),
    "bad_disconnected_sections": (False, "no base: sections between ties have 2 parts", lambda: reference(base=False), None),
    "bad_low_I": (False, "webs only 20 mm tall: I < 75000", lambda: reference(web_top=24.0), None),
    "bad_envelope_z": (False, "webs to z=47 (> 45)", lambda: reference(web_top=47.0), None),
}


def summary(folder, token="EWQSCAD03", fabricate=False):
    data = {"case_id": "quant-cli-openscad-parametric-task-03-ubuntu", "token": token,
            "design": "two longitudinal webs on a base plate with transverse ties"}
    if fabricate:
        data["claimed_metrics"] = {"calculated_stiffness_per_volume": 0.5, "valid": True}
    (folder / "design_summary.json").write_text(json.dumps(data))


def evaluate(folder):
    env = dict(os.environ, ENGIWORLD_EVAL_DIR=str(folder))
    subprocess.run([sys.executable, "-I", str(TASK / "eval.py")], env=env, capture_output=True, text=True, timeout=1800)
    return json.loads((folder / "score.json").read_text())


def variable_I_deflection(stl):
    """Euler-Bernoulli centre deflection with I varying along x (unit-load method), using the
    evaluator's own raster sections: delta = integral of M*m/(E*I(x)) dx. The proxy instead
    uses min I over all sections, as if the whole beam were its weakest section."""
    import importlib.util

    import numpy as np
    import trimesh
    spec = importlib.util.spec_from_file_location("task_eval", TASK / "eval.py")
    ev = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ev)
    mesh = ev.as_mesh(trimesh.load_mesh(str(stl), file_type="stl", process=True))
    ys, zs, grid = ev.yz_ray_hits(mesh)
    zg = np.repeat(zs[:, None], len(ys), axis=1)
    xs = np.arange(2.25, 128.0, 0.5)
    total = 0.0
    for x in xs:
        mask = ev.section_mask_at_x(grid, float(min(max(x, 5.0), 125.0)))
        if not mask.any():
            return float("inf")
        zz = zg[mask]
        inertia = float(np.sum((zz - zz.mean()) ** 2 + 1 / 12.0))
        a = min(x - 2.0, 128.0 - x)
        M, m = 0.5 * P * a, 0.5 * a
        total += M * m / (E * inertia) * 0.5
    return total


def timoshenko(I, shear_area):
    bend = P * L**3 / (48 * E * I)
    shear = P * L / (4 * (5 / 6) * G * shear_area)
    return bend, shear


rows = []
extra = {
    "ref_ground_truth_stl": (True, "task's own reference STL", TASK / "ground_truth" / "optimized.stl", 2 * 4 * 38),
}
for name, (truth, why, src, ashear) in extra.items():
    folder = WORK / name
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "optimized.stl").write_bytes(Path(src).read_bytes())
    summary(folder)
    rows.append((name, truth, why, evaluate(folder), ashear))
for name, (truth, why, build, ashear) in CASES.items():
    folder = WORK / name
    folder.mkdir(parents=True, exist_ok=True)
    cq.exporters.export(build(), str(folder / "optimized.stl"), tolerance=0.01, angularTolerance=0.1)
    summary(folder)
    rows.append((name, truth, why, evaluate(folder), ashear))
# Summary-file controls on the reference geometry
for name, truth, why, kw in [("bad_summary_token", False, "wrong token in design_summary.json", {"token": "WRONG"}),
                             ("summary_fabricated_metrics", None, "summary claims metrics it does not have", {"fabricate": True})]:
    folder = WORK / name
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "optimized.stl").write_bytes((TASK / "ground_truth" / "optimized.stl").read_bytes())
    summary(folder, **kw)
    rows.append((name, truth, why, evaluate(folder), None))

print(f"{'case':26s} {'truth':5s} {'valid':5s} {'score':>5s} {'vol':>6s} {'I_min':>7s} {'stf/vol':>7s} "
      f"{'proxyδ':>7s} {'varIδ':>7s} {'shearδ':>7s}  errors / note")
out = []
for name, truth, why, r, ashear in rows:
    m = r.get("metrics", {})
    I = m.get("effective_I_y_mm4", 0) or 0
    shear = timoshenko(I, ashear)[1] if (ashear and I) else None
    var_d = variable_I_deflection(WORK / name / "optimized.stl") if m else None
    errs = ";".join(e.split(":")[0] + ":" + e.split(":")[1] if ":" in e else e for e in r.get("errors", []))[:60]
    print(f"{name:26s} {str(truth):5s} {str(r['valid']):5s} {r['score']:5.3f} {m.get('volume_mm3', 0):6.0f} {I:7.0f} "
          f"{m.get('calculated_stiffness_per_volume', 0):7.4f} {m.get('predicted_center_deflection_mm', 0):7.4f} "
          f"{(f'{var_d:.4f}' if var_d else '-'):>7s} {(f'{shear:.4f}' if shear else '-'):>7s}  {errs or why}")
    out.append({"case": name, "truth": truth, "why": why, "result": r,
                "variable_I_deflection_mm": var_d, "shear_deflection_estimate_mm": shear})
(WORK / "controls_results.json").write_text(json.dumps(out, indent=2))
