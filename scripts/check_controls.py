"""Run a problem's controls in its own verifier and record declared and demonstrated coverage."""
import argparse
import hashlib
import json
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from check_result import check
from evidence import problem_identity, runtime_fingerprints, tree_sha256

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("problem", type=Path)
parser.add_argument("cases", nargs="*")
parser.add_argument("--output", type=Path, help="defaults to the problem's controls/results.json")
args = parser.parse_args()
problem = args.problem.resolve()
controls = problem / "controls"
result_path = args.output or controls / "results.json"
identity = problem_identity(problem)
fixtures = {p.parent.name: (p, json.loads(p.read_text())) for p in sorted(controls.glob("*/expected.json"))}
if not fixtures or set(args.cases) - fixtures.keys():
    parser.error("no controls found or an unknown case was selected")


def stage(path, expected, desktop):
    desktop.mkdir()
    staged = {}
    if expected.get("base"):
        staged.update({f.name: f for f in (path.parent / expected["base"]).resolve().iterdir() if f.is_file()})
    for name in expected.get("remove", []):
        staged.pop(name, None)
    staged.update({f.name: f for f in path.parent.iterdir() if f != path and f.is_file()})
    for name, file in staged.items():
        (desktop / name).write_bytes(file.read_bytes())
    return {"fixture_sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "submission_sha256": tree_sha256(desktop)}


def build_verifier():
    return subprocess.check_output(["docker", "build", "-q", str(problem / "tests")], text=True).strip()


def evaluate(image, desktop, result_file):
    container = subprocess.run(["docker", "create", "--network", "none", image, "bash", "/tests/test.sh"],
                               check=True, capture_output=True, text=True).stdout.strip()
    try:
        subprocess.run(["docker", "cp", f"{desktop}/.", f"{container}:/home/user/Desktop"], check=True, capture_output=True)
        run = subprocess.run(["docker", "start", "-a", container], capture_output=True, text=True, timeout=1800)
        if run.returncode:
            return None, [f"verifier exit {run.returncode}: {run.stderr[-600:]}"]
        cp = subprocess.run(["docker", "cp", f"{container}:/logs/verifier/result.json", str(result_file)], capture_output=True)
        if cp.returncode:
            return None, ["no result.json"]
        return json.loads(result_file.read_text()), check(result_file)
    except (subprocess.SubprocessError, ValueError) as exc:
        return None, [str(exc)]
    finally:
        subprocess.run(["docker", "rm", "-f", "-v", container], check=True, capture_output=True)


def verify(case, expected, result, mismatches, input_identity, image, runtime):
    verdicts = {v["requirement"]: v for v in result["verdicts"]} if result else {}
    got = {req: v["verdict"] for req, v in verdicts.items()}

    def mismatch(req, wanted):
        detail = verdicts.get(req, {})
        reason = detail.get("evidence") or detail.get("basis")
        mismatches.append(f"{req}: expected {wanted}, got {got.get(req)}" + (f" ({reason})" if reason else ""))

    if result:
        if result.get("grader", {}).get("inputs_sha256") != identity["files"]["tests"]:
            mismatches.append("verifier input identity differs from task")
        if result.get("submission_sha256") != input_identity["submission_sha256"]:
            mismatches.append("verifier submission identity differs from staged files")
        for req, wanted in expected["expect"].items():
            if got.get(req) != wanted:
                mismatch(req, wanted)
        if expected.get("others") == "pass":
            for req, verdict in got.items():
                if req not in expected["expect"] and verdict not in ("pass", "measured"):
                    mismatch(req, "pass")
    return {"case": case, "truth": expected["truth"], "ok": not mismatches, "mismatches": mismatches,
            "verdicts": got, "conflicts": [v["requirement"] for v in (result or {}).get("verdicts", []) if v.get("conflict")],
            "execution": {**input_identity, "problem": identity, "verifier_image_id": image,
                          "verifier_runtime_sha256": runtime,
                          "date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds")}}


image = build_verifier()
runtime = runtime_fingerprints({"verifier": image})["verifier"]
rows = {}
if args.cases and result_path.exists():
    previous = json.loads(result_path.read_text())
    runtimes = {image: runtime}
    for row in previous["cases"]:
        if row["case"] in fixtures:
            rows[row["case"]] = row
            execution = row.get("execution", {})
            previous_image = execution.get("verifier_image_id")
            if execution.get("problem") == identity and previous_image and not execution.get("verifier_runtime_sha256"):
                if previous_image not in runtimes:
                    try:
                        runtimes[previous_image] = runtime_fingerprints({"verifier": previous_image})["verifier"]
                    except subprocess.CalledProcessError:
                        runtimes[previous_image] = None
                execution["verifier_runtime_sha256"] = runtimes[previous_image]

current = {}
for name, (path, expected) in fixtures.items():
    with tempfile.TemporaryDirectory() as tmp:
        desktop = Path(tmp) / "Desktop"
        inputs = stage(path, expected, desktop)
        selected = not args.cases or name in args.cases
        if selected:
            outcome, errors = evaluate(image, desktop, Path(tmp) / "result.json")
            rows[name] = verify(name, expected, outcome, errors, inputs, image, runtime)
            print(f"{'OK' if rows[name]['ok'] else 'MISS'} {name:24s} {'; '.join(rows[name]['mismatches'])}", flush=True)
        row = rows.get(name, {})
        execution = row.get("execution", {})
        if (execution.get("problem") == identity and execution.get("verifier_runtime_sha256") == runtime
                and all(execution.get(key) == value for key, value in inputs.items())):
            current[name] = row

if problem_identity(problem) != identity:
    raise SystemExit("problem changed during control execution")
requirements = json.loads((problem / "tests" / "requirements.json").read_text())["requirements"]
judged = {r["id"] for r in requirements if r["kind"] != "objective" and r.get("measurable", True)}
declared = {req for _, expected in fixtures.values() for req, verdict in expected["expect"].items() if verdict == "fail"}
demonstrated = {req for name, row in current.items() if row["ok"]
                for req, verdict in fixtures[name][1]["expect"].items()
                if verdict == "fail" and row["verdicts"].get(req) == "fail"}
missing = sorted(fixtures.keys() - current.keys())
all_ok = not missing and all(row["ok"] for row in current.values())
report = {
    "problem": problem.name, "date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "verifier_image_id": image, "verifier_runtime_sha256": runtime, "all_ok": all_ok,
    "uncovered_requirements": sorted(judged - declared),
    "unverified_requirements": sorted(judged - demonstrated),
    "missing_current_cases": missing,
    "cases": [dict(row, current=name in current) for name, row in sorted(rows.items())],
}
temporary = result_path.with_suffix(".tmp")
temporary.write_text(json.dumps(report, indent=2) + "\n")
temporary.replace(result_path)
print(f"{sum(row['ok'] for row in current.values())}/{len(fixtures)} current controls behaved as expected")
print("No failing fixture declared:", report["uncovered_requirements"])
print("No successful current failing control:", report["unverified_requirements"])
raise SystemExit(any(not current[name]["ok"] for name in (args.cases or fixtures)))
