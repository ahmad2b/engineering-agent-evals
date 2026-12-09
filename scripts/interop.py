"""Execution interoperability: one language-independent interface between any executor and the foundation.

  task pack (out)   engineering-evals/task-pack@1   instruction, inputs with placement, environment, deliverables
  outputs (back)    <outputs>/<entry>/work/ (+ evidence/) and run-meta.json (engineering-evals/run-meta@1)
  run record        collection.py evaluate (the verification of record), retained submission, portable
  import            engineering-evals/run-import@1  a run evaluated elsewhere, with identity checks against local problems

Harbor jobs are converted into the same outputs layout (one outputs folder per attempt). Nothing here grades: evaluation
is always collection.py evaluate, i.e. the problem's evaluator image. See specs/execution-interoperability.md.
"""
import json
import re
import shutil
import sys
import tempfile
import tomllib
from argparse import Namespace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import collection  # noqa: E402
from evidence import problem_identity  # noqa: E402

TASK_PACK = "engineering-evals/task-pack@1"
RUN_META = "engineering-evals/run-meta@1"
RUN_IMPORT = "engineering-evals/run-import@1"
check = collection.check  # result contract validation (scripts/check_result.py)
entry = collection.entry


def _identity_digest(problem: Path) -> str:
    return entry.canonical_sha256(problem_identity(problem))


# ---------- task pack ----------

def _placements(environment: Path, workdir: str):
    """Local files the environment places for the system, from COPY/ADD lines of its Dockerfile."""
    dockerfile = environment / "Dockerfile"
    if not dockerfile.is_file():
        return []
    out = []
    for line in dockerfile.read_text().splitlines():
        m = re.match(r"^\s*(COPY|ADD)\s+(.*)$", line, re.I)
        if not m:
            continue
        parts = [p for p in m.group(2).split() if not p.startswith("--")]
        if len(parts) < 2 or parts[0].startswith(("http://", "https://")):
            continue
        *sources, dest = parts
        for src in sources:
            if (environment / src).exists():
                place = dest if dest.startswith("/") else f"{workdir.rstrip('/')}/{dest}"
                out.append((src.rstrip("/"), place))
    return out


def _deliverables(problem: Path, workdir: str):
    toml = tomllib.loads((problem / "task.toml").read_text())
    rels = []
    for a in toml.get("artifacts", []):
        if not isinstance(a, str):
            continue
        rel = a[len(workdir.rstrip("/")) + 1:] if a.startswith(workdir.rstrip("/") + "/") else a
        # A declared folder is shown with a trailing slash: decided from a control case that delivers it.
        is_dir = any((c / rel).is_dir() for c in (problem / "controls").glob("*") if c.is_dir())
        rels.append(rel + "/" if is_dir else rel)
    return rels


def export_tasks(manifest: Path, dest: Path):
    """Write a task pack. Never copies tests/, solution/ or controls/: execution isolation, not secrecy."""
    data, entries, _ = collection.load_collection(manifest)
    dest.mkdir(parents=True)  # refuses an existing directory
    tasks = []
    for e in entries:
        problem = e["problem"]
        toml = tomllib.loads((problem / "task.toml").read_text())
        workdir = toml.get("environment", {}).get("workdir", "/")
        here = dest / e["id"]
        here.mkdir()
        shutil.copyfile(problem / "instruction.md", here / "instruction.md")
        environment = problem / "environment"
        if environment.is_dir():
            shutil.copytree(environment, here / "environment")
        inputs = []
        for src, place in _placements(environment, workdir):
            target = here / "inputs" / src
            target.parent.mkdir(parents=True, exist_ok=True)
            (shutil.copytree if (environment / src).is_dir() else shutil.copyfile)(environment / src, target)
            inputs.append({"path": f"{e['id']}/inputs/{src}", "place_at": place})
        task = {
            "id": e["id"], "problem": problem.name, "problem_identity_sha256": _identity_digest(problem),
            "instruction": f"{e['id']}/instruction.md",
            "inputs": inputs,
            "environment": {"dockerfile": f"{e['id']}/environment/Dockerfile", "workdir": workdir,
                            "network": toml.get("environment", {}).get("network_mode")},
            "deliverables": _deliverables(problem, workdir),
            "timeout_sec": toml.get("agent", {}).get("timeout_sec"),
            "submission": {"work": f"outputs/{e['id']}/work/", "evidence": f"outputs/{e['id']}/evidence/"},
        }
        if e["inputs"]:
            task["instance_inputs"] = e["inputs"]
            task["instance_inputs_source"] = e["inputs_source"]
        tasks.append(task)
    pack = {"contract": TASK_PACK, "set": {"name": data["name"]}, "foundation_version": entry.FOUNDATION_VERSION,
            "run_meta": {"path": "outputs/run-meta.json", "contract": RUN_META},
            "note": "Work in each task's working directory and copy the deliverables to its submission.work folder. "
                    "Execution evidence (logs, trajectory) goes to submission.evidence, apart from the work.",
            "tasks": tasks}
    (dest / "tasks.json").write_text(json.dumps(pack, indent=2) + "\n")
    return dest / "tasks.json"


def problem_material(problem: Path, dest: Path):
    """One problem's task material for an agent that works in its own environment: the statement as written, the input
    files (copied to dest/inputs) with the locations the statement assumes, and the deliverables relative to the
    submitted folder. Never tests/, solution/ or controls/. Suggested tools are listed only if the problem declares them."""
    problem = problem.resolve()
    toml = tomllib.loads((problem / "task.toml").read_text())
    workdir = toml.get("environment", {}).get("workdir", "/")
    environment = problem / "environment"
    dest.mkdir(parents=True)  # refuses an existing directory
    inputs = []
    for src, place in _placements(environment, workdir):
        target = dest / "inputs" / src
        target.parent.mkdir(parents=True, exist_ok=True)
        (shutil.copytree if (environment / src).is_dir() else shutil.copyfile)(environment / src, target)
        inputs.append({"file": str(target), "statement_location": place})
    meta = toml.get("metadata", {})
    return {
        "problem": problem.name, "problem_identity_sha256": _identity_digest(problem),
        "instruction": (problem / "instruction.md").read_text(),
        "statement_workdir": workdir,
        "inputs": inputs,
        "deliverables": _deliverables(problem, workdir),
        "suggested_tools": [str(t) for t in meta.get("suggested_tools", [])],
        "timeout_sec": toml.get("agent", {}).get("timeout_sec"),
    }


# ---------- outputs ----------

def read_run_meta(path: Path):
    meta = json.loads(Path(path).read_text())
    if not isinstance(meta, dict) or meta.get("contract") != RUN_META:
        raise ValueError(f"{path}: expected contract {RUN_META}")
    system = meta.get("system")
    if not isinstance(system, dict) or not system.get("name") or not system.get("version"):
        raise ValueError("run-meta: system needs a name and a version")
    collection.component(str(system["name"]), "system name")
    collection.component(str(system["version"]), "system version")
    if meta.get("attempt") in (None, ""):
        raise ValueError("run-meta: attempt is required (an adopter-defined, stable identity such as 1, 2, 3)")
    collection.component(str(meta["attempt"]), "attempt")
    if not isinstance(meta.get("conditions", {}), dict):
        raise ValueError("run-meta: conditions must be an object")
    return {"contract": RUN_META, "system": {"name": str(system["name"]), "version": str(system["version"])},
            "conditions": meta.get("conditions", {}), "attempt": str(meta["attempt"])}


def check_outputs(manifest: Path, outputs: Path):
    """What each entry delivered against its declared deliverables. A warning, never a gate: missing work is recorded."""
    _, entries, _ = collection.load_collection(manifest)
    report = {}
    for e in entries:
        workdir = tomllib.loads((e["problem"] / "task.toml").read_text()).get("environment", {}).get("workdir", "/")
        work = outputs / e["id"] / "work"
        missing = [d for d in _deliverables(e["problem"], workdir)
                   if not (work / d.rstrip("/")).exists()]
        report[e["id"]] = {"work": work.is_dir(), "missing": missing}
    return report


def evaluate_outputs(manifest: Path, outputs: Path, run_id=None, meta=None):
    """Evaluate an outputs folder with the verification of record, using its run-meta.json."""
    meta = meta or read_run_meta(outputs / "run-meta.json")
    with tempfile.TemporaryDirectory() as tmp:
        conditions = Path(tmp) / "conditions.json"
        conditions.write_text(json.dumps(meta["conditions"]))
        args = Namespace(collection=manifest, outputs=outputs, conditions=conditions, run_id=run_id,
                         system=meta["system"]["name"], version=meta["system"]["version"], attempt=meta["attempt"])
        code = collection.cmd_evaluate(args)
    _, _, records = collection.load_collection(manifest)
    runs = sorted((records / meta["system"]["name"] / meta["system"]["version"]).iterdir(), key=lambda p: p.stat().st_mtime)
    return code, runs[-1]


# ---------- import and re-evaluation ----------

def verification_of(result: dict) -> dict:
    """Who verified a result, where, how independently of the system, and on what qualification, as recorded.

    Two sources, reported side by side and never ranked: the foundation's evaluator (its `evaluation` block) and a
    `verification` block declared by whoever verified the work elsewhere (result contract, "Verification provenance").
    Missing facts stay unknown (None); nothing is inferred from the kind of environment."""
    evaluation = result.get("evaluation")
    if isinstance(evaluation, dict) and evaluation.get("contract") == entry.EVALUATION_CONTRACT:
        return {"source": "foundation-evaluator", "by": "engineering-evals evaluator",
                "environment": "evaluator image (verifier plus foundation entry); no network, no capabilities",
                "independent_of_system": True,
                "independence_basis": "receives only the submitted work and evidence; never runs the system",
                "qualification": (evaluation.get("qualification") or {}).get("status")}
    declared = result.get("verification")
    if isinstance(declared, dict) and isinstance(declared.get("by"), str) and declared["by"].strip():
        text = lambda key: declared[key] if isinstance(declared.get(key), str) and declared[key].strip() else None
        independent = declared.get("independent_of_system")
        qualification = declared.get("qualification")
        return {"source": "declared", "by": declared["by"].strip(), "environment": text("environment"),
                "independent_of_system": independent if isinstance(independent, bool) else None,
                "independence_basis": text("independence_basis"),
                "qualification": qualification if isinstance(qualification, (str, dict)) else None}
    return {"source": "not-recorded"}


def import_run(source: Path, manifest: Path):
    """Copy a run evaluated elsewhere into the local collection and record how it relates to the local problems."""
    source = Path(source).resolve()
    run_file = source / "run.json"
    if not run_file.is_file():
        raise ValueError(f"{source} is not a run directory (no run.json)")
    meta = json.loads(run_file.read_text())
    if meta.get("contract") != collection.RUN:
        raise ValueError(f"{source}: unsupported run contract")
    data, entries, records = collection.load_collection(manifest)
    target = records / collection.component(meta["system"]["name"], "system") / \
        collection.component(meta["system"]["version"], "version") / collection.component(meta["run_id"], "run id")
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        raise FileExistsError(f"{target} already exists: a run is imported once")
    local = {e["id"]: e for e in entries}
    checks = {}
    for row in meta.get("entries", []):
        result_file = source / row["id"] / "result.json"
        if not result_file.is_file():
            checks[row["id"]] = {"outcome": row.get("outcome")}
            continue
        result = json.loads(result_file.read_text())
        evaluation = result.get("evaluation") or {}
        e = local.get(row["id"])
        if not e:
            checks[row["id"]] = {"problem_identity": "not-in-local-set", "evaluator": "not-in-local-set",
                                 "result_valid": not check(result_file), "verification": verification_of(result)}
            continue
        same_problem = (evaluation.get("problem") or {}).get("identity") == problem_identity(e["problem"])
        same_evaluator = evaluation.get("evaluator_sha256") == entry.evaluator_sha256(e["problem"] / "tests")
        checks[row["id"]] = {"problem_identity": "match" if same_problem else "differs",
                             "evaluator": "match" if same_evaluator else "differs",
                             "result_valid": not check(result_file), "verification": verification_of(result)}
    shutil.copytree(source, target, symlinks=True)
    collection.write_json(target / "import.json", {
        "contract": RUN_IMPORT, "source": str(source), "imported_utc": collection.datetime.now(collection.timezone.utc).isoformat(timespec="seconds"),
        "local_collection": data["name"], "entries": checks,
        "note": "Imported as recorded elsewhere; not re-evaluated here. Re-evaluate with ./evals runs reevaluate."})
    return target


def reevaluate(run: Path, manifest: Path, run_id=None):
    """A new local run from a run's retained submissions. Entries whose work was not retained are named, not skipped."""
    run = Path(run).resolve()
    meta = json.loads((run / "run.json").read_text())
    unavailable = set()
    with tempfile.TemporaryDirectory() as tmp:
        outputs = Path(tmp) / "outputs"
        outputs.mkdir()
        for row in meta["entries"]:
            retained = run / row["id"] / "submission"
            if (retained / "work").is_dir():
                shutil.copytree(retained, outputs / row["id"], symlinks=True)
            elif row.get("delivered") or row.get("outcome") in ("evaluated", "not-evaluated"):
                unavailable.add(row["id"])
        conditions = Path(tmp) / "conditions.json"
        conditions.write_text(json.dumps(meta.get("conditions", {})))
        args = Namespace(collection=manifest, outputs=outputs, conditions=conditions, run_id=run_id,
                         system=meta["system"]["name"], version=meta["system"]["version"], attempt=meta.get("attempt"),
                         reevaluates={"run_id": meta["run_id"], "source": str(run)}, unavailable=frozenset(unavailable))
        collection.cmd_evaluate(args)
    _, _, records = collection.load_collection(manifest)
    target = records / meta["system"]["name"] / meta["system"]["version"]
    return max((p for p in target.iterdir() if p.is_dir() and (p / "run.json").is_file()
                and json.loads((p / "run.json").read_text()).get("reevaluates", {}).get("run_id") == meta["run_id"]),
               key=lambda p: p.stat().st_mtime)


# ---------- Harbor ----------

def harbor_outputs(jobs, manifest: Path, dest: Path, system: str, version: str, entry_map=None, declared=None):
    """Harbor job folders -> one outputs folder per attempt (Harbor sample), each with run-meta.json.

    entry_map {task name: entry id} evaluates deliverables of a task against a different, declared entry (for example
    work done on an earlier problem version). The task the agent was actually given is recorded as a condition."""
    _, entries, _ = collection.load_collection(manifest)
    by_problem = {e["problem"].name: e["id"] for e in entries}
    known = {e["id"] for e in entries}
    for task, entry_id in (entry_map or {}).items():
        if entry_id not in known:
            raise ValueError(f"--map {task}={entry_id}: no such entry in the set")
        by_problem[task] = entry_id
    task_given = {entry_id: task for task, entry_id in (entry_map or {}).items()}
    trials = {}
    for job in jobs:
        for config in sorted(Path(job).glob("*/config.json")):
            trial = config.parent
            task = Path(json.loads(config.read_text())["task"]["path"]).name
            if task not in by_problem:
                continue
            result = json.loads((trial / "result.json").read_text()) if (trial / "result.json").is_file() else {}
            trials.setdefault(by_problem[task], []).append((result.get("started_at") or "", trial, result))
    attempts = max((len(v) for v in trials.values()), default=0)
    prefix = "_".join(Path(j).name for j in jobs)  # attempt identity: the job(s) plus the sample, unique per system version
    dest.mkdir(parents=True)
    out = []
    for k in range(attempts):
        folder = dest / f"attempt-{k + 1}"
        folder.mkdir()
        agent = {}
        for entry_id, items in trials.items():
            items.sort(key=lambda x: x[0])
            if k >= len(items):
                continue
            _, trial, result = items[k]
            agent = result.get("agent_info") or agent
            target = folder / entry_id
            workspace = trial / "artifacts" / "workspace"
            # Harbor collects the workspace even when the agent never started (for example a failed install), and its
            # own policy may still grade it. If the agent never ran there is no output; whatever ran and then failed
            # (a timeout) is graded as delivered, and the exception is kept as evidence either way.
            agent_ran = "agent_execution" not in result or bool(result.get("agent_execution"))
            if workspace.is_dir() and agent_ran:
                shutil.copytree(workspace, target / "work", symlinks=True)
            evidence = target / "evidence"
            for name, src in (("trajectory.json", trial / "agent" / "trajectory.json"), ("exception.txt", trial / "exception.txt")):
                if src.is_file():
                    evidence.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(src, evidence / name)
            (evidence.mkdir(parents=True, exist_ok=True), (evidence / "harbor-trial.txt").write_text(f"{trial}\n"))
        model = agent.get("model_info") or {}
        attempt = collection.component(f"{prefix}-{k + 1}", "attempt")
        meta = {"contract": RUN_META, "system": {"name": system, "version": version}, "attempt": attempt,
                "conditions": {"executor": "harbor", "agent": " ".join(x for x in (agent.get("name"), agent.get("version")) if x),
                               **({"model": "/".join(x for x in (model.get("provider"), model.get("name")) if x)} if model else {}),
                               **({"task_given": task_given} if task_given else {}), **(declared or {})}}
        (folder / "run-meta.json").write_text(json.dumps(meta, indent=2) + "\n")
        out.append({"attempt": attempt, "outputs": str(folder)})
    return out


def resolve_set(value: str, project: Path | None = None) -> Path:
    """A set is a collection manifest path, or the name of a collection in the project or shipped with the foundation."""
    path = Path(value)
    if path.is_file():
        return path.resolve()
    if path.is_dir() and (path / "collection.json").is_file():
        return (path / "collection.json").resolve()
    if value == "starter":
        return ROOT / "collections" / "starter" / "collection.json"
    if project and (project / "collections" / value / "collection.json").is_file():
        return project / "collections" / value / "collection.json"
    if (ROOT / "collections" / value / "collection.json").is_file():  # shipped with the foundation
        return ROOT / "collections" / value / "collection.json"
    raise ValueError(f"unknown evaluation set: {value}")
