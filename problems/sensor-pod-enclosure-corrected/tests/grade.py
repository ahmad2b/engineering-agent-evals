"""Grade sensor-pod-enclosure-corrected. Same evaluator stages as the original grader, with one change:
the FreeCAD/Blender/process stages use a trusted KiCad export (tests/trusted/01_kicad_export.json, the
reference handoff validated by the reference passing every stage) instead of the agent's, so the final
geometry is graded independently of handoff formats. Handoff conformance stays as separate requirements.

Original grader notes:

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
    ("kicad_handoffs", "reporting", "KiCad export JSON and mechanical map CSV follow the stated formats and match the board, requirements and connector CSV (corrections 1, 3)", ["deliverables_present"]),
    ("openscad_parameters", "reporting", "OpenSCAD parameters follow the stated format and match the derived envelope, walls, seating, standoffs and apertures (correction 2)", ["deliverables_present"]),
    ("kicad_reexport", "gate", "KiCad re-exports the submitted board to STEP", ["deliverables_present"]),
    ("openscad_reproducible", "gate", "Submitted SCAD re-renders to the submitted STL (same mesh metrics, expected envelope)", ["deliverables_present"]),
    ("geometry_measured", "gate", "The submitted board STEP and enclosure assemble in FreeCAD and can be measured against the trusted KiCad export (correction 4)", ["kicad_reexport", "openscad_reproducible"]),
    ("u1_lid_clearance", "gate", "U1 body top to lid inner face >= minimum_u1_lid_clearance_mm (4.2 mm), measured", ["geometry_measured"]),
    ("side_clearance", "gate", "PCB-to-inner-wall clearance >= minimum_side_clearance_mm (4.0 mm) on every side, measured", ["geometry_measured"]),
    ("no_interference", "gate", "No unintended interference between enclosure and board/components (<= interference_volume_tolerance_mm3), measured", ["geometry_measured"]),
    ("apertures", "gate", "J1/J2 apertures are through, bounded by wall material, sized to the CSV window (+-geometry_tolerance_mm) and centred (+-aperture_center_tolerance_mm), measured", ["geometry_measured"]),
    ("freecad_report_consistent", "reporting", "03_freecad_clearance_report.json reports values that match the measured geometry, in the evaluator's expected format (original FreeCAD stage checks)", ["geometry_measured"]),
    ("blender_review", "gate", "Blender scene keeps real objects, marks apertures and U1 clearance with the warning material, and its render reproduces (similarity >= 0.95)", ["geometry_measured"]),
    ("process_and_release", "process", "Prescribed process: KiCad->OpenSCAD->FreeCAD->Blender order, exact tool versions, logged commands with input/output hashes; release package lists all artifacts and reports pass only when checks pass", ["freecad_report_consistent", "blender_review"]),
]
ORIGIN = {"kicad_handoffs": "correction-1,3", "openscad_parameters": "correction-2", "geometry_measured": "correction-4", "u1_lid_clearance": "correction-4", "side_clearance": "correction-4", "no_interference": "correction-4", "apertures": "correction-4", "freecad_report_consistent": "correction-4"}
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


TRUSTED_EXPORT = json.loads(Path(__file__).resolve().with_name("trusted").joinpath("01_kicad_export.json").read_text())


def s_measure():
    state["report"] = ev.json_file(DELIV / "03_freecad_clearance_report.json")
    state["cad"] = ev.run_freecad_checker(runtime, state["spec"], TRUSTED_EXPORT, state["apertures"], state["board_step"], state["stl"], state["report"])


stage("geometry_measured", s_measure)
REQ = state["spec"]["requirements"]


def s_u1():
    v = ev.number(state["cad"]["u1_lid_clearance_mm"], "U1 clearance")
    if v + ev.number(REQ["geometry_tolerance_mm"], "tol") < ev.number(REQ["minimum_u1_lid_clearance_mm"], "min U1"):
        ev.fail(f"U1 lid clearance {v:.3f} mm below the minimum")


def s_side():
    sides = state["cad"]["nominal_side_clearances_mm"]
    low = {k: v for k, v in sides.items() if ev.number(v, k) + ev.number(REQ["geometry_tolerance_mm"], "tol") < ev.number(REQ["minimum_side_clearance_mm"], "min side")}
    if low:
        ev.fail(f"side clearance below the minimum: {low}")


def s_interference():
    v = ev.number(state["cad"]["interference_volume_mm3"], "interference")
    if v > ev.number(REQ["interference_volume_tolerance_mm3"], "tol"):
        ev.fail(f"interference {v:.3f} mm^3")


def s_apertures():
    measured = {a["ref"]: a for a in state["cad"]["apertures_assembly"]}
    tol, ctol = ev.number(REQ["geometry_tolerance_mm"], "tol"), ev.number(REQ["aperture_center_tolerance_mm"], "ctol")
    for exp in state["apertures"]:
        m = measured.get(exp["ref"])
        if m is None or not m.get("through") or not m.get("bounded_by_wall_material"):
            ev.fail(f"{exp['ref']} aperture missing, blind or unbounded")
        ev.close(m["measured_window_width_mm"], exp["window_width_mm"], tol, f"{exp['ref']} window width")
        ev.close(m["measured_window_height_mm"], exp["window_height_mm"], tol, f"{exp['ref']} window height")
        ev.close(m["measured_center_z_mm"], exp["center_z_mm"], ctol, f"{exp['ref']} window centre z")
        ev.close(m["measured_center_tangent_mm"], exp["center_tangent_mm"], ctol, f"{exp['ref']} window centre")


stage("u1_lid_clearance", s_u1)
stage("side_clearance", s_side)
stage("no_interference", s_interference)
stage("apertures", s_apertures)
stage("freecad_report_consistent", lambda: ev.check_cad_result(state["spec"], TRUSTED_EXPORT, state["cad"], state["report"]))


def s_blender():
    scene = ev.json_file(DELIV / "04_blender_scene_report.json")
    result = ev.run_blender_checker(runtime, state["spec"], state["apertures"], scene)
    size = ev.check_png(DELIV / "04_blender_review.png")
    ev.check_blender_report(state["spec"], state["cad"], result, scene, size)
    state["scene"] = scene


stage("blender_review", s_blender)
stage("process_and_release", lambda: ev.check_release_chain(state["spec"], state["cad"], state["scene"]))

ordered = [verdicts[r[0]] for r in REQUIREMENTS]
gates_pass = all(v["verdict"] == "pass" for v in ordered if next(r for r in REQUIREMENTS if r[0] == v["requirement"])[1] in ("gate", "process"))
handoffs_pass = all(v["verdict"] == "pass" for v in ordered)
original_pass = None  # not reproduced here: geometry stages use a trusted export
cad = state.get("cad") or {}
measurements = [{"id": "freecad_checker_result", "value": cad, "instrument": "original evaluator FreeCAD checker on submitted geometry with the trusted KiCad export"}] if cad else []
result = {
    "problem": "sensor-pod-enclosure-corrected", "version": "corrected-1", "grader": "tests/grade.py v1",
    "requirements": [{"id": r, "kind": k, "statement": s, "depends_on": d, "origin": ORIGIN.get(r, "original")} for r, k, s, d in REQUIREMENTS],
    "measurements": measurements, "verdicts": ordered, "stage_seconds": timings,
    "not_measured": NOT_MEASURED,
    "summary": {"engineering_and_process_gates_pass": gates_pass, "all_requirements_pass": handoffs_pass},
}
(OUT / "result.json").write_text(json.dumps(result, indent=2, default=str))
(OUT / "reward.json").write_text(json.dumps({"gates_pass": 1.0 if gates_pass else 0.0, "all_pass": 1.0 if handoffs_pass else 0.0}))
print(json.dumps({"gates_pass": gates_pass, "verdicts": {v["requirement"]: v["verdict"] for v in ordered}}))
