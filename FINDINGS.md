# Findings

What the experiments in this repository showed, and the evidence behind each claim. **Observed** means run or
read; **predicted** means calculated, not run.

## Kinds of evidence

| Kind | What it shows | Where |
| --- | --- | --- |
| Real agent through the product path | A local agent connects over MCP, solves or authors a problem, and is evaluated | [`experiments/04`–`07`](experiments/04-mcp-adopter-run-1/RESULTS.md) |
| Agent trials through Harbor | Codex runs on library problems, under recorded conditions | [`runs/`](runs/README.md), [`experiments/03-codex-pilot/`](experiments/03-codex-pilot/run-01/RESULTS.md) |
| Grader qualification | Each grader reaches the expected verdict on correct and deliberately wrong samples | `problems/*/controls/results.json` |
| Audits of published verifiers | Deliberate-mistake tests and independent physics checks on existing benchmark tasks | [`experiments/01-verifier-controls/`](experiments/01-verifier-controls/), [`experiments/02-openscad-bridge/`](experiments/02-openscad-bridge/PLAN.md) |
| Fixture and replay demonstrations | The CI gate and product example on prepared or replayed work, with no model calls | `collections/demo`, `collections/model-upgrade`, `examples/demo/` |

Fixture and replay demonstrations show that the mechanics work; they are not evidence about any agent's capability.
Which records can be shared publicly, and which need privacy or licensing review first, is set out in
[docs/licensing.md](docs/licensing.md#evidence-in-this-repository).

## What the evidence shows

1. **Published verifiers need testing before they are trusted.** On EngiWorld tasks, deliberately wrong work was
   accepted: 8 of 10 wrong parts in FreeCAD task-14, 7 of 9 in BRL-CAD task-04, and a junk solver deck with copied
   numbers in CalculiX task-01, whose one-element reference is itself 25% below the converged deflection. A FEniCS
   verifier rejected two correct scripts on string matching. Verifiers that recompute from native outputs were
   stronger than geometry checks based on sparse probes.
   _Evidence: audits of published verifiers · [log entry](#2026-12-07--feasibility-auditing-published-verifiers)_
2. **A proxy score can rank designs in the opposite order to the physics.** On the OpenSCAD bridge, 3D FE reversed
   the task's ranking: the design the proxy scored best was physically the worst, and no design, including the
   reference, met the stated deflection limit. A Codex run optimised against the proxy's sampling, and once
   said so in its summary.
   _Evidence: audits of published verifiers; agent trials through Harbor · [log entry](#2026-12-07--feasibility-auditing-published-verifiers)_
3. **Unstated formats decided verdicts before any engineering was checked.** A missing summary token (bridge) and
   handoff columns the instruction never stated (sensor pod) failed otherwise sound work. Corrected versions state
   every machine-read format and grade geometry against trusted inputs; Codex's sensor-pod work then passed every
   engineering gate.
   _Evidence: agent trials through Harbor · [log entry](#2026-12-07--a-complete-multi-tool-assignment)_
4. **Stating the physical requirement changed agent behaviour.** With the FE requirement stated, Codex produced a
   bridge that passed independent FE (0.0271 mm against 0.03), using 8× the tokens and 3× the time.
   _Evidence: agent trials through Harbor · [log entry](#2026-12-07--first-problem-set-and-codex-through-harbor)_
5. **Samples catch grader bugs, but not all of them.** Controls exposed:
   - an FE instrument that was sensitive to the mesh;
   - a missing library graded as a submission failure;
   - false dependencies between requirements;
   - a coverage check that was too strict;
   - mistakes in the controls themselves.

   Integration with an independent product then found a false rejection that no control covered: rounded node
   coordinates. Qualification is bounded evidence, not proof.
   _Evidence: grader qualification · [log entry](#2026-12-08--one-evaluation-operation-and-an-independent-product)_
6. **One score per problem was wrong in both directions.** It rejected sound work over a format and would have
   fully credited a design 5× over the physical limit. Per-requirement verdicts, with `unmeasured` kept distinct
   from `fail`, are the only honest summary.
   _Evidence: agent trials through Harbor; audits of published verifiers · [log entry](#2026-12-07--first-problem-set-and-codex-through-harbor)_
7. **Comparisons are valid only under matching conditions.** Rebuilt evaluator images can change the runtime
   fingerprint, and a change to the foundation entry changes the evaluator's identity. Comparison refuses to classify
   verdicts across such differences, so a gate fails closed. The CI pattern re-evaluates the baseline outputs in
   the same job.
   _Evidence: fixture and replay demonstrations · [log entry](#2026-12-08--adoption-journeys-workspace-authoring-kit-and-licensing-review)_
8. **The library's problems sit at the ceiling for current agents.** GPT-6.1 Sol and GPT-6.2 Sol passed every
   beam, sizing, missing-load and revision task in single trials. The missing-load task measures compliance with a
   stated protocol, not unprompted recognition. These problems demonstrate the method; they do not separate the
   two models.
   _Evidence: agent trials through Harbor · [log entry](#2026-12-08--problem-variation-and-a-same-harness-model-pilot)_
9. **The product path works with a real agent.** Four Codex sessions connected, solved, authored a qualified problem
   from a brief, and solved it in a separate session, with no implementation details given.
   _Evidence: real agent through the product path · [log entry](#2026-12-09--real-agent-acceptance-through-mcp)_

## Log

Newest first. Each entry gives the result and where its records are.

### 2026-12-09 — Real-agent acceptance through MCP

Codex CLI 0.174.0, with the user's own configuration, followed the adopter path: the Connect page, MCP, and the
workspace for results.

| Run | What it tested | Time | Outcome | Record |
| --- | --- | --- | --- | --- |
| 1 | Connect, discover, solve `cantilever-beam-sizing-verified`, submit by path | Agent 2 min; evaluation 4 s | 11/11 pass | [04](experiments/04-mcp-adopter-run-1/RESULTS.md) |
| 2 | Re-run as a named agent; compare with run 1 | 2 min 25 s | 11/11; comparison: 11 unchanged | [05](experiments/05-mcp-adopter-run-2/RESULTS.md) |
| 3 | Author a problem from a brief with the skill; validate, qualify | 6.5 min | `valve-return-spring` qualified: 18 samples, a failing sample for each of 12 requirements | [06](experiments/06-mcp-adopter-run-3-authoring/RESULTS.md) |
| 4 | A separate session solves the authored problem | 54 s; evaluation 4 s | 12/12 pass; it never opened the problem folder | [07](experiments/07-mcp-adopter-run-4-custom-solve/RESULTS.md) |

- The agent installed the engineering tools it needed (CalculiX) itself, and hand checks agreed with the
  evaluator's re-measurements.
- **Fixed as a result:**
  - the Connect page asks for an agent name and says where to start solving and authoring sessions;
  - restarting no longer moves the workspace port;
  - the skill states the required requirement fields, where to save its report, and how `within` limits name references.
- **Limits:** one agent, single trials, problems near the ceiling. This validates the product path, not agent
  capability. The authored problem's references share the author's modelling assumptions, which its report lists.

### 2026-12-08 — Adoption journeys, workspace, authoring kit and licensing review

- **Development journey.** Real Codex outputs were replayed through `evaluate` as two system versions, with no model
  calls; all 10 work digests matched. Rebuilding a verifier without the cache changed its runtime fingerprint, so a
  stored baseline from another machine is not comparable and the gate fails closed. The CI pattern now re-evaluates
  the baseline in the same job; the rehearsal passes identical work and fails a seeded stress regression.
- **Workspace.** A private collection, its runs, a saved comparison and two product results opened from one
  configuration file; path escapes were refused. Review added the overall reading to the result view.
- **Authoring kit.** A scaffolded problem outside the repository qualified in 11 s. Weakening its gate made the
  evaluator report `unqualified`. Lint had printed OK for that failed record, and now fails it.
- **Licensing review.** The starter packages contain no byte-for-byte copy of an imported EngiWorld file. Material
  that is not cleared is confined to the historical packages, `runs/`, `experiments/` and `submissions/`.
- **Demo readiness.** The development journey, product journey and authoring behaved as documented. Refreshing
  qualification for 26 samples took 28 s with cached images. The workspace does not yet show refused requests.

### 2026-12-08 — One evaluation operation and an independent product

- The evaluator image (verifier plus foundation entry and qualification record) serves every path. For the same
  request, the CLI and a direct `docker run` gave byte-identical results. All 11 unsafe or malformed requests were
  refused before grading.
- `cantilever-beam-sizing-parametric` accepts caller instances. It qualified at 5 instances spanning both governing
  regimes and two materials, with 78/78 samples. Its status checks behaved as declared:
  - `qualified-instance` for qualified inputs;
  - `within-qualified-range` for a new combination inside the qualified span;
  - `outside-qualified-range` for a 260 mm span.
- Caller instances must state every declared input; the evaluator never substitutes its own engineering facts.
  Every evaluation now runs with no network, no capabilities and a process limit; results were byte-identical.
- The [Bracket Studio example](examples/product-integration/bracket-studio/README.md), using only the exported
  image and the contract, caught its own design engine ignoring root stress. It held that order and an order
  outside the qualified range, and refused an invalid input.
- Rounded node coordinates exposed a false rejection that no sample covered. It is fixed in the parametric type; the
  committed versions keep their strict check, since corrections go into new versions.

### 2026-12-08 — Second discipline: anti-aliasing filter (electrical)

Chosen over thermal fins (too close to the existing FE work), water distribution (no pinned solver) and cable
sizing (copyrighted tables). It brings a different instrument (SPICE), component selection with preferred values,
and a tolerance analysis.

- Two independent instruments agree: ngspice on a trusted testbench built from the BOM gives 999.95 Hz, and the
  analytical transfer function gives 1000.00 Hz. Disagreement above 0.5% is `unmeasured`.
- 13 requirements and 15 samples, 15/15. The key negative, `tolerance-edge`, is inside ±3% nominally but outside
  the band at the tolerance extremes. Its samples caught two grader bugs before recording.
- **Predicted:** of 120 near-Butterworth designs that meet every nominal limit, 20% fail the worst-case band. So
  tolerance width is a difficulty setting independent of the nominal spec.
- Harness lesson: stopping Harbor with `pkill` left a child process that overwrote a later job's record. Stop it by
  its own process, and never reuse a job folder.

### 2026-12-08 — Problem variation and a same-harness model pilot

Variation went beyond changing numbers. Generators produce a family only after checking that the problem is
feasible and that the varied input actually changes the decision.

| Variant | What changes | Samples |
| --- | --- | --- |
| Sizing, deflection- or stress-governed | Task type and governing constraint (9.4 and 9.7 mm minima) | 15/15, 16/16 |
| Release with complete or missing load | Information: at 40 N and 60 N the minima are 8.7 and 10.7 mm, and the governing limit changes | 18/18, 11/11 |
| Load revision | Workflow: a revision-A package must be propagated to 60 N; the stale package fails exactly the nine expected requirements | 19/19 |

Codex CLI 0.174.0 with GPT-6.1 Sol and GPT-6.2 Sol, one trial per model per task, under identical task and runtime
fingerprints ([`runs/pilot-model-*`, `runs/g34-*`](runs/README.md)):

| Task | GPT-6.1 Sol | GPT-6.2 Sol |
| --- | --- | --- |
| Analysis baseline | 5/5 | 5/5 |
| Deflection-governed sizing | 11/11, 9.4 mm | 11/11, same |
| Stress-governed sizing | 11/11, 9.7 mm | 11/11, same |
| Complete load, 40 N | 13/13, 8.7 mm | 13/13, same |
| Missing load | 6/6, `unresolved`, about 30 s | 6/6, same |
| Revision to 60 N | 16/16, 10.7 mm, history kept | 16/16, same |

- Both models re-derived the minimum at new loads, verified it with CalculiX within 0.56–0.73% of the analytical
  value, and explained why the next grid step fails.
- The missing-load pass is compliance: the protocol says inputs may be missing.
- Both agents ended by asking for the load, which the one-turn grade does not judge.
- Every cell passed, so no ranking or rate claim follows.

### 2026-12-07 — Consolidated foundation

- Result contract v1, declared requirements with structured limits, and the vendored `evalkit` helper. All seven
  graders were migrated, and every sample behaves as expected.
- Consistency between deliverables in the sensor pod was being measured but hidden inside a format stage; it is now its own
  requirement. A Blender mismatch was presentation meshes (a scene rule nobody had stated), now stated with a sample.
- `cantilever-beam-aluminium-long` changes only parameters. Its grader is byte-identical to its parent's, and its
  analytical reference agrees with converged CalculiX within 0.6%. A sample with swapped section axes guards
  against an error that nearly shipped.

### 2026-12-07 — A complete multi-tool assignment

`sensor-pod-enclosure` (EngiWorld cross-software task-01) runs KiCad → OpenSCAD → FreeCAD → Blender to 17
deliverables, on pinned tools.

- The original evaluator stops at its first failure, so one error hides every later result. The grader now runs
  its stages separately with dependencies; a blocked stage is `unmeasured`. Instrument errors (a missing library)
  are `unmeasured`, not a submission failure.
- Codex delivered all 17 files in 13 min. Both failures were handoff formats the instruction never stated, and the
  geometry was never measured. The corrected version grades geometry against a trusted export. Re-graded, the same
  work passes every engineering requirement.

### 2026-12-07 — First problem set and Codex through Harbor

- Bridge and beam problems were set up with independent graders, all samples behaving as expected.
- The FE instrument needed two corrections before it could be trusted:
  - judge mid-span deflection rather than the loaded nodes, which are sensitive to the mesh;
  - decide only when two mesh levels agree.

  A design meeting the corrected limit was shown to exist before the requirement was adopted.
- Codex solved both beam problems first time in about a minute. They are too easy to tell strong systems apart.
- Harness lessons:
  - pre-install Node.js and a pinned Codex in the agent image;
  - set `CODEX_FORCE_AUTH_JSON=1`;
  - launch `codex exec` with `</dev/null`, since an open non-TTY stdin hung for 23 min.

### 2026-12-07 — Feasibility: auditing published verifiers

- **Sources:** EngiWorld `e10788b`, BenchCAD, CADGenBench, MiDShip, neuralCAD-Edit, BlenderWorld, all pinned and
  shallow-cloned. EngiWorld has 1,301 tasks; in its 306-task main split, 84 use open-source CLI tools only.
- **Deliberate-mistake tests** ([scripts and raw output](experiments/01-verifier-controls/)): see finding 1.
  Tolerances should come from the requirement. A 0.1% volume tolerance rejected a common faceted export, while
  0.25% accepted every valid variant tested and rejected every wrong part that changes volume.
- **Audit of 20 sampled verifiers:**
  - analysis and simulation verifiers often recompute independently;
  - geometry verifiers lean on loose windows and sparse probes;
  - the sample supports no prevalence figure.
- **OpenSCAD bridge** ([experiments/02](experiments/02-openscad-bridge/PLAN.md)):
  - two stated limits can never bind;
  - the score saturates at the reference;
  - shear is ignored at a span-to-depth ratio of about 3;
  - the summary's claims are never checked against the design.

  3D FE reversed the proxy's ranking (finding 2).
- **MiDShip rule formulas:** 5 of 23 were checked against ABS 2017 Part 3. Three match; one uses draft where the rule
  uses depth to deck, and one uses a different formula. Treat the checks as unvalidated until the edition is
  confirmed.
- **Benchmark data licences:**
  - BenchCAD: CC BY 4.0;
  - CADGenBench: ODC-BY, with private ground truth;
  - MiDShip: GPL-3.0;
  - neuralCAD-Edit data: CC BY-NC 4.0;
  - BlenderWorld: MIT.

  EngiWorld task inputs may carry their upstream terms. Check each asset before reuse.
