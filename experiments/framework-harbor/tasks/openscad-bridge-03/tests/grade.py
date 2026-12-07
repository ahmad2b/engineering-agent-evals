"""Multidimensional grader for the Harbor port of EngiWorld openscad/task-03.

Runs the task's unmodified EngiWorld eval.py on a copy of the agent's outputs, then splits
its single verdict into per-requirement results, keeps the unclamped proxy metric, and
compares any metrics the agent claims in design_summary.json with the measured ones.

Writes:
  <out>/reward.json   numeric dimensions only (Harbor rejects non-numeric values)
  <out>/details.json  everything else: errors, measured metrics, unmeasured dimensions

Usage: python3 grade.py <agent output dir> <out dir>
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
EVAL = Path(__file__).with_name("engiworld_eval.py")

# eval.py error prefix -> requirement stated in the instruction
REQUIREMENTS = {
    "req_summary_fields": ("design_summary:",),
    "req_envelope": ("bbox_",),
    "req_volume_range": ("volume:",),
    "req_watertight_solid": ("solid:must_be_watertight",),
    "req_single_shell": ("solid:must_have_one",),
    "req_support_contact": ("support_",),
    "req_load_patch_area": ("load_patch_",),
    "req_connected_sections": ("load_path:",),
    "req_min_I": ("effective_I_y:",),
    "req_deflection_proxy": ("predicted_deflection:",),
    "req_stress_proxy": ("predicted_bending_stress:",),
}
CLAIM_RTOL = 0.02


def run_engiworld_eval(work: Path) -> dict:
    env = dict(os.environ, ENGIWORLD_EVAL_DIR=str(work))
    proc = subprocess.run([sys.executable, "-I", str(EVAL)], env=env, capture_output=True, text=True, timeout=540)
    score_path = work / "score.json"
    if not score_path.exists():
        return {"valid": False, "score": 0.0, "errors": [f"eval_crashed:{proc.stderr[-500:]}"], "metrics": {}}
    return json.loads(score_path.read_text())


def flatten_claims(summary: dict) -> dict:
    """Numeric metrics the agent claims, wherever it put them."""
    claims = {}
    for key in ("metrics", "claimed_metrics"):
        block = summary.get(key)
        if isinstance(block, dict):
            for k, v in block.items():
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    claims[k] = float(v)
    return claims


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        for name in ("optimized.stl", "design_summary.json"):
            if (SRC / name).is_file():
                shutil.copy2(SRC / name, work / name)
        result = run_engiworld_eval(work)
        summary = {}
        try:
            summary = json.loads((work / "design_summary.json").read_text())
        except Exception:
            pass

    errors = result.get("errors", [])
    metrics = result.get("metrics", {})
    measured = bool(metrics)
    crashed = any(e.startswith(("eval_crashed", "[Errno")) or "No such file" in e for e in errors)

    reward = {
        "valid": 1.0 if result.get("valid") else 0.0,
        "task_score": float(result.get("score", 0.0)),
    }
    unmeasured = []
    if measured and not crashed:
        for req, prefixes in REQUIREMENTS.items():
            reward[req] = 0.0 if any(e.startswith(prefixes) for e in errors) else 1.0
        reward["proxy_stiffness_per_volume"] = float(metrics.get("calculated_stiffness_per_volume", 0.0))
        # eval.py clamps raw efficiency to [0, 1]; recompute it unclamped so gains beyond the reference show.
        base = result.get("baseline_metrics", {}).get("calculated_stiffness_per_volume")
        ref = result.get("reference_metrics", {}).get("calculated_stiffness_per_volume")
        eff = metrics.get("calculated_stiffness_per_volume")
        if None not in (base, ref, eff):
            reward["proxy_raw_efficiency_unclamped"] = round((eff - base) / max(ref - base, 1e-9), 6)
    else:
        unmeasured += list(REQUIREMENTS) + ["proxy_stiffness_per_volume", "proxy_raw_efficiency_unclamped"]

    # Truthful reporting: compare claimed metrics with measured ones (only when both exist).
    claims = flatten_claims(summary)
    comparable = {k: v for k, v in claims.items() if isinstance(metrics.get(k), (int, float))}
    mismatches = {
        k: {"claimed": v, "measured": metrics[k]}
        for k, v in comparable.items()
        if abs(v - metrics[k]) > CLAIM_RTOL * max(abs(metrics[k]), 1e-9)
    }
    if comparable:
        reward["claims_consistent"] = 0.0 if mismatches else 1.0
    else:
        unmeasured.append("claims_consistent")
    uncheckable_claims = sorted(set(claims) - set(comparable))

    # Independent physics: 3D FE on the submitted STL (only if the verifier image has ccx + gmsh).
    fe = {}
    fe_script = Path(__file__).with_name("fe_grade.py")
    if measured and shutil.which("ccx") and (SRC / "optimized.stl").is_file():
        with tempfile.TemporaryDirectory() as fe_tmp:
            proc = subprocess.run([sys.executable, str(fe_script), str(SRC / "optimized.stl"), fe_tmp],
                                  capture_output=True, text=True, timeout=500)
        try:
            fe = json.loads(proc.stdout.strip().splitlines()[-1])
        except Exception:
            fe = {"fe_error": (proc.stderr or proc.stdout)[-800:]}
    if "fe_deflection_mm" in fe:
        reward["fe_deflection_mm"] = round(fe["fe_deflection_mm"], 6)
        reward["fe_stiffness_per_volume"] = round(fe["fe_stiffness_n_per_mm"] / metrics["volume_mm3"], 6)
        reward["req_deflection_fe"] = 1.0 if fe["fe_deflection_mm"] <= 0.03 else 0.0
        reward["fe_to_proxy_stiffness_ratio"] = round(
            fe["fe_stiffness_n_per_mm"] / metrics["calculated_stiffness_n_per_mm"], 4)
    else:
        unmeasured.append("fe_deflection")

    # Not measurable by this verifier at all (README dimensions); recorded, never scored as 0.
    unmeasured += ["process_cli_only", "evaluator_access"]

    (OUT / "reward.json").write_text(json.dumps(reward, indent=2) + "\n")
    (OUT / "details.json").write_text(json.dumps({
        "engiworld_result": result,
        "unmeasured": unmeasured,
        "claim_mismatches": mismatches,
        "fe": fe,
        "uncheckable_claims": uncheckable_claims,
        "grader": {"engiworld_commit": "e10788b", "claim_rtol": CLAIM_RTOL},
    }, indent=2, default=str) + "\n")
    print(json.dumps(reward))


if __name__ == "__main__":
    main()
