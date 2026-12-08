#!/usr/bin/env bash
# Gate a candidate against a baseline on a collection. Exit 0 permits the change, 1 is a policy violation,
# 2 a setup or evaluation error.
#
# BASELINE is either:
#   - a folder of baseline OUTPUTS (<entry-id>/work, optional evidence/): recommended. Both baseline and candidate
#     are evaluated in this job, by the same evaluator images, so their results are comparable by construction.
#   - a stored baseline RUN (a folder with run.json): only comparable when its verifier runtimes match this
#     machine's. A fresh image build on another machine changes the runtime fingerprint, and compare then reports
#     every entry as not comparable (and fails), rather than comparing evidence from different runtimes.
set -euo pipefail
if [ "$#" -ne 7 ]; then
  echo "Usage: $0 MANIFEST BASELINE OUTPUTS CONDITIONS SYSTEM VERSION RUN_ID" >&2
  exit 2
fi
foundation=$(cd -- "$(dirname -- "$0")/../.." && pwd)
collection=$foundation/scripts/collection.py
records_of() {
  python3 - "$1" "$2" "$3" "$4" <<'PY'
import json, sys
from pathlib import Path

manifest = Path(sys.argv[1]).resolve()
records = json.loads(manifest.read_text()).get("records", "records")
print((manifest.parent / records).resolve().joinpath(*sys.argv[2:]))
PY
}
baseline=$2
if [ ! -f "$baseline/run.json" ]; then
  # Baseline outputs: evaluate them now, with the candidate's evaluator images and conditions.
  python3 "$collection" evaluate "$1" --outputs "$baseline" --conditions "${BASELINE_CONDITIONS:-$4}" \
    --system "$5" --version baseline --run-id "$7" || exit 2
  baseline=$(records_of "$1" "$5" baseline "$7")
fi
python3 "$collection" evaluate "$1" --outputs "$3" --conditions "$4" --system "$5" --version "$6" --run-id "$7" || exit 2
run=$(records_of "$1" "$5" "$6" "$7")
python3 "$collection" compare "$baseline" "$run" --policy "${EVAL_POLICY:-$foundation/examples/ci/policy.json}" --out "$run.compare.json"
