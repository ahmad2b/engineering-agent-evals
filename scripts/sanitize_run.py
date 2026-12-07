"""Sanitise a run folder before it is committed or shared.

Replaces local absolute paths in run metadata and logs. Scans text artifacts for known credentials and connected-app
tool names while preserving their bytes.

Usage: python3 scripts/sanitize_run.py <run dir> [...]
"""

import re
import sys
from pathlib import Path

ROOT = str(Path(__file__).resolve().parents[1])
HOME = str(Path.home())
SECRETS = re.compile(r"(refresh_token|access_token|id_token|\bsk-[A-Za-z0-9_-]{20,}|\"OPENAI_API_KEY\"\s*:\s*\"[^\"]+\"|mcp__codex_apps__)")
problems = []
for run in sys.argv[1:]:
    path = Path(run)
    for f in [path] if path.is_file() else path.rglob("*"):
        if not f.is_file():
            continue
        if f.name == "auth.json":
            problems.append(f"login file present: {f}")
            continue
        try:
            text = f.read_text()
        except (UnicodeDecodeError, OSError):
            continue
        new = text.replace(ROOT, "<repo>").replace(HOME, "<home>")
        if new != text and "artifacts" not in f.parts:
            f.write_text(new)
        hit = SECRETS.search(new)
        if hit:
            problems.append(f"{f}: {hit.group(0)[:40]}")
print("\n".join(problems) if problems else "sanitized: no credentials or account identifiers found")
sys.exit(1 if problems else 0)
