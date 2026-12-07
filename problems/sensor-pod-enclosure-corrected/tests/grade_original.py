"""Grade sensor-pod-enclosure (original EngiWorld cross-software task-01). The unmodified evaluator stops at its first
failure; this grader runs the same evaluator stages separately with the dependencies in tests/requirements.json, so a
blocked stage is unmeasured and independent stages still run. Every check is the evaluator's own code. Contract v1.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import importlib.util
import os
import sys
import tempfile
from pathlib import Path

from evalkit import Fail, Grader

DELIV, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2])
HERE = Path(__file__).resolve().parent
os.environ["ENGIWORLD_DESKTOP"] = str(DELIV)
os.environ["ENGIWORLD_TASK01_SPEC_DIR"] = str(HERE / "trusted")  # trusted inputs baked into the verifier image
_spec = importlib.util.spec_from_file_location("engiworld_eval", HERE / "engiworld_eval.py")
ev = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ev)
# Evaluator messages meaning the verification environment, not the submission, failed.
INSTRUMENT_ERRORS = ("dependencies unavailable", "executable is unavailable", "could not run:")
g = Grader(HERE)
S = {"spec": ev.build_spec(ev.trusted_input_paths()), "runtime": Path(tempfile.mkdtemp(prefix="sensor_pod_grade_"))}
S["apertures"] = ev.expected_apertures(S["spec"])


def run(rid, fn):
    def wrapped():
        try:
            fn()
        except ev.EvaluationError as exc:
            msg = str(exc)
            if any(k in msg for k in INSTRUMENT_ERRORS):
                raise RuntimeError(msg)  # classified as instrument error by g.stage
            raise Fail(msg)
    g.stage(rid, wrapped, "original evaluator stage", instrument_errors=INSTRUMENT_ERRORS)


def handoffs():
    S["export"], _ = ev.check_kicad_map_and_export(S["spec"])


def kicad():
    S["board_step"] = S["runtime"] / "kicad_board_rerender.step"
    ev.run_kicad_export(DELIV / "01_kicad_board.kicad_pcb", S["board_step"], S["runtime"])


def openscad():
    stl = S["runtime"] / "openscad_rerender.stl"
    exe = ev.resolve_executable("openscad", ["/usr/bin/openscad"])
    ev.run_command([exe, "-o", str(stl), str(DELIV / "02_openscad_enclosure.scad")], cwd=S["runtime"], timeout=120, label="OpenSCAD enclosure rerender")
    if not stl.is_file() or stl.stat().st_size < 1000:
        ev.fail("OpenSCAD rerender did not produce a substantial STL")
    bbox = [ev.number(v, "enclosure bbox") for v in S["spec"]["requirements"]["expected_enclosure_bbox_mm"]]
    ev.compare_meshes(ev.load_mesh_metrics(DELIV / "02_openscad_enclosure.stl"), ev.load_mesh_metrics(stl), bbox)
    S["stl"] = stl


def freecad(export_key="export"):
    def fn():
        S["report"] = ev.json_file(DELIV / "03_freecad_clearance_report.json")
        S["cad"] = ev.run_freecad_checker(S["runtime"], S["spec"], S[export_key], S["apertures"], S["board_step"], S["stl"], S["report"])
        ev.check_cad_result(S["spec"], S[export_key], S["cad"], S["report"])
    return fn


def blender():
    scene = ev.json_file(DELIV / "04_blender_scene_report.json")
    result = ev.run_blender_checker(S["runtime"], S["spec"], S["apertures"], scene)
    ev.check_blender_report(S["spec"], S["cad"], result, scene, ev.check_png(DELIV / "04_blender_review.png"))
    S["scene"] = scene


def common_front():
    run("deliverables_present", ev.check_required_files)
    run("board_preserved", lambda: ev.check_answer_board(S["spec"]))
    run("kicad_handoffs", handoffs)
    run("openscad_parameters", lambda: ev.check_openscad_parameters(S["spec"], S["apertures"]))
    run("kicad_reexport", kicad)
    run("openscad_reproducible", openscad)


if __name__ == "__main__":
    common_front()
    run("freecad_geometry", freecad())
    run("blender_review", blender)
    run("process_and_release", lambda: ev.check_release_chain(S["spec"], S["cad"], S["scene"]))
    if S.get("cad"):
        g.diagnostics["freecad_checker_result"] = S["cad"]
    g.diagnostics["original_checker_equivalent_pass"] = all(v["verdict"] == "pass" for v in g.result()["verdicts"])
    g.write(OUT)
