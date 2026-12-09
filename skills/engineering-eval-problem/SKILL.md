---
name: engineering-eval-problem
description: Turn an engineering brief, specification or past project into a qualified evaluation problem for Engineering Intelligence Evals. It covers the outcome-focused statement, requirements with their basis, an independent grader, trusted references, correct samples and negative controls, validation, qualification and an assumptions report. Use when the user asks to create, author, add or bring their own engineering problem, test case or eval, or to turn a real task into one. Requires the engineering-evals MCP server.
---

# Author an engineering evaluation problem

You are writing an **evaluator**, not solving the task. The problem must judge any system's work by its outcome, using evidence that does not depend on how the work was produced.

## Ground rules

- **Separate authoring from solving.** Do not solve this problem in this session, and tell the user to use a separate agent session to solve it. Never copy grader, reference or control material into anything the solver will see. The solver gets only `instruction.md` and the input files.
- **Outcomes, not tools.** The statement defines the required outcome, inputs, deliverables and formats. It does not prescribe solving software or methods.
  - Put optional suggestions in `task.toml` `[metadata] suggested_tools`.
  - A deliverable *format* that the evaluator must read or execute (for example a STEP file, a CalculiX deck or a SPICE netlist) is part of the outcome. State it precisely.
- **Evaluator dependencies are separate.** The software the grader measures with goes in `tests/Dockerfile`, pinned. Leave `environment/Dockerfile` as the template's default; the solving agent manages its own environment.
- **Ground truth before code.** Every requirement needs a defensible basis. If you cannot justify a limit or reference value independently, mark it as an assumption: never present it as fact.
- **Ask, don't invent.** If the user's material leaves a value, tolerance or acceptance criterion open, ask the user. Otherwise record your choice as an assumption in the report.

## Workflow

1. **Intake.** Read the user's material. Restate the task in one paragraph, covering:
   - deliverables;
   - acceptance criteria and their sources;
   - what is out of scope.

   Confirm this with the user before writing files.
2. **Create.** Call `create_problem` with a short slug. Work in the returned folder with your file tools. It starts as a working example (a sheet mass budget): replace all of its content.
3. **Statement** (`instruction.md`). Include:
   - the required outcome;
   - the given inputs, with units;
   - the exact deliverable paths and formats;
   - the conditions on missing or extra files.

   Everything the grader checks must be stated here, so that a competent engineer can pass without guessing. No tool prescriptions.
4. **Requirements** (`tests/requirements.json`). For each requirement:
   - one `id`;
   - `"origin": "original"` (required);
   - its `kind`: `gate` (must hold), `reporting` (format or claimed values), `process`, or `objective`;
   - a plain `statement`;
   - a structured `limit` where numeric;
   - `depends_on` for prerequisites;
   - **`basis`**: `{"type": "source-document" | "standard" | "calculation" | "expert" | "assumption", "source": "...", "note": "..."}`.

   List what you deliberately do not judge in `not_measured`.
5. **Trusted references.** Put trusted inputs in `tests/parameters.json`. Compute each reference value **by a method independent of the expected solution approach**: a closed-form check, a published value, a second solver, or a hand calculation shown in the report. If only one method exists, say so.
6. **Grader** (`tests/grade.py`, using `evalkit.Grader`). See [references/grader-and-controls.md](references/grader-and-controls.md).
   - Read only the submitted work and trusted facts.
   - Produce exactly one verdict per requirement.
   - Use `unmeasured` when an instrument cannot judge. Never default it to pass or fail.
   - Re-measure physical quantities yourself rather than trusting the values the work reports.
   - Keep `task.toml` `[metadata] deliverables` and `artifacts` consistent with the statement.
7. **Samples** (`controls/<case>/` with the work files and `expected.json`). Include at least:
   - one ordinary correct answer;
   - one awkward but valid answer: a boundary value, accepted formatting variant or different feasible design;
   - **one negative control per gate and per reporting requirement**, each failing for the intended engineering reason and isolated from formatting failures.

   Derive each sample's expected outcome from the requirements and references, not from running your grader. Write the reason in `truth`. Remove the template's sample cases.
8. **Validate.** Call `validate_problem` and fix every error. Review the warnings.
9. **Qualify.** Call `qualify_problem`, then poll `problem_status` until it is done.
   - If a sample doesn't reach its expected outcome, decide whether the **grader** or the **sample** is wrong. Fix the one that is wrong, with a reason.
   - Never edit an expectation just to make qualification pass.
   - Repeat until qualified.
10. **Report** to the user using [references/report.md](references/report.md). Give it in your reply, or save it next to the user's source material. Never save it inside the problem folder: any file added there after qualifying marks the problem as changed. The report covers:
    - the requirements and their basis;
    - every assumption;
    - the independent checks done;
    - the negative-control coverage;
    - what qualification does and does not show;
    - open questions for the user to confirm.

Finish with the problem name and the workspace link from `problem_status`. Remind the user to review the plain-language requirements and to solve the problem in a separate session.

## Limits to state honestly

- **Qualification is bounded.** It shows that the grader reaches the expected verdict on these samples. It does not prove the grader is right on cases nobody tried.
- **Agent-written evidence is not independent ground truth.** References and samples you wrote are only as good as their stated basis. Anything typed `assumption` needs the user's or an expert's confirmation before results are relied on.
- **The grader is visible locally.** On a local install, a solving agent could read the grader files. Independence comes from the separate session and from outcome checking, not from secrecy.
