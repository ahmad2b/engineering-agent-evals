"""Host command line for the evaluation operation (shared/evaluate.py runs inside the evaluator image).

  python3 scripts/evaluate.py build    <problem>                          print the evaluator image ID
  python3 scripts/evaluate.py run      <problem> <work dir> [--inputs inputs.json] [--inputs-source TEXT] [--out DIR]
  python3 scripts/evaluate.py describe <problem>                          what the evaluator checks and accepts
  python3 scripts/evaluate.py summary  <result.json>                      human-readable evidence summary
  python3 scripts/evaluate.py export   <problem> <image.tar>              evaluator image for another machine

The evaluator image is the problem's verifier image plus the foundation entry layer (shared/evaluate.py and
scripts/check_result.py) and the problem's qualification record. `run` is a thin client: it writes the same request
any product would send, and checks that the evaluator's reported identities match the problem and work it sent.
Exit codes for run: 0 contract-valid result (whatever the verdicts), 1 identity check failed, 2 invalid request, 3 evaluator failure.
"""

import argparse
import io
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from evidence import problem_identity  # noqa: E402


def load_entry():
    """shared/evaluate.py, the code inside every evaluator image: one implementation of hashing and the summary."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("evaluation_entry", ROOT / "shared" / "evaluate.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


entry = load_entry()


def docker(*args, **kwargs):
    return subprocess.run(["docker", *args], check=True, capture_output=True, text=True, **kwargs).stdout.strip()


def build(problem):
    """Build the verifier image, then the evaluator image on top of it. Returns (evaluator image ID, verifier image ID)."""
    problem = Path(problem).resolve()
    evaluator = entry.evaluator_sha256(problem / "tests")
    name = problem.name.lower()
    verifier_tag = f"engineering-evals-verifier/{name}:{entry.tree_sha256(problem / 'tests')[:12]}"
    docker("build", "-q", "-t", verifier_tag, str(problem / "tests"))
    verifier = docker("image", "inspect", "--format", "{{.Id}}", verifier_tag)
    metadata = tomllib.loads((problem / "task.toml").read_text()).get("metadata", {})
    with tempfile.TemporaryDirectory() as tmp:
        layer = Path(tmp) / "engineering-evals"
        (layer / "qualification").mkdir(parents=True)
        shutil.copy(ROOT / "shared" / "evaluate.py", layer / "evaluate.py")
        shutil.copy(ROOT / "scripts" / "check_result.py", layer / "check_result.py")
        record = problem / "controls" / "results.json"
        if record.is_file():
            shutil.copy(record, layer / "qualification" / "results.json")
        (layer / "problem.json").write_text(json.dumps({
            "name": problem.name, "identity": problem_identity(problem), "verifier_image_id": verifier,
            "metadata": {k: metadata[k] for k in ("family", "version", "parent", "split", "source", "source_license")
                         if k in metadata}}, indent=2) + "\n")
        (Path(tmp) / "Dockerfile").write_text(
            f"FROM {verifier_tag}\n"
            "COPY engineering-evals/ /opt/engineering-evals/\n"
            "ENV PYTHONDONTWRITEBYTECODE=1\n"
            f'LABEL org.engineering-evals.problem="{problem.name}" org.engineering-evals.evaluator="{evaluator}"\n'
            'ENTRYPOINT ["python3", "/opt/engineering-evals/evaluate.py"]\nCMD ["evaluate"]\n')
        tag = f"engineering-evals/{name}:{evaluator[:12]}"
        docker("build", "-q", "-t", tag, tmp)
    return docker("image", "inspect", "--format", "{{.Id}}", tag), verifier


def request_tar(work, inputs=None, inputs_source=None):
    """The request any caller sends: request.json plus work/ (regular files and directories only)."""
    work = Path(work).resolve()
    request = {"contract": entry.REQUEST_CONTRACT}
    if inputs:
        request["inputs"] = inputs
    if inputs_source:
        request["inputs_source"] = inputs_source
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w", format=tarfile.PAX_FORMAT) as archive:
        data = json.dumps(request).encode()
        info = tarfile.TarInfo("request.json")
        info.size = len(data)
        archive.addfile(info, io.BytesIO(data))
        for path in [work, *sorted(work.rglob("*"))]:
            if path.is_symlink() or not (path.is_file() or path.is_dir()):
                raise SystemExit(f"refusing {path}: only regular files and directories can be submitted")
            name = "work/" + path.relative_to(work).as_posix() if path != work else "work"
            info = tarfile.TarInfo(name)
            if path.is_dir():
                info.type, info.mode = tarfile.DIRTYPE, 0o755
                archive.addfile(info)
            else:
                info.size, info.mode = path.stat().st_size, 0o644
                with path.open("rb") as stream:
                    archive.addfile(info, stream)
    return buffer.getvalue(), request


def invoke(image, payload, timeout=3600):
    proc = subprocess.run(["docker", "run", "--rm", "-i", "--network", "none", image], input=payload,
                          capture_output=True, timeout=timeout)
    try:
        response = json.loads(proc.stdout)
    except json.JSONDecodeError:
        response = {"contract": entry.ERROR_CONTRACT, "error": {"kind": "evaluator-failure",
                    "message": f"no JSON response (exit {proc.returncode})"}}
    return proc.returncode, response, proc.stderr


def identity_errors(problem, response, work, request):
    """Checks a careful caller makes: the evaluator is this problem, and it graded exactly this work and these inputs."""
    evaluation = response.get("evaluation") or {}
    errors = []
    if evaluation.get("evaluator_sha256") != entry.evaluator_sha256(problem / "tests"):
        errors.append("evaluator identity differs from the problem's current tests")
    if (evaluation.get("problem") or {}).get("identity") != problem_identity(problem):
        errors.append("evaluator image was built from a different problem version; rebuild it")
    if (evaluation.get("work") or {}).get("sha256") != entry.tree_sha256(work, ignore_cache=False):
        errors.append("evaluated work differs from the submitted work")
    supplied = request.get("inputs")
    if (evaluation.get("instance") or {}).get("supplied_inputs_sha256") != (entry.canonical_sha256(supplied) if supplied else None):
        errors.append("evaluated inputs differ from the supplied inputs")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("build").add_argument("problem", type=Path)
    d = sub.add_parser("describe")
    d.add_argument("problem", type=Path)
    s = sub.add_parser("summary")
    s.add_argument("result", type=Path)
    e = sub.add_parser("export")
    e.add_argument("problem", type=Path)
    e.add_argument("output", type=Path)
    r = sub.add_parser("run")
    r.add_argument("problem", type=Path)
    r.add_argument("work", type=Path)
    r.add_argument("--inputs", type=Path, help="JSON object of instance inputs (parameterised problem types only)")
    r.add_argument("--inputs-source", help="where the inputs came from, recorded in the result")
    r.add_argument("--out", type=Path, help="output directory (default: <work>-evaluation)")
    args = parser.parse_args()

    if args.command == "summary":
        sys.stdout.write(entry.summary(json.loads(args.result.read_text())))
        return 0
    problem = args.problem.resolve()
    image, verifier = build(problem)
    if args.command == "build":
        print(image)
        return 0
    if args.command == "describe":
        print(docker("run", "--rm", "--network", "none", image, "describe"))
        return 0
    if args.command == "export":
        tag = docker("image", "inspect", "--format", "{{index .RepoTags 0}}", image)
        docker("save", "-o", str(args.output), tag)
        print(f"{tag} ({image}) -> {args.output}")
        return 0

    work = args.work.resolve()
    out = (args.out or work.parent / f"{work.name}-evaluation").resolve()
    if out == work or work in out.parents:
        sys.exit("the output directory must be outside the submitted work")
    if (out / "result.json").exists() or (out / "error.json").exists():
        sys.exit(f"{out} already has an evaluation; use a new output directory")
    out.mkdir(parents=True, exist_ok=True)
    inputs = json.loads(args.inputs.read_text()) if args.inputs else None
    payload, request = request_tar(work, inputs, args.inputs_source)
    code, response, log = invoke(image, payload)
    (out / "verifier-log.txt").write_bytes(log[-200000:])
    if code or response.get("contract") == entry.ERROR_CONTRACT:
        (out / "error.json").write_text(json.dumps(response, indent=2) + "\n")
        print(f"{response['error']['kind']}: {response['error']['message']}")
        return code or 3
    (out / "result.json").write_text(json.dumps(response, indent=2) + "\n")
    (out / "summary.md").write_text(entry.summary(response))
    errors = identity_errors(problem, response, work, request)
    for v in response["verdicts"]:
        print(f"{v['requirement']:28s} {v['verdict']:10s} {(v.get('evidence') or '')[:100]}")
    q = response["evaluation"]["qualification"]
    print(f"qualification: {q['status']}; evaluator image {image[:19]}; out {out}")
    for error in errors:
        print("IDENTITY:", error)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
