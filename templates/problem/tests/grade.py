"""Grade the claimed thickness using trusted geometry and material data."""
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

from evalkit import Grader

tests = Path(__file__).parent
work, out = map(Path, sys.argv[1:])
grader = Grader(tests)
parameters = json.loads((tests / "parameters.json").read_text())

try:
    with (work / "dimensions.txt").open("rb") as file:
        text = file.read(257)
except FileNotFoundError:
    text = b""

match = re.fullmatch(rb"[ \t]*([0-9]{1,6})[ \t]*(?:\r?\n)?", text) if len(text) <= 256 else None
if match is None or int(match[1]) == 0:
    grader.verdict("dimensions_format", "fail", "expected one positive thickness in the stated format")
    grader.verdict("mass_limit", "unmeasured", "no usable submitted thickness")
else:
    grader.verdict("dimensions_format", "pass", "parsed one positive thickness")
    volume_mm3 = parameters["length_mm"] * parameters["width_mm"] * int(match[1])
    mass = Decimal(volume_mm3 * parameters["density_kg_m3"]) / 1_000_000
    grader.measure("calculated_mass", "mass", float(mass), "g", "rectangular volume × nominal density")
    limit = grader.limit("mass_limit")
    grader.reference("mass_budget", "mass", limit["value"], "g", "rule", "stated mass budget")
    passed = Grader.compare(mass, limit)
    grader.verdict("mass_limit", "pass" if passed else "fail", "calculated mass against the stated limit",
                   measurements=["calculated_mass"], references=["mass_budget"])

grader.write(out)
