#!/usr/bin/env bash
# Set up private adopter evidence outside the checkout. No model calls.
set -euo pipefail
repo=$(cd "$(dirname "$0")/../.." && pwd)
target=${1:?Choose a new absolute fixture directory outside the checkout}
if [[ "$target" != /* || -e "$target" ]]; then echo "Choose a new absolute fixture directory" >&2; exit 2; fi
python3 - "$repo" "$target" <<'PY'
import json, shutil, sys
from pathlib import Path
repo, target = map(Path, sys.argv[1:])
repo, target = repo.resolve(), target.resolve()
assert not target.is_relative_to(repo)
target.mkdir(parents=True)
(target/"team").mkdir()
(target/"orders").mkdir()
beam = repo/"problems/cantilever-beam-sizing-stress-verified"
parametric = repo/"problems/cantilever-beam-sizing-parametric"
filter_type = repo/"problems/antialias-filter-design"
inputs = {"length_mm": 150, "section_width_mm": 12, "youngs_modulus_mpa": 69000, "poisson_ratio": 0.33,
          "tip_load_n": 55, "max_tip_deflection_mm": 1, "max_root_stress_mpa": 40}

def save(file, data):
    file.write_text(json.dumps(data, indent=2)+"\n")

for arm, load in (("baseline", 55), ("candidate", 60)):
    save(target/"team"/(arm+".json"), {"contract": "engineering-evals/collection@1", "name": "Private design reviews",
        "entries": [
            {"id": "lightweight-beam", "problem": str(beam), "tags": ["structural", "sizing"]},
            {"id": "revised-beam", "problem": str(beam), "tags": ["structural", "sizing"]},
            {"id": "revised-load", "problem": str(parametric), "tags": ["structural", "caller-instance"],
             "inputs": {**inputs, "tip_load_n": load}, "inputs_source": "Private load schedule"},
            {"id": "filter-package", "problem": str(filter_type), "tags": ["electrical"]},
        ]})
    save(target/"team"/f"{arm}-conditions.json", {"toolchain": "review-v1", "model": f"designer-{arm}"})
    for entry, control in (("lightweight-beam", "oracle-minimum" if arm=="baseline" else "deflection-only-design"),
                           ("revised-beam", "deflection-only-design" if arm=="baseline" else "oracle-minimum"),
                           ("revised-load", "oracle-minimum")):
        work = target/"team"/"outputs"/arm/entry/"work"
        work.mkdir(parents=True)
        for name in ("beam.inp", "summary.txt"):
            shutil.copyfile(beam/"controls"/control/name, work/name)
save(target/"inputs.json", inputs)
save(target/"workspace.json", {"roots": {"team": "./team", "orders": "./orders"},
    "collections": {"private": "./team/candidate.json"}, "results": {"orders": "./orders"}})
(target/"orders"/"empty-work").mkdir()
(target/"orders"/"execution").mkdir()
save(target/"orders"/"execution"/"fixture.json", {"source": "synthetic evidence for workspace verification"})
shutil.copytree(filter_type/"controls"/"oracle-design", target/"orders"/"filter-work",
                ignore=shutil.ignore_patterns("expected.json"))
PY
collection=$repo/scripts/collection.py
for side in baseline candidate; do
  python3 "$collection" evaluate "$target/team/$side.json" --system designer --version "$side" --run-id demo \
    --outputs "$target/team/outputs/$side" --conditions "$target/team/$side-conditions.json"
done
rc=0
python3 "$collection" compare "$target/team/records/designer/baseline/demo" "$target/team/records/designer/candidate/demo" \
  --out "$target/team/comparison.json" || rc=$?
test "$rc" -eq 1
python3 "$repo/scripts/evaluate.py" run "$repo/problems/cantilever-beam-sizing-parametric" "$target/orders/empty-work" \
  --inputs "$target/inputs.json" --inputs-source 'Order SO-1055 load schedule' --evidence "$target/orders/execution" --out "$target/orders/SO-1055"
mv "$target/orders/SO-1055/result.json" "$target/orders/SO-1055/evaluation.json"
python3 "$repo/scripts/evaluate.py" run "$repo/problems/antialias-filter-design" "$target/orders/filter-work" \
 --inputs-source 'Filter package QA' --out "$target/orders/Filter-QA"
mv "$target/orders/Filter-QA/result.json" "$target/orders/Filter-QA/evaluation.json"
printf 'EVALS_CONFIG=%s/workspace.json\n' "$target"
