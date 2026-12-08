"""A minimal external executor: the integration boundary an adopter writes, with a scripted 'system'.

It reads only the task pack (tasks.json) and writes only the outputs layout plus run-meta.json. The 'system' here is a
folder of prepared designs per problem (for example, the files another run produced), so the same work can be pushed
through different executors and compared. Replace `produce()` with a call to your own system.

  python3 scripted_executor.py <task pack> <outputs> --designs DIR --system NAME --version V --attempt N
"""
import argparse
import json
import shutil
from pathlib import Path


def produce(task: dict, pack: Path, designs: Path, work: Path) -> bool:
    """The only system-specific part: put this task's deliverables into `work`. Returns False when nothing was produced."""
    source = designs / task["problem"]
    if not source.is_dir():
        return False
    shutil.copytree(source, work)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("pack", type=Path)
    p.add_argument("outputs", type=Path)
    p.add_argument("--designs", type=Path, required=True)
    p.add_argument("--system", required=True)
    p.add_argument("--version", required=True)
    p.add_argument("--attempt", default="1")
    p.add_argument("--condition", action="append", default=[], help="key=value, recorded with the run")
    args = p.parse_args()
    tasks = json.loads((args.pack / "tasks.json").read_text())
    assert tasks["contract"] == "engineering-evals/task-pack@1", "not a task pack"
    args.outputs.mkdir(parents=True)
    for task in tasks["tasks"]:
        work = args.outputs / task["submission"]["work"].removeprefix("outputs/").rstrip("/")
        work.parent.mkdir(parents=True, exist_ok=True)
        produced = produce(task, args.pack, args.designs, work)
        print(f"{task['id']}: {'delivered' if produced else 'no output'}")
    conditions = dict(c.split("=", 1) for c in args.condition)
    (args.outputs / "run-meta.json").write_text(json.dumps({
        "contract": "engineering-evals/run-meta@1", "system": {"name": args.system, "version": args.version},
        "conditions": {"executor": "scripted", **conditions}, "attempt": str(args.attempt)}, indent=2) + "\n")


if __name__ == "__main__":
    main()
