"""Sanitise a run folder before it is committed or shared.

Replaces local absolute paths with placeholders, and fails (exit 1) if it finds credentials or account identifiers
(tokens, login files, connected-app tool names) so they are never published. Text files only; edits in place.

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
    for f in Path(run).rglob("*"):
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
        if new != text:
            f.write_text(new)
        hit = SECRETS.search(new)
        if hit:
            problems.append(f"{f}: {hit.group(0)[:40]}")
print("\n".join(problems) if problems else "sanitized: no credentials or account identifiers found")
sys.exit(1 if problems else 0)
