# MCP adopter run 3: Codex authors a custom problem with the skill

**Date:** 2026-12-09 · **Foundation:** `64ebdf6`, plus the fixes below · **Agent:** Codex CLI 0.174.0, the user's own configuration · **Result:** problem `valve-return-spring` (user project), **qualified**

## Setup, as an adopter

- **Brief.** A one-page valve-return-spring brief, written the way an adopter would hand one over: loads at two lengths, fit, stock wire sizes, material, stress allowable, clash allowance and spring index. It deliberately left open the tolerances, the stress correction factor and the clash-deflection datum. It is saved in the project as `briefs/valve-return-spring.md`.
- **Skill.** Installed with the Connect page's line (`cp -r …/skills/engineering-eval-problem ~/.codex/skills/`).
- **Prompt:** "Use the engineering-eval-problem skill and the engineering-evals MCP server to turn briefs/valve-return-spring.md into a qualified evaluation problem named valve-return-spring. I will not be available to answer questions during this session, so record anything the brief leaves open as an assumption. Report back as the skill describes."
- **Run:** `codex exec -s workspace-write --skip-git-repo-check --json`, started in the evaluation project.

## Blockers found and fixed before the run

| # | Finding | Fix |
| --- | --- | --- |
| F8 | A sandboxed agent can write only to its working folder, but the problem's files live in the evaluation project. The Connect page didn't say where to start an authoring agent, so started in a separate work folder (as for solving) it could not write the files. Found by analysis, not by spending a run. | The Connect page now says to start the authoring agent in the evaluation project, and to start the solving session outside it. |
| P1 | **Restarting the workspace moved it to the next port.** Sockets from the stopped server (FIN-WAIT, CLOSE-WAIT) made the port probe's plain `bind` fail, although the server itself would have bound. Every agent configured for the old address silently broke. | The port probe sets `SO_REUSEADDR`, as the server does, except on Windows. A port with a live listener is still skipped, verified. `./evals start` now warns when it has to use a different port. |

## Timing and usage

| Step | Time (UTC) |
| --- | --- |
| Codex session | 07:36:31 → 07:43:01 (**6.5 min**) |
| Qualification job (18 controls, through MCP) | started 07:41:20, finished within the session |

**Usage:** 1,658,496 input tokens (1,586,688 cached) and 15,534 output tokens.

## What Codex did

1. **Read the skill and its references, then the brief.** Searched the web for spring-design conventions: squared-and-ground turns, the Wahl factor.
2. **`create_problem`**, then read the template. It also read foundation sources, following the paths `create_problem` returns:
   - `README.md`;
   - `scripts/lint_problem.py`;
   - `scripts/check_result.py`;
   - `scripts/evidence.py`.
3. **Wrote everything:**
   - the statement (`spring.json` deliverable, acceptance criteria, no tool prescription);
   - 12 requirements, each with a `basis`;
   - the grader;
   - 18 controls.

   It ran its grader against the controls locally first.
4. **`validate_problem` failed:** "requirement missing 'origin'". The skill had not mentioned the field (**F9**), so Codex read `check_result.py` to find it, fixed the requirements, and validation passed.
5. **`qualify_problem`, then `problem_status`.** The problem was qualified. Codex then wrote its report **inside the problem folder**, which marked the problem "Changed since qualification" (**F10**). It noticed, moved the report to `briefs/`, and the status returned to Qualified.

## Quality of the authored problem

Reviewed by the operator.

- **Statement.** It states outcomes, the deliverable schema and the acceptance criteria, including the formulas the evaluation applies. It prescribes no solving software, and `suggested_tools = []`.
- **Requirements.** 12 requirements: 1 deliverable format, 9 gates and 2 reporting checks. Each has a `basis`:
  - 7 are `assumption`, for each open point;
  - 3 are `source-document`;
  - 2 are `calculation`.

  `not_measured` lists material certification, tolerances, and fatigue, buckling and surge.
- **Independent references.** The rate was derived a second way (torsional strain energy rather than the closed-form rate the grader uses). The stress was computed from `Tr/J` plus the reduced Wahl form. The report says plainly that both methods share the Wahl factor and the brief's tensile curve.
- **Negative controls.** 18 controls: 2 valid (one at the bore-clearance boundary, with fractional turns and scientific notation) and 16 negative. Every one of the 12 requirements has a successful failing control.
  - One control fails two requirements at once. The report argues correctly that a high-index stock-wire design inside the envelope must also be overstressed.
  - `underreported-overstress` checks that the grader recomputes stress and does not trust the reported value.
- **Spot check of the `valid` sample by hand:**
  - d = 2.5 mm, D = 18 mm, giving outside diameter 20.5 ≤ 24 mm and inside diameter 15.5 ≥ 11 mm;
  - 10 N/mm needs Na ≈ 6.78;
  - stress at 150 N is about 531 MPa (Wahl factor 1.206), against an allowable of 0.45 × 1936 = 871 MPa;
  - solid height about 22 mm, below 38.5 mm.

  All consistent.
- **Honesty.** The report lists every assumption, what qualification does and does not show, and recommends a separate solving session. It also notes that the grader is visible on disk.

## Friction

| # | Finding | Severity | Response |
| --- | --- | --- | --- |
| F9 | The skill omitted the required `origin` field. Validation failed once, and the agent read foundation source to recover. | Medium. It would stop a less capable agent. | **Fixed:** the skill and its reference now state the required fields. |
| F10 | The skill didn't say where to save the report. Saving it in the problem folder makes the problem stale. | Low. The agent recovered. | **Fixed:** the skill now says to report in the reply or next to the source material, never in the problem folder. |
| F11 | `create_problem` returns the foundation checkout's paths, so the authoring agent explored foundation code. This is acceptable for authoring, but it signals that the skill's references were thin. | Informational | Re-check after the F9 fix. |
| F12 | A non-interactive session can't ask the user. The prompt told it to record open points as assumptions, which it did well. | Informational | In interactive use the skill asks first. |
