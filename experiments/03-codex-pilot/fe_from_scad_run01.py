"""FE of run-01's design, rebuilt in CadQuery from run-01/artifacts/optimized.scad (parameters copied verbatim).

The STL couldn't be volume-meshed directly (gmsh: overlapping facets), so the same geometry is rebuilt
as a B-rep and checked against the STL volume before solving. Also solves a counterfactual: the same
design with the sampled-window loophole closed (full 5 mm flange to the ends).

Usage: python fe_from_scad_run01.py <work dir> [mesh mm]
"""

import sys
from pathlib import Path

import cadquery as cq

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "02-openscad-bridge"))
import fe_check  # noqa: E402

WORK = Path(sys.argv[1])
H = float(sys.argv[2]) if len(sys.argv) > 2 else 2.0
WORK.mkdir(parents=True, exist_ok=True)

L, W, HT, FT, WEB, ET, END_T = 130, 38, 45, 5, 1.25, 4.8, 0.6  # from optimized.scad
SPAN_END = L - ET


def extrude_xz(profile, y_min, width):
    # OpenSCAD: translate([0, y_min + width, 0]) rotate([90,0,0]) linear_extrude(width) polygon(profile)
    return cq.Workplane("XZ", origin=(0, y_min + width, 0)).polyline(profile).close().extrude(width)


def design(end_t=END_T, end_transition=ET):
    span_end = L - end_transition
    bottom = extrude_xz([(0, 0), (L, 0), (L, end_t), (span_end, FT), (end_transition, FT), (0, end_t)], 0, W)
    web = extrude_xz([(0, 0), (L, 0), (L, end_t), (span_end, HT), (end_transition, HT), (0, end_t)], (W - WEB) / 2, WEB)
    top = cq.Workplane("XY").box(span_end - end_transition, W, FT, centered=False).translate((end_transition, 0, HT - FT))
    return bottom.union(web).union(top)


cases = {"run01_as_submitted": design(), "run01_ends_not_tapered": design(end_t=FT, end_transition=0.001)}
print(f"mesh {H} mm")
for name, shape in cases.items():
    vol = shape.val().Volume()
    step = WORK / f"{name}.step"
    cq.exporters.export(shape, str(step))
    nodes, tets = fe_check.mesh(step, H)
    d, nn, ne = fe_check.solve(name, nodes, tets, WORK, H)
    print(f"{name:24s} volume {vol:9.1f} mm3  FE deflection {d:.4f} mm  stiffness {100 / d:7.1f} N/mm  "
          f"stiffness/volume {100 / d / vol:.4f}")
