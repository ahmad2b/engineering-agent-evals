"""A real external executor without Harbor: Codex CLI driven from the task pack.

The integration boundary an adopter owns:
  - build the task's engineering environment from the task pack (its environment/Dockerfile);
  - layer the agent on top in an executor-owned image (the problem never installs an agent);
  - run the agent on the task's instruction with the working directory mounted, then copy what it left to
    outputs/<id>/work, its JSON event stream to outputs/<id>/evidence, and write run-meta.json.

Credentials: the local Codex login (~/.codex/auth.json) is copied into a temporary CODEX_HOME mounted into the container,
as Harbor's Codex agent does. Network: the container uses Docker's default network (the agent needs its model API).

  python3 codex_cli_executor.py <task pack> <outputs> --system NAME --version V [--attempt N] [--model M]
"""
import argparse
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

AGENT_LAYER = """FROM {base}
USER root
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends nodejs npm ripgrep \\
    && npm install -g @openai/codex@{codex} && rm -rf /var/lib/apt/lists/*
"""


def docker(*args, **kw):
    return subprocess.run(["docker", *args], check=True, capture_output=True, text=True, **kw).stdout.strip()


def images(pack: Path, task: dict, codex: str):
    base = f"evals-task-env/{task['id']}:latest"
    docker("build", "-q", "-t", base, str(pack / Path(task["environment"]["dockerfile"]).parent))
    agent = f"evals-task-agent/{task['id']}:codex-{codex}"
    with tempfile.TemporaryDirectory() as ctx:
        (Path(ctx) / "Dockerfile").write_text(AGENT_LAYER.format(base=base, codex=codex))
        docker("build", "-q", "-t", agent, ctx)
    return agent


def preflight(image: str, folder: Path, home: Path, workdir: str, user: str):
    """Zero-cost check, run exactly as the agent will run (same image, user and mounts), before any model call.

    Catches what otherwise wastes a model run: unshared mount paths, a container user who cannot reach or write the
    working directory, or a missing agent binary."""
    probe = ("umask 0000 && cd " + workdir + " && touch .evals-probe && test -r .evals-probe && rm .evals-probe"
             " && touch /codex/.evals-probe && rm /codex/.evals-probe && command -v codex >/dev/null && echo ok")
    proc = subprocess.run(["docker", "run", "--rm", "-u", user, "-e", "HOME=/tmp", "-v", f"{folder}:{workdir}", "-v", f"{home}:/codex",
                           "-w", "/", image, "bash", "-c", probe], capture_output=True, text=True, timeout=120)
    return proc.returncode == 0 and proc.stdout.strip().endswith("ok"), (proc.stdout + proc.stderr).strip()[-2000:]


def run_task(pack: Path, task: dict, outputs: Path, model: str, effort: str, codex: str, preflight_only=False):
    target = outputs / task["submission"]["work"].removeprefix("outputs/").rstrip("/")
    evidence = outputs / task["submission"]["evidence"].removeprefix("outputs/").rstrip("/")
    evidence.mkdir(parents=True)
    image = images(pack, task, codex)
    workdir = task["environment"]["workdir"]
    # Staged under the home cache: Docker Desktop only mounts shared paths, and /tmp is not shared by default.
    staging = Path.home() / ".cache" / "evals-executor"
    staging.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=f"{task['id']}-", dir=staging) as tmp:
        folder, home = Path(tmp) / "work", Path(tmp) / "codex-home"
        folder.mkdir()
        home.mkdir()
        # Docker Desktop shares host folders through its VM, so the container user may not own the mount: make it writable.
        os.chmod(folder, 0o777)
        os.chmod(home, 0o777)
        shutil.copyfile(Path.home() / ".codex" / "auth.json", home / "auth.json")
        for item in task["inputs"]:  # inputs inside the working directory are copied; reference paths are in the image
            if item["place_at"].rstrip("/").startswith(workdir.rstrip("/")):
                rel = item["place_at"][len(workdir.rstrip("/")):].lstrip("/")
                src = pack / item["path"]
                dest = folder / rel if rel else folder
                (shutil.copytree(src, dest, dirs_exist_ok=True) if src.is_dir() else shutil.copyfile(src, dest))
        user = task.get("agent_user", "user")
        ready, detail = preflight(image, folder, home, workdir, user)
        (evidence / "preflight.txt").write_text(("ok" if ready else "FAILED") + "\n" + detail + "\n")
        if not ready or preflight_only:
            return False, "preflight ok" if ready else f"preflight failed: {detail.splitlines()[-1] if detail else 'no output'}"
        instruction = (pack / task["instruction"]).read_text()
        # Run as the environment's own user (its home holds the working directory); a permissive umask keeps every file
        # the agent creates readable and removable from the host afterwards.
        command = ["docker", "run", "--rm", "-u", user, "-e", "HOME=/tmp", "-e", "CODEX_HOME=/codex",
                   "-e", f"TASK_INSTRUCTION={instruction}", "-v", f"{folder}:{workdir}", "-v", f"{home}:/codex", "-w", workdir, image,
                   "bash", "-c", "umask 0000 && exec codex exec --json --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox "
                   f"-m {model} -c model_reasoning_effort={effort} \"$TASK_INSTRUCTION\""]
        with (evidence / "codex-events.jsonl").open("w") as log:
            proc = subprocess.run(command, stdout=log, stderr=subprocess.PIPE, text=True, timeout=task.get("timeout_sec") or 1800)
        (evidence / "agent.json").write_text(json.dumps({"exit_code": proc.returncode, "stderr_tail": proc.stderr[-4000:]}, indent=2))
        produced = any(folder.iterdir())
        if produced:
            shutil.copytree(folder, target)
        return produced, proc.returncode


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("pack", type=Path)
    p.add_argument("outputs", type=Path)
    p.add_argument("--system", required=True)
    p.add_argument("--version", required=True)
    p.add_argument("--attempt", default="1")
    p.add_argument("--model", default="gpt-6.2-sol")
    p.add_argument("--effort", default="medium")
    p.add_argument("--codex", default="0.174.0")
    p.add_argument("--preflight-only", action="store_true", help="check every task's runtime without calling the model")
    args = p.parse_args()
    tasks = json.loads((args.pack / "tasks.json").read_text())
    assert tasks["contract"] == "engineering-evals/task-pack@1", "not a task pack"
    args.outputs.mkdir(parents=True)
    for task in tasks["tasks"]:
        produced, code = run_task(args.pack, task, args.outputs, args.model, args.effort, args.codex, args.preflight_only)
        print(f"{task['id']}: {'delivered' if produced else 'no output'} ({code if isinstance(code, str) else f'agent exit {code}'})")
    if args.preflight_only:
        return
    (args.outputs / "run-meta.json").write_text(json.dumps({
        "contract": "engineering-evals/run-meta@1", "system": {"name": args.system, "version": args.version},
        "conditions": {"executor": "codex-cli-external", "agent": f"codex {args.codex}", "model": f"openai/{args.model}",
                       "reasoning_effort": args.effort}, "attempt": str(args.attempt)}, indent=2) + "\n")


if __name__ == "__main__":
    main()
