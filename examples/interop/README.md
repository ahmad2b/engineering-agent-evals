# Evaluate any system: the integration boundary

Your system runs wherever it already runs. The foundation gives it task material and evaluates what comes back with the problem's own evaluator. You never write an evaluator, and you never change your agent's architecture.

```
./evals tasks export <set> pack/        task material out (never the evaluator or solutions)
   … your system works on each task …   any model, framework or runtime
./evals outputs check <set> outputs/    what was delivered (a warning, never a gate)
./evals evaluate-outputs <set> outputs/ the verification of record → a run in your project
```

`<set>` is a `collection.json` path, `starter`, or the name of a collection in your project.

## What you implement

1. **Read `pack/tasks.json`** (`engineering-evals/task-pack@1`). Each task has:
   - `instruction`: the statement;
   - `inputs`: files, with where they belong (`place_at`);
   - `environment`: a Dockerfile defining the engineering toolchain and the working directory;
   - `deliverables` and `timeout_sec`.

   You may run your agent inside that environment (as the Codex example does) or provide the tools yourself.
2. **Run your system on each task,** then copy what it produced to `outputs/<task id>/work/`. Logs or a trajectory go to `outputs/<task id>/evidence/`, kept apart from the work.
3. **Write `outputs/run-meta.json`:**
   ```json
   {"contract": "engineering-evals/run-meta@1",
    "system": {"name": "designer", "version": "1.5"},
    "conditions": {"model": "…", "framework": "…"},
    "attempt": "ci-build-17"}
   ```
   The system name stays stable across versions. `attempt` must be unique per version, so repeated attempts stay distinguishable.

If a task produces nothing, leave its `work/` folder out: the run records it as **no output**, not as a failed design.

## Examples in this folder

| File | What it shows |
| --- | --- |
| `scripted_executor.py` | The whole boundary in about 50 lines, with a scripted "system" (a folder of designs). Replace `produce()` with a call to your system. |
| `codex_cli_executor.py` | A real agent (Codex CLI) run without Harbor. It builds the task's environment from the pack, layers the agent on top in an executor-owned image, runs it, and collects work and events. |

## Harbor

For agents Harbor already supports:

```
harbor run -p <directory of task folders> -a <agent> … -o jobs
./evals harbor import jobs/<job> --set <set> --system <name> --version <v>
```

- **Each Harbor sample becomes an attempt** (`<job>-<k>`).
- **Trajectories and exceptions are kept as evidence.**
- **A trial whose agent never started is recorded as no output.** Harbor itself would grade the empty workspace.
- **A Harbor dataset is a directory of task folders.** A directory of symlinks to a set's problems works.
- **Problems no longer install an agent.** Either let Harbor install it, which needs `--allow-environment-host` for the installer's package hosts and `--allow-agent-host` for model hosts, or run on an executor-owned overlay whose environment starts from the task image with the agent pre-installed. The overlay is for execution only: evaluation always uses the original problem.

## Runs evaluated elsewhere

A run directory is portable: it retains the submitted work. To bring a run from CI or another machine into your workspace:

```
./evals runs import <run dir> --set <set>        labelled Imported, with problem and evaluator identity checks
./evals runs reevaluate <run dir> --set <set>    an independent local re-evaluation of its retained work
```
