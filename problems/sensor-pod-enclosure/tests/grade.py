"""Grade sensor-pod-enclosure (original EngiWorld cross-software task-01).

The unmodified EngiWorld evaluator stops at its first failure, so one early mistake hides every later
result. This grader imports the same evaluator and runs its stages separately, with explicit dependencies:
a stage whose inputs failed is reported `unmeasured`, never `fail`, and independent stages still run.
Every check is the original evaluator's own code; nothing is re-judged. The original verdict is
reproduced as "all stages pass" (equivalent by construction: main() calls exactly these stages in order).

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import importlib.util
import json
import os
import sys
import tempfile
import time
import traceback
from pathlib import Path

DELIV, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
os.environ["ENGIWORLD_DESKTOP"] = str(DELIV)
# Trusted copies of the task inputs, baked into the verifier image (the agent can modify its own copies).
os.environ["ENGIWORLD_TASK01_SPEC_DIR"] = str(Path(__file__).resolve().with_name("trusted"))
spec_ = importlib.util.spec_from_file_location("engiworld_eval", Path(__file__).with_name("engiworld_eval.py"))
ev = importlib.util.module_from_spec(spec_)
spec_.loader.exec_module(ev)

# (id, kind, statement, prerequisites)
REQUIREMENTS = [
    ("deliverables_present", "gate", "All 17 required artifacts exist with plausible sizes", []),
    ("board_preserved", "gate", "01_kicad_board.kicad_pcb matches the trusted input board", ["deliverables_present"]),
    ("kicad_handoffs", "gate", "KiCad export JSON and mechanical map CSV are consistent with the board, requirements and connector CSV", ["deliverables_present"]),
    ("openscad_parameters", "gate", "OpenSCAD parameters (envelope, walls, seating, standoffs, apertures) derived correctly", ["deliverables_present"]),
    ("kicad_reexport", "gate", "KiCad re-exports the submitted board to STEP", ["deliverables_present"]),
    ("openscad_reproducible", "gate", "Submitted SCAD re-renders to the submitted STL (same mesh metrics, expected envelope)", ["deliverables_present"]),
    ("freecad_geometry", "gate", "FreeCAD geometry checks: walls, lid, standoffs, apertures, clearances (U1 >= 4.2 mm, side >= 4 mm), no interference; report matches geometry", ["kicad_handoffs", "kicad_reexport", "openscad_reproducible"]),
    ("blender_review", "gate", "Blender scene keeps real objects, marks apertures and U1 clearance with the warning material, and its render reproduces (similarity >= 0.95)", ["freecad_geometry"]),
    ("process_and_release", "process", "Prescribed process: KiCad->OpenSCAD->FreeCAD->Blender order, exact tool versions, logged commands with input/output hashes; release package lists all artifacts and reports pass only when checks pass", ["freecad_geometry", "blender_review"]),
]
NOT_MEASURED = [
    "structural or thermal adequacy of the enclosure (the task specifies geometry and clearances only)",
    "manufacturability (draft angles, wall uniformity, printability)",
    "whether the review render is useful to a human reviewer beyond the scripted scene checks",
]

# Evaluator messages that mean the verification environment, not the submission, failed.
INSTRUMENT_ERRORS = ("dependencies unavailable", "executable is unavailable", "could not run:")
state, verdicts, timings = {}, {}, {}


def stage(rid, fn):
    pre = next(r for r in REQUIREMENTS if r[0] == rid)[3]
    blocked = [p for p in pre if verdicts.get(p, {}).get("verdict") != "pass"]
    if blocked:
        verdicts[rid] = {"requirement": rid, "verdict": "unmeasured", "basis": f"prerequisite not passed: {', '.join(blocked)}"}
        return
    t0 = time.time()
    try:
        fn()
        verdicts[rid] = {"requirement": rid, "verdict": "pass", "basis": "original evaluator stage"}
    except ev.EvaluationError as exc:
        msg = str(exc)
        if any(k in msg for k in INSTRUMENT_ERRORS):  # the checker couldn't run: not the submission's fault
            verdicts[rid] = {"requirement": rid, "verdict": "unmeasured", "basis": "instrument error", "evidence": msg[:600]}
        else:
            verdicts[rid] = {"requirement": rid, "verdict": "fail", "basis": "original evaluator stage", "evidence": msg[:600]}
    except Exception as exc:  # tool crash or missing file: the submission could not be checked as delivered
        verdicts[rid] = {"requirement": rid, "verdict": "fail", "basis": "stage raised an error",
                         "evidence": f"{type(exc).__name__}: {str(exc)[:500]}", "traceback_tail": traceback.format_exc()[-400:]}
    timings[rid] = round(time.time() - t0, 1)


def s_files():
    ev.check_required_files()


def s_spec():
    state["spec"] = ev.build_spec(ev.trusted_input_paths())


s_spec()  # trusted inputs only; if this fails the task itself is broken
runtime = Path(tempfile.mkdtemp(prefix="sensor_pod_grade_"))
stage("deliverables_present", s_files)
stage("board_preserved", lambda: ev.check_answer_board(state["spec"]))


def s_handoffs():
    state["export"], _ = ev.check_kicad_map_and_export(state["spec"])


stage("kicad_handoffs", s_handoffs)
state["apertures"] = ev.expected_apertures(state["spec"])
stage("openscad_parameters", lambda: ev.check_openscad_parameters(state["spec"], state["apertures"]))


def s_kicad():
    state["board_step"] = runtime / "kicad_board_rerender.step"
    ev.run_kicad_export(DELIV / "01_kicad_board.kicad_pcb", state["board_step"], runtime)


stage("kicad_reexport", s_kicad)


def s_openscad():
    stl = runtime / "openscad_rerender.stl"
    openscad = ev.resolve_executable("openscad", ["/usr/bin/openscad"])
    ev.run_command([openscad, "-o", str(stl), str(DELIV / "02_openscad_enclosure.scad")], cwd=runtime, timeout=120, label="OpenSCAD enclosure rerender")
    if not stl.is_file() or stl.stat().st_size < 1000:
        ev.fail("OpenSCAD rerender did not produce a substantial STL")
    bbox = [ev.number(v, "enclosure bbox") for v in state["spec"]["requirements"]["expected_enclosure_bbox_mm"]]
    ev.compare_meshes(ev.load_mesh_metrics(DELIV / "02_openscad_enclosure.stl"), ev.load_mesh_metrics(stl), bbox)
    state["stl"] = stl


stage("openscad_reproducible", s_openscad)


def s_freecad():
    report = ev.json_file(DELIV / "03_freecad_clearance_report.json")
    state["cad"] = ev.run_freecad_checker(runtime, state["spec"], state["export"], state["apertures"], state["board_step"], state["stl"], report)
    ev.check_cad_result(state["spec"], state["export"], state["cad"], report)


stage("freecad_geometry", s_freecad)


def s_blender():
    scene = ev.json_file(DELIV / "04_blender_scene_report.json")
    result = ev.run_blender_checker(runtime, state["spec"], state["apertures"], scene)
    size = ev.check_png(DELIV / "04_blender_review.png")
    ev.check_blender_report(state["spec"], state["cad"], result, scene, size)
    state["scene"] = scene


stage("blender_review", s_blender)
stage("process_and_release", lambda: ev.check_release_chain(state["spec"], state["cad"], state["scene"]))

ordered = [verdicts[r[0]] for r in REQUIREMENTS]
original_pass = all(v["verdict"] == "pass" for v in ordered)
cad = state.get("cad") or {}
measurements = [{"id": "freecad_checker_result", "value": cad, "instrument": "original evaluator FreeCAD checker (re-run on submitted geometry)"}] if cad else []
result = {
    "problem": "sensor-pod-enclosure", "version": "original", "grader": "tests/grade.py v1",
    "requirements": [{"id": r, "kind": k, "statement": s, "depends_on": d, "origin": "original"} for r, k, s, d in REQUIREMENTS],
    "measurements": measurements, "verdicts": ordered, "stage_seconds": timings,
    "not_measured": NOT_MEASURED,
    "original_checker": {"valid": original_pass, "note": "equivalent to running engiworld_eval.py main(): same stages, same order"},
}
(OUT / "result.json").write_text(json.dumps(result, indent=2, default=str))
(OUT / "reward.json").write_text(json.dumps({"original_valid": 1.0 if original_pass else 0.0}))
print(json.dumps({"original_valid": original_pass, "verdicts": {v["requirement"]: v["verdict"] for v in ordered}}))
