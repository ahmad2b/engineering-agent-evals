"""Grade a submission folder against a problem, with no agent framework involved.

The problem's own verifier image and tests/test.sh are used, exactly as in Harbor runs and control checks: the folder's
files are placed at the problem's deliverable location (/home/user/Desktop), the grader runs, and the contract-v1
result is written to <out> and validated. Use it for externally produced work, other agent frameworks, or re-grading.

Usage: python3 scripts/grade.py problems/<name> <submission dir> [<out dir>]     (default out: <submission>/grade-<name>)
Exit code: 0 if the result validates against the contract (whatever the verdicts), 1 otherwise.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_result  # noqa: E402
from evidence import problem_identity, tree_sha256  # noqa: E402

problem, sub = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
out = Path(sys.argv[3]).resolve() if len(sys.argv) > 3 else sub / f"grade-{problem.name}"
out.mkdir(parents=True, exist_ok=True)
if (out / "result.json").exists():
    sys.exit(f"{out} already has a grading; use a new output directory")
identity = problem_identity(problem)
image_id = subprocess.check_output(["docker", "build", "-q", str(problem / "tests")], text=True).strip()
with tempfile.TemporaryDirectory() as tmp:
    staged = Path(tmp) / "Desktop"
    staged.mkdir()
    for f in sub.iterdir():
        if f.is_file():
            (staged / f.name).write_bytes(f.read_bytes())
    submission = tree_sha256(staged)
    # stdin carries a tar of the submission, so no host paths are mounted and no container is left behind.
    tar = subprocess.run(["tar", "-C", str(staged), "-cf", "-", "."], capture_output=True, check=True).stdout
    script = ("mkdir -p /home/user/Desktop && tar -C /home/user/Desktop -xf - && bash /tests/test.sh >/dev/stderr 2>&1; "
              "cat /logs/verifier/result.json")
    proc = subprocess.run(["docker", "run", "--rm", "-i", "--network", "none", image_id, "bash", "-c", script], input=tar, capture_output=True, timeout=3600)
(out / "verifier-log.txt").write_bytes(proc.stderr[-200000:])
try:
    result = json.loads(proc.stdout)
except json.JSONDecodeError:
    sys.exit(f"grader produced no result; see {out / 'verifier-log.txt'}")
if (problem_identity(problem) != identity or result.get("grader", {}).get("inputs_sha256") != identity["files"]["tests"]
        or result.get("submission_sha256") != submission):
    sys.exit("grading identity differs from the problem or staged submission")
result["execution"] = {"problem": identity, "verifier_image_id": image_id, "submission_sha256": submission}
(out / "result.json").write_text(json.dumps(result, indent=2))
errors = check_result.check(str(out / "result.json"))
for v in result["verdicts"]:
    print(f"{v['requirement']:28s} {v['verdict']:10s} {(v.get('evidence') or '')[:110]}")
print("contract:", "ok" if not errors else errors)
sys.exit(1 if errors else 0)
