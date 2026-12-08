"""Evaluator entry (contract engineering-evals/evaluate-request@1 -> result@1 with an evaluation block).

This one file is the evaluation operation. It runs inside an evaluator image: a problem's verifier image plus this
foundation layer and the problem's qualification record. Every invocation path uses it unchanged:

    docker run --rm -i --network none <evaluator image>            < request.tar  > result.json
    docker run --rm -i --network none <evaluator image> summary    < result.json  > summary.md
    docker run --rm    --network none <evaluator image> describe                  > evaluator.json

scripts/evaluate.py (the host command line) builds the image, writes the request and imports this file's helpers,
so hashing, validation and the summary have one implementation. Python standard library only.

Request: an uncompressed tar on stdin holding
  request.json   {"contract": "engineering-evals/evaluate-request@1", "inputs": {...}?, "inputs_source": "..."?}
  work/...       the submitted work: any tree of regular files and directories (nested deliverables kept)
Exit codes: 0 a contract-valid result (whatever its verdicts); 2 invalid request or inputs; 3 the evaluator failed.
"""

import hashlib
import importlib.util
import json
import math
import os
import posixpath
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

REQUEST_CONTRACT = "engineering-evals/evaluate-request@1"
EVALUATION_CONTRACT = "engineering-evals/evaluation@1"
ERROR_CONTRACT = "engineering-evals/evaluation-error@1"
DESCRIBE_CONTRACT = "engineering-evals/evaluator@1"
INSTANCE_CONTRACT = "engineering-evals/instance@1"
FOUNDATION_VERSION = "0.1.0"
MAX_FILES = 20_000
MAX_BYTES = 4 * 1024**3
STATEMENT = ("Evidence against the stated requirements, from the instruments named, for this work only. "
             "Qualification is evidence over tested cases, not proof. This is not engineering certification "
             "or permission to release.")

HOME = Path(__file__).resolve().parent          # /opt/engineering-evals inside an evaluator image
TESTS = Path(os.environ.get("EVALUATOR_TESTS", "/tests"))
WORKSPACE = Path(os.environ.get("EVALUATOR_WORKSPACE", "/home/user/Desktop"))
EVIDENCE = Path(os.environ.get("EVALUATOR_EVIDENCE", "/evaluation/evidence"))  # execution evidence, outside the work
RESULT = Path("/logs/verifier/result.json")


class RequestError(Exception):
    """The request or its inputs are invalid; nothing was graded."""


# --- identity (shared with the host) -----------------------------------------------------------------------
def tree_sha256(root, exclude=(), ignore_cache=True):
    """Relative names and contents of every file (as evalkit.tree_sha256), optionally excluding caches and named files."""
    digest = hashlib.sha256()
    for path in sorted(Path(root).rglob("*")):
        relative = path.relative_to(root)
        cache = "__pycache__" in relative.parts or path.suffix in (".pyc", ".pyo")
        if ignore_cache and cache or relative.as_posix() in exclude:
            continue
        if path.is_file():
            digest.update(relative.as_posix().encode() + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def instance_declaration(tests):
    path = Path(tests) / "instance.json"
    if not path.is_file():
        return None
    declaration = json.loads(path.read_text())
    if declaration.get("contract") != INSTANCE_CONTRACT:
        raise ValueError(f"instance.json must declare {INSTANCE_CONTRACT}")
    return declaration


def evaluator_sha256(tests):
    """The problem type's identity: its verifier inputs without the files an instance derives."""
    declaration = instance_declaration(tests)
    return tree_sha256(tests, exclude=set(declaration["derived_files"]) if declaration else ())


def tree_record(root):
    files = [p for p in Path(root).rglob("*") if p.is_file()]
    return {"sha256": tree_sha256(root, ignore_cache=False), "files": len(files), "bytes": sum(p.stat().st_size for p in files)}


def canonical_sha256(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def entry_sha256():
    return hashlib.sha256(b"".join(p.read_bytes() for p in (HOME / "evaluate.py", HOME / "check_result.py")
                                   if p.is_file())).hexdigest()


# --- request ---------------------------------------------------------------------------------------------
def member_path(name):
    name = name[2:] if name.startswith("./") else name
    norm = posixpath.normpath(name)
    if not name or name.startswith("/") or norm == ".." or norm.startswith("../") or "\\" in name or "\0" in name:
        raise RequestError(f"unsafe path in request: {name!r}")
    return norm


def read_request(stream, staging):
    """Stream the tar into staging/work and staging/evidence, validating every member before it is written."""
    request, seen, files, total = None, set(), 0, 0
    try:
        archive = tarfile.open(fileobj=stream, mode="r|")
        for member in archive:
            path = member_path(member.name)
            if path == ".":
                continue
            if path in seen:
                raise RequestError(f"duplicate entry {path!r}")
            seen.add(path)
            if not (member.isreg() or member.isdir()):
                raise RequestError(f"{path!r} is not a regular file or directory (links and devices are refused)")
            if path == "request.json" and member.isreg():
                request = json.loads(archive.extractfile(member).read(1_000_000))
                continue
            top = path.split("/", 1)[0]
            if top not in ("work", "evidence"):
                raise RequestError(f"unexpected entry {path!r}: only request.json, work/ and evidence/ are accepted")
            target = staging / path
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            files += 1
            total += member.size
            if files > MAX_FILES or total > MAX_BYTES:
                raise RequestError(f"request exceeds the limits ({MAX_FILES} files, {MAX_BYTES} bytes)")
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as source, target.open("wb") as out:
                shutil.copyfileobj(source, out)
    except (tarfile.TarError, OSError, ValueError) as exc:
        raise RequestError(f"request is not a readable tar with a JSON request.json: {exc}") from exc
    if not isinstance(request, dict) or request.get("contract") != REQUEST_CONTRACT:
        raise RequestError(f"request.json must be an object declaring {REQUEST_CONTRACT}")
    unknown = set(request) - {"contract", "inputs", "inputs_source"}
    if unknown:
        raise RequestError(f"unknown request fields: {', '.join(sorted(unknown))}")
    if "inputs" in request and not isinstance(request["inputs"], dict):
        raise RequestError("inputs must be an object")
    if not isinstance(request.get("inputs_source", ""), str) or len(request.get("inputs_source", "")) > 500:
        raise RequestError("inputs_source must be a short string")
    return request


# --- instance --------------------------------------------------------------------------------------------
def check_inputs(declaration, supplied, base):
    """Validate supplied inputs against the declaration; return the effective inputs (base values + supplied)."""
    spec = declaration["inputs"]
    unknown = set(supplied) - set(spec)
    if unknown:
        raise RequestError(f"inputs not accepted by this problem type: {', '.join(sorted(unknown))}")
    # A caller's instance must state every essential input. Substituting the problem's own values for an omitted
    # input would grade the work against facts nobody supplied (the failure G3 tests systems for).
    missing = sorted(n for n, rule in spec.items() if supplied and rule.get("required", True) and n not in supplied)
    if missing:
        raise RequestError("instance inputs missing: " + ", ".join(missing) + ". A caller instance states every essential "
                           "input; the evaluator does not substitute the problem's own values.")
    effective = {name: base[name] for name in spec}
    for name, value in supplied.items():
        rule = spec[name]
        if rule.get("type") == "number":
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
                raise RequestError(f"{name} must be a finite number")
            if "exclusive_min" in rule and value <= rule["exclusive_min"] or "min" in rule and value < rule["min"]:
                raise RequestError(f"{name} = {value} is below its valid range")
            if "exclusive_max" in rule and value >= rule["exclusive_max"] or "max" in rule and value > rule["max"]:
                raise RequestError(f"{name} = {value} is above its valid range")
            value = float(value)
        effective[name] = value
    return effective


def base_inputs(declaration, tests):
    parameters = json.loads((Path(tests) / "parameters.json").read_text())
    return {name: parameters[rule.get("parameter", name)] for name, rule in declaration["inputs"].items()}


def derive(declaration, tests, effective):
    """Run the type's derivation in the verifier: it writes the derived files and may check its own references."""
    spec = importlib.util.spec_from_file_location("instance", Path(tests) / declaration["module"])
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(tests))
    spec.loader.exec_module(module)
    try:
        files, derivation = module.derive(effective, Path(tests))
    except ValueError as exc:
        raise RequestError(f"inputs do not define a valid problem instance: {exc}") from exc
    if set(files) != set(declaration["derived_files"]):
        raise RuntimeError("derivation must write exactly the declared derived files")
    for name, text in files.items():
        (Path(tests) / name).write_text(text)
    return derivation


# --- qualification ---------------------------------------------------------------------------------------
def qualification(evaluator, parameters_sha, effective, supplied, record_path):
    """Qualification status from the record carried in the image. Evidence over tested cases, never proof."""
    if not record_path.is_file():
        return {"status": "unqualified", "basis": "this evaluator image carries no qualification record"}
    record = json.loads(record_path.read_text())
    instances = [i for i in record.get("instances", []) if i.get("evaluator_sha256") == evaluator]
    qualified = [i for i in instances if i.get("all_ok") and not i.get("unverified_requirements")]
    summary = {"record_sha256": hashlib.sha256(record_path.read_bytes()).hexdigest(), "record_date_utc": record.get("date_utc"),
               "verifier_image_id": record.get("verifier_image_id"), "qualified_instances": len(qualified),
               "instances_in_record": len(instances), "cases": sum(i.get("cases", 0) for i in qualified)}
    if not instances:
        return {"status": "unqualified", "basis": "no qualification record for this evaluator identity", "record": summary}
    if not qualified:
        return {"status": "unqualified", "basis": "the recorded controls for this evaluator did not all behave as expected "
                "or left requirements without a demonstrated failing control", "record": summary}
    match = next((i for i in qualified if i.get("parameters_sha256") == parameters_sha), None)
    if match:
        return {"status": "qualified-instance", "basis": f"these exact inputs passed {match['cases']} controls with every "
                "judged requirement shown to fail on a targeted control", "record": summary}
    ranges = {}
    for name in effective:
        values = [i["inputs"][name] for i in qualified if isinstance(i.get("inputs", {}).get(name), (int, float))]
        if values:
            ranges[name] = [min(values), max(values)]
    summary["tested_ranges"] = ranges
    outside = sorted(n for n, v in effective.items()
                     if isinstance(v, (int, float)) and (n not in ranges or not ranges[n][0] <= v <= ranges[n][1]))
    if supplied and not outside:
        return {"status": "within-qualified-range", "basis": "each input lies within the range spanned by qualified "
                "instances; this combination was not itself qualified", "record": summary}
    return {"status": "outside-qualified-range", "basis": "inputs outside the range spanned by qualified instances: "
            + (", ".join(outside) or "none supplied, and these inputs were not qualified"), "record": summary}


# --- operations ------------------------------------------------------------------------------------------
def evaluate(stream):
    sys.path.insert(0, str(HOME))
    from check_result import check  # vendored with this entry

    evaluator = evaluator_sha256(TESTS)
    declaration = instance_declaration(TESTS)
    staging = Path(tempfile.mkdtemp(prefix="evaluate-"))
    request = read_request(stream, staging)
    supplied = request.get("inputs", {})
    if supplied and not declaration:
        raise RequestError("this problem type accepts no instance inputs")
    effective, derivation = {}, None
    if declaration:
        effective = check_inputs(declaration, supplied, base_inputs(declaration, TESTS))
        if supplied:
            derivation = derive(declaration, TESTS, effective)
    if WORKSPACE.exists() and any(WORKSPACE.iterdir()):
        raise RuntimeError(f"{WORKSPACE} is not empty in the evaluator image")
    WORKSPACE.parent.mkdir(parents=True, exist_ok=True)
    shutil.rmtree(WORKSPACE, ignore_errors=True)
    shutil.copytree(staging / "work", WORKSPACE) if (staging / "work").is_dir() else WORKSPACE.mkdir(parents=True)
    evidence = None
    if (staging / "evidence").is_dir():
        shutil.rmtree(EVIDENCE, ignore_errors=True)
        shutil.copytree(staging / "evidence", EVIDENCE)
        evidence = tree_record(EVIDENCE)
        evidence["path"] = str(EVIDENCE)
    shutil.rmtree(staging)
    work = tree_record(WORKSPACE)
    parameters = TESTS / "parameters.json"
    parameters_sha = hashlib.sha256(parameters.read_bytes()).hexdigest() if parameters.is_file() else None

    RESULT.parent.mkdir(parents=True, exist_ok=True)
    RESULT.unlink(missing_ok=True)
    timeout = float(os.environ.get("EVALUATE_TIMEOUT", "3600"))
    environment = dict(os.environ, EVALUATION_EVIDENCE=str(EVIDENCE) if evidence else "")
    run = subprocess.run(["bash", str(TESTS / "test.sh")], stdout=sys.stderr, stderr=sys.stderr, timeout=timeout,
                         env=environment)
    if not RESULT.is_file():
        raise RuntimeError(f"the verifier wrote no result (exit {run.returncode})")
    errors = check(str(RESULT))
    if errors:
        raise RuntimeError("the verifier's result is not contract-valid: " + "; ".join(errors[:5]))
    result = json.loads(RESULT.read_text())
    if result.get("submission_sha256") not in (None, work["sha256"]):
        raise RuntimeError("the verifier graded a different workspace than the one submitted")
    result["evaluation"] = {
        "contract": EVALUATION_CONTRACT,
        "foundation_version": FOUNDATION_VERSION,
        "entry_sha256": entry_sha256(),
        "problem": json.loads((HOME / "problem.json").read_text()) if (HOME / "problem.json").is_file() else None,
        "evaluator_sha256": evaluator,
        "instance": {"parameterised": bool(declaration), "source": "caller" if supplied else "problem",
                     "inputs_source": request.get("inputs_source") or None, "supplied_inputs": supplied or None,
                     "supplied_inputs_sha256": canonical_sha256(supplied) if supplied else None,
                     "effective_inputs": effective or None, "parameters_sha256": parameters_sha,
                     "derivation": derivation},
        "work": work,
        "evidence": evidence,
        "qualification": qualification(evaluator, parameters_sha, effective, supplied, HOME / "qualification" / "results.json"),
        "statement": STATEMENT,
    }
    return result


def describe():
    declaration = instance_declaration(TESTS)
    spec = json.loads((TESTS / "requirements.json").read_text())
    record = HOME / "qualification" / "results.json"
    evaluator = evaluator_sha256(TESTS)
    parameters = TESTS / "parameters.json"
    parameters_sha = hashlib.sha256(parameters.read_bytes()).hexdigest() if parameters.is_file() else None
    effective = base_inputs(declaration, TESTS) if declaration else {}
    return {"contract": DESCRIBE_CONTRACT, "foundation_version": FOUNDATION_VERSION, "entry_sha256": entry_sha256(),
            "problem": json.loads((HOME / "problem.json").read_text()) if (HOME / "problem.json").is_file() else spec["problem"],
            "evaluator_sha256": evaluator, "workspace": str(WORKSPACE),
            "requirements": [{k: r[k] for k in ("id", "kind", "statement") if k in r} for r in spec["requirements"]],
            "not_measured": spec.get("not_measured", []),
            "instance_inputs": declaration["inputs"] if declaration else None, "base_inputs": effective or None,
            "qualification": qualification(evaluator, parameters_sha, effective, {}, record), "statement": STATEMENT}


# --- human-readable summary (derived only from the result) ----------------------------------------------
def summary(result):
    kinds = {r["id"]: r["kind"] for r in result["requirements"]}
    statements = {r["id"]: r["statement"] for r in result["requirements"]}
    verdicts = result["verdicts"]
    evaluation = result.get("evaluation") or {}
    instance = evaluation.get("instance") or {}
    qual = evaluation.get("qualification") or {"status": "unknown", "basis": "the result carries no evaluation block"}
    counts = {}
    for v in verdicts:
        counts.setdefault(kinds[v["requirement"]], {}).setdefault(v["verdict"], 0)
        counts[kinds[v["requirement"]]][v["verdict"]] += 1
    gates = [v for v in verdicts if kinds[v["requirement"]] == "gate"]
    failed = [v for v in verdicts if v["verdict"] == "fail"]
    unmeasured = [v for v in verdicts if v["verdict"] == "unmeasured"]
    if any(v["verdict"] == "fail" for v in gates):
        headline = "Does not meet the stated requirements: at least one gate failed."
    elif any(v["verdict"] == "unmeasured" for v in gates):
        headline = "Not established: no gate failed, but at least one gate could not be measured."
    else:
        headline = "Meets every stated gate requirement that this evaluator checks."
    problem = result.get("problem", {})
    lines = [f"# Evaluation summary: {problem.get('name')} ({problem.get('version')})", "", f"**{headline}**", ""]
    lines += ["| Kind | Pass | Fail | Not measured |", "| --- | --- | --- | --- |"]
    for kind in ("gate", "reporting", "process"):
        if kind in counts:
            c = counts[kind]
            lines.append(f"| {kind} | {c.get('pass', 0)} | {c.get('fail', 0)} | {c.get('unmeasured', 0)} |")
    objectives = [v for v in verdicts if kinds[v["requirement"]] == "objective"]
    if objectives:
        lines.append(f"| objective (recorded, not judged) | {sum(v['verdict'] == 'measured' for v in objectives)} measured | | "
                     f"{sum(v['verdict'] == 'unmeasured' for v in objectives)} |")
    if failed:
        lines += ["", "## Failed", ""]
        lines += [f"- **{v['requirement']}** ({kinds[v['requirement']]}): {statements[v['requirement']]}. "
                  f"Evidence: {v.get('evidence') or v.get('basis') or 'none recorded'}" for v in failed]
    if unmeasured:
        lines += ["", "## Not measured (neither passed nor failed)", ""]
        lines += [f"- **{v['requirement']}**: {statements[v['requirement']]}. Reason: {v.get('evidence') or v.get('basis')}"
                  for v in unmeasured]
    if result.get("not_measured"):
        lines += ["", "## Outside this evaluation", ""] + [f"- {item}" for item in result["not_measured"]]
    lines += ["", "## Passed", ""]
    lines += [f"- {v['requirement']}: {statements[v['requirement']]}" for v in verdicts if v["verdict"] in ("pass", "measured")]
    lines += ["", "## Trust", "",
              f"- Qualification: **{qual['status']}**. {qual.get('basis', '')}"]
    record = qual.get("record") or {}
    if record:
        lines.append(f"- Qualification record: {record.get('qualified_instances')} qualified instance(s), {record.get('cases')} "
                     f"controls, recorded {record.get('record_date_utc')}.")
        for name, (low, high) in sorted((record.get("tested_ranges") or {}).items()):
            lines.append(f"  - tested range of {name}: {low:g} to {high:g}")
    if instance:
        source = "supplied by the caller" if instance.get("source") == "caller" else "the problem's own inputs"
        label = f" ({instance['inputs_source']})" if instance.get("inputs_source") else ""
        lines.append(f"- Problem inputs: {source}{label}. The evaluator does not verify where caller-supplied inputs came from.")
        if instance.get("effective_inputs"):
            lines.append("  - " + ", ".join(f"{k} = {v:g}" if isinstance(v, (int, float)) else f"{k} = {v}"
                                            for k, v in sorted(instance["effective_inputs"].items())))
    evidence = evaluation.get("evidence")
    if evidence:
        process = [v["requirement"] for v in verdicts if kinds[v["requirement"]] == "process"]
        lines.append(f"- Execution evidence received: {evidence.get('files')} file(s), sha256 {str(evidence.get('sha256'))[:16]}…; "
                     + (f"process requirements judged: {', '.join(process)}." if process else
                        "this evaluator judges no process requirement, so the evidence is recorded, not assessed."))
    work = evaluation.get("work") or {}
    lines += [f"- Work evaluated: {work.get('files')} file(s), sha256 {str(work.get('sha256'))[:16]}…; evaluator "
              f"{str(evaluation.get('evaluator_sha256'))[:16]}…; grader {result.get('grader', {}).get('files_sha256', '')[:16]}…",
              "", f"_{evaluation.get('statement') or STATEMENT}_", ""]
    return "\n".join(lines)


def main(argv):
    mode = argv[1] if len(argv) > 1 else "evaluate"
    if mode == "summary":
        sys.stdout.write(summary(json.load(sys.stdin)))
        return 0
    if mode == "describe":
        print(json.dumps(describe(), indent=2))
        return 0
    if mode != "evaluate":
        print(f"unknown mode {mode!r}: evaluate | summary | describe", file=sys.stderr)
        return 2
    try:
        print(json.dumps(evaluate(sys.stdin.buffer), indent=2))
        return 0
    except RequestError as exc:
        kind, message, code = "invalid-request", str(exc), 2
    except Exception as exc:  # noqa: BLE001 - every failure becomes a structured error, never a partial result
        kind, message, code = "evaluator-failure", f"{type(exc).__name__}: {exc}", 3
    print(json.dumps({"contract": ERROR_CONTRACT, "error": {"kind": kind, "message": message[:2000]},
                      "foundation_version": FOUNDATION_VERSION}, indent=2))
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv))
