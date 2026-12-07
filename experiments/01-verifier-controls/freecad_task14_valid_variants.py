"""Would tighter tolerances on FreeCAD task-14 reject valid parts made another way?

Builds the correct part through routes other tools commonly produce:
- the through hole as an N-sided polygon (OpenSCAD-style $fn faceting)
- the whole part tessellated into triangles and re-solidified (mesh-based STEP export)
Then reports the max per-solid volume error, the task's original verdict, and verdicts
under tighter per-solid volume tolerances.

Usage: python freecad_task14_valid_variants.py <EngiWorld task-14 dir> <work dir>
"""

import os
import subprocess
import sys
from pathlib import Path

import cadquery as cq
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon, BRepBuilderAPI_MakeFace, BRepBuilderAPI_Sewing, BRepBuilderAPI_MakeSolid
from OCP.TopoDS import TopoDS
from OCP.gp import gp_Pnt

TASK = Path(sys.argv[1])
WORK = Path(sys.argv[2])
WORK.mkdir(parents=True, exist_ok=True)
H = 22.0
EXPECTED = sorted([50160.0, 47671.858618, 51285.333333])


def box(x0, x1):
    return cq.Workplane("XY").box(x1 - x0, 60, H, centered=False).translate((x0, 0, 0))


def right_solid():
    r = box(90, 130)
    edges = [r.faces(">Z").edges(s).val() for s in [">Y", "<Y", ">X", "<X"]]
    return r.val().chamfer(4.0, None, edges)


def middle(hole_sides=None):
    m = box(44, 82)
    prof = cq.Workplane("XY").center(63, 30)
    prof = prof.circle(6.0) if hole_sides is None else prof.polygon(hole_sides, 12.0)  # circumscribed dia 12
    return m.cut(prof.extrude(H)).val()


def tessellate(solid, tol):
    """Rebuild a solid from its triangle mesh, as a mesh-based STEP export would."""
    verts, tris = solid.tessellate(tol, 0.2)
    sew = BRepBuilderAPI_Sewing(1e-6)
    for a, b, c in tris:
        poly = BRepBuilderAPI_MakePolygon(*(gp_Pnt(verts[i].x, verts[i].y, verts[i].z) for i in (a, b, c)), True)
        sew.Add(BRepBuilderAPI_MakeFace(poly.Wire()).Face())
    sew.Perform()
    return cq.Solid(BRepBuilderAPI_MakeSolid(ToDS_shell(sew.SewedShape())).Solid())


def ToDS_shell(shape):
    return TopoDS.Shell_s(shape)


def assemble(solids):
    return cq.Compound.makeCompound(solids)


exact = [box(0, 38).val(), middle(), right_solid()]
variants = {
    "exact_brep": assemble(exact),
    "hole_polygon_64": assemble([exact[0], middle(64), exact[2]]),
    "hole_polygon_30": assemble([exact[0], middle(30), exact[2]]),
    "hole_polygon_18": assemble([exact[0], middle(18), exact[2]]),
    "mesh_tol_0.01mm": assemble([tessellate(s, 0.01) for s in exact]),
    "mesh_tol_0.1mm": assemble([tessellate(s, 0.1) for s in exact]),
}


def run_eval(step):
    env = dict(os.environ, FREECAD_EVAL_OUTPUT=str(step))
    out = subprocess.run([sys.executable, "-I", str(TASK / "eval.py")], env=env,
                         capture_output=True, text=True, timeout=300)
    return out.stdout.strip()


print(f"{'valid variant':18s} {'max vol err':>11s} {'original':>9s} {'tol 0.1%':>9s} {'tol 0.25%':>10s} {'tol 0.5%':>9s}")
for name, shape in variants.items():
    step = WORK / f"{name}.step"
    cq.exporters.export(shape, str(step))
    reread = cq.importers.importStep(str(step)).solids().vals()
    vols = sorted(s.Volume() for s in reread)
    err = max(abs(a - b) / b for a, b in zip(vols, EXPECTED)) * 100
    print(f"{name:18s} {err:10.4f}% {run_eval(step):>9s} {str(err <= 0.1):>9s} {str(err <= 0.25):>10s} {str(err <= 0.5):>9s}")
