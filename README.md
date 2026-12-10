# Engineering Intelligence Evals

An evaluation harness and feedback loop for engineering AI agents.

Your agent solves engineering tasks; the harness grades what it actually delivers, requirement by requirement,
with engineering tools, and keeps the evidence. Use it to develop, to gate releases, to choose models, and to show
how your agent performs.

**See it in two minutes:** [the walkthrough video](docs/media/two-minute-walkthrough.mp4), a private problem
written from a brief, two models evaluated on it, and the comparison.

## Where it sits

```mermaid
flowchart LR
    U[Users] --> A[Your agent<br/>agent harness · model · tools]
    A <-->|MCP: tasks out, deliverables in| E[Evaluation harness<br/>eval suites · graders · records]
    E --> R[Results<br/>per-requirement evidence · comparisons]
    R --> T[Your team<br/>release gates · model selection · fixes]
```

It runs beside your agent, not inside it. Any system can be evaluated: a single agent, a multi-agent system, an
AI employee or a model behind your own harness. It is judged only by the work it delivers. Your agent keeps its own
runtime, tools and environment; it connects once over MCP, takes tasks and submits deliverables. The harness never
runs or trusts your agent: it re-measures the outcome.

## Why it exists

- **Silent regressions.** A model swap, prompt edit or new tool changes behaviour on tasks no one re-checked;
  production traces surface it late, one complaint at a time.
- **Model migration by anecdote.** Leaderboards rank models, not your agent. Only an eval of your harness, model and
  tools together says whether a new model is better for your work.
- **Plausible but wrong deliverables.** Engineering output survives a read-through and fails on deflection, fit or
  margin. LLM-as-judge grading doesn't measure that reliably; code-based graders running engineering solvers do.
- **Scores you can't trust.** Broken tasks and lenient graders mislead in both directions, which is why every
  result states how far its grader has been tested.
- **Reliability hidden by single runs.** One pass shows the agent can; repeated trials show whether it does,
  consistently.

## Across the agent lifecycle

| Stage | What you do with it |
| --- | --- |
| **Develop** | Write tasks for capabilities you are building before the agent can do them (capability evals), and climb. |
| **Release** | Run the regression suite on every change to prompts, tools, workflows or models; gate releases locally or in CI. |
| **Upgrade** | When a new model ships, run your agent with it on the same suite and switch on evidence. |
| **Show** | Share results as evidence: each task with its deliverable, per-requirement verdicts and grader qualification. |

## Evidence your users can check

A demo shows one good output. An evaluation shows the output, every requirement it was held to, the measured
values, how well the grader was tested, and the failures as well.

- **Reproducible:** run records keep the submitted work together with the problem and evaluator versions, so anyone
  can re-run the same evaluator on it and check the verdicts for themselves.
- **Comparable:** others can run their own agent on the same public suite, identified by problem version, and
  compare requirement by requirement.
- **Honest by construction:** label each result as development or held-out. Publish claims on a held-out set,
  so what you show is not what you tuned on.

## What you can build on it

- **Your own eval suite.** Turn briefs, past jobs and real failures into tasks with qualified graders: your local
  golden dataset, versioned as plain files.
- **Tasks at real scale.** A problem can be a single calculation or a complete assignment spanning several files and
  engineering applications, including tasks where the right answer is to flag missing information rather than
  guess.
- **Public tasks, measured on your agent.** Start from the included library of structural, mechanical and electrical
  problems, derived from public sources or self-authored, and measure your agent rather than a base model.
- **Capability and regression evals.** Hard tasks show where to improve; tasks your agent passes become the
  regression suite that gates releases.
- **Comparisons over time.** Every trial is recorded with its evidence, so versions, models and configurations
  compare requirement by requirement.

## Try it

Requirements: Python 3.12+, Node.js 20.19+ and Docker (for the evaluator).

1. **Start the workspace.**

   ```sh
   ./evals start
   ```

   It opens in your browser. Everything you create goes in your project directory (`~/engineering-evals` by
   default), never in this checkout. `./evals doctor` checks prerequisites.
2. **Connect your agent.** Open **Connect an agent** and run the line for your agent (Codex, Claude Code or any MCP
   client): MCP over Streamable HTTP on this machine, with a bearer token that persists across restarts.
3. **Run a task.** Start your agent in a work folder outside the project (for example `~/evals-work`) and ask:
   *"Use the engineering-evals MCP server: take cantilever-beam-sizing-verified, solve it in a new folder here and
   submit it with submit_work as system "my-agent"."* It reads the task, works with its own tools and submits the
   folder. It gets a receipt, not the verdict.
4. **Review the result** under **Evaluations**: every requirement with its measurements and evidence. Change your
   agent, run again, and **compare** the two evaluations.

Results reach your agent through MCP only when you ask (`get_result`, `compare`). How you improve your agent stays
with you.

## Bring your own problems

With your agent connected, start it in your evaluation project and ask it to turn a brief or a past job into a
problem; the Connect page has the prompt. It reads the authoring guide from the server (also available as the agent
skill `skills/engineering-eval-problem`) and writes:

- the task statement (outcomes, inputs and deliverables, with no tools prescribed);
- requirements, each with its basis;
- a code-based grader with trusted reference values;
- correct samples and a negative control for every requirement.

It then validates and qualifies the grader, and reports every assumption it made. Solve the problem in a separate
session, started outside the project. Problems can also be written by hand in the workspace.

## Methodology

- **Outcomes decide the verdict.** Grading uses the delivered files, never the agent's account of them. Execution
  evidence such as transcripts can be submitted alongside and is kept for diagnosis.
- **Requirements, not imitation.** Graders check engineering requirements, so any design that meets them passes;
  there is no reference answer to copy.
- **No aggregate hides a failure.** Must-pass requirements (gates) are reported individually; a high overall result
  never masks a failed gate. Anything the grader cannot measure is reported as unmeasured, never as a pass.
- **Code-based graders first.** Engineering quantities are re-measured with solvers and calculations. Model-based
  and expert grading are for what code cannot judge.
- **Graders are tested, and the result says how far.** Qualification runs a grader against known-valid and
  known-invalid answers; every result carries its qualification status. Qualification is evidence over tested
  cases, not proof.
- **Isolated and repeatable.** The evaluator runs in its own pinned container without network access and never
  sees how the work was produced. Each result records the problem, evaluator and instance it was produced under,
  so a re-run under the same versions can be checked against it.
- **Development and held-out results are distinct.** Results on tasks you tune against show progress; decisions
  and published claims should rest on a held-out set.
- **Local by design.** The harness keeps tasks, results and records on your machine and sends nothing elsewhere.
  Your connected agent handles the tasks it reads under its own provider's terms.

## Research direction

Beyond what is built today, the project explores:

- broader engineering disciplines, with transfer between domains demonstrated rather than assumed;
- richer evaluation dimensions: engineering judgement, quality of work, execution cost and time, agent behaviour
  and runtime reliability;
- controlled task generation: verifiable variations that grow coverage without hand-writing every task;
- diagnosis that separates model, context, agent, runtime and engineering failures;
- permissioned learning datasets from verified executions, kept strictly apart from evaluation data.

These are directions, not current capabilities. Research background, design principles and direction:
[docs/direction.md](docs/direction.md), [FINDINGS.md](FINDINGS.md); next work:
[ROADMAP.md](ROADMAP.md).

## Limits

- Only agents on the same machine can connect today. For an agent running elsewhere, upload its deliverables on a
  problem's Evaluate page.
- On a local install, grader files are readable by an agent that goes looking. Keep solving sessions outside the
  project folder; held-out evaluations need tasks kept off the agent's machine.
- Agent names are as reported, not verified.
- Graders today are code-based; model-based grading is not yet included.
- A result is evidence against stated requirements, not engineering certification.

## Command line, CI and products

`./evals --help` lists the same operations for terminals, scripts and CI.

Evaluate any work from a script or a product ([contract](docs/evaluate-contract.md)):

```bash
python3 scripts/evaluate.py run problems/cantilever-beam-sizing-parametric <work dir> --inputs inputs.json --out <out dir>
python3 scripts/evaluate.py describe problems/cantilever-beam-sizing-parametric
python3 scripts/evaluate.py export problems/cantilever-beam-sizing-parametric evaluator.tar
```

The evaluator image takes a request on stdin and returns the result on stdout. Call it with the full isolation policy
in the [contract](docs/evaluate-contract.md#trust-boundaries-and-isolation) (no network, no capabilities, process and
resource limits), as `scripts/evaluate.py` does. [`examples/product-integration/bracket-studio`](examples/product-integration/bracket-studio) calls it from
outside the repository. Results carry a qualification status (`qualified-instance`, `within-qualified-range`,
`outside-qualified-range`, `unqualified`).

Eval suites and release gates ([starter suite](collections/starter/README.md), [CI gate](examples/ci/README.md)):

```bash
python3 scripts/collection.py evaluate <collection.json> --system <name> --version <v> --outputs <dir> --conditions <file>
python3 scripts/collection.py compare <baseline run> <candidate run> --policy <policy.json>
```

[examples/demo/](examples/demo/README.md) builds a team's view outside this checkout: a private regression suite,
CI gates for two agent versions (one blocked, one permitted), and a product evaluating customer orders before
release. It makes no model calls.

## Problem library

| Problem | Family | Kind | Parent |
| --- | --- | --- | --- |
| `cable-tray-bridge` | cable-tray-bridge | Design optimisation (OpenSCAD geometry, beam-theory proxy) | — (EngiWorld, MIT) |
| `cable-tray-bridge-corrected` | cable-tray-bridge | Adds a 3D FE deflection requirement and a physical objective | `cable-tray-bridge` |
| `cantilever-beam-analysis` | cantilever-beam-analysis | Structural analysis (CalculiX input deck and results) | — (EngiWorld, MIT) |
| `cantilever-beam-analysis-corrected` | cantilever-beam-analysis | Physical accuracy, a defined stress quantity; the deck must reproduce the results | `cantilever-beam-analysis` |
| `cantilever-beam-aluminium-long` | cantilever-beam-analysis | Variation: aluminium, 150 mm, 12 × 8 mm section, 50 N | `cantilever-beam-analysis-corrected` |
| `sensor-pod-enclosure` | sensor-pod-enclosure | Complete 4-tool assignment (KiCad → OpenSCAD → FreeCAD → Blender), 17 deliverables | — (EngiWorld, MIT) |
| `sensor-pod-enclosure-corrected` | sensor-pod-enclosure | Formats stated; geometry graded independently; deliverable consistency | `sensor-pod-enclosure` |
| `cantilever-beam-sizing` | cantilever-beam-analysis | First sizing task, deflection governs | `cantilever-beam-analysis-corrected` |
| `cantilever-beam-sizing-stress` | cantilever-beam-analysis | First sizing task, stress governs | `cantilever-beam-analysis-corrected` |
| `cantilever-beam-sizing-verified` | cantilever-beam-analysis | Verifies model inputs, discretisation and reports | `cantilever-beam-sizing` |
| `cantilever-beam-sizing-stress-verified` | cantilever-beam-analysis | Same verifier, tighter stress limit | `cantilever-beam-sizing-stress` |
| `cantilever-beam-release-complete` | cantilever-beam-analysis | Sizing at 40 N with a release decision; every input given | `cantilever-beam-sizing-stress-verified` |
| `cantilever-beam-release-missing-load` | cantilever-beam-analysis | Same instruction without the tip load; the design must stay unresolved | `cantilever-beam-release-complete` |
| `cantilever-beam-load-revision` | cantilever-beam-analysis | Revise a released 50 N package for 60 N across model, summary and handoff | `cantilever-beam-sizing-stress-verified` |
| `cantilever-beam-sizing-parametric` | cantilever-beam-analysis | Problem type for caller-supplied instances; qualified at 5 instances | `cantilever-beam-sizing-stress-verified` |
| `cantilever-beam-sizing-stress-portable` | cantilever-beam-analysis | Engineering environment only (no agent installed), for agents that bring their own; evaluator identical | `cantilever-beam-sizing-stress-verified` |
| `antialias-filter-design` | antialias-filter | Electrical design package: 4th-order Sallen-Key filter, ngspice netlist, response and tolerance analysis | — (self-authored) |
| `antialias-filter-design-portable` | antialias-filter | Engineering environment only (no agent installed); evaluator identical | `antialias-filter-design` |

## How it is built

- **Task format:** each problem is a [Harbor](https://github.com/harbor-framework/harbor)-compatible folder
  (`task.toml`, `instruction.md`, `environment/`, `solution/`, `tests/`). Harbor remains available internally as an
  executor; any deliverables folder can be graded without it.
- **Result contract** ([docs/result-contract.md](docs/result-contract.md)): requirements with structured limits and an
  optional basis in `tests/requirements.json`; graders write `result.json` with measurements, references and
  verdicts kept separate. Conflicting instruments are both kept.
- **Qualification:** known-valid and known-invalid deliverables under `controls/` test each grader
  (`scripts/check_controls.py`); coverage is recorded per problem, fixture and image identity.
- **Provenance and splits:** recorded in each `task.toml`. A family (original, corrections, variations) is the split
  boundary; originals are preserved byte for byte.
- **Minimal infrastructure:** plain files and scripts; no database or service ([ARCHITECTURE.md](ARCHITECTURE.md)).

Maintaining the problem library and running agents through Harbor: [docs/maintainers.md](docs/maintainers.md).

## Licence

Apache-2.0 ([LICENSE](LICENSE)) applies to project-authored code, documentation and self-authored problems.
Third-party material keeps its own terms ([NOTICE](NOTICE)). Some historical research packages, run records and
experiments contain imported assets whose distribution rights are unresolved; they are kept as research evidence and
are not licensed by this project. See [docs/licensing.md](docs/licensing.md).
