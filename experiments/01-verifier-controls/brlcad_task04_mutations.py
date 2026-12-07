"""Test EngiWorld BRL-CAD task-04's verifier with correct and deliberately wrong STL meshes.

Task: 90x50x30 mm housing, 50x25x20 mm tool centred inside and subtracted (internal void),
plus a top-centre cylindrical boss of diameter 20 mm and height 8 mm. Output: out.stl.

Usage: python brlcad_task04_mutations.py <EngiWorld task-04 dir> <work dir>
"""

import os
import subprocess
import sys
from pathlib import Path

import cadquery as cq

TASK = Path(sys.argv[1])
WORK = Path(sys.argv[2])


def part(pocket=(50, 25, 20), pocket_shift=(0, 0, 0), boss_d=20.0, boss_h=8.0, boss_shift=(0, 0),
         boss_shape="cylinder", pocket_on=True):
    body = cq.Workplane("XY").box(90, 50, 30, centered=False)
    if pocket_on:
        px, py, pz = pocket
        tool = cq.Workplane("XY").box(px, py, pz).translate(
            (45 + pocket_shift[0], 25 + pocket_shift[1], 15 + pocket_shift[2]))
        body = body.cut(tool)
    if boss_h:
        wp = cq.Workplane("XY").workplane(offset=30).center(45 + boss_shift[0], 25 + boss_shift[1])
        boss = wp.circle(boss_d / 2).extrude(boss_h) if boss_shape == "cylinder" else wp.rect(boss_d, boss_d).extrude(boss_h)
        body = body.union(boss)
    return body


CASES = {
    "independent_correct": (True, {}),
    "boss_d10_not_20": (False, {"boss_d": 10.0}),
    "boss_d36_not_20": (False, {"boss_d": 36.0}),
    "boss_square_not_cylinder": (False, {"boss_shape": "square"}),
    "boss_off_centre_8mm": (False, {"boss_shift": (8, 0)}),
    "boss_h7_not_8": (False, {"boss_h": 7.0}),
    "pocket_30x15x10": (False, {"pocket": (30, 15, 10)}),
    "pocket_shifted_10mm": (False, {"pocket_shift": (10, 0, 0)}),
    "no_pocket": (False, {"pocket_on": False}),
    "no_boss": (False, {"boss_h": 0}),
}


def run_eval(folder):
    env = dict(os.environ, OUTPUT_ROOT=str(folder))
    out = subprocess.run([sys.executable, "-I", str(TASK / "eval.py")], env=env,
                         capture_output=True, text=True, timeout=600)
    return (out.stdout.strip().splitlines() or ["(no output)"])[-1]


print(f"{'case':28s} {'truly correct':14s} {'verifier':9s} outcome")
for name, (correct, kw) in CASES.items():
    folder = WORK / name
    folder.mkdir(parents=True, exist_ok=True)
    cq.exporters.export(part(**kw), str(folder / "out.stl"), tolerance=0.05, angularTolerance=0.1)
    verdict = run_eval(folder)
    ok = verdict in ("True", "False") and (verdict == "True") == correct
    tag = "ok" if ok else ("FALSE ACCEPT" if verdict == "True" else ("FALSE REJECT" if verdict == "False" else "?"))
    print(f"{name:28s} {str(correct):14s} {verdict:9s} {tag}")
