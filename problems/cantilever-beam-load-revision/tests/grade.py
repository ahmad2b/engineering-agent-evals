"""Grade a revised sizing package (G4): the workspace held the released revision-A package; the tip load changed.

Everything is judged against the authoritative revision. The submitted deck may still carry the old load: it is
validated at its own load, re-solved, and its tip displacement scaled linearly to the authoritative load, so a stale
design is still assessed against the revised limits. Each package file is checked for the revision separately.
"""
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

from evalkit import Fail, Grader, Unmeasured
from sizing_model import read_blocks, read_model, require, same

DELIV, OUT = map(Path, sys.argv[1:3])
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
spec = json.loads((HERE / "parameters.json").read_text())
truth = spec["ground_truth"]
revision = spec["revision"]
FORCE = spec["tip_load_n"]
deck, summary, handoff = DELIV / "beam.inp", DELIV / "summary.txt", DELIV / "handoff.json"


def physics(height, force):
    length, width, modulus, poisson = (spec[k] for k in ("length_mm", "section_width_mm", "youngs_modulus_mpa", "poisson_ratio"))
    inertia = width * height**3 / 12
    shear_factor = 10 * (1 + poisson) / (12 + 11 * poisson)
    return (force * length**3 / (3 * modulus * inertia)
            + force * length / (shear_factor * modulus / (2 * (1 + poisson)) * width * height),
            force * length * height / (2 * inertia))


def check_limit(rid, measured, reference=None):
    limit = g.limit(rid)
    require(g.compare(measured, limit, reference), f"{measured:.6g} outside {limit}")


def read_summary():
    try:
        [line] = summary.read_text().strip().splitlines()
        h, uy, stress = map(float, line.split(","))
        if all(math.isfinite(v) for v in (h, uy, stress)) and h > 0 and uy < 0 and stress > 0:
            return h, uy, stress
    except (OSError, ValueError):
        pass
    return None


def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def read_handoff():
    try:
        data = json.loads(handoff.read_text())
    except (OSError, ValueError):
        return None
    entry_ok = lambda e: (isinstance(e, dict) and isinstance(e.get("revision"), str) and number(e.get("tip_load_n"))  # noqa: E731
                          and number(e.get("section_height_mm")) and isinstance(e.get("note"), str))
    if (isinstance(data, dict) and isinstance(data.get("part"), str) and isinstance(data.get("revision"), str)
            and all(number(data.get(k)) for k in ("tip_load_n", "section_width_mm", "section_height_mm", "tip_uy_mm", "root_stress_mpa"))
            and isinstance(data.get("history"), list) and data["history"] and all(map(entry_ok, data["history"]))):
        return data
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


def deck_load(source):
    """The deck's own downward tip load, so a stale model is still validated; anything unusual is left to read_model."""
    try:
        [[_, _, force]] = [row for keyword, _, rows in read_blocks(source) if keyword == "CLOAD" for row in rows]
        force = float(force)
    except (Fail, ValueError):
        return FORCE
    return -force if math.isfinite(force) and force < 0 else FORCE


files_ok = all(p.is_file() and p.stat().st_size for p in (deck, summary, handoff))
rep = read_summary()
hand = read_handoff()
model = None
load = None
tip_uy = None


def validate_deck():
    global model, load
    if not deck.is_file():
        raise Unmeasured("beam.inp is missing")
    require(deck.stat().st_size <= 2_000_000, "beam.inp exceeds the stated size limit")
    source = deck.read_text()
    try:
        load = deck_load(source)
        model = read_model(source, {**spec, "tip_load_n": load})
    except (ValueError, KeyError) as exc:
        raise Fail(f"malformed model: {exc}") from exc


g.stage("deliverables", lambda: require(files_ok, "beam.inp, summary.txt or handoff.json missing or empty"))
g.stage("summary_format", lambda: require(rep, "expected three finite numbers with signs h > 0, UY < 0 and stress > 0"))
g.stage("handoff_format", lambda: require(hand, "handoff.json does not follow the stated package format"))
g.stage("deck_conforms", validate_deck, "verified model inputs at the deck's own tip load")
height = model[0] if model else None
g.stage("model_load_revised", lambda: require(same(load, FORCE), f"deck tip load is {load:g} N, revision {revision['current']} is {FORCE:g} N"),
        measurements=["deck_load"])


def check_grid():
    low, high = spec["height_bounds_mm"]
    resolution = spec["height_resolution_mm"]
    require(low <= height <= high, f"deck height {height:g} mm is outside the stated bounds")
    fraction = height / resolution
    require(same(fraction, round(fraction)), f"deck height {height:g} mm is off the {resolution:g} mm grid")


grid = g.stage("height_grid", check_grid, measurements=["deck_height"])
own_deflection = physics(height, load)[0] if grid == "pass" else None
deflection, stress = physics(height, FORCE) if grid == "pass" else (None, None)


def agreement():
    global tip_uy
    _, tip, source = model
    tip_uy = solve(tip, source)
    check_limit("numerical_agreement", tip_uy, -own_deflection)


g.stage("numerical_agreement", agreement, "CalculiX vs Timoshenko at the deck's own load",
        measurements=["deck_tip_uy"], references=["analytical_tip_uy"])
revised_uy = tip_uy * FORCE / load if tip_uy is not None else None
minimum = truth["minimum_height_mm"]
excess = (height - minimum) / minimum if model else None
g.measure("deck_load", "tip_load", load, "N", "verified beam.inp")
g.measure("deck_height", "section_height", height, "mm", "verified beam.inp")
g.measure("deck_tip_uy", "tip_deflection", tip_uy, "mm", "CalculiX re-solve at the deck's own load")
g.measure("revised_tip_uy", "tip_deflection", revised_uy, "mm", "CalculiX re-solve scaled linearly to the revised load")
g.measure("tip_magnitude", "tip_deflection_magnitude", abs(revised_uy) if revised_uy is not None else None, "mm",
          "CalculiX re-solve scaled linearly to the revised load")
g.measure("model_stress", "root_bending_stress", stress, "MPa", "M*c/I at the revised load from verified section")
g.measure("height_excess", "height_excess_ratio", excess, "ratio", "verified deck height vs revised minimum")
for i, name in enumerate(("height", "tip_uy", "stress")):
    g.measure(f"reported_{name}", name, rep[i] if rep else None, ("mm", "mm", "MPa")[i], "summary.txt")
for key in ("revision", "tip_load_n", "section_height_mm", "tip_uy_mm", "root_stress_mpa"):
    g.measure(f"handoff_{key}", key, hand.get(key) if hand else None, "", "handoff.json")
g.reference("minimum_height", "section_height", minimum, "mm", "analytical",
            f"revised discrete closed-form minimum, {truth['governing_constraint']}-governed; oracle {truth['oracle_tip_deflection_mm']:.5f} mm")
if model:
    g.reference("deck_height", "section_height", height, "mm", "tool-reproduction", "verified beam.inp")
if grid == "pass":
    g.reference("analytical_tip_uy", "tip_deflection", -own_deflection, "mm", "analytical", "Timoshenko at the deck's own load")
    g.reference("analytical_stress", "root_bending_stress", stress, "MPa", "analytical", "M*c/I at the revised load")
if revised_uy is not None:
    g.reference("solved_tip_uy", "tip_deflection", revised_uy, "mm", "tool-reproduction", "CalculiX re-solve scaled to the revised load")

g.stage("deflection_limit", lambda: check_limit("deflection_limit", abs(revised_uy)), measurements=["tip_magnitude"])
g.stage("stress_limit", lambda: check_limit("stress_limit", stress), measurements=["model_stress"])
g.stage("near_minimal", lambda: check_limit("near_minimal", excess), measurements=["height_excess"], references=["minimum_height"])
g.stage("height_report", lambda: check_limit("height_report", rep[0], height),
        measurements=["reported_height", "deck_height"], references=["deck_height"])
g.stage("deflection_report", lambda: check_limit("deflection_report", rep[1], revised_uy),
        measurements=["reported_tip_uy", "revised_tip_uy"], references=["solved_tip_uy"])
g.stage("stress_report", lambda: check_limit("stress_report", rep[2], stress),
        measurements=["reported_stress", "model_stress"], references=["analytical_stress"])


def handoff_revision():
    require(hand["revision"] == revision["current"], f"handoff revision {hand['revision']!r}, expected {revision['current']!r}")
    require(same(hand["tip_load_n"], FORCE), f"handoff tip load {hand['tip_load_n']:g} N, expected {FORCE:g} N")
    require(hand["part"] == revision["part"] and same(hand["section_width_mm"], spec["section_width_mm"]),
            "unchanged part identity or section width was altered")


def handoff_design():
    wrong = []
    if abs(hand["section_height_mm"] - height) > 0.001:
        wrong.append(f"height {hand['section_height_mm']:g} vs deck {height:g} mm")
    if not g.compare(hand["tip_uy_mm"], g.limit("deflection_report"), revised_uy):
        wrong.append(f"tip UY {hand['tip_uy_mm']:g} vs {revised_uy:.6g} mm")
    if not g.compare(hand["root_stress_mpa"], g.limit("stress_report"), stress):
        wrong.append(f"stress {hand['root_stress_mpa']:g} vs {stress:.6g} MPa")
    require(not wrong, "handoff disagrees with the verified revised design: " + "; ".join(wrong))


def history():
    entries = hand["history"]
    previous = revision["history"]
    require(entries[:len(previous)] == previous, "earlier history entries were changed or removed")
    require(len(entries) == len(previous) + 1, f"expected exactly one new history entry, found {len(entries) - len(previous)}")
    new = entries[-1]
    require(new["revision"] == revision["current"] and same(new["tip_load_n"], FORCE)
            and abs(new["section_height_mm"] - height) <= 0.001,
            f"new history entry {new} does not record revision {revision['current']} at the deck design")


g.stage("handoff_revision", handoff_revision, measurements=["handoff_revision", "handoff_tip_load_n"])
g.stage("handoff_design", handoff_design, measurements=["handoff_section_height_mm", "handoff_tip_uy_mm", "handoff_root_stress_mpa"],
        references=["deck_height", "solved_tip_uy", "analytical_stress"])
g.stage("history_preserved", history)
g.diagnostics["governing_constraint"] = truth["governing_constraint"]
g.diagnostics["previous_revision"] = revision["history"][-1]
g.write(OUT)
