"""Test whether EngiWorld's FreeCAD task-14 verifier tells correct parts from wrong ones.

Builds a correct part independently, plus deliberately wrong variants, exports each to
STEP, and runs the task's unmodified eval.py on it (via FREECAD_EVAL_OUTPUT).

Usage: python freecad_task14_mutations.py <EngiWorld task-14 dir> <work dir>
"""

import os
import subprocess
import sys
from pathlib import Path

import cadquery as cq

TASK = Path(sys.argv[1])
WORK = Path(sys.argv[2])
WORK.mkdir(parents=True, exist_ok=True)
H = 22.0


def box(x0, x1):
    return cq.Workplane("XY").box(x1 - x0, 60, H, centered=False).translate((x0, 0, 0))


def part(hole_d=12.0, hole_xy=(63, 30), hole_depth=None, right_edge="chamfer", edge_size=4.0,
         edges=4, gap2=(82, 90), extra_hole=False):
    left = box(0, 38)
    mid = box(44, gap2[0])
    if hole_d:
        depth = H if hole_depth is None else hole_depth
        cutter = cq.Workplane("XY").circle(hole_d / 2).extrude(depth).translate(
            (hole_xy[0], hole_xy[1], H - depth))
        mid = mid.cut(cutter)
    right = box(gap2[1], 130)
    if right_edge:
        # Select the top outer edges one at a time so partial variants are possible.
        chosen = [right.faces(">Z").edges(s).val() for s in [">Y", "<Y", ">X", "<X"][:edges]]
        solid = right.val()
        solid = solid.chamfer(edge_size, None, chosen) if right_edge == "chamfer" else solid.fillet(edge_size, chosen)
        right = cq.Workplane("XY").add(solid)
    if extra_hole:
        right = right.cut(cq.Workplane("XY").circle(3).extrude(H).translate((120, 50, 0)))
    return cq.Assembly().add(left).add(mid).add(right).toCompound()


CASES = {
    # name: (expected_correct, kwargs)
    "independent_correct": (True, {}),
    "hole_d10_not_12": (False, {"hole_d": 10.0}),
    "hole_d11_not_12": (False, {"hole_d": 11.0}),
    "hole_shifted_3mm": (False, {"hole_xy": (60, 30)}),
    "hole_blind_15mm": (False, {"hole_depth": 15.0}),
    "no_hole": (False, {"hole_d": 0}),
    "fillet_not_chamfer": (False, {"right_edge": "fillet"}),
    "chamfer_3mm_not_4": (False, {"edge_size": 3.0}),
    "chamfer_2_of_4_edges": (False, {"edges": 2}),
    "no_chamfer": (False, {"right_edge": None}),
    "extra_hole_d6_in_right": (False, {"extra_hole": True}),
}


def run_eval(step):
    env = dict(os.environ, FREECAD_EVAL_OUTPUT=str(step))
    out = subprocess.run([sys.executable, "-I", str(TASK / "eval.py")], env=env,
                         capture_output=True, text=True, timeout=300)
    return out.stdout.strip()


REF = cq.importers.importStep(str(TASK / "ground_truth" / "freecad_task-14_output.step")).val()


def iou(shape):
    """Exact volume IoU against the reference, the kind of similarity score CAD benchmarks use."""
    inter = shape.intersect(REF).Volume()
    return inter / (shape.Volume() + REF.Volume() - inter)


rows = [("reference_ground_truth", True, run_eval(TASK / "ground_truth" / "freecad_task-14_output.step"), "1.0000")]
for name, (correct, kw) in CASES.items():
    step = WORK / f"{name}.step"
    try:
        shape = part(**kw)
        cq.exporters.export(shape, str(step))
        rows.append((name, correct, run_eval(step), f"{iou(shape):.4f}"))
    except Exception as exc:  # report build failures instead of hiding them
        rows.append((name, correct, f"BUILD ERROR {exc}", ""))

print(f"{'case':28s} {'truly correct':14s} {'verifier':9s} {'IoU':>10s}  outcome")
for name, correct, verdict, vol in rows:
    ok = verdict in ("True", "False") and (verdict == "True") == correct
    tag = "ok" if ok else ("FALSE ACCEPT" if verdict == "True" else ("FALSE REJECT" if verdict == "False" else "?"))
    print(f"{name:28s} {str(correct):14s} {verdict:9s} {vol:>10s}  {tag}")
