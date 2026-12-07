"""Copy shared/evalkit.py into every problem's tests/ (problems stay independently executable).

Usage: python3 scripts/sync_shared.py          # write copies
       python3 scripts/sync_shared.py --check  # exit 1 if any copy differs (use before committing)
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
canonical = (ROOT / "shared" / "evalkit.py").read_bytes()
bad = []
for tests in sorted(ROOT.glob("problems/*/tests")):
    if not (tests / "requirements.json").exists():
        continue
    target = tests / "evalkit.py"
    if "--check" in sys.argv:
        if not target.exists() or target.read_bytes() != canonical:
            bad.append(str(target.relative_to(ROOT)))
    else:
        target.write_bytes(canonical)
        print("synced", target.relative_to(ROOT))
if bad:
    print("out of date:", *bad, sep="\n  ")
    sys.exit(1)
