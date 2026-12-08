"""Grade a submission folder against a problem, with no agent framework involved.

Kept for existing commands. It is the evaluation operation: `python3 scripts/evaluate.py run <problem> <submission>
--out <out>` (see docs/evaluate-contract.md). The submission may be any tree of files and folders. The result is
contract v1 plus an evaluation block (identities, instance, qualification status), with a Markdown summary.

Usage: python3 scripts/grade.py problems/<name> <submission dir> [<out dir>]     (default out: <submission>-grade-<name>, beside it)
Exit code: 0 if the result validates and its identities match (whatever the verdicts), non-zero otherwise.
"""

import subprocess
import sys
from pathlib import Path

if len(sys.argv) < 3:
    sys.exit(__doc__)
problem, submission = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
out = Path(sys.argv[3]).resolve() if len(sys.argv) > 3 else submission.parent / f"{submission.name}-grade-{problem.name}"
sys.exit(subprocess.call([sys.executable, str(Path(__file__).with_name("evaluate.py")), "run", str(problem), str(submission),
                          "--out", str(out)]))
