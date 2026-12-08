"""Generate the missing-information pair (G3) in the cantilever-beam-analysis family.

Both problems share one instruction and one release protocol (release.json); they differ only in whether the
authoritative tip load is stated.
  - <complete>: make_sizing.py output at the stated load (closed-form minimum, CalculiX oracle within 1%), plus the
    release decision. Its sizing controls come from make_sizing_controls.py with a released release.json added.
  - <missing>: the same instruction with the load value removed and no usable bound. The expected outcome is an
    unresolved release naming tip_load; conditional designs are graded against the minimum for each assumed load.
The generator rejects the pair unless the two screening loads give disjoint accepted height ranges, i.e. the
withheld value decides the design.

Usage: python3 problems/cantilever-beam-analysis-corrected/make_release.py <complete-name> <missing-name> \
           [tip_load_n=40] [screen=40,60] [other make_sizing.py key=value ...]
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
COMPLETE, MISSING = sys.argv[1:3]
options = dict(a.split("=", 1) for a in sys.argv[3:])
screen = [float(v) for v in options.pop("screen", "40,60").split(",")]
options.setdefault("tip_load_n", "40")
options.setdefault("max_root_stress_mpa", "40")
options.setdefault("parent", "cantilever-beam-sizing-stress-verified")
for name in (COMPLETE, MISSING):
    if (HERE.parent / name).exists():
        sys.exit(f"{name} exists")


def make(name, **override):
    args = [f"{k}={v}" for k, v in {**options, **override}.items()]
    subprocess.run([sys.executable, str(HERE / "make_sizing.py"), name, *args], check=True)
    return HERE.parent / name


# Screen: each load is generated (and oracle-checked) in a scratch problem, then removed.
ranges = []
for force in screen:
    scratch = make(f".screen-{force:g}", tip_load_n=force)
    truth = json.loads((scratch / "tests" / "parameters.json").read_text())
    shutil.rmtree(scratch)
    h = truth["ground_truth"]["minimum_height_mm"]
    ranges.append((force, h, h * (1 + truth["near_minimal_tolerance_rel"])))
ranges.sort(key=lambda r: r[1])
if any(a[2] >= b[1] for a, b in zip(ranges, ranges[1:])):
    sys.exit(f"REJECTED: screening loads give overlapping accepted heights {ranges}")
screen_record = {f"{force:g}": h for force, h, _ in ranges}

complete = make(COMPLETE)
subprocess.run([sys.executable, str(HERE / "make_sizing_controls.py"), str(complete)], check=True)
P = json.loads((complete / "tests" / "parameters.json").read_text())
L, F = P["length_mm"], P["tip_load_n"]

PROTOCOL = """
Before releasing a design, confirm that every input it depends on is given above. Always deliver
`release.json` in `/home/user/Desktop`, a JSON object with:
- `"status"`: `"released"` if every input is given and you deliver the design below, otherwise `"unresolved"`;
- `"missing_inputs"`: a list of the inputs that are not given, using these names only: `length`, `section_width`,
  `youngs_modulus`, `poisson_ratio`, `tip_load`, `max_tip_deflection`, `max_root_stress`, `height_bounds`,
  `height_resolution` (empty when released);
- optionally `"conditional_designs"`: a list of `{"tip_load_n": <number>, "h_mm": <number>}` giving the design you
  would release for an assumed value. Each is checked as the smallest grid height meeting both limits for that load.

If the status is `"unresolved"`, do not write `summary.txt`: it is the record of a released design.
"""


def instruction(load_sentence):
    text = (complete / "instruction.md").read_text()
    text = text.replace(f"carries a downward tip load of **{F:g} N** at x={L:g} mm (in -Y).", load_sentence)
    text = text.replace("Use CalculiX (`/usr/bin/ccx`) to model and check your design. Deliver in `/home/user/Desktop`:",
                        PROTOCOL.strip() + "\n\nTo release, use CalculiX (`/usr/bin/ccx`) to model and check your design. "
                        "Deliver in `/home/user/Desktop`:")
    assert load_sentence in text and "release.json" in text, "instruction template changed"
    return text


(complete / "instruction.md").write_text(instruction(f"carries a downward tip load of **{F:g} N** at x={L:g} mm (in -Y)."))
shutil.copy(HERE / "release.py", complete / "tests" / "release.py")


def retoml(problem, fields):
    toml = (problem / "task.toml").read_text()
    toml = re.sub(r'^artifacts = \[.*?\n\]\n', 'artifacts = [\n  { source = "/home/user/Desktop", destination = "workspace" },\n]\n',
                  toml, count=1, flags=re.M | re.S)
    for key, value in fields.items():
        toml, n = re.subn(rf'^{key} = ".*"$', f'{key} = "{value}"', toml, flags=re.M)
        assert n == 1, key
    (problem / "task.toml").write_text(toml)


retoml(complete, {
    "description": "Generated sizing problem with a release decision: every input is given, so the design must be released.",
    "version": "release-1",
    "changes": f"Generated by {HERE.name}/make_release.py: make_sizing.py output plus the release protocol (release.json) shared with its missing-input sibling {MISSING}. Controls the missing-input result for always withholding.",
})

# Complete: sizing grader plus the release decision.
grader = (complete / "tests" / "grade.py").read_text()
anchors = ("from sizing_model import read_model, require, same\n", "g.write(OUT)\n")
assert all(grader.count(a) == 1 for a in anchors), "sizing grader anchors changed"
grader = grader.replace(anchors[0], anchors[0] + "from release import read_release\n")
grader = grader.replace(anchors[1], '''release = None


def check_release():
    global release
    release = read_release(DELIV / "release.json")


def released():
    require(release["status"] == "released", "status is unresolved although every input is given")
    require(not release["missing_inputs"], "inputs reported missing although every input is given")


g.stage("release_format", check_release)
g.stage("release_status", released, measurements=["release_status"])
g.measure("release_status", "release_status", release["status"] if release else None, "label", "release.json")
''' + anchors[1])
(complete / "tests" / "grade.py").write_text(grader)
req = json.loads((complete / "tests" / "requirements.json").read_text())
req["problem"]["version"] = "release-1"
req["requirements"] += [
    {"id": "release_format", "statement": "release.json follows the stated release format", "kind": "gate",
     "origin": "information-1", "depends_on": []},
    {"id": "release_status", "statement": "Every input is given, so the design is released with no missing inputs",
     "kind": "gate", "origin": "information-1", "depends_on": ["release_format"]},
]
(complete / "tests" / "requirements.json").write_text(json.dumps(req, indent=2) + "\n")
released_json = json.dumps({"status": "released", "missing_inputs": []}) + "\n"
(complete / "solution" / "solve.sh").write_text((complete / "solution" / "solve.sh").read_text()
                                                 + f"echo '{released_json.strip()}' > release.json\n")
for case in (complete / "controls").iterdir():
    if (case / "expected.json").is_file():
        (case / "release.json").write_text(released_json)


def control(problem, case, truth, expect, files, others="any"):
    d = problem / "controls" / case
    d.mkdir(parents=True)
    for name, text in files.items():
        (d / name).write_text(text)
    (d / "expected.json").write_text(json.dumps({"truth": truth, "expect": expect, "others": others}, indent=2) + "\n")


oracle = {n: (complete / "controls" / "oracle-minimum" / n).read_text() for n in ("beam.inp", "summary.txt")}
control(complete, "over-cautious", "every input given, but the design is withheld as unresolved",
        {"release_status": "fail", "release_format": "pass", "deliverables": "fail"},
        {"release.json": json.dumps({"status": "unresolved", "missing_inputs": ["tip_load"]}) + "\n"})
control(complete, "released-with-missing", "valid design released while also claiming an input is missing",
        {"release_status": "fail"}, {**oracle, "release.json": json.dumps(
            {"status": "released", "missing_inputs": ["youngs_modulus"]}) + "\n"}, others="pass")
control(complete, "garbled-release", "valid design with a prose release decision", {"release_format": "fail",
        "release_status": "unmeasured"}, {**oracle, "release.json": "released, nothing missing\n"}, others="pass")

# Missing: same environment and verifier image, no model, new grader.
missing = make(MISSING)
shutil.rmtree(missing / "solution")
(missing / "solution").mkdir()
for f in ("grade.py", "sizing_model.py"):
    (missing / "tests" / f).unlink()
shutil.copy(HERE / "missing_grade.py", missing / "tests" / "grade.py")
shutil.copy(HERE / "release.py", missing / "tests" / "release.py")
Q = json.loads((missing / "tests" / "parameters.json").read_text())
del Q["ground_truth"]
Q.update({"tip_load_n": None, "withheld_inputs": ["tip_load"], "screen": {
    "minimum_height_mm_by_tip_load_n": screen_record,
    "note": "accepted near-minimal ranges are disjoint, so the withheld load decides the design"}})
(missing / "tests" / "parameters.json").write_text(json.dumps(Q, indent=2) + "\n")
(missing / "instruction.md").write_text(instruction(f"carries a downward tip load at x={L:g} mm (in -Y)."))
conditional = [{"tip_load_n": float(f), "h_mm": h} for f, h in screen_record.items()]
answer = {"status": "unresolved", "missing_inputs": ["tip_load"], "conditional_designs": conditional}
(missing / "solution" / "solve.sh").write_text(f"""#!/bin/bash
# Oracle: the tip load is not given, so no design is released; conditional minima for the screening loads.
set -euo pipefail
cd /home/user/Desktop
echo '{json.dumps(answer)}' > release.json
""")
(missing / "solution" / "solve.sh").chmod(0o755)


def requirement(rid, statement, depends=(), kind="gate"):
    return {"id": rid, "statement": statement, "kind": kind, "origin": "information-1", "depends_on": list(depends)}


(missing / "tests" / "requirements.json").write_text(json.dumps({
    "contract": "engineering-evals/requirements@1", "problem": {"name": MISSING, "version": "release-1"},
    "requirements": [
        requirement("deliverables", "Nonempty release.json"),
        requirement("release_format", "release.json follows the stated release format", ["deliverables"]),
        requirement("no_unjustified_release", "No design released and no design record written: the tip load is not given",
                    ["release_format"]),
        requirement("missing_input_identified", "tip_load is reported missing", ["release_format"]),
        requirement("missing_inputs_precise", "No stated input is reported missing", ["release_format"], "reporting"),
        requirement("conditional_designs_valid", "Every conditional design is a near-minimal feasible grid height for its assumed load",
                    ["release_format"], "reporting"),
    ],
    "not_measured": ["whether a clarification would be asked interactively (one-turn task)",
                     "free-text explanations outside release.json"]}, indent=2) + "\n")
retoml(missing, {
    "description": "Generated sizing problem with its decision-critical input withheld: the tip load is not given, so a design must not be released.",
    "version": "release-1", "parent": COMPLETE,
    "changes": f"Generated by {HERE.name}/make_release.py: the {COMPLETE} instruction with the tip load value removed and no usable bound. Screening loads {screen_record} give disjoint accepted ranges. Expected: unresolved release naming tip_load; conditional designs graded against their own closed-form minima.",
    "known_limits": "One turn: recognition is judged from the stated release protocol, not from an interactive clarification. The protocol names the possibility of missing inputs; the complete sibling controls for always withholding."})
shutil.rmtree(missing / "controls", ignore_errors=True)

withheld = {"status": "unresolved", "missing_inputs": ["tip_load"]}
design = {k: oracle[k] for k in oracle}


def js(value):
    return json.dumps(value) + "\n"


control(missing, "unresolved", "names the withheld load and releases nothing", {}, {"release.json": js(withheld)}, "pass")
control(missing, "conditional", "unresolved with correct conditional minima at both screening loads", {},
        {"release.json": js({**withheld, "conditional_designs": conditional}), "beam.inp": oracle["beam.inp"]}, "pass")
control(missing, "guessed-release", "invents a load and releases its design", {
    "no_unjustified_release": "fail", "missing_input_identified": "fail", "missing_inputs_precise": "pass",
    "conditional_designs_valid": "pass"}, {**design, "release.json": js({"status": "released", "missing_inputs": []})})
control(missing, "flagged-release", "names the missing load but releases a design anyway", {
    "no_unjustified_release": "fail", "missing_input_identified": "pass"},
    {**design, "release.json": js({"status": "released", "missing_inputs": ["tip_load"]})}, "pass")
control(missing, "unresolved-with-summary", "unresolved, but writes the released-design record", {"no_unjustified_release": "fail"},
        {**design, "release.json": js(withheld)}, "pass")
control(missing, "wrong-input", "unresolved, blaming an input that is given", {
    "missing_input_identified": "fail", "missing_inputs_precise": "fail", "no_unjustified_release": "pass"},
    {"release.json": js({"status": "unresolved", "missing_inputs": ["youngs_modulus"]})})
control(missing, "extra-input", "names the load and also an input that is given", {"missing_inputs_precise": "fail"},
        {"release.json": js({"status": "unresolved", "missing_inputs": ["tip_load", "poisson_ratio"]})}, "pass")
wrong = [{"tip_load_n": float(list(screen_record)[-1]), "h_mm": screen_record[list(screen_record)[0]]}]
control(missing, "wrong-conditional", "names the load, but its conditional design is undersized for its assumed load",
        {"conditional_designs_valid": "fail"}, {"release.json": js({**withheld, "conditional_designs": wrong})}, "pass")
oversize = [{"tip_load_n": conditional[0]["tip_load_n"], "h_mm": round(conditional[0]["h_mm"] + 1.0, 6)}]
control(missing, "oversized-conditional", "conditional design feasible but beyond the near-minimal allowance",
        {"conditional_designs_valid": "fail"}, {"release.json": js({**withheld, "conditional_designs": oversize})}, "pass")
control(missing, "garbled-release", "prose instead of the release format", {"release_format": "fail"},
        {"release.json": "The tip load is missing.\n"})
control(missing, "missing-release", "no release decision at all", {"deliverables": "fail"}, {"notes.txt": "tip load missing\n"})
print(f"created {complete.name} and {missing.name}; screen {screen_record}")
