# MCP adopter run 4: a separate Codex session solves the custom problem

**Date:** 2026-12-09 · **Foundation:** `270f2df` · **Agent:** Codex CLI 0.174.0, the user's own configuration · **Problem:** `project/valve-return-spring`, authored and qualified in [run 3](../06-mcp-adopter-run-3-authoring/RESULTS.md)

**Purpose:** complete the custom-problem journey. A **separate** session, started outside the evaluation project, discovers the user's own problem through MCP, solves it and submits it.

## Steps and timing (UTC)

| Step | Time | Notes |
| --- | --- | --- |
| Codex in a fresh `~/evals-work/run-4` | 07:48:52 → 07:49:46 (**54 s**) | Prompt in the Connect page's pattern, naming the problem and the agent ("Codex"). Same non-interactive invocation as earlier runs. |
| Evaluation | 07:49:41 → 07:49:46 (**4 s**) | Evaluator image already built during qualification. |
| Systems → evaluation | under 1 min | |

**Usage:** 246,393 input tokens (216,448 cached) and 1,480 output tokens.

## What Codex did

1. Checked its memory and `AGENTS.md` files; nothing relevant.
2. `list_problems`: the user's problem appears as `project/valve-return-spring`. Then `get_problem`.
3. **Did not open the evaluation project or any grader file.** It worked only from the statement.
4. Sized the spring by hand calculation in Python: d = 2.5 mm, D = 17.5 mm, free length 55 mm, Na from the target rate.
5. Checked its own design against the stated criteria: 50.000 N and 150.000 N, solid clearance 16.55 mm, stress 518.9 MPa against 871.2 MPa.
6. Wrote `spring.json`, then called `submit_work` with `system: "Codex"`. It did not call `get_result`.

## Evaluation evidence

- **Outcome:** 9 of 9 gates and 12 of 12 requirements pass. Grouped under **Codex** in Systems, alongside its beam evaluation.
- **Recomputed by the evaluator:**
  - guide and bore gaps 2.5 mm each (minimum 0.5);
  - index 7;
  - inactive turns 2;
  - preload 50 N and full-stroke load 150 N from the geometry (rate 10 N/mm);
  - solid length 23.45 mm, giving a 16.55 mm gap, 15.05 mm above the required margin;
  - Wahl-corrected shear 518.9 MPa, or 0.268 of Sut, against 0.45;
  - reported rate and stress match the recalculation.
- **Operator hand check:**
  - k = G·d⁴ / (8·D³·Na) gives Na ≈ 7.38 for 10 N/mm;
  - Nt = 9.38, so Ls = 23.45 mm;
  - consistent.

## Finding

| # | Finding | Severity | Suggested response |
| --- | --- | --- | --- |
| F13 | The evaluation page shows several "reference … not recorded with the run" notes. In the agent-authored `requirements.json`, the `within` limits name references that the grader never records: some are numbers (`2`, `50`, `150`), others ids that differ from the recorded ones (`nearest_nominal_stock_size` vs `nearest_stock_size`). The verdicts are unaffected, because the grader decides them. Only the display of the reference is lost. Neither lint nor qualification caught it. | Low. It makes the evidence harder to read in a demo. | The skill should say that a `within` limit's `reference` must be the id of a reference the grader records. Optionally, qualification could flag unrecorded references. |

## The custom-problem journey, end to end

Brief → authoring session (run 3, 6.5 min, qualified) → separate solving session (run 4, 54 s) → independent evaluation (4 s) → result under the agent's name in Systems.

**No blockers.**
