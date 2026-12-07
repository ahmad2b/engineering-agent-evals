"""Run a problem's controls through its own verifier (same image and test.sh Harbor uses) and compare verdicts.

For each problems/<problem>/controls/<case>/: copy the deliverables (an optional "base" folder named in
expected.json, minus any "remove" files, overlaid by the case's own files except expected.json) to
/home/user/Desktop in a fresh verifier container, run /tests/test.sh, read /logs/verifier/result.json and
check its verdicts against expected.json ({"expect": {req: verdict}, "others": "pass"|"any"}).
Writes problems/<problem>/controls/results.json. Passing controls is evidence of validity, not proof.

Usage: python3 scripts/check_controls.py problems/<problem> [case ...]
"""

import json
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_result  # noqa: E402  (contract validation of every control result)

problem = Path(sys.argv[1]).resolve()
only = set(sys.argv[2:])
image = f"{problem.name}-verifier:local"
subprocess.run(["docker", "build", "-q", "-t", image, str(problem / "tests")], check=True, capture_output=True)
digest = subprocess.run(["docker", "image", "inspect", "-f", "{{.Id}}", image], capture_output=True, text=True).stdout.strip()

rows, all_ok = [], True
for case in sorted(p for p in (problem / "controls").iterdir() if (p / "expected.json").exists()):
    if only and case.name not in only:
        continue
    expected = json.loads((case / "expected.json").read_text())
    name = f"ctl-{problem.name}-{case.name}"[:60]
    subprocess.run(["docker", "rm", "-f", name], capture_output=True)
    subprocess.run(["docker", "create", "--name", name, image, "bash", "/tests/test.sh"], check=True, capture_output=True)
    with tempfile.TemporaryDirectory() as tmp:
        staged = Path(tmp) / "Desktop"
        staged.mkdir()
        # Optional base deliverables (e.g. a large reference solution) overlaid by the case's own files;
        # "remove" deletes named base files. Keeps controls small for many-file assignments.
        if expected.get("base"):
            for f in (case / expected["base"]).resolve().iterdir():
                if f.is_file():
                    (staged / f.name).write_bytes(f.read_bytes())
        for removed in expected.get("remove", []):
            (staged / removed).unlink(missing_ok=True)
        for f in case.iterdir():
            if f.name != "expected.json" and f.is_file():
                (staged / f.name).write_bytes(f.read_bytes())
        subprocess.run(["docker", "cp", f"{staged}/.", f"{name}:/home/user/Desktop"], check=True, capture_output=True)
        subprocess.run(["docker", "start", "-a", name], capture_output=True, text=True, timeout=1800)
        out = Path(tmp) / "result.json"
        cp = subprocess.run(["docker", "cp", f"{name}:/logs/verifier/result.json", str(out)], capture_output=True)
        result = json.loads(out.read_text()) if cp.returncode == 0 else None
        contract_errors = check_result.check(str(out)) if result and result.get("contract") else ["result has no contract"] if result else []
    subprocess.run(["docker", "rm", "-f", name], capture_output=True)
    if result is None:
        rows.append({"case": case.name, "ok": False, "problem": "no result.json"})
        all_ok = False
        continue
    got = {v["requirement"]: v["verdict"] for v in result["verdicts"]}
    mismatches = []
    for req, want in expected["expect"].items():
        if got.get(req) != want:
            mismatches.append(f"{req}: expected {want}, got {got.get(req)}")
    if expected.get("others") == "pass":
        for req, verdict in got.items():
            if req not in expected["expect"] and verdict not in ("pass", "measured"):
                mismatches.append(f"{req}: expected pass, got {verdict}")
    mismatches += [f"contract: {e}" for e in contract_errors]
    ok = not mismatches
    all_ok &= ok
    conflicts = [v["requirement"] for v in result["verdicts"] if v.get("conflict")]
    rows.append({"case": case.name, "truth": expected["truth"], "ok": ok, "mismatches": mismatches,
                 "verdicts": got, "conflicts": conflicts})
    print(f"{'OK  ' if ok else 'MISS'} {case.name:24s} {'; '.join(mismatches) or ''}")

# Coverage: every judged non-objective requirement should have at least one control expected to fail it.
declared = json.loads((problem / "tests" / "requirements.json").read_text())["requirements"]
failing = {k for c in (problem / "controls").glob("*/expected.json") for k, v in json.loads(c.read_text())["expect"].items() if v == "fail"}
uncovered = [r["id"] for r in declared if r["kind"] != "objective" and r.get("measurable", True) and r["id"] not in failing]
print("coverage:", "every judged requirement has a failing control" if not uncovered else f"no failing control for {uncovered}")
results_path = problem / "controls" / "results.json"
if only and results_path.exists():  # partial rerun: keep the other cases' latest results
    previous = {c["case"]: c for c in json.loads(results_path.read_text())["cases"]}
    previous.update({r["case"]: r for r in rows})
    rows = [previous[k] for k in sorted(previous)]
    all_ok = all(r["ok"] for r in rows)
results_path.write_text(json.dumps({
    "problem": problem.name, "date_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "verifier_image_id": digest, "all_ok": all_ok, "uncovered_requirements": uncovered, "cases": rows}, indent=2))
print(f"{sum(r['ok'] for r in rows)}/{len(rows)} controls behaved as expected")
sys.exit(0 if all_ok else 1)
