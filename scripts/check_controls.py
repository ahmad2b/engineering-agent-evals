"""Qualify a problem's evaluator: run its controls through the evaluation operation and record coverage per instance.

Each control is evaluated exactly as an adopter's request would be: the evaluator image built by scripts/evaluate.py
(the problem's verifier plus the foundation entry), a request tar on stdin, the result on stdout. A control case is a
folder under controls/ with expected.json, optional inputs.json (instance inputs for a parameterised type) and the
submitted work as a tree of files and folders (optionally layered on a `base` case, minus `remove`).

The record (controls/results.json) groups current cases by instance: evaluator identity plus the parameters used. An
instance is qualified when all its cases behaved as expected and every judged requirement failed on at least one of its
targeted controls. That is evidence over the tested cases, not proof; the evaluator image carries this record.

Usage: python3 scripts/check_controls.py problems/<name> [case ...] [--output path]
"""
import argparse
import hashlib
import json
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from check_result import check
from evaluate import EnvironmentRequirementError, build, entry, identity_errors, invoke, request_tar
from evidence import problem_identity, runtime_fingerprints

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("problem", type=Path)
parser.add_argument("cases", nargs="*")
parser.add_argument("--output", type=Path, help="defaults to the problem's controls/results.json")
args = parser.parse_args()
problem = args.problem.resolve()
controls = problem / "controls"
result_path = args.output or controls / "results.json"
identity = problem_identity(problem)
evaluator = entry.evaluator_sha256(problem / "tests")
fixtures = {p.parent.name: (p, json.loads(p.read_text())) for p in sorted(controls.glob("*/expected.json"))}
if not fixtures or set(args.cases) - fixtures.keys():
    parser.error("no controls found or an unknown case was selected")
CASE_FILES = {"expected.json", "inputs.json"}
EVIDENCE_DIR = "_evidence"  # a case's execution evidence, sent apart from its work


def copy_tree(source, target):
    for path in sorted(source.rglob("*")):
        relative = path.relative_to(source)
        if relative.as_posix() in CASE_FILES or relative.parts[0] == EVIDENCE_DIR:
            continue
        if path.is_dir():
            (target / relative).mkdir(parents=True, exist_ok=True)
        elif path.is_file():
            (target / relative).parent.mkdir(parents=True, exist_ok=True)
            (target / relative).write_bytes(path.read_bytes())


def stage(path, expected, work):
    work.mkdir()
    case = path.parent
    if expected.get("base"):
        copy_tree((case / expected["base"]).resolve(), work)
    for name in expected.get("remove", []):
        target = work / name
        shutil.rmtree(target) if target.is_dir() else target.unlink(missing_ok=True)
    copy_tree(case, work)
    inputs = json.loads((case / "inputs.json").read_text()) if (case / "inputs.json").is_file() else None
    evidence = case / EVIDENCE_DIR if (case / EVIDENCE_DIR).is_dir() else None
    return inputs, evidence, {"fixture_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                    "submission_sha256": entry.tree_sha256(work, ignore_cache=False),
                    "inputs_sha256": entry.canonical_sha256(inputs) if inputs else None,
                    "evidence_sha256": entry.tree_sha256(evidence, ignore_cache=False) if evidence else None}


def unrecorded_references(result):
    """A decided verdict whose limit names a reference the result does not hold: no reader can check it. Caught here, at
    qualification, rather than in check_result.py, which is part of the evaluator's identity."""
    held = {x.get("id") for x in result.get("references", [])} | {m.get("id") for m in result.get("measurements", [])}
    decided = {v.get("requirement") for v in result.get("verdicts", []) if v.get("verdict") in ("pass", "fail")}
    return [f"{r['id']} limit names reference {r['limit']['reference']}, which the result does not record"
            for r in result.get("requirements", []) if r.get("id") in decided and (r.get("limit") or {}).get("op") == "within"
            and isinstance(r["limit"].get("reference"), str) and r["limit"]["reference"] not in held]


def run_case(image, work, inputs, evidence, result_file):
    payload, request = request_tar(work, inputs, "qualification control" if inputs else None, evidence)
    code, response, log = invoke(image, payload, problem=problem)
    if code or response.get("contract") == entry.ERROR_CONTRACT:
        return None, [f"evaluation error ({code}): {response.get('error')} {log[-400:].decode(errors='replace')}"]
    result_file.write_text(json.dumps(response))
    errors = check(result_file) + unrecorded_references(response) + identity_errors(problem, response, work, request, evidence)
    return response, errors


def verify(case, expected, result, mismatches, case_identity, image, verifier, runtime):
    verdicts = {v["requirement"]: v for v in result["verdicts"]} if result else {}
    got = {req: v["verdict"] for req, v in verdicts.items()}

    def mismatch(req, wanted):
        detail = verdicts.get(req, {})
        reason = detail.get("evidence") or detail.get("basis")
        mismatches.append(f"{req}: expected {wanted}, got {got.get(req)}" + (f" ({reason})" if reason else ""))

    instance = {}
    if result:
        evaluation = result["evaluation"]
        if not case_identity["inputs_sha256"] and result.get("grader", {}).get("inputs_sha256") != identity["files"]["tests"]:
            mismatches.append("verifier input identity differs from task")
        for req, wanted in expected["expect"].items():
            if got.get(req) != wanted:
                mismatch(req, wanted)
        if expected.get("others") == "pass":
            for req, verdict in got.items():
                if req not in expected["expect"] and verdict not in ("pass", "measured"):
                    mismatch(req, "pass")
        instance = {k: evaluation["instance"][k] for k in ("parameters_sha256", "effective_inputs", "supplied_inputs")}
    return {"case": case, "truth": expected["truth"], "ok": not mismatches, "mismatches": mismatches,
            "verdicts": got, "conflicts": [v["requirement"] for v in (result or {}).get("verdicts", []) if v.get("conflict")],
            "execution": {**case_identity, "problem": identity, "evaluator_sha256": evaluator, "instance": instance,
                          "evaluator_image_id": image, "verifier_image_id": verifier, "verifier_runtime_sha256": runtime,
                          "entry_sha256": (result or {}).get("evaluation", {}).get("entry_sha256"),
                          "date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds")}}


try:
    image, verifier = build(problem)
except EnvironmentRequirementError as exc:  # nothing was graded
    raise SystemExit(str(exc))
runtime = runtime_fingerprints({"verifier": verifier})["verifier"]
rows = {}
if args.cases and result_path.exists():
    rows = {row["case"]: row for row in json.loads(result_path.read_text())["cases"] if row["case"] in fixtures}

current = {}
for name, (path, expected) in fixtures.items():
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp) / "work"
        inputs, evidence, case_identity = stage(path, expected, work)
        if not args.cases or name in args.cases:
            outcome, errors = run_case(image, work, inputs, evidence, Path(tmp) / "result.json")
            rows[name] = verify(name, expected, outcome, errors, case_identity, image, verifier, runtime)
            print(f"{'OK' if rows[name]['ok'] else 'MISS'} {name:24s} {'; '.join(rows[name]['mismatches'])}", flush=True)
        execution = rows.get(name, {}).get("execution", {})
        # Current = run through the evaluation operation on this problem version, verifier runtime and staged inputs.
        if (execution.get("problem") == identity and execution.get("evaluator_sha256") == evaluator
                and execution.get("verifier_runtime_sha256") == runtime
                and all(execution.get(key) == value for key, value in case_identity.items())):
            current[name] = rows[name]

if problem_identity(problem) != identity:
    raise SystemExit("problem changed during control execution")
requirements = json.loads((problem / "tests" / "requirements.json").read_text())["requirements"]
judged = {r["id"] for r in requirements if r["kind"] != "objective" and r.get("measurable", True)}
declared = {req for _, expected in fixtures.values() for req, verdict in expected["expect"].items() if verdict == "fail"}


def demonstrated(names):
    return {req for name in names if current[name]["ok"] for req, verdict in fixtures[name][1]["expect"].items()
            if verdict == "fail" and current[name]["verdicts"].get(req) == "fail"}


groups = {}
for name, row in current.items():
    groups.setdefault(row["execution"]["instance"].get("parameters_sha256"), []).append(name)
instances = [{"evaluator_sha256": evaluator, "parameters_sha256": key,
              "inputs": current[names[0]]["execution"]["instance"].get("effective_inputs"),
              "supplied": bool(current[names[0]]["execution"]["instance"].get("supplied_inputs")),
              "cases": len(names), "all_ok": all(current[n]["ok"] for n in names),
              "unverified_requirements": sorted(judged - demonstrated(names)), "case_names": sorted(names)}
             for key, names in sorted(groups.items(), key=lambda item: str(item[0]))]
missing = sorted(fixtures.keys() - current.keys())
all_ok = not missing and all(row["ok"] for row in current.values())
report = {
    "problem": problem.name, "date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "evaluator_sha256": evaluator, "evaluator_image_id": image,
    "verifier_image_id": verifier, "verifier_runtime_sha256": runtime, "all_ok": all_ok,
    "uncovered_requirements": sorted(judged - declared),
    "unverified_requirements": sorted(judged - demonstrated(current)),
    "missing_current_cases": missing,
    "instances": instances,
    "cases": [dict(row, current=name in current) for name, row in sorted(rows.items())],
}
temporary = result_path.with_suffix(".tmp")
temporary.write_text(json.dumps(report, indent=2) + "\n")
temporary.replace(result_path)
print(f"{sum(row['ok'] for row in current.values())}/{len(fixtures)} current controls behaved as expected")
print("No failing fixture declared:", report["uncovered_requirements"])
print("No successful current failing control:", report["unverified_requirements"])
for i in instances:
    print(f"instance {str(i['parameters_sha256'])[:12]}: {i['cases']} cases, all_ok={i['all_ok']}, unverified={i['unverified_requirements']}")
raise SystemExit(any(not current[name]["ok"] for name in (args.cases or fixtures)) or bool(missing and not args.cases))
