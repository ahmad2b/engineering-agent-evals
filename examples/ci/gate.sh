#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -ne 7 ]; then
  echo "Usage: $0 MANIFEST BASELINE OUTPUTS CONDITIONS SYSTEM VERSION RUN_ID" >&2
  exit 2
fi
foundation=$(cd -- "$(dirname -- "$0")/../.." && pwd)
collection=$foundation/scripts/collection.py
python3 "$collection" evaluate "$1" --outputs "$3" --conditions "$4" --system "$5" --version "$6" --run-id "$7" || exit 2
run=$(python3 - "$1" "$5" "$6" "$7" <<'PY'
import json, sys
from pathlib import Path

manifest = Path(sys.argv[1]).resolve()
records = json.loads(manifest.read_text()).get("records", "records")
print((manifest.parent / records).resolve().joinpath(*sys.argv[2:]))
PY
)
python3 "$collection" compare "$2" "$run" --policy "${EVAL_POLICY:-$foundation/examples/ci/policy.json}" --out "$run.compare.json"
