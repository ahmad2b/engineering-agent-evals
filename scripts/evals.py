"""One entry point for people, coding agents and the workspace. Run it from anywhere as `./evals` in the checkout.

  ./evals start [--project DIR] [--port N] [--no-open]   start the local workspace (no configuration needed)
  ./evals doctor [--json]                                 check prerequisites, with the fix for each problem
  ./evals new-collection <name> --problem P [--problem P ...] [--project DIR]
                                                          create a collection in your project from library problems
  ./evals problems [--json]                               the library: starter problems and your own
  ./evals example-work <problem dir> <control case> <new dir>
                                                          a problem's control case as example work (work/, inputs.json)
  ./evals evaluator-status <problem dir> [--json]         is this problem's current evaluator image built?
  ./evals compare-results <baseline result.json> <candidate result.json>
                                                          one entry compared exactly as collection.py compare does

Evaluating any system (any model, framework or runtime; see specs/execution-interoperability.md):

  ./evals tasks export <set> <dir>                        task pack: instructions, inputs, environment, deliverables
  ./evals tasks material <problem dir> <dir>              one problem's statement, inputs and deliverables (JSON)
  ./evals outputs check <set> <outputs>                   what each task delivered (warns; never blocks)
  ./evals evaluate-outputs <set> <outputs> [--run-id ID]  evaluate an outputs folder using its run-meta.json
  ./evals harbor import <job>... --set S --system NAME --version V   Harbor samples -> attempts -> evaluated runs
  ./evals runs import <run dir> --set S                   bring a run evaluated elsewhere into this project
  ./evals runs reevaluate <run dir> --set S               re-evaluate a run's retained work here

  <set> is a collection.json path, 'starter', or the name of a collection in your project.

Pass-through to the foundation's commands (same arguments as the scripts they name):

  ./evals build|describe|summary|export|run ...           scripts/evaluate.py (the evaluation operation)
  ./evals collection check|evaluate|report|compare ...    scripts/collection.py (collections, runs, comparison)
  ./evals compare-versions --a RUN... --b RUN...          two versions' attempts: pass counts and change classes (JSON)
  ./evals new-problem|lint|qualify|card ...               authoring: new_problem, lint_problem, check_controls, problem_card

Your project (default ~/engineering-evals, or EVALS_PROJECT) holds everything you create: evaluations, collections,
runs, comparisons and your own problems. The foundation never writes into its own checkout for you.
"""

import argparse
import hashlib
import json
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import tomllib
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UI = ROOT / "ui"
SCRIPTS = ROOT / "scripts"
PASS = {
    **{c: ("evaluate.py", c) for c in ("build", "describe", "summary", "export", "run")},
    "collection": ("collection.py", None),
    "compare-versions": ("collection.py", "compare-versions"),
    "new-problem": ("new_problem.py", None),
    "lint": ("lint_problem.py", None),
    "qualify": ("check_controls.py", None),
    "card": ("problem_card.py", None),
}
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}$")


def project_dir(value=None):
    return Path(value or os.environ.get("EVALS_PROJECT") or Path.home() / "engineering-evals").expanduser().resolve()


def ensure_project(project):
    if project == ROOT or ROOT in project.parents:
        sys.exit(f"Choose a project directory outside the foundation checkout ({ROOT}).")
    for sub in ("evaluations", "collections", "problems", ".jobs"):
        (project / sub).mkdir(parents=True, exist_ok=True)
    readme = project / "README.md"
    if not readme.exists():
        readme.write_text(
            "# Engineering evaluations project\n\n"
            "Created by `./evals start`. Everything here is yours: evaluations, collections, runs, comparisons and your own\n"
            "problems. The workspace only adds new records; it never edits or deletes them.\n\n"
            "- `evaluations/` one folder per evaluation: the submitted work, inputs and the result\n"
            "- `collections/` one folder per collection: manifest, outputs per version, records, comparisons\n"
            "- `problems/` your own problems (see the workspace's Extend page)\n"
            "- `.jobs/` the command and log of every job the workspace ran\n")
    return project


def library():
    """The curated starter problems (the starter collection) plus the project's own problems."""
    manifest = ROOT / "collections" / "starter" / "collection.json"
    names = list(dict.fromkeys(Path(e["problem"]).name for e in json.loads(manifest.read_text())["entries"]))
    return [ROOT / "problems" / n for n in names]


def describe_problem(directory, origin):
    toml = tomllib.loads((directory / "task.toml").read_text())
    requirements = json.loads((directory / "tests" / "requirements.json").read_text()).get("requirements", []) \
        if (directory / "tests" / "requirements.json").is_file() else []
    return {"name": directory.name, "origin": origin, "path": str(directory),
            "description": toml.get("task", {}).get("description", ""),
            "requirements": len(requirements),
            "gates": sum(1 for r in requirements if r.get("kind") == "gate"),
            "instance_inputs": (directory / "tests" / "instance.json").is_file(),
            "qualification_record": (directory / "controls" / "results.json").is_file()}


def cmd_problems(args):
    project = project_dir(args.project)
    rows = [describe_problem(p, "library") for p in library()]
    mine = project / "problems"
    if mine.is_dir():
        rows += [describe_problem(p, "project") for p in sorted(mine.iterdir()) if (p / "task.toml").is_file()]
    if args.json:
        print(json.dumps(rows, indent=2))
    else:
        for r in rows:
            print(f"{r['origin']:8s} {r['name']:44s} {r['requirements']:3d} requirements"
                  f"{'  · instance inputs' if r['instance_inputs'] else ''}")
    return 0


def run_quiet(argv, timeout=20):
    try:
        p = subprocess.run(argv, capture_output=True, text=True, timeout=timeout)
        return p.returncode, (p.stdout + p.stderr).strip()
    except (OSError, subprocess.TimeoutExpired) as exc:
        return 127, str(exc)


def version_tuple(text):
    m = re.search(r"(\d+)\.(\d+)(?:\.(\d+))?", text)
    return tuple(int(x or 0) for x in m.groups()) if m else None


def checks():
    out = []

    def add(name, ok, needed_for, detail, fix=""):
        out.append({"check": name, "ok": ok, "needed_for": needed_for, "detail": detail, "fix": "" if ok else fix})

    add("python", sys.version_info >= (3, 12), "everything", sys.version.split()[0], "Install Python 3.12 or newer.")
    code, text = run_quiet(["node", "--version"])
    v = version_tuple(text) if code == 0 else None
    add("node", bool(v and v >= (20, 19)), "the workspace", text if code == 0 else "not found",
        "Install Node.js 20.19 or newer (it includes npm).")
    code, text = run_quiet(["npm", "--version"])
    add("npm", code == 0, "the workspace", text if code == 0 else "not found", "Install npm with Node.js.")
    code, text = run_quiet(["docker", "version", "--format", "{{.Server.Version}}"])
    add("docker", code == 0, "evaluations (not discovery)", text if code == 0 else (text.splitlines() or ["not found"])[-1],
        "Install Docker and start it (Docker Desktop, or `sudo systemctl start docker`). Discovery works without it.")
    code, text = run_quiet(["docker", "buildx", "version"])
    add("buildx", code == 0, "evaluations (not discovery)", text.split("\n")[0] if code == 0 else "not found",
        "Install the Docker Buildx plugin (included with Docker Desktop).")
    return out


def cmd_doctor(args):
    rows = checks()
    if args.json:
        print(json.dumps(rows, indent=2))
    else:
        for r in rows:
            print(f"{'ok  ' if r['ok'] else 'MISSING'} {r['check']:7s} {r['detail'][:60]:60s} needed for {r['needed_for']}")
            if r["fix"]:
                print(f"        fix: {r['fix']}")
    return 0 if all(r["ok"] for r in rows if r["needed_for"] in ("everything", "the workspace")) else 1


def cmd_new_collection(args):
    project = ensure_project(project_dir(args.project))
    slug = re.sub(r"[^a-z0-9]+", "-", args.name.lower()).strip("-")[:63]
    if not SLUG.match(slug) or slug == "starter":
        sys.exit("Choose a collection name with letters or digits (not 'starter').")
    known = {p.name: p for p in library()}
    mine = project / "problems"
    if mine.is_dir():
        known.update({p.name: p for p in mine.iterdir() if (p / "task.toml").is_file()})
    if not args.problem or len(set(args.problem)) != len(args.problem):
        sys.exit("Choose one or more distinct problems.")
    unknown = [p for p in args.problem if p not in known]
    if unknown:
        sys.exit(f"Unknown problem: {', '.join(unknown)}. See ./evals problems.")
    target = project / "collections" / slug
    try:
        target.mkdir(parents=True)
    except FileExistsError:
        sys.exit(f"A collection named {slug} already exists in {project / 'collections'}.")
    manifest = {"contract": "engineering-evals/collection@1", "name": args.name.strip(),
                "entries": [{"id": n, "problem": str(known[n])} for n in args.problem]}
    (target / "collection.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps({"collection": slug, "manifest": str(target / "collection.json")}) if args.json
          else f"collection {slug}: {len(args.problem)} entries -> {target / 'collection.json'}")
    return 0


CASE_FILES = {"expected.json", "inputs.json"}
EVIDENCE_DIR = "_evidence"


def copy_case(source, target, evidence=None):
    """The same staging qualification uses (scripts/check_controls.py): case files and evidence stay apart from work."""
    for path in sorted(source.rglob("*")):
        relative = path.relative_to(source)
        if relative.as_posix() in CASE_FILES:
            continue
        if relative.parts[0] == EVIDENCE_DIR:
            if evidence is not None and len(relative.parts) > 1:
                dest = evidence / Path(*relative.parts[1:])
                dest.mkdir(parents=True, exist_ok=True) if path.is_dir() else (
                    dest.parent.mkdir(parents=True, exist_ok=True), dest.write_bytes(path.read_bytes()))
            continue
        if path.is_dir():
            (target / relative).mkdir(parents=True, exist_ok=True)
        elif path.is_file():
            (target / relative).parent.mkdir(parents=True, exist_ok=True)
            (target / relative).write_bytes(path.read_bytes())


def cmd_example_work(args):
    problem = args.problem.resolve()
    case = problem / "controls" / args.case
    expected = case / "expected.json"
    if "/" in args.case or args.case.startswith(".") or not expected.is_file():
        sys.exit(f"{args.case} is not a control case of {problem.name}")
    spec = json.loads(expected.read_text())
    dest = args.dest.resolve()
    dest.mkdir(parents=True)  # refuse an existing directory
    work = dest / "work"
    work.mkdir()
    evidence = dest / "evidence"
    if spec.get("base"):
        copy_case((case / spec["base"]).resolve(), work)
    for name in spec.get("remove", []):
        target = work / name
        shutil.rmtree(target) if target.is_dir() else target.unlink(missing_ok=True)
    copy_case(case, work, evidence if (case / EVIDENCE_DIR).is_dir() else None)
    if (case / "inputs.json").is_file():
        shutil.copyfile(case / "inputs.json", dest / "inputs.json")
    print(json.dumps({"work": str(work), "inputs": str(dest / "inputs.json") if (dest / "inputs.json").exists() else None,
                      "evidence": str(evidence) if evidence.is_dir() else None, "truth": spec.get("truth"),
                      "expect": spec.get("expect", {})}))
    return 0


def cmd_evaluator_status(args):
    sys.path.insert(0, str(SCRIPTS))
    import evaluate  # noqa: E402  (the client: one implementation of evaluator identity)
    problem = args.problem.resolve()
    evaluator = evaluate.entry.evaluator_sha256(problem / "tests")
    tag = f"engineering-evals/{problem.name.lower()}:{evaluator[:12]}"
    code, text = run_quiet(["docker", "image", "inspect", "--format", "{{.Created}}", tag], timeout=10)
    docker_ok = run_quiet(["docker", "info", "--format", "{{.ServerVersion}}"], timeout=10)[0] == 0
    status = {"problem": problem.name, "evaluator_sha256": evaluator, "image": tag, "docker": docker_ok,
              "prepared": docker_ok and code == 0, "created": text if code == 0 else None}
    print(json.dumps(status) if args.json else
          f"{tag}: {'prepared ' + text if status['prepared'] else 'not prepared' if docker_ok else 'Docker unavailable'}")
    return 0


def cmd_compare_results(args):
    """Per-requirement changes between two results, from collection.compare_entry: the foundation's one implementation."""
    sys.path.insert(0, str(SCRIPTS))
    import collection  # noqa: E402
    a, b = (json.loads(Path(f).read_text()) for f in (args.baseline, args.candidate))
    legacy = [side for side, d in (("baseline", a), ("candidate", b))
              if d.get("contract") != "engineering-evals/result@1" or not isinstance(d.get("evaluation"), dict)]
    if legacy:
        # Records written before the evaluation contract carry no evaluator, problem or instance identity.
        ids = list(dict.fromkeys(r["id"] for d in (a, b) for r in d.get("requirements", [])))
        verdicts = [{v["requirement"]: v["verdict"] for v in d.get("verdicts", [])} for d in (a, b)]
        kinds = {r["id"]: r.get("kind") for d in (b, a) for r in d.get("requirements", [])}
        rows = [{"requirement": i, "kind": kinds.get(i), "baseline": verdicts[0].get(i), "candidate": verdicts[1].get(i),
                 "change": "not-comparable"} for i in ids]
        notes = [f"{side} was recorded without evaluation identities, so like-for-like cannot be established" for side in legacy]
    else:
        rows, notes = collection.compare_entry(a, b)
    status = "not-comparable" if notes or any(r["change"] == "not-comparable" for r in rows) else "compared"
    print(json.dumps({"status": status, "notes": notes, "requirements": rows}, indent=2))
    return 0


def free_port(preferred):
    for port in [preferred, *range(preferred + 1, preferred + 20)]:
        with socket.socket() as s:
            if os.name != "nt":  # like the server itself: sockets lingering from a just-stopped workspace don't block the port
                s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    sys.exit("No free port near {preferred}; pass --port.")


def source_digest():
    """Hash of the workspace sources, so a changed checkout triggers a rebuild and an unchanged one starts at once."""
    h = hashlib.sha256()
    for top in ("app", "components", "lib", "proxy.ts", "package-lock.json", "next.config.ts", "tsconfig.json"):
        base = UI / top
        files = [base] if base.is_file() else sorted(p for p in base.rglob("*") if p.is_file())
        for f in files:
            h.update(str(f.relative_to(UI)).encode())
            h.update(f.read_bytes())
    return h.hexdigest()


def prepare_ui():
    lock = UI / "package-lock.json"
    stamp = UI / "node_modules" / ".evals-lock"
    digest = hashlib.sha256(lock.read_bytes()).hexdigest()
    if not stamp.is_file() or stamp.read_text() != digest:
        print("Installing workspace dependencies (first start only)...", flush=True)
        subprocess.run(["npm", "ci", "--no-audit", "--no-fund", "--loglevel=error"], cwd=UI, check=True)
        stamp.write_text(digest)
    built = UI / ".next" / ".evals-source"
    digest = source_digest()
    if not built.is_file() or built.read_text() != digest:
        print("Building the workspace (first start, or after the foundation changed)...", flush=True)
        subprocess.run(["npm", "run", "--silent", "build"], cwd=UI, check=True,
                       env={**os.environ, "NEXT_TELEMETRY_DISABLED": "1"})
        built.write_text(digest)


def mcp_token(project: Path) -> str:
    """The project's MCP bearer token. Persisted (owner-only) so an agent's MCP configuration survives restarts."""
    path = project / ".evals" / "mcp-token"
    if path.is_file():
        value = path.read_text().strip()
        if value:
            return value
    path.parent.mkdir(parents=True, exist_ok=True)
    value = secrets.token_urlsafe(32)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(value + "\n")
    return value


def cmd_start(args):
    rows = checks()
    missing = [r for r in rows if not r["ok"] and r["needed_for"] in ("everything", "the workspace")]
    for r in missing:
        print(f"Missing {r['check']}: {r['fix']}")
    if missing:
        return 1
    for r in rows:
        if not r["ok"]:
            print(f"Note: {r['check']} unavailable ({r['detail']}). You can explore; evaluations need it. {r['fix']}")
    project = ensure_project(project_dir(args.project))
    prepare_ui()
    port = free_port(args.port)
    token = secrets.token_urlsafe(32)
    url = f"http://127.0.0.1:{port}/?token={token}"
    env = {**os.environ, "EVALS_ROOT": str(ROOT), "EVALS_PROJECT": str(project), "EVALS_TOKEN": token,
           "EVALS_PORT": str(port), "EVALS_PYTHON": sys.executable, "NEXT_TELEMETRY_DISABLED": "1",
           "EVALS_MCP_TOKEN": mcp_token(project)}
    env.pop("EVALS_CONFIG", None) if not args.config else env.update(EVALS_CONFIG=str(Path(args.config).resolve()))
    server = subprocess.Popen(["npx", "--no-install", "next", "start", "-H", "127.0.0.1", "-p", str(port)], cwd=UI, env=env,
                              stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    for _ in range(100):
        if server.poll() is not None:
            sys.stderr.write(server.stderr.read())
            return 1
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                break
        time.sleep(0.2)
    if port != args.port:
        print(f"\nNote: port {args.port} is in use, so this workspace uses {port}. Agents configured for port {args.port} "
              f"must be updated, or stop the other process and start again.", flush=True)
    print(f"\nWorkspace: {url}\nProject:   {project}\nAgents:    MCP at http://127.0.0.1:{port}/mcp (setup on the workspace's Connect page)"
          f"\n\nThe link carries this session's key; keep it private. Press Ctrl+C to stop.", flush=True)
    if not args.no_open:
        webbrowser.open(url)
    try:
        return server.wait()
    except KeyboardInterrupt:
        server.send_signal(signal.SIGINT)
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        return 0


def cmd_interop(argv):
    sys.path.insert(0, str(SCRIPTS))
    import interop  # noqa: E402
    parser = argparse.ArgumentParser(prog="evals")
    sub = parser.add_subparsers(dest="group", required=True)
    ts = sub.add_parser("tasks").add_subparsers(dest="action", required=True)
    t = ts.add_parser("export")
    t.add_argument("set"); t.add_argument("dir", type=Path)
    tm = ts.add_parser("material")
    tm.add_argument("problem", type=Path); tm.add_argument("dir", type=Path)
    o = sub.add_parser("outputs").add_subparsers(dest="action", required=True).add_parser("check")
    o.add_argument("set"); o.add_argument("outputs", type=Path); o.add_argument("--json", action="store_true")
    e = sub.add_parser("evaluate-outputs")
    e.add_argument("set"); e.add_argument("outputs", type=Path); e.add_argument("--run-id")
    h = sub.add_parser("harbor").add_subparsers(dest="action", required=True).add_parser("import")
    h.add_argument("jobs", nargs="+", type=Path); h.add_argument("--set", required=True)
    h.add_argument("--system", required=True); h.add_argument("--version", required=True)
    h.add_argument("--outputs-dir", type=Path, help="where to write the converted outputs (default: in your project)")
    h.add_argument("--map", action="append", default=[], metavar="TASK=ENTRY",
                   help="evaluate a Harbor task's deliverables against another entry (recorded as a condition)")
    h.add_argument("--condition", action="append", default=[], metavar="KEY=VALUE",
                   help="adopter-declared execution condition Harbor does not record (for example service_tier=priority)")
    r = sub.add_parser("runs").add_subparsers(dest="action", required=True)
    ri = r.add_parser("import"); ri.add_argument("run", type=Path); ri.add_argument("--set", required=True)
    rr = r.add_parser("reevaluate"); rr.add_argument("run", type=Path); rr.add_argument("--set", required=True); rr.add_argument("--run-id")
    args = parser.parse_args(argv)
    project = project_dir()
    resolve = lambda v: interop.resolve_set(v, project)  # noqa: E731
    try:
        if args.group == "tasks" and args.action == "material":
            print(json.dumps(interop.problem_material(args.problem, args.dir), indent=2))
        elif args.group == "tasks":
            print(f"task pack -> {interop.export_tasks(resolve(args.set), args.dir)}")
        elif args.group == "outputs":
            report = interop.check_outputs(resolve(args.set), args.outputs)
            if args.json:
                print(json.dumps(report, indent=2))
            for eid, r in report.items():
                if not args.json:
                    print(f"  {eid:44s} {'no work (recorded as no output)' if not r['work'] else 'missing: ' + ', '.join(r['missing']) if r['missing'] else 'all declared deliverables present'}")
        elif args.group == "evaluate-outputs":
            code, _ = interop.evaluate_outputs(resolve(args.set), args.outputs, args.run_id)
            return code
        elif args.group == "harbor":
            dest = args.outputs_dir
            if not dest:  # unique even for imports started within the same second
                base = ensure_project(project) / "harbor-imports"
                base.mkdir(parents=True, exist_ok=True)
                dest = Path(tempfile.mkdtemp(prefix=time.strftime("%Y%m%dT%H%M%S-"), dir=base))
                dest.rmdir()
            manifest = resolve(args.set)
            codes = 0
            mapping = dict(m.split("=", 1) for m in args.map)
            declared = dict(c.split("=", 1) for c in args.condition)
            for a in interop.harbor_outputs(args.jobs, manifest, dest, args.system, args.version, mapping, declared):
                code, run = interop.evaluate_outputs(manifest, Path(a["outputs"]))
                codes |= code
                print(f"attempt {a['attempt']}: run -> {run}")
            return codes
        elif args.action == "import":
            print(f"imported -> {interop.import_run(args.run, resolve(args.set))}")
        else:
            print(f"re-evaluated -> {interop.reevaluate(args.run, resolve(args.set), args.run_id)}")
    except (ValueError, FileExistsError, FileNotFoundError) as exc:
        print(f"evals: {exc}", file=sys.stderr)
        return 2
    return 0


INTEROP = {"tasks", "outputs", "evaluate-outputs", "harbor", "runs"}


def main(argv):
    if argv and argv[0] in INTEROP:
        return cmd_interop(argv)
    if argv and argv[0] in PASS:
        script, sub = PASS[argv[0]]
        return subprocess.call([sys.executable, str(SCRIPTS / script), *([sub] if sub else []), *argv[1:]])
    parser = argparse.ArgumentParser(prog="evals", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    s = sub.add_parser("start", help="start the local workspace")
    s.add_argument("--project")
    s.add_argument("--port", type=int, default=3917)
    s.add_argument("--no-open", action="store_true", help="print the link instead of opening a browser")
    s.add_argument("--config", help="optional extra read-only sources (EVALS_CONFIG format)")
    d = sub.add_parser("doctor", help="check prerequisites")
    d.add_argument("--json", action="store_true")
    n = sub.add_parser("new-collection", help="create a collection in your project")
    n.add_argument("name")
    n.add_argument("--problem", action="append", default=[])
    n.add_argument("--project")
    n.add_argument("--json", action="store_true")
    p = sub.add_parser("problems", help="list the library")
    p.add_argument("--project")
    p.add_argument("--json", action="store_true")
    x = sub.add_parser("example-work", help="copy a control case as example work")
    x.add_argument("problem", type=Path)
    x.add_argument("case")
    x.add_argument("dest", type=Path)
    t = sub.add_parser("evaluator-status", help="is the problem's current evaluator image built?")
    t.add_argument("problem", type=Path)
    t.add_argument("--json", action="store_true")
    c = sub.add_parser("compare-results", help="compare two results like-for-like")
    c.add_argument("baseline", type=Path)
    c.add_argument("candidate", type=Path)
    args = parser.parse_args(argv)
    return {"compare-results": cmd_compare_results, "start": cmd_start, "doctor": cmd_doctor, "new-collection": cmd_new_collection, "problems": cmd_problems,
            "example-work": cmd_example_work, "evaluator-status": cmd_evaluator_status}[args.command](args)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
