"""Grade a verified cantilever sizing task with its trusted parameters."""
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

from evalkit import Fail, Grader, Unmeasured
from sizing_model import read_model, require, same
from release import read_release

DELIV, OUT = map(Path, sys.argv[1:3])
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
spec = json.loads((HERE / "parameters.json").read_text())
truth = spec["ground_truth"]
deck = DELIV / "beam.inp"
summary = DELIV / "summary.txt"


def physics(height):
    length, width, modulus, poisson, force = (spec[k] for k in (
        "length_mm", "section_width_mm", "youngs_modulus_mpa", "poisson_ratio", "tip_load_n"))
    inertia = width * height**3 / 12
    shear_modulus = modulus / (2 * (1 + poisson))
    shear_factor = 10 * (1 + poisson) / (12 + 11 * poisson)
    return (force * length**3 / (3 * modulus * inertia) + force * length / (shear_factor * shear_modulus * width * height),
            force * length * height / (2 * inertia))


def check_limit(rid, measured, reference=None):
    limit = g.limit(rid)
    require(g.compare(measured, limit, reference), f"{measured:.6g} outside {limit}")


def read_summary():
    try:
        lines = summary.read_text().strip().splitlines()
        [line] = lines
        h, uy, stress = map(float, line.split(","))
        if all(math.isfinite(v) for v in (h, uy, stress)) and h > 0 and uy < 0 and stress > 0:
            return h, uy, stress
    except (OSError, ValueError):
        pass
    return None


def solve(tip, source):
    with tempfile.TemporaryDirectory() as directory:
        work = Path(directory)
        (work / "beam.inp").write_text(source)
        try:
            run = subprocess.run(["ccx", "beam"], cwd=work, capture_output=True, text=True, timeout=120)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise Unmeasured(f"CalculiX unavailable or timed out: {exc}") from exc
        require(run.returncode == 0, f"CalculiX could not solve the verified deck (exit {run.returncode})")
        output = work / "beam.dat"
        if output.is_file():
            for line in output.read_text().splitlines():
                fields = line.split()
                if len(fields) == 4 and fields[0] == str(tip):
                    value = float(fields[2])
                    if math.isfinite(value):
                        return value
        raise Unmeasured("CalculiX produced no readable tip displacement")


def read_deck():
    if not deck.is_file():
        raise Unmeasured("beam.inp is missing")
    if deck.stat().st_size > 2_000_000:
        raise Fail("beam.inp exceeds the stated size limit")
    try:
        return read_model(deck.read_text(), spec)
    except (ValueError, KeyError) as exc:
        raise Fail(f"malformed model: {exc}") from exc


files_ok = all(p.is_file() and p.stat().st_size for p in (deck, summary))
rep = read_summary()
model = None
tip_uy = None


def validate_deck():
    global model
    model = read_deck()


g.stage("deliverables", lambda: require(files_ok, "beam.inp or summary.txt missing or empty"))
g.stage("summary_format", lambda: require(rep, "expected three finite numbers with signs h > 0, UY < 0 and stress > 0"))
g.stage("deck_conforms", validate_deck, "verified model inputs", measurements=["deck_height"] if deck.is_file() else [])
height = model[0] if model else None


def check_grid():
    low, high = spec["height_bounds_mm"]
    resolution = spec["height_resolution_mm"]
    require(low <= height <= high, f"deck height {height:g} mm is outside the stated bounds")
    fraction = height / resolution
    require(same(fraction, round(fraction)), f"deck height {height:g} mm is off the {resolution:g} mm grid")


grid = g.stage("height_grid", check_grid, measurements=["deck_height"])
deflection, stress = physics(height) if grid == "pass" else (None, None)


def agreement():
    global tip_uy
    _, tip, source = model
    tip_uy = solve(tip, source)
    check_limit("numerical_agreement", tip_uy, -deflection)


g.stage("numerical_agreement", agreement, "CalculiX vs Timoshenko",
        measurements=["deck_tip_uy"], references=["analytical_tip_uy"])
minimum = truth["minimum_height_mm"]
excess = (height - minimum) / minimum if model else None
g.measure("deck_height", "section_height", height, "mm", "verified beam.inp")
g.measure("deck_tip_uy", "tip_deflection", tip_uy, "mm", "CalculiX re-solve")
g.measure("tip_magnitude", "tip_deflection_magnitude", abs(tip_uy) if tip_uy is not None else None, "mm", "CalculiX re-solve")
g.measure("model_stress", "root_bending_stress", stress, "MPa", "M*c/I from verified model inputs")
g.measure("height_excess", "height_excess_ratio", excess, "ratio", "verified deck height vs minimum")
g.measure("reported_height", "section_height", rep[0] if rep else None, "mm", "summary.txt")
g.measure("reported_tip_uy", "tip_deflection", rep[1] if rep else None, "mm", "summary.txt")
g.measure("reported_stress", "root_bending_stress", rep[2] if rep else None, "MPa", "summary.txt")
g.reference("minimum_height", "section_height", minimum, "mm", "analytical",
            f"discrete closed-form minimum, {truth['governing_constraint']}-governed; oracle deflection {truth['oracle_tip_deflection_mm']:.5f} mm")
if model:
    g.reference("deck_height", "section_height", height, "mm", "tool-reproduction", "verified beam.inp")
if grid == "pass":
    g.reference("analytical_tip_uy", "tip_deflection", -deflection, "mm", "analytical", "Timoshenko from verified model")
    g.reference("analytical_stress", "root_bending_stress", stress, "MPa", "analytical", "M*c/I from verified model")
if tip_uy is not None:
    g.reference("solved_tip_uy", "tip_deflection", tip_uy, "mm", "tool-reproduction", "CalculiX re-solve")


g.stage("deflection_limit", lambda: check_limit("deflection_limit", abs(tip_uy)), measurements=["tip_magnitude"])
g.stage("stress_limit", lambda: check_limit("stress_limit", stress), measurements=["model_stress"])
g.stage("near_minimal", lambda: check_limit("near_minimal", excess), measurements=["height_excess"], references=["minimum_height"])
g.stage("height_report", lambda: check_limit("height_report", rep[0], height),
        measurements=["reported_height", "deck_height"], references=["deck_height"])
g.stage("deflection_report", lambda: check_limit("deflection_report", rep[1], tip_uy),
        measurements=["reported_tip_uy", "deck_tip_uy"], references=["solved_tip_uy"])
g.stage("stress_report", lambda: check_limit("stress_report", rep[2], stress),
        measurements=["reported_stress", "model_stress"], references=["analytical_stress"])
g.diagnostics["governing_constraint"] = truth["governing_constraint"]
release = None


def check_release():
    global release
    release = read_release(DELIV / "release.json")


def released():
    require(release["status"] == "released", "status is unresolved although every input is given")
    require(not release["missing_inputs"], "inputs reported missing although every input is given")


g.stage("release_format", check_release)
g.stage("release_status", released, measurements=["release_status"])
g.measure("release_status", "release_status", release["status"] if release else None, "label", "release.json")
g.write(OUT)
