# Framework compatibility experiment: Harbor and Inspect AI

Supports the framework decision in [ARCHITECTURE.md](../../ARCHITECTURE.md#harbor-as-an-internal-executor-not-the-framework). No model calls: every agent here is scripted or the reference solution. Separate from `03-codex-pilot/`.

## Contents
| Path | What it is |
| --- | --- |
| `tasks/openscad-bridge-03/` | Harbor-format port of EngiWorld `design-optimization/cli/openscad/task-03` (commit `e10788b`, MIT). Instruction verbatim; inputs copied unchanged. |
| `tasks/.../tests/engiworld_eval.py` | The task's unmodified EngiWorld verifier. |
| `tasks/.../tests/grade.py` | Our wrapper: runs `engiworld_eval.py`, splits the verdict into per-requirement dimensions, adds the unclamped proxy metric, claims-vs-measured check and an optional FE dimension. Writes `reward.json` (numeric) and `details.json`. |
| `tasks/.../tests/fe_grade.py` | CalculiX + gmsh FE on the submitted STL (adapted from `02-openscad-bridge/fe_check.py`). |
| `agents/scripted_agent.py` | No-model Harbor agent; plays back a fixed SCAD design and writes an ATIF trajectory. |
| `agents/inspect_scripted.py` | Same idea as an Inspect solver. |
| `probes/aggregation_probe.py` | Shows how Harbor's default metric treats missing dimensions. |
| `jobs/` | Harbor job records (results, artifacts, verifier logs, trajectories). |
| `inspect-logs/` | Inspect `.eval` logs. |

## Reproduce
Versions: Harbor 0.28.0, inspect-ai 0.3.295, inspect-harbor 1.0.0, uv 0.9.25, Docker local. Needs the `ee-openscad-bridge:0.1` image (`../02-openscad-bridge/env/Dockerfile`).

```bash
uv venv -p 3.12 .venv-harbor && VIRTUAL_ENV=.venv-harbor uv pip install harbor==0.28.0
export HARBOR_TELEMETRY=0 PYTHONPATH=$PWD/agents   # telemetry is on by default
harbor run -p tasks/openscad-bridge-03 -a oracle -o jobs --job-name oracle-1 -y
harbor run -p tasks/openscad-bridge-03 -a scripted_agent:ScriptedAgent --ak design=thin_web_ibeam -o jobs --job-name scripted-thin-web -y
harbor job regrade jobs/scripted-thin-web -p tasks/openscad-bridge-03 -o jobs --job-name regrade-fe-scripted-thin-web
```

```bash
uv venv -p 3.12 .venv-inspect && VIRTUAL_ENV=.venv-inspect uv pip install inspect-ai inspect-harbor
inspect eval inspect_harbor/harbor -T path=$PWD/tasks/openscad-bridge-03 --solver inspect_harbor/oracle --model mockllm/model --log-dir inspect-logs
inspect eval inspect_harbor/harbor -T path=$PWD/tasks/openscad-bridge-03 --solver agents/inspect_scripted.py@scripted_design -S design=tapered_end16 --model mockllm/model --log-dir inspect-logs
```

Note: `jobs/*/result.json` contain absolute local paths (`trial_uri`, regrade `source_trial`). Strip them before sharing.

## Jobs
| Job | Agent | Verifier version |
| --- | --- | --- |
| `oracle-1`, `nop-1`, `scripted-{thin-web,tapered,fabricated}` | oracle / nop / scripted | v1: EngiWorld eval + per-requirement split (clamped "unclamped" metric bug) |
| `regrade-thin-web` | regrade of `scripted-thin-web` | v2: true unclamped metric |
| `regrade-fe-*` | regrade of each v1 job | v3: v2 + FE in a CalculiX/gmsh verifier image |
