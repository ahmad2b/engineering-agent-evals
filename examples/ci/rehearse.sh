#!/usr/bin/env bash
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
foundation=$(cd -- "$here/../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
problem=$foundation/problems/cantilever-beam-sizing-stress-verified
python3 - "$tmp" "$problem" <<'PY'
from pathlib import Path
import json, shutil, sys

root, problem = map(Path, sys.argv[1:])
(root / "collection.json").write_text(json.dumps({
    "contract": "engineering-evals/collection@1", "name": "private-ci-rehearsal",
    "entries": [{"id": "beam", "problem": str(problem), "tags": ["structural"]}],
}))
(root / "conditions.json").write_text(json.dumps({"toolchain": "rehearsal-v1"}))
for name, fixture in (("valid", "oracle-minimum"), ("regression", "deflection-only-design")):
    work = root / name / "beam" / "work"
    work.mkdir(parents=True)
    for file in ("beam.inp", "summary.txt"):
        shutil.copyfile(problem / "controls" / fixture / file, work / file)
PY
cd "$tmp"
python3 "$foundation/scripts/collection.py" check collection.json
python3 "$foundation/scripts/collection.py" evaluate collection.json --outputs valid --conditions conditions.json --system demo --version baseline --run-id reference
python3 "$foundation/scripts/collection.py" report records/demo/baseline/reference
"$here/gate.sh" collection.json records/demo/baseline/reference valid conditions.json demo candidate good
status=0
"$here/gate.sh" collection.json records/demo/baseline/reference regression conditions.json demo candidate bad || status=$?
test "$status" -eq 1
python3 - <<'PY'
import json
from pathlib import Path

result = json.loads(Path("records/demo/candidate/bad.compare.json").read_text())
assert result["verdict"] == "fail"
assert any(r["requirement"] == "stress_limit" and r["change"] == "regression"
           for e in result["entries"] for r in e.get("requirements", []))
print("Stored-run baseline: identical work passed; the seeded stress regression failed.")
PY
# Recommended pattern: the baseline is stored as outputs and re-evaluated in the same job as the candidate.
"$here/gate.sh" collection.json valid valid conditions.json demo candidate outputs-good
status=0
"$here/gate.sh" collection.json valid regression conditions.json demo candidate outputs-bad || status=$?
test "$status" -eq 1
echo "Rehearsal passed: both baseline patterns pass identical work and fail the seeded stress regression."
