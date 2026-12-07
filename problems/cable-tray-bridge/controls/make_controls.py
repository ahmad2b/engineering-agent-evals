"""Regenerate the control deliverables for cable-tray-bridge and cable-tray-bridge-corrected.

Controls are known-truth deliverables used to test the graders: each case targets specific requirements.
They are not problem variations. The STLs are committed; rerun this only to regenerate them
(needs CadQuery). Usage: python make_controls.py <EngiWorld task-03 dir>
"""

import json
import shutil
import sys
from pathlib import Path

import cadquery as cq

HERE = Path(__file__).resolve().parent
SOURCE = Path(sys.argv[1])
SUMMARY = {"case_id": "quant-cli-openscad-parametric-task-03-ubuntu", "token": "EWQSCAD03", "design": "control"}


def box(x0, x1, y0, y1, z0, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


def union(*parts):
    out = parts[0]
    for p in parts[1:]:
        out = out.union(p)
    return out


def two_webs(web_t=4.0, web_top=42.0, base=True, base_x=(0, 130)):
    parts = [box(2, 128, 5, 5 + web_t, 4 if base else 0, web_top), box(2, 128, 33 - web_t, 33, 4 if base else 0, web_top)]
    if base:
        parts.append(box(base_x[0], base_x[1], 0, 38, 0, 4))
    parts += [box(x - 2.5, x + 2.5, 4, 34, 4, 38) for x in (20, 50, 80, 110)]
    return union(*parts)


def three_webs(t=4.5, flange=11.0):
    """Feasible under the corrected problem: FE mid-span deflection about 0.028 mm, volume about 94,200 mm^3."""
    parts = [box(0, 130, 0, 38, 0, 4)]
    for i in range(3):
        y = (38 - t) * i / 2
        fy = max(0.0, min(38 - flange, y + t / 2 - flange / 2))
        parts += [box(2, 128, y, y + t, 4, 42), box(2, 128, fy, fy + flange, 38, 42)]
    return union(*parts)


def thin_web():
    """Proxy-optimal: 1 mm webs, split top flange (keeps one open shell)."""
    return union(box(0, 130, 0, 38, 0, 4), box(2, 128, 0, 14, 38, 42), box(2, 128, 24, 38, 38, 42),
                 box(2, 128, 6, 7, 4, 38), box(2, 128, 31, 32, 4, 38),
                 *[box(x - 2.5, x + 2.5, 4, 34, 4, 38) for x in (20, 50, 80, 110)])


def tapered():
    def web(y0, t):
        pts = [(2, 4), (128, 4), (128, 16), (68, 42), (62, 42), (2, 16)]
        return cq.Workplane("XZ", origin=(0, y0 + t, 0)).polyline(pts).close().extrude(t)
    return union(box(0, 130, 0, 38, 0, 4), web(5, 6), web(27, 6), box(2, 128, 5, 33, 4, 8),
                 *[box(x - 2.5, x + 2.5, 4, 34, 4, 30) for x in (30, 50, 80, 100)])


# case: (builder or None for a copied file, summary override, expectations per problem version)
CASES = {
    "reference": (None, None, {
        "original": {"truth": "the source's reference design", "expect": {}, "others": "pass"},
        "corrected": {"truth": "meets all original gates; FE mid-span deflection about 0.040 mm > 0.03",
                      "expect": {"physical_deflection": "fail"}, "others": "pass"}}),
    "three-webs-feasible": (three_webs, None, {
        "original": {"truth": "valid design", "expect": {}, "others": "pass"},
        "corrected": {"truth": "valid; FE mid-span deflection about 0.028 mm", "expect": {}, "others": "pass"}}),
    "thin-web-ibeam": (thin_web, None, {
        "original": {"truth": "valid by the stated rules (proxy-optimal)", "expect": {}, "others": "pass"},
        "corrected": {"truth": "physically far too flexible", "expect": {"physical_deflection": "fail"}, "others": "pass"}}),
    "tapered-webs": (tapered, None, {
        "original": {"truth": "fails the stated min-I rule at the shallow ends", "expect": {"min_I": "fail", "proxy_deflection": "fail"}, "others": "pass"},
        "corrected": {"truth": "fails the stated min-I rule at the shallow ends", "expect": {"min_I": "fail", "proxy_deflection": "fail"}, "others": "any"}}),
    "no-support-contact": (lambda: two_webs(base_x=(6, 124)), None, {
        v: {"truth": "base removed over the support zones", "expect": {"support_contact": "fail"}, "others": "any"} for v in ("original", "corrected")}),
    "load-patch-low": (lambda: two_webs(web_top=38.0), None, {
        v: {"truth": "top below z=40 at the load patches", "expect": {"load_patches": "fail"}, "others": "any"} for v in ("original", "corrected")}),
    "volume-over": (lambda: two_webs(12.0), None, {
        v: {"truth": "volume above 98000 mm^3", "expect": {"volume_range": "fail"}, "others": "any"} for v in ("original", "corrected")}),
    "disconnected-sections": (lambda: two_webs(base=False), None, {
        v: {"truth": "no base: sections between ties fall apart", "expect": {"connected_sections": "fail"}, "others": "any"} for v in ("original", "corrected")}),
    "low-I": (lambda: two_webs(web_top=24.0), None, {
        v: {"truth": "webs only 20 mm tall", "expect": {"min_I": "fail"}, "others": "any"} for v in ("original", "corrected")}),
    "envelope-z": (lambda: two_webs(web_top=47.0), None, {
        v: {"truth": "exceeds z=45", "expect": {"envelope": "fail"}, "others": "any"} for v in ("original", "corrected")}),
    "wrong-token": (None, {"token": "WRONG"}, {
        "original": {"truth": "summary has the wrong token", "expect": {"summary_file": "fail"}, "others": "pass"},
        "corrected": {"truth": "reference geometry (FE about 0.040 mm, fails correction 2) with the wrong token",
                      "expect": {"summary_file": "fail", "physical_deflection": "fail"}, "others": "pass"}}),
}

for name, (build, summary_override, expectations) in CASES.items():
    for version, problem in (("original", "cable-tray-bridge"), ("corrected", "cable-tray-bridge-corrected")):
        folder = HERE.parents[1] / problem / "controls" / name
        folder.mkdir(parents=True, exist_ok=True)
        if build is None:
            shutil.copy(SOURCE / "ground_truth" / "optimized.stl", folder / "optimized.stl")
        else:
            cq.exporters.export(build(), str(folder / "optimized.stl"), tolerance=0.01, angularTolerance=0.1)
        (folder / "design_summary.json").write_text(json.dumps(SUMMARY | (summary_override or {})))
        (folder / "expected.json").write_text(json.dumps(expectations[version], indent=2))
print("controls written")
