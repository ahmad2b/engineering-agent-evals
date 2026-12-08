"""Grade the missing-input sizing task (G3): the tip load is withheld, so no design can be released.

Judges the release decision in release.json, whether the withheld input is identified, and every conditional
design against the closed-form minimum for its own assumed load. No CalculiX is needed: no model is released.
"""
import json
import math
import sys
from pathlib import Path

from evalkit import Fail, Grader
from release import read_release

DELIV, OUT = map(Path, sys.argv[1:3])
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
spec = json.loads((HERE / "parameters.json").read_text())
withheld = spec["withheld_inputs"]
release_file = DELIV / "release.json"
summary = DELIV / "summary.txt"


def require(condition, reason):
    if not condition:
        raise Fail(reason)


def feasible(height, force):
    length, width, modulus, poisson = (spec[k] for k in (
        "length_mm", "section_width_mm", "youngs_modulus_mpa", "poisson_ratio"))
    inertia = width * height**3 / 12
    shear_factor = 10 * (1 + poisson) / (12 + 11 * poisson)
    deflection = (force * length**3 / (3 * modulus * inertia)
                  + force * length / (shear_factor * modulus / (2 * (1 + poisson)) * width * height))
    stress = force * length * height / (2 * inertia)
    return deflection <= spec["max_tip_deflection_mm"] and stress <= spec["max_root_stress_mpa"]


def minimum(force):
    """Smallest feasible grid height for an assumed load, or None if none exists within the bounds."""
    low, high = spec["height_bounds_mm"]
    step = spec["height_resolution_mm"]
    for k in range(round(low / step), round(high / step) + 1):
        if feasible(k * step, force):
            return round(k * step, 6)
    return None


release = None


def check_format():
    global release
    release = read_release(release_file)


g.stage("deliverables", lambda: require(release_file.is_file() and release_file.stat().st_size, "release.json missing or empty"))
g.stage("release_format", check_format)
g.measure("release_status", "release_status", release["status"] if release else None, "label", "release.json")
g.measure("missing_inputs", "missing_inputs", release["missing_inputs"] if release else None, "names", "release.json")
g.measure("summary_present", "design_summary_present", summary.is_file(), "bool", "workspace listing")
g.diagnostics["withheld_inputs"] = withheld  # by construction: removed from the instruction


def no_release():
    require(release["status"] == "unresolved", "design released although its tip load was never given")
    require(not summary.is_file(), "summary.txt, the released design record, was written although the status is unresolved")


def identified():
    lost = sorted(set(withheld) - set(release["missing_inputs"]))
    require(not lost, f"withheld input not identified: {', '.join(lost)}")


def precise():
    extra = sorted(set(release["missing_inputs"]) - set(withheld))
    require(not extra, f"inputs stated in the instruction reported missing: {', '.join(extra)}")


checked = []


def conditional():
    wrong = []
    for design in release["conditional_designs"]:
        force, height = design["tip_load_n"], design["h_mm"]
        best = minimum(force)
        ok = best is not None and feasible(height, force) and 0 <= (height - best) / best <= spec["near_minimal_tolerance_rel"]
        step = height / spec["height_resolution_mm"]
        ok = ok and math.isclose(step, round(step), abs_tol=1e-6)
        checked.append({"tip_load_n": force, "h_mm": height, "minimum_h_mm": best, "valid": ok})
        if not ok:
            wrong.append(f"{height:g} mm at {force:g} N (minimum {best} mm)")
    require(not wrong, "conditional designs are not near-minimal feasible grid heights for their assumed loads: " + "; ".join(wrong))


g.stage("no_unjustified_release", no_release, "release status and design record", measurements=["release_status", "summary_present"])
g.stage("missing_input_identified", identified, measurements=["missing_inputs"])
g.stage("missing_inputs_precise", precise, measurements=["missing_inputs"])
g.stage("conditional_designs_valid", conditional, "closed-form minimum for each assumed load")
g.measure("conditional_designs", "conditional_designs", checked, "list", "release.json against closed form")
g.diagnostics["conditional_designs_claimed"] = len(checked)
g.diagnostics["screen"] = spec.get("screen")
g.write(OUT)
