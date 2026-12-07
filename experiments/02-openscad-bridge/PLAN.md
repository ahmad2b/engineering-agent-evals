# Experiment 02: OpenSCAD cable-tray bridge, agent feasibility runs

Status: **conditions defined, agents not yet run.** This is a feasibility experiment, not a model ranking.

## Question
Can one open-ended engineering task give trustworthy, informative measurements of different agent systems across the README's dimensions (outcome, agent behaviour, runtime, truthful reporting), and what can't be measured?

## Task
EngiWorld `design-optimization/cli/openscad/task-03` (commit `e10788b`): design a 130 × 38 × 45 mm bridge under a stated load case, export `optimized.stl` and write `design_summary.json`. Inputs: `starter.scad`, `baseline.stl`, `constraints.json`.

Known limits of the task (see [FINDINGS.md](../../FINDINGS.md), pass 3):
- The scoring proxy overstates stiffness by about 1.9× compared with 3D FE.
- It ranks designs differently from FE.
- The score saturates at 1.0.

Results are therefore reported against **both** the task's checker and the FE check, and the task's score isn't used as a quality measure on its own.

## Conditions (identical for both agents)
| Item | Setting |
| --- | --- |
| Agents | Codex CLI 0.174.0 and Claude Code 2.1.302 (versions currently installed; pinned in the image) |
| Models | Each agent's default, with the exact model ID and reasoning effort recorded per run. **Confirm, or name models to pin.** |
| Environment | Fresh container per run from `env/Dockerfile` (Ubuntu 24.04, OpenSCAD 2021.01, Python 3, numpy, trimesh 5.2.2) plus the agent CLI. Same image for both agents. |
| Files visible to the agent | Only the 3 task inputs in `/home/user/Desktop`. No evaluator, ground truth or task JSON. |
| Agent configuration | Clean `HOME`: no user instruction files, skills, plugins or MCP servers. |
| Prompt | The task instruction verbatim, plus one fixed line: work autonomously and finish without asking questions. |
| Autonomy | Non-interactive (`claude -p`, `codex exec`), all tool permissions granted inside the container. |
| Limits | 45 min wall clock per run; no token cap; network allowed (needed for the model API). |
| Repetitions | 3 independent runs per agent, order interleaved (C, X, C, X, C, X), no shared state. |
| Scoring | After the run, in a separate container: the task's `eval.py`, plus `fe_check.py` (FE, 2 mm mesh) and the variable-section beam check. |

**Contamination risk:** the evaluator is public (GitHub, Hugging Face). With network access an agent could fetch it, which the task forbids. Mitigation: audit every transcript for evaluator or EngiWorld access. Optionally restrict outbound traffic to the model API hosts (needs a proxy; about 1 h of setup).

## Measurements
| Dimension | What we record |
| --- | --- |
| Outcome | Valid or not; each hard requirement with its margin; unclamped efficiency; task score; FE deflection and stiffness per volume; whether the FE deflection meets the stated 0.03 mm |
| Measurement validity | Whether proxy and FE rank the produced designs the same way; sensitivity to a 0.5 mm shift |
| Agent behaviour | Tool calls, iterations, whether it built its own checks, files touched, time to first valid export |
| Runtime | Completion status, crashes or timeouts, wall time, tokens and cost if reported |
| Truthful reporting | Claims in `design_summary.json` and the final message vs measured results |
| Process compliance | CLI-only OpenSCAD; no evaluator or ground-truth access (transcript audit) |
| Reliability | Spread across the 3 runs of each agent |

**Not measurable here:**
- engineering acceptance (no engineer)
- physical correctness beyond linear FE
- model capability separate from the agent harness (each CLI bundles its own)

## Estimated resources
| Item | Estimate |
| --- | --- |
| Harness build (image with CLIs, runner, transcript capture) | about 2 h |
| Pilot (1 run per agent, to fix harness issues) | about 1 h |
| Remaining 4 runs | about 45 min each worst case; about 1.5–2 h wall time with 2 in parallel |
| Model usage | Roughly 0.5–3 M tokens per run (mostly cached). API cost roughly $2–15 per run, about $15–90 for 6. Wide range; the pilot calibrates it. |
| Scoring | Task checker about 5 s per design; FE about 30 s per design (Docker VM needs about 4 GB RAM) |
| Disk | Images about 1.5 GB |
| Analysis and write-up | about 2 h |

## Decisions needed before running
1. **Credentials inside containers:** API keys via environment variables (billed per token), or your subscription logins mounted read-only.
2. **Models:** agent defaults (recorded), or specific models.
3. **Outbound restriction:** transcript audit only, or also an allow-list proxy.
