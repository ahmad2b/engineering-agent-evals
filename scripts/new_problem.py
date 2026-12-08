"""Copy the working authoring template and vendor the checkout's grading helper."""
import argparse
import json
import re
import shutil
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="new problem directory; its name becomes the problem ID")
    args = parser.parse_args()
    dest = args.destination.absolute()
    name = dest.name
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name):
        parser.error("directory name must be a lowercase slug, such as sheet-mass-budget")
    if dest.exists() or dest.is_symlink():
        parser.error("destination already exists; choose a new directory")
    try:
        dest.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
            problem = Path(tmp) / name
            shutil.copytree(ROOT / "templates/problem", problem,
                            ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "results.json"))
            shutil.copyfile(ROOT / "shared/evalkit.py", problem / "tests/evalkit.py")
            requirements = problem / "tests/requirements.json"
            data = json.loads(requirements.read_text())
            data["problem"]["name"] = name
            requirements.write_text(json.dumps(data, indent=2) + "\n")
            task = problem / "task.toml"
            task.write_text(task.read_text().replace('name = "engineering-evals/problem"', f'name = "engineering-evals/{name}"')
                            .replace('family = "problem"', f'family = "{name}"'))
            # Reserve the name exclusively before publishing the populated directory.
            dest.mkdir()
            try:
                problem.rename(dest)
            except OSError:
                dest.rmdir()
                raise
    except OSError as exc:
        parser.error(str(exc))
    print(f"Created {dest}. Run lint_problem.py, then check_controls.py.")


if __name__ == "__main__":
    main()
