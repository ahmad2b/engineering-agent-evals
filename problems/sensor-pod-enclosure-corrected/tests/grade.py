"""Grade sensor-pod-enclosure-corrected. Same evaluator stages as the original (grade_original.py), except:
the geometry is measured with a trusted KiCad export (tests/trusted/01_kicad_export.json) rather than the agent's, and
each engineering requirement (consistency, clearances, interference, apertures) is judged separately from the FreeCAD
measurements against tests/requirements.json; report consistency is its own reporting requirement. Contract v1.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import json
from pathlib import Path

import grade_original as base
from evalkit import Fail

g, ev, S = base.g, base.ev, base.S
S["trusted_export"] = json.loads((base.HERE / "trusted" / "01_kicad_export.json").read_text())
REQ = S["spec"]["requirements"]
FC = "original evaluator FreeCAD checker (trusted KiCad export)"


def measure():
    S["report"] = ev.json_file(base.DELIV / "03_freecad_clearance_report.json")
    S["cad"] = ev.run_freecad_checker(S["runtime"], S["spec"], S["trusted_export"], S["apertures"], S["board_step"], S["stl"], S["report"])
    c = S["cad"]
    g.measure("fc:u1_lid_clearance", "u1_lid_clearance", c.get("u1_lid_clearance_mm"), "mm", FC)
    for side, v in (c.get("nominal_side_clearances_mm") or {}).items():
        g.measure(f"fc:side_clearance:{side}", "side_clearance_each", v, "mm", FC)
    g.measure("fc:interference_volume", "interference_volume", c.get("interference_volume_mm3"), "mm^3", FC)
    g.measure("fc:assembly_vs_stl_symdiff", "symmetric_difference_volume",
              (c.get("assembly_enclosure_vs_submitted_stl") or {}).get("symmetric_difference_volume_mm3"), "mm^3", FC)
    g.measure("fc:stl_vs_rerender_symdiff", "symmetric_difference_volume",
              (c.get("stl_submitted_vs_rerendered") or {}).get("symmetric_difference_volume_mm3"), "mm^3", FC)
    g.measure("fc:enclosure_volume", "enclosure_volume", c.get("enclosure_volume_mm3"), "mm^3", FC)


def check_limit(rid, mids):
    lim = g.limit(rid)
    vals = {m["id"]: m["value"] for m in g.measurements if m["id"] in mids}
    bad = {k: v for k, v in vals.items() if v is None or not g.compare(v, lim)}
    if not vals or bad:
        raise Fail(f"{bad or 'no measurement'} vs {lim['op']} {lim['value']} {lim['unit']}")


def apertures():
    measured = {a["ref"]: a for a in S["cad"]["apertures_assembly"]}
    tol, ctol = ev.number(REQ["geometry_tolerance_mm"], "tol"), ev.number(REQ["aperture_center_tolerance_mm"], "ctol")
    for exp in S["apertures"]:
        m = measured.get(exp["ref"])
        if m is None or not m.get("through") or not m.get("bounded_by_wall_material"):
            raise Fail(f"{exp['ref']} aperture missing, blind or unbounded")
        for key, want, t in (("measured_window_width_mm", exp["window_width_mm"], tol), ("measured_window_height_mm", exp["window_height_mm"], tol),
                             ("measured_center_z_mm", exp["center_z_mm"], ctol), ("measured_center_tangent_mm", exp["center_tangent_mm"], ctol)):
            g.measure(f"fc:{exp['ref']}:{key[9:]}", key[9:], m[key], "mm", FC)
            if abs(m[key] - want) > t:
                raise Fail(f"{exp['ref']} {key} {m[key]:.3f} vs {want} +- {t}")


if __name__ == "__main__":
    base.common_front()
    base.run("geometry_measured", measure)
    side_ids = [m["id"] for m in g.measurements if m["id"].startswith("fc:side_clearance")]
    g.stage("deliverables_consistent", lambda: check_limit("deliverables_consistent", {"fc:assembly_vs_stl_symdiff", "fc:stl_vs_rerender_symdiff"}),
            "symmetric difference of solids", measurements=["fc:assembly_vs_stl_symdiff", "fc:stl_vs_rerender_symdiff"])
    g.stage("u1_lid_clearance", lambda: check_limit("u1_lid_clearance", {"fc:u1_lid_clearance"}), "measured", measurements=["fc:u1_lid_clearance"])
    g.stage("side_clearance", lambda: check_limit("side_clearance", set(side_ids)), "measured", measurements=side_ids)
    g.stage("no_interference", lambda: check_limit("no_interference", {"fc:interference_volume"}), "measured", measurements=["fc:interference_volume"])
    g.stage("apertures", apertures, "measured")
    base.run("freecad_report_consistent", lambda: ev.check_cad_result(S["spec"], S["trusted_export"], S["cad"], S["report"]))
    base.run("blender_review", base.blender)
    base.run("process_and_release", lambda: ev.check_release_chain(S["spec"], S["cad"], S["scene"]))
    g.write(base.OUT)
