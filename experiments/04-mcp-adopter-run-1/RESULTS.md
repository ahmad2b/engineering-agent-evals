# MCP adopter run 1: Codex solves a library problem

**Date:** 2026-12-09 · **Foundation:** `5056a05` · **Agent:** Codex CLI 0.174.0, the user's own configuration (ChatGPT login) · **Problem:** `cantilever-beam-sizing-verified`

**Purpose:** follow the product path exactly as an unfamiliar adopter would:

1. start the workspace;
2. follow the Connect page;
3. give Codex the example prompt from that page;
4. inspect the result in the workspace.

Codex received no information about the implementation beyond the MCP tools and the page's prompt.

## Steps and timing (UTC)

| Step | Time | Who | Notes |
| --- | --- | --- | --- |
| `./evals start --no-open` | 07:12 → 07:13:15 | operator | Rebuilt the workspace after the commit. Printed the MCP address. |
| Open the workspace → **Connect your agent** | under 1 min | operator | Read the Codex section. |
| `export EVALS_MCP_TOKEN=…` + `codex mcp add engineering-evals --url … --bearer-token-env-var EVALS_MCP_TOKEN` | seconds | operator | Copied from the page, unchanged. `codex mcp list` shows it enabled, bearer token. |
| Create `~/evals-work`, run Codex there | 07:13:56 → 07:15:55 (**2 min**) | Codex | Prompt copied verbatim from the Connect page. Non-interactive: `codex exec -s workspace-write --skip-git-repo-check --json`. |
| Evaluation | 07:15:48 → 07:15:52 (**4 s**) | evaluator | The evaluator image was already built. A first-ever evaluation also builds it, which takes minutes. |
| Inspect under **Systems** → evaluation page | about 1 min | operator | |

**From connecting to a reviewed result: about 3 minutes.**

## What Codex did (from its event log)

1. Checked its own memory and `AGENTS.md` files. Neither contained anything about this project.
2. Called `list_problems`, then `get_problem cantilever-beam-sizing-verified`.
3. Found that CalculiX (`ccx`) is **not installed** on the machine, although the statement names `/usr/bin/ccx`. It then:
   - downloaded the Ubuntu `calculix-ccx` package and its libraries with `apt-get download` into a temporary folder;
   - ran `ccx` from there with `LD_LIBRARY_PATH`;
   - searched the web once, for CalculiX B32 beam element conventions.
4. Computed Timoshenko deflections for heights of 9.2–9.6 mm, and ran CalculiX mesh studies (10 to 80 elements) at 9.3 and 9.4 mm.
5. Wrote `beam.inp` and `summary.txt` to `~/evals-work/cantilever-beam-sizing-verified/`.
6. Called `submit_work` with that folder's path, then reported the evaluation id.
   - It passed no `system`, `version` or `model`.
   - It did not call `get_result`, as intended.

**Usage:** 778,366 input tokens (739,200 cached) and 3,212 output tokens, under the ChatGPT plan.

## Evaluation evidence

- **Outcome:** all 7 gates pass; 11 of 11 requirements pass.
- **Height:** 9.4 mm, which equals the discrete closed-form minimum (height excess 0).
- **Deflection:** the evaluator's own CalculiX re-solve gives a tip deflection of −0.980143 mm. That is within 0.44% of Timoshenko theory (−0.984511 mm) and inside the 1 mm limit.
- **Stress:** 42.44 MPa from M·c/I on the verified model, against a 100 MPa limit.
- **Reported values:** height, deflection and stress in `summary.txt` match the re-measured values within tolerance.
- **Qualification:** `qualified-instance`.
- **Submitted work:** only `beam.inp` (5.4 KB) and `summary.txt` (28 B).

## Interventions by the operator

1. **Ran the page's commands.** Expected setup, not a workaround.
2. **Created the work folder and started Codex in it.** The page's prompt names `~/evals-work`, but doesn't say to create it or to start the agent there so the agent may write to it.
3. **Chose how to run Codex non-interactively.** The first attempt used `--full-auto`, which Codex 0.174 no longer accepts. Re-run with `-s workspace-write --skip-git-repo-check`, same prompt. Interactively, an adopter would only start `codex` in the folder.

## Friction found

| # | Finding | Severity | Suggested response |
| --- | --- | --- | --- |
| F1 | Identity shows as **"codex-mcp-client 0.174.0"**: Codex's MCP client name, not "Codex". The model is unknown because the agent passed no `system` or `model`. | Medium. The Systems page reads oddly, and two models under one Codex version would merge. | Connect page: add "pass your system name and model to submit_work" to the example prompt. Optionally show known client names in plain words. No architecture change. |
| F2 | The page doesn't say where to start the agent, or that the work folder must exist and be writable by it. | Low | Add one line to step 3: start your agent in the work folder. |
| F3 | The problem's tool (CalculiX) was missing. The agent fetched it itself (about 34 MB in a temporary folder, left behind). | None for the product, and it confirms the decision that agents manage their own tools. Worth knowing: a weaker agent, or one without network access, would fail for an environmental reason. | None. |
| F4 | The token is passed through an environment variable for Codex. It must be exported in every shell that starts Codex, or Codex silently gets 401s. | Low. Stated on the page. | Consider noting `codex mcp list` to verify. |

**No blockers.** Every MCP step worked first time through Codex's real client:
- discovery;
- task material;
- path-based submission;
- busy-free single evaluation;
- identity metadata.
