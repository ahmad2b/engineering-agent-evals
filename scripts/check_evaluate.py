"""Check the evaluation operation on one problem: request safety, path equivalence, instance handling.

  python3 scripts/check_evaluate.py problems/<name> <valid work dir> [--inputs-cases cases.json]

Checks, each against the built evaluator image:
  - unsafe or malformed requests are refused with a structured invalid-request error, grading nothing;
  - a nested work tree keeps its structure: the reported work identity equals the caller's own computation;
  - the command-line client and a direct `docker run` of the image give byte-identical results for the same request;
  - (parameterised types) each listed input case yields its expected qualification status or a refusal.
--inputs-cases is a JSON list of {"name", "inputs", "expect": "<status>" | "invalid-request"}.
Exit 1 if any check fails.
"""
import argparse
import io
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

from evaluate import build, entry, identity_errors, invoke, request_tar

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("problem", type=Path)
parser.add_argument("work", type=Path)
parser.add_argument("--inputs-cases", type=Path)
args = parser.parse_args()
problem = args.problem.resolve()
image, _ = build(problem)
failures = []


def report(name, ok, detail=""):
    print(f"{'OK ' if ok else 'BAD'} {name:42s} {detail}"[:200])
    if not ok:
        failures.append(name)


def crafted(members, request=None):
    """A hand-made tar, for requests a well-behaved client would never send."""
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w") as archive:
        if request is not False:
            body = json.dumps(request or {"contract": entry.REQUEST_CONTRACT}).encode()
            info = tarfile.TarInfo("request.json")
            info.size = len(body)
            archive.addfile(info, io.BytesIO(body))
        for name, kind, data in members:
            info = tarfile.TarInfo(name)
            if kind == "file":
                info.size = len(data)
                archive.addfile(info, io.BytesIO(data))
            elif kind == "dir":
                info.type = tarfile.DIRTYPE
                archive.addfile(info)
            else:
                info.type = {"symlink": tarfile.SYMTYPE, "hardlink": tarfile.LNKTYPE, "fifo": tarfile.FIFOTYPE}[kind]
                info.linkname = data
                archive.addfile(info)
    return buffer.getvalue()


summary_file = (args.work / "summary.txt").read_bytes() if (args.work / "summary.txt").is_file() else b"x"
unsafe = {
    "symlink in work": crafted([("work", "dir", None), ("work/link", "symlink", "/etc/passwd")]),
    "hard link in work": crafted([("work", "dir", None), ("work/a", "file", b"a"), ("work/b", "hardlink", "work/a")]),
    "fifo in work": crafted([("work", "dir", None), ("work/pipe", "fifo", "")]),
    "parent path escape": crafted([("work/../../etc/evil", "file", b"x")]),
    "absolute path": crafted([("/etc/evil", "file", b"x")]),
    "unexpected top-level entry": crafted([("work", "dir", None), ("tests/grade.py", "file", b"print('owned')")]),
    "duplicate entry": crafted([("work/summary.txt", "file", summary_file), ("work/summary.txt", "file", b"0,0,0")]),
    "missing request.json": crafted([("work/summary.txt", "file", summary_file)], request=False),
    "unknown request field": crafted([("work", "dir", None)], {"contract": entry.REQUEST_CONTRACT, "references": {"minimum_height_mm": 1}}),
    "wrong request contract": crafted([("work", "dir", None)], {"contract": "engineering-evals/evaluate-request@9"}),
    "not a tar": b"this is not a tar archive",
}
for name, payload in unsafe.items():
    code, response, _ = invoke(image, payload, problem=problem)
    kind = response.get("error", {}).get("kind")
    report(f"refuses: {name}", code == 2 and kind == "invalid-request", response.get("error", {}).get("message", ""))

with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp) / "work"
    shutil.copytree(args.work, work)
    (work / "appendix" / "figures").mkdir(parents=True)
    (work / "appendix" / "figures" / "load-case.txt").write_text("nested deliverable\n")
    payload, request = request_tar(work)
    code, cli, _ = invoke(image, payload, problem=problem)
    report("nested work evaluated", code == 0 and "verdicts" in cli, cli.get("error", {}).get("message", ""))
    if code == 0:
        report("work and evaluator identities match caller", not identity_errors(problem, cli, work, request),
               "; ".join(identity_errors(problem, cli, work, request)))
        report("nested file counted", cli["evaluation"]["work"]["files"] == sum(1 for p in work.rglob("*") if p.is_file()))
        direct = subprocess.run(["docker", "run", "--rm", "-i", "--network", "none", image], input=payload,  # no extra flags
                                capture_output=True, timeout=1800)
        same = json.dumps(json.loads(direct.stdout), sort_keys=True) == json.dumps(cli, sort_keys=True)
        report("CLI client and direct image give identical results", same)
        evidence = Path(tmp) / "evidence"
        (evidence / "agent").mkdir(parents=True)
        (evidence / "agent" / "trajectory.json").write_text('{"steps": []}\n')
        payload_e, request_e = request_tar(work, None, None, evidence)
        code_e, with_evidence, _ = invoke(image, payload_e, problem=problem)
        recorded = (with_evidence.get("evaluation") or {}).get("evidence") or {}
        report("execution evidence kept apart and identified", code_e == 0
               and recorded.get("sha256") == entry.tree_sha256(evidence, ignore_cache=False)
               and with_evidence["evaluation"]["work"] == cli["evaluation"]["work"]
               and not identity_errors(problem, with_evidence, work, request_e, evidence))
        summary = subprocess.run(["docker", "run", "--rm", "-i", "--network", "none", image, "summary"],
                                 input=json.dumps(cli).encode(), capture_output=True).stdout.decode()
        report("image summary equals the host summary", summary == entry.summary(cli))

if args.inputs_cases:
    for case in json.loads(args.inputs_cases.read_text()):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp) / "work"
            shutil.copytree(args.work, work)
            payload, _ = request_tar(work, case["inputs"], f"check_evaluate: {case['name']}")
            code, response, _ = invoke(image, payload, problem=problem)
            got = response.get("error", {}).get("kind") if code else response["evaluation"]["qualification"]["status"]
            detail = response.get("error", {}).get("message", "") if code else response["evaluation"]["qualification"]["basis"]
            report(f"inputs: {case['name']} -> {case['expect']}", got == case["expect"], f"got {got}: {detail}")

print(f"{'all checks passed' if not failures else f'{len(failures)} check(s) failed'}")
sys.exit(1 if failures else 0)
