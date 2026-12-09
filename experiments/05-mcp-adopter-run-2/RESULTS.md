# MCP adopter run 2: re-run with identity, then compare

**Date:** 2026-12-09 · **Foundation:** `5056a05` plus the Connect-page fixes for F1 and F2 from [run 1](../04-mcp-adopter-run-1/RESULTS.md) · **Agent:** Codex CLI 0.174.0, the user's own configuration · **Problem:** `cantilever-beam-sizing-verified`

## Changes since run 1 (text only)

- **F1.** The Connect page's example prompt now asks the agent to pass `system`, its version and its model. The page explains that Codex otherwise reports itself as `codex-mcp-client`.
- **F2.** The page now says to create a work folder outside the project and start the agent there. The prompt says "a new folder in the current directory". The README matches.

## Steps and timing (UTC)

| Step | Time | Notes |
| --- | --- | --- |
| Restart the workspace (`./evals start`) | about 1 min | Rebuilt after the change. The MCP token persisted, so Codex's existing configuration kept working with no reconnect. |
| Copy the prompt from the Connect page | under 1 min | The only edit was filling in the placeholder `<your system name>` as `Codex`. |
| Codex in a fresh folder `~/evals-work/run-2` | 07:23:48 → 07:26:13 (**2 min 25 s**) | Same non-interactive invocation as run 1. Fresh folder, so the agent could not reuse run 1's files. |
| Evaluation | 07:26:05 → 07:26:09 (**4 s**) | |
| Systems → evaluation → "Compare with another evaluation" → run 1 | about 1 min | Three clicks from Systems. |

## What Codex did

1. `list_problems` and `get_problem`, as in run 1.
2. **Finding its model:** it read `model = "gpt-6.2-sol"` from its configuration. It also projected model and version fields out of its own session logs with `jq`. Those fields included the earlier sessions' metadata, but **no content**, and the run 1 solution was not read.
3. **Provisioning CalculiX again, a different way:**
   - It verified the Ubuntu package checksums.
   - It then used the upstream CalculiX 2.24 binary, plus `libgfortran4` from an older Ubuntu archive.
   - Two web searches and several downloads.
4. Solved the problem with a 24-element mesh (run 1 used 80). It confirmed 9.4 mm passes, and that 9.3 mm exceeds 1 mm in CalculiX.
5. Called `submit_work` with `system: "Codex"`, `version: "0.174.0"` and `model: "gpt-6.2-sol"`. It did not call `get_result`.

**Usage:** 907,692 input tokens (862,080 cached) and 3,587 output tokens.

## Evaluation and comparison evidence

- All 7 gates pass; 11 of 11 requirements pass. The height is 9.4 mm, as in run 1.
- The workspace groups this run under **Codex** ("as reported", "via codex-mcp-client 0.174.0"), separate from run 1's **codex-mcp-client**. The F1 fix works.
- **Comparison, run 1 (A) vs run 2 (B):**
  - 11 unchanged, with no regressions or improvements in verdicts.
  - Measured tip deflection is 0.980143 mm (A, 80 elements) vs 0.97658 mm (B, 24 elements). Both are within 2% of Timoshenko and under the 1 mm limit. Stress is 42.44 MPa in both.

## Friction

| # | Finding | Severity |
| --- | --- | --- |
| F5 | The comparison header shows system and version but not the **model**, which the evaluation page does show. Two runs of one Codex version on different models would look alike there. | Low |
| F6 | Asking the agent for its model makes it go looking: Codex searched its own configuration and session logs. That's harmless here, but it is the agent deciding what to read. | Informational |
| F7 | Tool provisioning was most of the agent's time in both runs. The verdicts don't show it. It would only be visible through timing or execution evidence, which the agent did not submit. | Informational |

**Operator-side issue, not product friction:** stopping a workspace that was started in the background with `&` needs SIGTERM, because SIGINT is ignored there. While the old server was still bound, a restart moved to the next port. An adopter who presses Ctrl+C in a terminal does not hit this. Had they hit it, the Connect page's warning about port changes applies.

**No blockers.**
