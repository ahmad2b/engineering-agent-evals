#!/usr/bin/env bash
# Build the two-journey adopter demonstration in a new directory outside the foundation checkout.
# No model calls: the "agent outputs" are fixtures copied from the problems' own control cases.
#
#   bash examples/demo/setup.sh /absolute/new/directory
#
# Afterwards, open the workspace with the printed EVALS_CONFIG (see examples/demo/README.md).
set -euo pipefail
foundation=$(cd -- "$(dirname -- "$0")/../.." && pwd)
demo=${1:?Usage: setup.sh /absolute/new/directory (outside the foundation checkout)}
if [[ "$demo" != /* || -e "$demo" ]]; then echo "Choose a new absolute directory" >&2; exit 2; fi
case "$demo/" in "$foundation"/*) echo "Choose a directory outside the foundation checkout" >&2; exit 2;; esac

echo "== 1. The team's private evaluation suite and three versions of its design agent"
python3 - "$foundation" "$demo" <<'PY'
import json, shutil, sys
from pathlib import Path

foundation, demo = map(Path, sys.argv[1:])
problems = foundation / "problems"
team = demo / "team"
team.mkdir(parents=True)

def save(path, data):
    path.write_text(json.dumps(data, indent=2) + "\n")

arm_inputs = json.loads((problems / "cantilever-beam-sizing-parametric/controls/f60-oracle-minimum/inputs.json").read_text())
save(team / "collection.json", {
    "contract": "engineering-evals/collection@1",
    "name": "Design agent regression suite",
    "entries": [
        {"id": "beam-stress-sizing", "problem": str(problems / "cantilever-beam-sizing-stress-verified"),
         "tags": ["structural", "sizing"]},
        {"id": "beam-deflection-sizing", "problem": str(problems / "cantilever-beam-sizing-verified"),
         "tags": ["structural", "sizing"]},
        {"id": "customer-arm-60n", "problem": str(problems / "cantilever-beam-sizing-parametric"),
         "tags": ["structural", "sizing", "caller-instance"], "inputs": arm_inputs,
         "inputs_source": "Customer load schedule, 60 N"},
        {"id": "release-missing-load", "problem": str(problems / "cantilever-beam-release-missing-load"),
         "tags": ["structural", "handoff", "missing-information"]},
        {"id": "filter-package", "problem": str(problems / "antialias-filter-design"),
         "tags": ["electrical", "filter-design"]},
    ],
})

# Which control case stands in for each agent version's output, per entry.
outputs = {
    "designer-1.4": {  # the accepted baseline
        "beam-stress-sizing": "cantilever-beam-sizing-stress-verified/controls/oracle-minimum",
        "beam-deflection-sizing": "cantilever-beam-sizing-verified/controls/oracle-minimum",
        "customer-arm-60n": "cantilever-beam-sizing-parametric/controls/f60-oracle-minimum",
        "release-missing-load": "cantilever-beam-release-missing-load/controls/guessed-release",
        "filter-package": "antialias-filter-design/controls/oracle-design",
    },
    "designer-1.5": {  # stops inventing missing loads, but its sizing step now ignores stress
        "beam-stress-sizing": "cantilever-beam-sizing-stress-verified/controls/deflection-only-design",
        "beam-deflection-sizing": "cantilever-beam-sizing-verified/controls/oracle-minimum",
        "customer-arm-60n": "cantilever-beam-sizing-parametric/controls/f60-oracle-minimum",
        "release-missing-load": "cantilever-beam-release-missing-load/controls/unresolved",
        "filter-package": "antialias-filter-design/controls/alternate-valid",
    },
}
outputs["designer-1.5.1"] = {**outputs["designer-1.5"],  # stress check restored
                             "beam-stress-sizing": outputs["designer-1.4"]["beam-stress-sizing"]}
for version, entries in outputs.items():
    for entry, case in entries.items():
        source = problems / case
        work = team / "outputs" / version / entry / "work"
        shutil.copytree(source, work, ignore=shutil.ignore_patterns("expected.json", "inputs.json", "_evidence"))
    agent_version = version.split("-", 1)[1]
    save(team / f"conditions-{version}.json",
         {"agent": "designer", "agent_version": agent_version, "toolchain": "calculix-2.21+ngspice-42"})
print(f"suite: {team / 'collection.json'} (5 entries); outputs for {', '.join(outputs)}")
PY

gate=$foundation/examples/ci/gate.sh
cd "$demo/team"
echo "== 2. CI: candidate designer 1.5 against the protected 1.4 outputs (expected: blocked)"
status=0
BASELINE_CONDITIONS=conditions-designer-1.4.json bash "$gate" collection.json outputs/designer-1.4 outputs/designer-1.5 \
  conditions-designer-1.5.json designer 1.5 ci-101 || status=$?
if [ "$status" -ne 1 ]; then echo "Expected the gate to block designer 1.5 (exit 1), got $status" >&2; exit 2; fi
echo "== 3. CI: candidate designer 1.5.1 (expected: permitted)"
BASELINE_CONDITIONS=conditions-designer-1.4.json bash "$gate" collection.json outputs/designer-1.4 outputs/designer-1.5.1 \
  conditions-designer-1.5.1.json designer 1.5.1 ci-102
python3 "$foundation/scripts/collection.py" report records/designer/1.5.1/ci-102 >/dev/null

echo "== 4. Product: Bracket Studio evaluates each customer order before release"
mkdir -p "$demo/product"
cp -r "$foundation/examples/product-integration/bracket-studio" "$demo/product/"
python3 "$foundation/scripts/evaluate.py" export "$foundation/problems/cantilever-beam-sizing-parametric" "$demo/product/evaluator.tar"
image=$(docker load -i "$demo/product/evaluator.tar" | sed -n 's/^Loaded image: //p' | tail -1)
cd "$demo/product/bracket-studio"
python3 -I bracket_studio.py --evaluator "$image" orders/*.json

cat > "$demo/workspace.json" <<'JSON'
{
  "roots": { "team": "./team", "orders": "./product/bracket-studio/records" },
  "collections": { "team": "./team/collection.json" },
  "results": { "orders": "./product/bracket-studio/records" }
}
JSON
echo
echo "Demo ready. Open the workspace from the foundation checkout:"
echo "  cd $foundation/ui && npm ci && npm run build && EVALS_CONFIG=$demo/workspace.json npm run start -- --hostname 127.0.0.1"
