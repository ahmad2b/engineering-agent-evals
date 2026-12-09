# Engineering Intelligence Evals

## Try it

An evaluation and feedback loop for engineering AI systems. Your agent solves real engineering problems in its own environment. An independent evaluator checks the files it delivers, requirement by requirement, with engineering tools. You compare evaluations as your system changes.

Requirements: Python 3.12+, Node.js 20.19+ and Docker (for the evaluator).

1. **Start the workspace:**

   ```sh
   ./evals start
   ```

   It opens in your browser. Everything you create goes in your project directory (`~/engineering-evals` by default), never in this checkout. `./evals doctor` checks prerequisites.
2. **Connect your agent.** Open **Connect an agent** in the workspace and run the line for your agent (Codex, Claude Code or any MCP client). The connection uses MCP over Streamable HTTP on this machine, with a bearer token that persists across restarts.
3. **Ask your agent to solve a problem.** Start it in a work folder outside the project (for example `~/evals-work`) and ask, for example: *"Use the engineering-evals MCP server: take cantilever-beam-sizing-verified, solve it in a new folder here and submit it with submit_work as system "my-agent"."* It reads the statement and inputs, works with its own tools, and submits the folder. It gets a receipt, not the verdict.
4. **Review the result** under **Systems**: every requirement, with its measurements and evidence. Change your system, evaluate again, and **compare** the two evaluations.
5. **Bring your own problems.** Copy `skills/engineering-eval-problem` into your agent's skills folder and ask it to turn your brief into a problem. It writes the requirements with their basis, the grader, trusted references and negative controls, then validates and qualifies them and reports its assumptions. Solve it in a separate session. You can also create problems by hand in the workspace.

Results are retrieved through MCP only when you ask your agent to (`get_result`, `compare`). How you use them to improve your system is up to you.

**Current limits:**
- Only agents on the same machine can connect. For an agent running elsewhere, upload its files on a problem's Evaluate page.
- The evaluator is independent of the agent, but on a local install the grader files are readable by an agent that goes looking. Keep solving sessions outside the project folder.
- Client names and versions are reported by the agent, not verified.

`./evals --help` lists the same operations for terminals, scripts and CI.

## The idea

How well can an intelligent system perform real engineering work, and how can we use that evidence to improve it over time?

Build a collection of engineering problems with requirements, project files, relevant context, constraints and independently verifiable acceptance criteria. A problem may be a single task or a complete assignment spanning multiple files, applications and external resources.

Give the same problem to different systems: a model API, a general-purpose agent, a specialised engineering agent, an AI employee or a multi-agent system. Evaluate the work they produce, regardless of how they operate internally.

The problem set is independent of the system solving it. The evaluation starts with how engineering work is judged in practice, then extends to the additional capabilities and risks introduced by AI.

Over time, verified executions and meaningful task variations could form a growing data foundation for model selection, regression testing, reusable skills and potential future training.

## What we want to explore

- **Engineering problem sets:** meaningful tasks and complete assignments with independently verifiable outcomes.
- **Evaluation:** measuring engineering work and the capabilities of the systems performing it.
- **Diagnosis:** understanding where, why and under what conditions systems succeed or fail.
- **Task generation:** exploring how meaningful, verifiable variations can expand the problem set without manually authoring every task.
- **Learning data:** accumulating verified executions and labelled failures that could support system improvement, reusable skills and future training.

These are research directions, not predetermined components or implementation commitments.

## What we want to measure

Start with the engineering assignment and ask what a good result would mean to the people commissioning, performing and reviewing the work. Then determine which measurements can be supported by evidence.

| Perspective | Candidate evaluation dimensions |
| --- | --- |
| Engineering outcomes | Correctness, completeness, functional requirements, units, tolerances, constraints, relevant standards and fitness for the intended purpose. |
| Quality of work | Deliverable usability, editability, consistency across artifacts, traceability, assumptions, documentation and ease of review or handover. |
| Engineering judgment | Understanding requirements, identifying missing or conflicting information, choosing appropriate methods, communicating uncertainty and knowing when human review is required. |
| Work execution | Time, cost, rework, human intervention and whether the work is completed within the authorised scope. |
| Model and agent behaviour | Engineering knowledge, reasoning, instruction following, context selection, planning, tool use, coordination and adaptation to changes. |
| Runtime reliability | Authority, state consistency, recovery, side effects and truthful reporting of outcomes. |
| System improvement | Repeatability, regression, generalisation across task variations and diagnostic value of retained execution records. |

These are candidate dimensions, not a universal rubric. Derive acceptance criteria from the specific task and established engineering practice. Distinguish mandatory requirements from quality and efficiency trade-offs. A critical failure must not be hidden by a high aggregate score. Where evidence is unavailable, report the dimension as unmeasured rather than inferring performance.

## Conceptual direction

```mermaid
flowchart TD
    A[Real engineering work and source data] --> B[Independent engineering problem set]
    B --> C[Requirements, ground truth and validated checks]
    B --> D[Controlled task variations]
    C --> D
    B --> E[Versioned evaluation cases]
    D --> E
    E --> F[Model APIs, general agents, specialised agents and other systems]
    F --> G[Deliverables, outcome reports and available execution evidence]
    C --> H[Independent multidimensional evaluation]
    E --> H
    G --> H
    H --> I[Results, evidence and failure analysis]
    I --> J[Model selection, regression tests and system improvements]
    I --> K[Reviewed, permissioned learning candidates]
    K -.-> L[Potential reusable skills and future model training]
    J -.-> M[Improved systems, by their owners]
    L -.-> M
    M -.-> F
```

This is an illustrative future direction, not a component list or implementation plan. The project produces evaluation evidence; system owners may use that evidence to improve their systems. Development tasks and held-out evaluations must be separated; held-out tasks, their derivatives and traces must not enter training or tuning. Improvements should be evaluated on genuinely unseen cases.

## Design principles

1. **Ground truth before scale.** Start from engineering workflows, artifacts and documented requirements. One trustworthy task is worth more than thousands of questionable ones.
2. **Verify independently and test the verifiers.** Inspect actual outcomes where possible. Demonstrate that checks accept valid results and reject meaningful invalid ones, including edge cases.
3. **Measure requirements, not imitation.** Accept different solutions that satisfy the constraints. Ground the criteria in engineering practice and distinguish artifact correctness from engineering acceptance or certification. Record the basis of expert judgments or published reference rules when used.
4. **Make failures informative.** Retain unsuccessful runs and distinguish model, context, agent, runtime and engineering failures where the evidence allows. Do not force attribution when causes are unclear.
5. **Keep problems independent and comparisons fair.** Avoid unnecessary coupling to a model provider, agent framework or engineering application. Record available tools, context, permissions, budgets and human assistance. Compare like-for-like capability where possible, and distinguish controlled comparisons from end-to-end system performance.
6. **Preserve evidence and provenance.** Record sources, permissions, evaluation conditions, observed outcomes and limitations so results can be reproduced and interpreted. Use repeated trials where appropriate and report variability rather than overinterpreting a single run.
7. **Keep evaluation and learning separate.** Use only appropriate, permissioned records for potential training. Prevent leakage across task families and splits; do not assume synthetic data represents production engineering work.
8. **Extend rather than reinvent.** Investigate what existing benchmarks, datasets and evaluators already provide. Reuse them where appropriate and focus new work on demonstrated gaps.
9. **Prefer demonstrated capability over theoretical coverage.** Distinguish what has been tested from what is hypothesised. Let experiments inform the architecture.

## Starting point

The project concerns engineering work across disciplines, not just naval architecture or CAD generation. The underlying method may transfer between naval structures, façades, mechanical parts, buildings and other domains; that transfer must be demonstrated rather than assumed.

Vector OS is one initial reference for identifying relevant workflows and evaluation questions. Its public gallery and tutorials provide examples of the kinds of tasks and distinctions worth investigating. They are not evidence of its internal architecture, production capabilities, customer usage, current evaluation infrastructure or unmet needs.

- [Vector OS workflow gallery](https://vectoros.one/gallery)
- [Vector OS: Ask, Plan and Build](https://vectoros.one/tutorials/ask-plan-build)

The project is independent. It does not require access to Vector OS or assume the interfaces of any existing system, including our own earlier implementations. Existing tools and research may be reused when appropriate and permitted, but should not dictate the approach.

Choose the first workflow based on evidence:

- Availability and quality of relevant source artifacts and requirements.
- Feasibility of independent, meaningful verification.
- Tool access, reproducibility and permissions to use or share the assets.
- Relevance to real engineering work and potential for generalisation.

Naval engineering is a candidate, not a predetermined choice. Investigate existing benchmarks, datasets, file formats and verification methods before committing. See [RESEARCH.md](RESEARCH.md) for the research notes and [ROADMAP.md](ROADMAP.md) for current work and handover.

## Initial objective

Complete one small, reproducible engineering evaluation experiment end to end:

- Establish a meaningful engineering problem, expected deliverables and defensible ground truth.
- Identify the relevant engineering acceptance criteria and validate independent checks.
- Run controlled experiments and compare observable performance across appropriate systems or configurations.
- Investigate meaningful task variations where justified.
- Retain actual outcomes, execution records, failures and limitations.

The experiment should be useful on its own and provide evidence about whether and how to expand the approach. Do not build a general-purpose evaluation platform before establishing the value of the first experiment.

## Working approach

Think from first principles. Challenge assumptions, investigate existing solutions, prefer primary sources and test material decisions through experiments. Let the evidence determine the next step.

## Technical decisions (December 2026)

- **Problem format:** each problem is a [Harbor](https://github.com/harbor-framework/harbor)-compatible task folder under `problems/` (`task.toml`, `instruction.md`, `environment/`, `solution/`, `tests/`). Harbor is only a runner. Any submission folder can be graded without it (`scripts/grade.py`).
- **Result contract v1** ([docs/result-contract.md](docs/result-contract.md)):
  - Each problem declares its requirements, with structured limits, in `tests/requirements.json`.
  - Its grader writes `result.json` with measurements, references and verdicts kept separate. Conflicting instruments are both kept, and anything not measured is `unmeasured`, never 0.
  - Consumers (reports, the UI, future learning data) read these files, never grader code or prose.
- **Shared helper:** `shared/evalkit.py` is canonical. Each problem carries an identical copy in `tests/`, so it stays independently executable (`scripts/sync_shared.py --check`).
- **Originals preserved:** source instructions, inputs and checkers are kept byte-for-byte. Corrections (`<name>-corrected`) and variations are separate problems that name their parent and list their changes in `task.toml`.
- **Trusted parameters:** derive expectations from trusted inputs in `tests/`. The beam family uses `tests/parameters.json`. Older bridge geometry checks still carry source constants.
- **Controls:** known-valid and known-invalid deliverables under `problems/<name>/controls/` test each grader (`scripts/check_controls.py`, which also validates the contract). Coverage distinguishes declared failures from successful controls under the recorded problem, fixture and image identities.
- **Provenance and splits:** recorded in each `task.toml` `[metadata]`. A family (an original plus its corrections and variations) is the split boundary. All current problems derive from public sources and are `development` data.
- **Minimal infrastructure:** plain files and scripts. Abstractions are extracted only when repetition demands it ([ARCHITECTURE.md](ARCHITECTURE.md)).

## Demonstration

[examples/demo/](examples/demo/README.md) builds, outside this checkout, the view of an engineering AI team that has adopted the foundation:
- a private regression suite;
- CI gates for two agent versions (one blocked, one permitted);
- a product evaluating customer orders before release.

The result can be reviewed in the workspace. It makes no model calls.

## Licence

Apache-2.0 ([LICENSE](LICENSE)) applies to project-authored code, documentation and self-authored problems. Third-party material keeps its own terms ([NOTICE](NOTICE)). Some historical research packages, run records and experiments contain imported assets whose distribution rights are unresolved; they are kept here as research evidence and are not licensed by this project. See [docs/licensing.md](docs/licensing.md).

## Problems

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

## Workflow from a clean checkout

Requires Docker and Python 3.12 (standard library only for the scripts). Agent runs also need Harbor and an agent login.

```bash
git clone https://github.com/ahmad2b/engineering-agent-evals && cd engineering-agent-evals
python3 scripts/check_result.py --all                                   # requirements declarations are valid
python3 scripts/check_controls.py problems/cantilever-beam-aluminium-long   # grader accepts valid work, rejects invalid
python3 scripts/grade.py problems/cantilever-beam-aluminium-long \
        submissions/cantilever-beam-aluminium-long/external-manual-01 /tmp/ee-manual-grade
```

Evaluating any work, from a script or a product ([contract](docs/evaluate-contract.md)). The work is a folder of any depth; parameterised problem types also accept instance inputs:
```bash
python3 scripts/evaluate.py run problems/cantilever-beam-sizing-parametric <work dir> --inputs inputs.json --out <out dir>
python3 scripts/evaluate.py describe problems/cantilever-beam-sizing-parametric      # requirements, accepted inputs, qualification
python3 scripts/evaluate.py export problems/cantilever-beam-sizing-parametric evaluator.tar   # self-contained evaluator image
```
The evaluator image takes a request on stdin and returns the result on stdout. Products can call it directly with `docker run --rm -i --network none <image>`. [`examples/product-integration/bracket-studio`](examples/product-integration/bracket-studio) is an independent product doing this from outside the repository. Results carry a qualification status (`qualified-instance`, `within-qualified-range`, `outside-qualified-range`, `unqualified`): evidence over tested cases, not proof.

Development journey: evaluate a system's outputs on a collection, report, and compare versions like for like ([starter collection](collections/starter/README.md), [CI gate](examples/ci/README.md)):
```bash
python3 scripts/collection.py check collections/starter/collection.json
python3 scripts/collection.py evaluate <collection.json> --system <name> --version <v> --outputs <dir> --conditions <file>
python3 scripts/collection.py compare <baseline run> <candidate run> --policy <policy.json>
```

Running an agent (Harbor 0.28.0 in a local virtualenv; Codex uses your existing `~/.codex` login):
```bash
uv venv .venv && VIRTUAL_ENV=.venv uv pip install harbor==0.28.0
scripts/run_agent.sh cantilever-beam-aluminium-long oracle              # reference solution, no model calls
scripts/run_agent.sh cantilever-beam-aluminium-long codex               # Fast mode, account apps off, network allowlist
```
`run_agent.sh` writes `runs/<job>/` with per-trial actual image IDs and task fingerprints, validates the results and sanitises the records. For controlled Standard-mode work, set `CODEX_CONFIG=scripts/codex-standard.toml` and pin `MODEL` and `EFFORT`. Use a fresh job name or standalone output directory for each execution.

Authoring and extending:
- **New problem:** copy a problem folder. Declare requirements in `tests/requirements.json`, state every machine-read deliverable format in `instruction.md`, keep grading inputs in `tests/` (trusted), add controls (at least one valid, one invalid per gate, and one format-only), then run `scripts/sync_shared.py` and `scripts/check_controls.py`.
- **New variation of the beam family:** `python3 problems/cantilever-beam-analysis-corrected/make_variant.py <name> key=value ...`, then add controls and validate them.
- **New sizing problem:** use `make_sizing.py` in the corrected beam-analysis folder, followed by `make_sizing_controls.py` and a full control run. The verified siblings show the supported deck format.
- **Missing-input pair or revision problem:** `make_release.py <complete> <missing>` and `make_revision.py <name>` in the same folder generate the problems and their controls; run `check_controls.py` on each.
