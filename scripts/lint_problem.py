"""Check an authored problem without running its code or starting Docker."""
import argparse
import ast
import hashlib
import json
import math
import re
import sys
import tomllib
from pathlib import Path, PurePosixPath

from check_result import check
from evaluate import entry
from evidence import problem_identity

ROOT = Path(__file__).resolve().parents[1]
BASIS_TYPES = {"source-document", "standard", "calculation", "expert", "assumption"}
REQUIRED = ("task.toml", "instruction.md", "environment/Dockerfile", "solution/solve.sh",
            "tests/Dockerfile", "tests/test.sh", "tests/grade.py", "tests/requirements.json", "tests/evalkit.py")
KINDS = {"pass", "fail", "unmeasured", "measured"}


def read_object(path):
    def reject_constant(value):
        raise ValueError(f"non-finite JSON value {value}")

    value = json.loads(path.read_text(), parse_constant=reject_constant)
    if not isinstance(value, dict):
        raise ValueError("expected a JSON object")
    return value


def relative_file(value):
    return (isinstance(value, str) and value not in {"", "."} and "\\" not in value and "\0" not in value
            and not PurePosixPath(value).is_absolute() and all(part not in {"", ".", ".."} for part in value.split("/")))


def literal_paths(tree):
    """Conservative hints for simple graders that consume argv[1] as a Path."""
    names, mappings, files = set(), {}, set()
    for node in tree.body:
        if not isinstance(node, ast.Assign) or len(node.targets) != 1:
            continue
        target, value = node.targets[0], node.value
        if isinstance(target, ast.Tuple) and target.elts and isinstance(target.elts[0], ast.Name):
            if re.fullmatch(r"map\(Path, sys\.argv\[1:(?:3)?\]\)", ast.unparse(value)):
                names.add(target.elts[0].id)
        if isinstance(target, ast.Name) and isinstance(value, ast.Dict):
            if all(isinstance(v, ast.Constant) and relative_file(v.value) for v in value.values):
                mappings[target.id] = {v.value for v in value.values}
    for node in ast.walk(tree):
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Div) and isinstance(node.left, ast.Name):
            if node.left.id in names and isinstance(node.right, ast.Constant) and relative_file(node.right.value):
                files.add(node.right.value)
        if isinstance(node, ast.DictComp) and len(node.generators) == 1:
            value, generator = node.value, node.generators[0]
            if isinstance(value, ast.BinOp) and isinstance(value.op, ast.Div) and isinstance(value.left, ast.Name):
                if value.left.id in names and isinstance(generator.target, ast.Tuple) and generator.target.elts:
                    if isinstance(value.right, ast.Name) and isinstance(generator.target.elts[-1], ast.Name):
                        if value.right.id == generator.target.elts[-1].id:
                            for name, paths in mappings.items():
                                if ast.unparse(generator.iter) == f"{name}.items()":
                                    files.update(paths)
    return files


def validate_instance(tests):
    declaration = entry.instance_declaration(tests)
    if declaration is None:
        raise ValueError("expected an instance declaration")
    module = declaration.get("module")
    derived = declaration.get("derived_files")
    if not relative_file(module) or not module.endswith(".py") or not (tests / module).is_file():
        raise ValueError("module must name an existing Python file inside tests/")
    if (not isinstance(derived, list) or not derived
            or any(not relative_file(p) or not (tests / p).is_file() for p in derived)
            or len(set(derived)) != len(derived)):
        raise ValueError("derived_files must list distinct paths with base files in tests/")
    if module in derived or {"instance.json", "grade.py", "evalkit.py", "test.sh", "Dockerfile"}.intersection(derived):
        raise ValueError("derived_files must not include evaluator code or its declaration")
    rules = declaration.get("inputs")
    if not isinstance(rules, dict) or not rules or not all(isinstance(rule, dict) for rule in rules.values()):
        raise ValueError("inputs must map names to validation rules")
    for name, rule in rules.items():
        if rule.get("type") != "number":
            raise ValueError(f"{name}: the current evaluator validates number inputs only")
        if not isinstance(rule.get("required", True), bool):
            raise ValueError(f"{name}: required must be a boolean")
        if not isinstance(rule.get("parameter", name), str):
            raise ValueError(f"{name}: parameter must name a key in parameters.json")
        for key in ("min", "max", "exclusive_min", "exclusive_max"):
            if key in rule:
                value = rule[key]
                if type(value) not in (int, float) or not math.isfinite(value):
                    raise ValueError(f"{name}: {key} must be a finite number")
    base = entry.base_inputs(declaration, tests)
    entry.check_inputs(declaration, base, base)
    return declaration, base


def collect_fixtures(problem):
    return {p.parent.name: (p, read_object(p)) for p in sorted((problem / "controls").glob("*/expected.json"))}


def qualification_issues(problem, fixtures, record):
    """Check source and staged fixture identities without claiming that a runtime was exercised."""
    if not record:
        return ["no qualification record"]
    digest = entry.evaluator_sha256(problem / "tests")
    identity = problem_identity(problem)
    foundation = hashlib.sha256((ROOT / "shared/evaluate.py").read_bytes()
                                + (ROOT / "scripts/check_result.py").read_bytes()).hexdigest()
    issues = []
    if record.get("evaluator_sha256") != digest:
        issues.append("recorded evaluator identity differs")
    rows = {row["case"]: row for row in record.get("cases", [])}
    if set(rows) != set(fixtures):
        issues.append("recorded cases differ from the fixture inventory")
    stale, older_entry = [], 0
    for name, (path, spec) in fixtures.items():
        row = rows.get(name, {})
        run = row.get("execution", {})
        expected = {"problem": identity, "evaluator_sha256": digest,
                    "fixture_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                    **fixture_identities(path.parent, spec)}
        if not row.get("current") or any(run.get(key) != value for key, value in expected.items()):
            stale.append(name)
        elif run.get("entry_sha256") != foundation:
            older_entry += 1
    if older_entry:
        issues.append(f"{older_entry} cases were run with a different foundation entry")
    if stale:
        issues.append("missing or stale case evidence: " + ", ".join(stale))
    instances = record.get("instances", [])
    if (not record.get("all_ok") or record.get("missing_current_cases") or record.get("unverified_requirements")
            or not instances or any(not i.get("all_ok") or i.get("unverified_requirements") for i in instances)):
        issues.append("controls did not demonstrate full coverage for every recorded instance")
    return issues


def fixture_identities(folder, spec):
    # Mirror check_controls.py staging without executing grader or fixture code.
    def files(root):
        return {p.relative_to(root): p for p in root.rglob("*")
                if p.is_file() and p.relative_to(root).as_posix() not in {"expected.json", "inputs.json"}
                and p.relative_to(root).parts[0] != "_evidence"}

    work = files(folder / spec["base"]) if spec.get("base") else {}
    for name in spec.get("remove", []):
        target = Path(name)
        work = {relative: p for relative, p in work.items() if relative != target and target not in relative.parents}
    work.update(files(folder))
    digest = hashlib.sha256()
    for relative, file in sorted(work.items()):
        digest.update(relative.as_posix().encode() + b"\0" + hashlib.sha256(file.read_bytes()).digest())
    inputs = read_object(folder / "inputs.json") if (folder / "inputs.json").is_file() else None
    evidence = folder / "_evidence"
    return {"submission_sha256": digest.hexdigest(), "inputs_sha256": entry.canonical_sha256(inputs) if inputs else None,
            "evidence_sha256": entry.tree_sha256(evidence, ignore_cache=False) if evidence.is_dir() else None}


def lint(problem):
    errors = [f"missing {name}" for name in REQUIRED if not (problem / name).is_file()]
    warnings = []
    task = {}
    task_file = problem / "task.toml"
    try:
        task = tomllib.loads(task_file.read_text())
    except (ValueError, OSError) as exc:
        errors.append(f"task.toml: {exc}")
    metadata = task.get("metadata", {})
    if not isinstance(metadata, dict):
        errors.append("task.toml: metadata must be a table")
        metadata = {}
    for key in ("family", "version", "split", "source", "source_license"):
        if not isinstance(metadata.get(key), str) or not metadata[key].strip():
            errors.append(f"task.toml: supply metadata.{key}")

    requirements = problem / "tests/requirements.json"
    reqs = {}
    try:
        data = read_object(requirements)
        if data.get("contract") != "engineering-evals/requirements@1":
            raise ValueError("declare engineering-evals/requirements@1")
        items = data["requirements"]
        if not isinstance(items, list) or not items:
            raise ValueError("declare at least one requirement")
        for req in items:
            rid = req["id"]
            if not isinstance(rid, str) or not rid or rid in reqs:
                raise ValueError(f"empty or duplicate requirement ID {rid!r}")
            reqs[rid] = req
            if not isinstance(req.get("depends_on", []), list):
                raise ValueError(f"{rid}: depends_on must be a list")
            basis = req.get("basis")  # optional (docs/result-contract.md); checked here, not in the frozen entry
            if basis is not None and not (isinstance(basis, dict) and basis.get("type") in BASIS_TYPES
                                          and isinstance(basis.get("source"), str) and basis["source"].strip()):
                errors.append(f"requirements.json: {rid} basis needs a type ({', '.join(sorted(BASIS_TYPES))}) and a non-empty source")
        errors.extend(message.removeprefix(f"{requirements}: ") for message in check(requirements))
        if data["problem"].get("version") != metadata.get("version"):
            errors.append("requirements.json: problem.version must match task.toml metadata.version")
        if data["problem"].get("name") != problem.name:
            errors.append("requirements.json: problem.name must match the directory name")
    except (ValueError, OSError, TypeError, KeyError, AttributeError) as exc:
        errors.append(f"requirements.json: {exc}")
    for rid, req in reqs.items():
        visited, pending = set(), list(req.get("depends_on", [])) if isinstance(req.get("depends_on", []), list) else []
        while pending:
            dependency = pending.pop()
            if dependency == rid:
                errors.append(f"requirements.json: dependency cycle involving {rid}")
                break
            if isinstance(dependency, str) and dependency not in visited:
                visited.add(dependency)
                parent_deps = reqs.get(dependency, {}).get("depends_on", [])
                if isinstance(parent_deps, list):
                    pending.extend(parent_deps)

    for scope in ("environment", "tests"):
        file = problem / scope / "Dockerfile"
        if file.is_file():
            bases = re.findall(r"^\s*FROM\s+(?:--platform=\S+\s+)?(\S+)(?:\s+AS\s+(\S+))?", file.read_text(),
                               re.MULTILINE | re.IGNORECASE)
            stages = set()
            if not bases:
                errors.append(f"{scope}/Dockerfile: add a FROM image pinned by sha256 digest")
            for image, alias in bases:
                if image != "scratch" and image.lower() not in stages and not re.search(r"@sha256:[a-f0-9]{64}$", image):
                    errors.append(f"{scope}/Dockerfile: pin {image} with @sha256:<64 hex digits>")
                if alias:
                    stages.add(alias.lower())

    vendor = problem / "tests/evalkit.py"
    if vendor.is_file() and vendor.read_bytes() != (ROOT / "shared/evalkit.py").read_bytes():
        errors.append("tests/evalkit.py differs from this checkout; check the target foundation before updating the vendor copy")

    try:
        hints = literal_paths(ast.parse((problem / "tests/grade.py").read_text()))
        declared = metadata.get("deliverables")
        if declared is not None:
            if not isinstance(declared, list) or not declared or not all(relative_file(p) for p in declared):
                raise ValueError("task.toml: metadata.deliverables must be a nonempty list of relative file paths")
            undeclared = hints - set(declared)
            if undeclared:
                errors.append("metadata.deliverables omits grader paths: " + ", ".join(sorted(undeclared)))
        else:
            warnings.append("metadata.deliverables absent; only simple grader paths could be checked")
        instruction = (problem / "instruction.md").read_text()
        for path in sorted(hints | set(declared or [])):
            if not re.search(r"(?<![\w./-])" + re.escape(path) + r"(?![\w/-]|\.[\w])", instruction):
                errors.append(f"instruction.md: name grader deliverable {path!r} and specify its format")
    except (ValueError, OSError, SyntaxError) as exc:
        errors.append(f"deliverables: {exc}")

    instance = None
    tests = problem / "tests"
    if (tests / "instance.json").is_file():
        try:
            instance = validate_instance(tests)
        except (ValueError, KeyError, OSError, TypeError, AttributeError, OverflowError) as exc:
            errors.append(f"tests/instance.json: {exc}")

    fixtures, passed, covered = {}, False, set()
    try:
        fixtures = collect_fixtures(problem)
        for _, (path, spec) in fixtures.items():
            expect = spec["expect"]
            if (not isinstance(expect, dict) or spec.get("others") not in {"pass", "any", None}
                    or not isinstance(spec.get("truth"), str) or not spec["truth"].strip()):
                raise ValueError(f"{path.parent.name}: expected.json needs truth, an expect mapping and valid others")
            for rid, verdict in expect.items():
                allowed = {"measured", "unmeasured"} if reqs.get(rid, {}).get("kind") == "objective" else KINDS - {"measured"}
                if rid not in reqs or verdict not in allowed:
                    errors.append(f"{path.parent.name}: invalid expectation {rid}={verdict!r}")
            base = spec.get("base")
            if base is not None and (not isinstance(base, str) or base not in {f"../{name}" for name in fixtures if name != path.parent.name}):
                errors.append(f"{path.parent.name}: base must be a sibling case referenced as ../case-name")
            if not isinstance(spec.get("remove", []), list) or not all(relative_file(p) for p in spec.get("remove", [])):
                errors.append(f"{path.parent.name}: remove must be a list of work-relative paths")
            if (path.parent / "inputs.json").is_file():
                if instance is None:
                    errors.append(f"{path.parent.name}: inputs.json requires a valid instance declaration")
                else:
                    entry.check_inputs(instance[0], read_object(path.parent / "inputs.json"), instance[1])
            covered.update(rid for rid, verdict in expect.items() if verdict == "fail")
            passed |= spec.get("others") == "pass" and all(value in {"pass", "measured"} for value in expect.values())
    except (ValueError, KeyError, OSError, TypeError) as exc:
        errors.append(f"controls: {exc}")
    if not passed:
        errors.append("controls: add an all-pass valid control (others=pass)")
    for rid, req in reqs.items():
        if req.get("kind") == "gate" and req.get("measurable", True) and rid not in covered:
            errors.append(f"controls: add a targeted failing control for gate {rid}")

    record = problem / "controls/results.json"
    if not errors:
        try:
            issues = qualification_issues(problem, fixtures, read_object(record) if record.is_file() else None)
            coverage = "controls did not demonstrate full coverage for every recorded instance"
            if coverage in issues and len(issues) == 1:
                # The record is current for this evaluator and its controls failed: rerunning will not help.
                errors.append(f"{coverage}; read controls/results.json, then fix the evaluator or the controls")
            else:
                for issue in issues:
                    warnings.append(f"{issue}; run python3 scripts/check_controls.py <problem>")
        except (ValueError, KeyError, TypeError, AttributeError, OSError) as exc:
            warnings.append(f"invalid qualification record ({exc}); run python3 scripts/check_controls.py <problem>")
    return errors, warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("problems", nargs="+", type=Path)
    args = parser.parse_args()
    failed = False
    for problem in args.problems:
        errors, warnings = lint(problem.resolve())
        print(f"{problem.name}: {'FAIL' if errors else 'OK'}")
        for label, messages in (("error", errors), ("warning", warnings)):
            for message in messages:
                print(f"  {label}: {message}")
        failed |= bool(errors)
    sys.exit(int(failed))


if __name__ == "__main__":
    main()
