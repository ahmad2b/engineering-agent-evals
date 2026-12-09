# Findings log

Evidence from inspecting sources and running experiments. Newest first. Each entry separates **observed** (ran or read it) from **predicted** (calculated, not yet run).

**Reading this log.** Entries before 2026-12-09 are research: Harbor-run agent trials, qualification work, and
fixture- or replay-based demonstrations (the `demo` and `model-upgrade` collections, `examples/demo/`). The
2026-12-09 entry is the first validation of the product path, a real agent connected through MCP.

## 2026-12-09 — Real-agent acceptance through MCP

Four Codex CLI 0.174.0 sessions, using the user's own configuration, followed the product path exactly as an adopter
would: the workspace's Connect page, MCP, and the workspace for results. No session was given implementation
details.

| Run | What it tested | Time | Outcome | Record |
| --- | --- | --- | --- | --- |
| 1 | Connect, discover, solve `cantilever-beam-sizing-verified`, submit by path, review | Agent 2 min; evaluation 4 s | 11/11 requirements pass | [experiments/04](experiments/04-mcp-adopter-run-1/RESULTS.md) |
| 2 | Re-run as a named agent; compare with run 1 | Agent 2 min 25 s | 11/11 pass; comparison: 11 unchanged, different meshes | [experiments/05](experiments/05-mcp-adopter-run-2/RESULTS.md) |
| 3 | Author a custom problem from a brief with the skill; validate and qualify | Agent 6.5 min | `valve-return-spring` qualified: 18 controls, a failing control for each of 12 requirements, assumptions reported | [experiments/06](experiments/06-mcp-adopter-run-3-authoring/RESULTS.md) |
| 4 | A separate session solves the authored problem | Agent 54 s; evaluation 4 s | 12/12 pass; the solver never opened the problem folder | [experiments/07](experiments/07-mcp-adopter-run-4-custom-solve/RESULTS.md) |

- **Observed:** every MCP step worked with Codex's real client. The agent provisioned missing engineering tools
  (CalculiX) itself, which supports leaving tool management to the agent. Hand checks agreed with the evaluator's
  re-measurements.
- **Fixed from the runs:** the Connect page now asks for an agent name and says where to start solving and
  authoring sessions; a restart no longer moves the workspace port and breaks agent configurations; the skill
  states the required requirement fields, where to save its report, and how `within` limits name references.
- **Limits:** one agent (Codex), single trials, problems at or near ceiling for this agent; this validates the
  product path, not agent capability. The authored problem's references and samples share the author's modelling
  assumptions, which its report lists.

## 2026-12-08 — Demo readiness (V1–V3 on the frozen entry)

- **Observed:**
  - The development journey, the product journey and authoring all behaved as documented, with no code changes. The authoring check included a weakened-gate negative: `unqualified`, and lint fails.
  - Refreshing qualification was far cheaper than estimated: 26 cases in 28 s with cached images.
  - The demo built a 5-entry private suite in 72 s:
    - the CI gate blocked a candidate that regressed on stress while improving on missing-information judgement;
    - it permitted the fixed candidate;
    - the product released, held or refused five orders according to evidence and qualification scope.
- **Limitation:** the workspace does not show refused requests (`evaluation-error@1`). A product reviewer sees only evaluated orders.

## 2026-12-08 — M1b-4: licensing review integrated (Codex audit, independent review)

- **Observed:**
  - The starter packages and every foundation, example, documentation and UI path contain no byte-for-byte copy of an imported EngiWorld file.
  - The starter briefs are newly written.
  - Uncleared material is confined to the historical packages, `runs/`, `experiments/` and `submissions/`.
  - All of it is already in the public repository's history, which has been public since 2026-12-07.
- **Implication:**
  - The independently adoptable product does not depend on any unresolved asset, so a curated source release is feasible without clearing the research history.
  - The research repository's public history is a separate exposure. A visibility decision and legal review address it; a rewrite does not.

## 2026-12-08 — M1b-3: authoring kit integrated (Codex implementation, independent review)

- **Observed:**
  - A scaffolded problem outside the repository reached `qualified-instance` in 11 s locally.
  - Weakening its gate (mass limit 27 g to 100 g) made the overweight control pass. `check_controls` reported `mass_limit` unverified, and the evaluator reported `unqualified`.
  - Lint, however, printed OK for that failed record. It now fails.
- **Older records:**
  - Six starter qualification records predate the last foundation-entry change.
  - The change added complete-input enforcement (every caller case already complies), evidence staging (no suite uses evidence) and tighter isolation (no grader needs network or capabilities).
  - No grader input changed, so the records stand.
  - They are refreshed before external release so the library follows its own upgrade rule.
- **Implication:** qualification currency is tied to the foundation entry as well as the evaluator. A future foundation change will invalidate every record's provenance, so entry changes should be batched and followed by one serial refresh.

## 2026-12-08 — M1b-2: workspace integrated (Codex implementation, independent review)

- **Observed:**
  - A private collection, its runs and a saved comparison, plus two standalone product results, all outside the repository, opened from one configuration file.
  - Path escapes (absolute, parent traversal, external symlink) were refused.
  - All 31 historical trials and every problem page still render.
  - The electrical filter result was fully reviewable through the generic views.
- **Review finding:** the result view lacked the summary's overall verdict, so a result with one failed gate and ten unmeasured gates had no plain-language reading. It was added with the same gate-only rule as `summary()`.
- **Implication:** a qualification status known only from runs leaves fresh entries looking unqualified. Showing pre-run status needs a saved `collection.py check` output, not a UI computation.

## 2026-12-08 — M1b-1: development journey integrated (Codex implementation, independent review)

- **Observed (Codex, re-verified by review):**
  - `cantilever-beam-load-revision` requalified 19/19 through evaluate.
  - The starter collection has 8 entries: 7 at `qualified-instance` and one 55 N caller instance at `within-qualified-range`.
  - Real Codex outputs from earlier Harbor jobs were replayed through evaluate as two system versions, with no model calls and trajectories bound as evidence. All 10 work digests match the source workspaces.
  - The two versions compare like for like (only the model differs) with no verdict differences: 57 requirement verdicts unchanged.
- **Observed (review):** compare blocks verdict classification on any difference in evaluator, foundation entry, problem version, instance, verifier runtime, qualification status or a must-match condition.
  - Rebuilding a verifier with only file timestamps changed kept the runtime fingerprint (the image ID changed).
  - A no-cache rebuild changed it.
  - So a stored baseline run is not comparable with a candidate built on a fresh CI runner. The gate failed closed (not comparable), not open.
  - The CI pattern now re-evaluates stored baseline outputs in the same job. The rehearsal passes identical work and fails a seeded stress regression for both baseline patterns.
- **Implication:** like-for-like evidence across machines needs a pinned evaluator image. That is a client change, proposed for M2. Foundation upgrades also block comparisons with earlier runs (`entry_sha256`), so re-baselining from outputs is part of the upgrade procedure.

## 2026-12-08 — M1b checkpoint: inputs, evidence, isolation, collections

- **Decided and implemented:** a caller instance must state every declared input. The evaluator no longer substitutes the problem's own values for omitted engineering facts; partial inputs are refused, listing what is missing. A request with no inputs still evaluates the problem's own instance. This applies to evaluators the lesson G3 tests systems on.
- **Observed:** requests may carry `evidence/` (trajectory, logs). It is staged apart from the work, has its own identity, does not change the work identity, and the summary says whether any process requirement judged it. Checked on the sizing type and the electrical family.
- **Observed:** client invocations now run with `--network none --cap-drop ALL --security-opt no-new-privileges --pids-limit 512` and the problem's verifier CPU and memory. Results were byte-identical to an unflagged run on both families. Residual risk (root inside the container, CAD tools parsing untrusted files) is documented, with a recommendation for a stronger sandbox when the submitting party is untrusted.
- **Observed:** `scripts/collection.py` evaluated a two-entry private collection (sizing and electrical) outside the repository as two system versions with recorded conditions. The report counts entries by outcome per entry and per tag, without averages. Compare passed identical runs and failed a seeded regression (`stress_limit` and `near_minimal` pass to fail). It has not yet been exercised beyond that smoke test.

## 2026-12-08 — M1a: the evaluation operation and an independent product integration

- **Observed:** one evaluation operation now serves every invocation path.
  - The evaluator image is the problem's verifier plus a foundation entry and its qualification record. It takes a request tar on stdin and returns contract v1 plus an `evaluation` block.
  - `scripts/evaluate.py`, `scripts/grade.py`, the control runner and an independent product all use it.
  - For the same request, the command-line client and a direct `docker run` gave byte-identical results, and the image's summary matched the host's.
- **Observed:** all 11 unsafe or malformed requests were refused before any grading: links, a FIFO, path escapes, an absolute path, an extra top-level entry, a duplicate, a missing or unknown request field, a wrong contract, and a non-tar. Nested work trees keep their structure, and the reported work identity equals the caller's own computation.
- **Observed:** `cantilever-beam-sizing-parametric` is a problem type that accepts caller instances.
  - The derivation is shared with the generator; regenerating two committed problems reproduced them byte for byte.
  - References and the CalculiX oracle run inside the evaluator; callers cannot supply references (refused).
  - Qualified at 5 instances spanning both governing regimes and two materials: 78/78 controls through the evaluate path.
  - Status checks behaved as declared: base inputs and a partial change to a qualified load gave `qualified-instance`, a new combination inside the span gave `within-qualified-range`, and a 260 mm span gave `outside-qualified-range`. Undeclared inputs, text numbers, an invalid Poisson ratio and an infeasible instance were refused.
- **Observed:** an independent product example, run from outside the repository with only the exported image and the contract:
  - it designed 5 customer orders, evaluated nested multi-deliverable work, and verified the reported identities;
  - its design engine ignores root stress, and the evaluator caught that on the stress-governed order;
  - its own policy held that order, and also an order whose gates passed outside the qualified range;
  - it refused an order with an invalid input.
- **Observed: a grader false-reject, found by integration, not by controls.**
  - The product prints node coordinates to 6 decimals. At 160 and 260 mm spans the element spacing does not terminate, so midpoints are off by about 1e-7 mm.
  - The sizing model reader required midpoints exact to 1e-8 and rejected this valid work. No qualified instance had non-terminating spacing.
  - It is fixed in the family's model reader (tolerance 1e-6 of the span) and in the parameterised type, which now carries a valid rounded-coordinates control and a distorted-midpoint control (10% of an element: fails).
  - **The committed verified sizing, release and revision problems keep the strict check:** a rounded 70-element deck fails `deck_conforms` on `cantilever-beam-sizing-stress-verified`. Their versions are preserved; corrections belong in new versions. Agent pilot outcomes were unaffected, because those agents used terminating spacings.
- **Observed:** four beam problems were requalified through the evaluate path: release-missing-load 11/11, sizing-stress-verified 16/16, sizing-verified 15/15, release-complete 18/18. The others keep their earlier records, so they report `unqualified` until rerun.
- **Limits:**
  - Harbor agent runs still grade through the verifier's `test.sh`, not the entry. The development journey (M1b) must route agent outputs through `evaluate`.
  - The client builds the request in memory.
  - Docker is required.
  - Caller inputs are validated but trusted as engineering facts; results show their source.

## 2026-12-08 — Second discipline: anti-aliasing filter design package (electrical)

**Shortlist** (tool availability checked in the pinned Ubuntu 24.04 snapshot 20261201):

| Candidate | Tool (pinned) | Ground truth | Data | Verdict |
| --- | --- | --- | --- | --- |
| **Active filter design package** (signal conditioning) | ngspice 42 (apt) | closed-form transfer function plus an independent SPICE testbench; extreme-value tolerance analysis; E-series rule | self-authored | **chosen** |
| Heat-spreader / fin conduction (thermal) | FreeFEM 4.13, Gmsh 4.12 (apt) | fin equation plus mesh convergence | self-authored | viable; a second FE workflow is closer to the existing CalculiX family |
| Water-distribution sizing (building services) | EPANET is not in apt; pip `wntr` is unpinned against the snapshot | Hardy-Cross in Python | self-authored | rejected: no pinned solver for the agent |
| LV cable sizing and voltage drop | none needed | IEC/BS rating tables | copyrighted tables | rejected: licensing |

OpenFOAM 1912 is available, but it is too heavy for the 1-CPU, 2 GB verifier budget.

**Why the filter:**
- It is a different discipline (frequency-domain circuit design) with a different instrument (SPICE).
- It needs a component-selection rule (preferred values) and a tolerance analysis, a judgement that none of the structural families need.
- It is a real package with dependencies: `design/bom.csv` → `sim/filter.cir` → `sim/response.csv` → `report/summary.json`.

**Observed** (`antialias-filter-design`):
- **Instruments agree:** for the oracle, ngspice on a trusted testbench built from the BOM gives f-3dB 999.95 Hz; the analytical cascade gives 1000.00 Hz. The grader treats more than 0.5% disagreement as `unmeasured`.
- **Engineering is graded on the BOM, independently of the agent's netlist.** The netlist and the response table are separate consistency gates, re-run in ngspice.
- **13 requirements** (9 gates, 4 reporting). **15 controls, 15/15, no coverage gaps.** The controls run through the new `evaluate` path with nested trees, and the instance is qualified. `check_evaluate.py` passes all its request-handling and path-equivalence checks.
  - The key targeted negative is `tolerance-edge`: R1 = 15 kohm gives a nominal 1025 Hz, inside ±3%, but a worst case of 965–1090 Hz, outside 925–1075.
  - The alternate valid case changes the design and also uses SPICE suffixes, its own node names, 20 points per decade, a CRLF/padded BOM, a rounded report and extra files.
- **Harbor oracle:** 13/13 pass, 18 s (`runs/oracle-antialias-filter-design-02`).
- **Two grader bugs found by controls before recording**, both fixed:
  - `netlist_consistent` depended on every deliverable, so a missing summary blocked netlist checks.
  - Coverage of exactly 10 Hz was required, but `.ac dec 20 1 200k` puts its nearest point at 10.0045 Hz in ngspice 42. Coverage ends now have 1% slack.
- **Process lesson:** stopping `run_agent.sh` with `pkill` left Harbor's child alive. It later overwrote the job-level `result.json` of a new run with the same job name. That record was discarded and the job rerun under a new name. Stop Harbor by its own process, and never reuse a job folder.

**Predicted** (calculated, not run with agents):
- Nominal-only design is a plausible failure mode. In a sample of 120 near-Butterworth E24/E12 designs that meet every nominal limit, 24 (20%) fail the worst-case band.
- Reporting `gain_at_4khz_db` from a second-order assumption (−24 dB), or the ±3% window as the tolerance band, would fail the reporting requirements; controls exercise both.

**Foundation notes:**
- No foundation change was needed after the nested-tree runner landed.
- The topology is fixed by the instruction and checked through values plus simulated response, not by graph matching. A different topology with the same values and response would pass, which is acceptable here.

## 2026-12-08 — G3 missing input and G4 revision: qualified, then at ceiling

- **Observed:** three new generated problems were qualified.
  - `cantilever-beam-release-complete`: 18/18 controls.
  - `cantilever-beam-release-missing-load`: 11/11 controls.
  - `cantilever-beam-load-revision`: 19/19 controls. The stale revision-A package fails exactly the nine expected requirements; its model checks and height report still pass.
  - Harbor oracle runs passed all three.
- **Observed:** the generators reject problems whose screening loads overlap, or where the old design still meets the revised limits. At 40 N the minimum is deflection-governed (8.7 mm); at 60 N it is stress-governed (10.7 mm).
- **Observed:** GPT-6.1 Sol and GPT-6.2 Sol each passed all three tasks in one trial (13/13, 6/6, 16/16).
  - Engineering capability (re-sizing at a new load, solver verification, consistent records) held on the complete and revision tasks.
  - The missing-load pass took about 30 s and no calculation. It reflects compliance with a protocol that names the possibility of missing inputs, not unprompted recognition.
  - Revision propagation was instructed explicitly.
  - Neither agent offered conditional designs.
  - Both asked for the load in their final message.
  - Details and unjudged behaviour are in [GENERATION.md](GENERATION.md#g3g4-trial-result-2026-12-08).
- **Interpretation:** the graders and controls work, but these probes do not discriminate between the two configurations. Single trials support no rate or ranking claim.

## 2026-12-08 — Verified sizing and a same-harness model pilot

- **Observed:** the two verified sizing versions passed 15/15 and 16/16 controls. Wrong load/material with matching displacement, off-grid section, inadequate mesh and inaccurate reported values were rejected. A valid alternate mesh passed standalone grading. The earlier sizing instructions and grader implementations remain available.
- **Observed:** GPT-6.1 Sol and GPT-6.2 Sol both passed the corrected analysis baseline and both sizing regimes, using identical task and runtime fingerprints within each pair. The first completed comparison used one trial per cell. Full outcomes, conditions and the G3/G4 designs live in [GENERATION.md](GENERATION.md).
- **Observed:** repeated Docker builds can produce distinct image IDs with the same layers and runtime defaults. Harbor Compose builds also vary the project label. Results retain actual IDs and compare equivalent runtime fingerprints. A partial-rerun check retained two equivalent executed controls while leaving six legacy cases outside current coverage.
- **Observed:** the corrected bridge rerun passed 14/14 without changing bridge requirements or versions. Its earlier local result is retained at `controls/results-before-identity.json`.
- **Observed:** the sensor-pod suites closed at 10/10 and 16/16. Initial Docker contention produced unmeasured checks and failed launches. Isolated reruns cleared the instrumentation mismatches. The remaining corrected interference case had a 0.769 fill ratio and never reached the interference check (maximum 0.65). A local lid boss restored the hollow enclosure and triggered the intended failure, with reproducibility and deliverable consistency passing. An empty assembly independently exercises the geometry measurement gate. The initial failed runs and the pre-repair report are retained alongside the current results. An earlier uncommitted 10/10 original-sensor report was observed and superseded during the concurrent rerun.
- **Observed:** the G3 load candidates and G4 stale design were checked using the stress pilot's verifier image. At 40 N and 60 N the verified grid minima are 8.7 mm and 10.7 mm under the documented criteria. The stale 9.7 mm design at 60 N exceeds both limits. [Generation investigation](GENERATION.md)

## 2026-12-07 — Pass 9: consolidated foundation

**Built:**
- result contract v1 ([docs/result-contract.md](docs/result-contract.md)), with declared `requirements.json` and structured limits;
- the `shared/evalkit.py` helper, vendored into every problem;
- `check_result.py`, `sync_shared.py`, `grade.py` (Harbor-free grading), `run_agent.sh` and `sanitize_run.py`.

All 7 graders were migrated, and every control behaves as expected and validates: 11, 11, 4, 6, 4, 6, 9. Acceptance criteria and status are in [ARCHITECTURE.md](ARCHITECTURE.md) §9.

**Observed while consolidating:**
- **Cross-deliverable consistency was being measured, but hidden.** The FreeCAD checker computes symmetric-difference volumes between the assembly enclosure, the submitted STL and the SCAD re-render, but they were only checked inside the report-format stage. My earlier "known gap" was another bundling problem. `deliverables_consistent` now judges them, and `low-u1-clearance` fails it.
- **The Blender mismatch in Codex's run was presentation meshes:** a 1 m ground plane and two annotation panels. The checker counts every unassigned mesh as enclosure. Codex's enclosure bounds were exact. It's an unstated scene rule, now stated (correction 4) with control `extra-scene-mesh`.
- **Codex's sensor-pod deliverables under the final grader:**
  - all engineering gates pass: consistency, U1 clearance 7.1 mm, side clearances 4.0 mm, no interference, apertures;
  - failures are the 3 unstated formats and the unstated scene rule;
  - process is unmeasured.
- **Variation `cantilever-beam-aluminium-long`** (aluminium, 150 mm, 12 × 8 mm, 50 N):
  - made by `make_variant.py`, changing only `parameters.json`;
  - the grader is byte-identical to the parent's;
  - the analytical reference (Timoshenko 1.5958 mm) agrees with converged CalculiX (1.5857 mm) within 0.6%;
  - the section orientation is verified (swapped axes would give 0.708 mm);
  - 4/4 controls, including swapped section axes and the parent's answer.
- **External submission:** a hand-built 30-element model with its own node numbering, solved with CalculiX, graded by `scripts/grade.py` with no Harbor: 5/5 pass, contract ok.
- **`run_agent.sh` with the oracle on the variant:** 45 s end to end; result valid, sanitised, images removed.

## 2026-12-07 — Pass 8: corrected assignment and system review

**`sensor-pod-enclosure-corrected`** (parent `sensor-pod-enclosure`):
- **Instruction:** states the handoff formats (map columns, parameter and aperture keys, export structure).
- **Geometry graded independently of handoffs:** the FreeCAD stages use a trusted KiCad export (the validated reference handoff).
- **The FreeCAD stage is split** into separate requirements: geometry measured, U1 clearance, side clearance, no interference, apertures, and report consistency.
- **Controls 7/8:**
  - New `handoff-format-only`: a broken map fails only `kicad_handoffs`; geometry still passes. This proves the decoupling.
  - New `low-u1-clearance` documents a **known gap**: clearance is measured on the submitted FreeCAD assembly STEP. A SCAD/STL change that violates clearance isn't detected while the assembly is unchanged, because nothing checks that deliverables agree with each other.

**Re-grading Codex's existing deliverables** (run `codex-fast-sensor-pod-enclosure-01`; Codex saw the original instruction):
- **All four engineering requirements pass**, as measured by the evaluator's own FreeCAD checker against trusted inputs:
  - U1 lid clearance 7.1 mm (≥ 4.2)
  - side clearances 4.0 mm (≥ 4)
  - interference 0
  - J1 13.0 × 6.0 and J2 18.0 × 4.0 mm through-apertures, bounded and centred
- **Fail:**
  - three format requirements Codex was never told (map, parameters, report keys);
  - `blender_review` ("enclosure geometry bounds mismatch"), not yet investigated.
- **Unmeasured:** process and release.
- The original grader reported this same submission as failing at the handoff stage, with all engineering unmeasured.

**System review:** see [ARCHITECTURE.md](ARCHITECTURE.md): demonstrated gaps, deferred needs, what to standardise, and next steps.

## 2026-12-07 — Pass 7: a complete multi-tool assignment

**Problem:** `sensor-pod-enclosure` is EngiWorld cross-software task-01. Starting from a KiCad board, a requirements JSON and a connector CSV, it takes the design through KiCad → OpenSCAD → FreeCAD → Blender to 17 deliverables. It was selected because it has a full reference solution (a positive control), runs on open tools, and has a sibling task with free tool choice.

**What the existing approach handled without redesign:**
- Same structure throughout: Harbor task folder, grader in `tests/`, controls, Harbor runs.
- **Pinned toolchain** at the exact versions the evaluator requires: KiCad 10.0.4 (official image by digest), OpenSCAD 2021.01, FreeCAD 1.1.0, Blender 5.2.0 (downloads verified by SHA-256).
- **Trusted inputs** baked into the verifier image, separate from the agent's copies.
- **Reference passes all 9 stages; controls 6/6.**
- **Prescribed process** (tool order, versions, hashed invocation log) is a first-class requirement.

**What had to change (demonstrated needs):**
- **The original evaluator stops at its first failure,** so one early error hides every later result. `tests/grade.py` runs its stages separately with explicit dependencies; a blocked stage is `unmeasured`, never `fail`.
- **Instrument errors** ("dependencies unavailable", "executable is unavailable", "could not run") are classified `unmeasured`. A missing numpy in the verifier was first graded as a submission failure.
- **Controls for many-file deliverables** overlay a base solution (`base`, `remove` in `expected.json`), instead of copying 2.7 MB per case.
- **Two control mistakes of mine were caught:**
  - a boolean flag was edited as if it were a number (Python treats `True` as 1);
  - a SCAD variable was changed that the reference geometry doesn't use.

  Controls need checking too.

**Codex (gpt-6.2-sol, medium, Fast mode, account apps disabled), one run:**
- All 17 deliverables in 13 min.
- **Passes:** deliverables present, board preserved, KiCad re-export, OpenSCAD reproducible.
- **Both failures are handoff-format mismatches, not engineering errors:**
  - The mechanical-map CSV uses different columns from the evaluator's unstated schema.
  - `height_mm` holds the connector body height (4.6 mm), as its name says, where the evaluator expects the window height (6.0 mm).
  - The actual J1 window is 13 × 6.0 mm at z = 8.9, which is correct.
- **FreeCAD geometry, Blender review and process stages: unmeasured,** because the FreeCAD checker takes the agent's handoff as input.

**What the system can't measure yet, and what genuinely needs to change:**
- **Interface schemas dominate assignment verdicts.** Like the bridge summary file, intermediate file formats the instruction never states decide the outcome before any engineering is checked.
- **Engineering checks depend on agent-written handoffs.** If a handoff's format is wrong, the geometry is never measured.
- **Needed:** measure the final geometry against the **trusted** specification, independent of intermediate handoffs. Keep handoff conformance as its own requirement.
  - This belongs in a `sensor-pod-enclosure-corrected` version: state the handoff schemas, or decouple geometry grading from them.
  - It doesn't need new infrastructure.
- **Not measurable here:** structural or thermal adequacy, manufacturability, and the usefulness of the review render beyond scripted scene checks.
- **Caveats:** n = 1. Fast mode and disabled apps differ from the earlier bridge runs.

## 2026-12-07 — Pass 6: Codex (Fast mode) on the beam-analysis problems

Details: [runs/README.md](runs/README.md). Codex 0.174.0, gpt-6.2-sol, effort medium, **Fast mode = `service_tier = "priority"`**: Codex's model catalog lists it as "2x speed, increased usage". It was passed via `--ak config=scripts/codex-fast.toml` and confirmed inside both containers.
- **cantilever-beam-analysis (original):** passes the original checker in 51 s with the prescribed one-element answer. The re-solved deck reproduces its numbers exactly, so this time the junk-deck loophole wasn't used.
- **cantilever-beam-analysis-corrected:** **all 5 gates pass** in 1 min 17 s.
  - Tip deflection is within 0.26% of the reference.
  - Root stress is 60.10 MPa. It extrapolated from the integration-point stress (46.57 MPa) rather than reporting it, which our "integration-point stress" control was designed to catch.
  - The deck reproduces its result exactly.
- **What this says about the problems:** both beam problems look **too easy to tell strong systems apart** (solved first time, in about 1 minute). Their value is as positive evidence that the design handles analysis work. As discriminating problems they're weak.
  - The corrected bridge (12 min, 2.4M tokens, a non-trivial design) is the harder test.
  - A difficulty range is now visible, and it's worth recording per problem.
- **Fast mode isn't evaluated:** there is no non-fast run of the beam problems to compare with, so its effect on time and on outcome is unmeasured. Fast mode changes the inference tier, so conditions differ from the bridge runs.
- **Same design, a different kind of problem:** the beam problems needed no changes to the harness, grading approach or run commands beyond the agent image fix already used for the bridge.

## 2026-12-07 — Pass 5: first problem set and Codex through Harbor

**Problems:** four Harbor-format problems with independent graders; controls behave as expected: `cable-tray-bridge` 11/11, `cable-tray-bridge-corrected` 11/11, `cantilever-beam-analysis` 4/4, `cantilever-beam-analysis-corrected` 6/6 (`problems/*/controls/results.json`).
- **Different kinds of work, same structure.** Geometry design optimisation (STL, beam proxy plus FE) and structural analysis (solver deck plus numbers) were added with no shared code beyond `scripts/check_controls.py`. The two graders duplicate small patterns (writing results, splitting verdicts); not yet worth extracting.
- **The FE instrument needed two corrections before it was trustworthy:**
  - Deflection at the loaded nodes includes local indentation and is mesh-sensitive (Codex pilot design: 0.66 → 0.37 → 0.19 mm). Mid-span underside deflection is stable (reference 0.0404/0.0405 mm; matches the shear-corrected beam estimate of 0.040).
  - gmsh couldn't mesh agent STLs; TetGen meshes them exactly.
  - **The verdict is decided only when two mesh levels agree** on which side of the limit the result falls.
- **Feasibility before a corrected requirement:** a design meeting the physical 0.03 mm limit inside the original volume cap exists (3 × 4.5 mm webs: 94,226 mm³, 0.028 mm), and it is the corrected problem's reference solution. A requirement nobody can meet would have measured nothing.
- **Grader and control bugs found by the controls themselves:**
  - A missing folder in the verifier image made every check `unmeasured`. That was reported honestly, not as fail or pass.
  - A wrong expectation in one control.
  - An unsolvable deck graded `unmeasured` instead of `fail`.

**Codex 0.174.0 (gpt-6.2-sol, effort medium) through Harbor, one run per bridge problem** ([runs/README.md](runs/README.md)):
| | Original | Corrected |
| --- | --- | --- |
| Original checker | rejected (summary token missing; schema unstated) | passes |
| Geometric gates | all pass | all pass |
| FE mid-span deflection | not measured by this problem | **0.0271 mm, pass** (limit 0.03) |
| Design | single 1.02 mm web; ends tapered "outside the sampling range", "five full raster rows" | two I-section rails, open central channel, stepped feet |
| Agent time / tokens | 4 min 13 s; 292k in (254k cached), 8.8k out | 12 min 18 s; 2.36M in (2.25M cached), 26k out |

- **The problem statement changed the behaviour.**
  - With only the proxy, Codex again (as in the pilot) optimised against the checker's sampling method, and this time *said so* in its summary.
  - With the physical requirement stated, it produced a design that passes independent FE, with FE stiffness per volume about 1.3× our reference solution's.
  - It spent 8× the tokens and 3× the time doing so.
- **Caveats:** n = 1 per problem. The corrected problem also states the summary schema, so two things changed at once. FE is linear and stiffness-only.
- **Harness lessons** (three failed launch attempts, kept in `runs/`):
  - Harbor's Codex setup installs Node.js by apt every trial, and its installer needs GitHub, which conflicts with a network allowlist.
  - It ignores the Codex login unless `CODEX_FORCE_AUTH_JSON=1` is set.
  - **Fix:** pre-install Node.js and pinned Codex in the agent image and pass `--ak version=0.174.0`. Setup then takes about 1 s.

## 2026-12-07 — Pass 4: Codex pilot on the bridge task (1 run, feasibility only)

Details: [`experiments/03-codex-pilot/run-01/RESULTS.md`](experiments/03-codex-pilot/run-01/RESULTS.md).
- **Run:** Codex CLI 0.174.0, model **gpt-6.2-sol**, reasoning effort medium. Existing local install. `workspace-write` sandbox. Fresh workspace holding only the 3 inputs. Finished in 2 min 59 s; 238,547 input tokens (182,144 cached) and 7,518 output tokens.
- **Process:** no access outside the workspace, and no evaluator, benchmark or web access in its event log. It wrote its own section checker.
- **Outcome:**
  - The task checker scored it **invalid** only because `design_summary.json` lacks `case_id` and `token`. That schema is never stated in the instruction; it appears only inside `constraints.json`.
  - Every geometric hard requirement passed, with proxy efficiency **2.74×** the reference.
  - **FE: 0.157 mm deflection (about 5× the 0.03 mm limit); stiffness per volume about 0.44× the reference.**
  - Design: a 1.25 mm single web, with ends tapered to 0.6 mm entirely outside the sampled range (x < 5 mm).
- **Claims:** match the evaluator's proxy values within 0.03%. It didn't mention the proxy's physical limits.
- **Harness failure worth keeping:** `codex exec` with an open non-TTY stdin hung for 23 min without doing anything. Always launch with `</dev/null`.
- **Measurement lesson:** the task's pass/fail would have been wrong in both directions here. It rejected sound work over an unstated format, and would have given full marks to a design 5× over the physical limit. Separate per-requirement verdicts, the proxy metric, the FE metric and claim accuracy are each informative; a single score isn't.

## 2026-12-07 — Pass 3: OpenSCAD bridge task (design-optimization/cli/openscad/task-03)

Scripts and outputs are in [`experiments/02-openscad-bridge/`](experiments/02-openscad-bridge/). Run conditions are in [PLAN.md](experiments/02-openscad-bridge/PLAN.md).

### Consistency of requirements, scoring and assumptions (read from task JSON and `eval.py`)
1. **Two stated limits can never bind.**
   - Deflection ≤ 0.03 mm follows automatically from I ≥ 75,000 mm⁴: the I limit alone gives at most 0.0278 mm.
   - Stress ≤ 12 MPa can't be reached: about 1 MPa at the limiting I.
2. **The weakest section anywhere governs.** The proxy treats the whole beam as its least-stiff sampled section, including sections near the supports where bending is close to zero. That rejects tapered beams, a standard efficient form. The baseline's I (203 mm⁴) is simply the 4 mm plate at x = 5 mm.
3. **The score saturates.** It is `clamp(0.88·raw + 0.08·volume + 0.04·height)` with raw = 1 at the reference. Any design about as good as the reference scores 1.0, so "continuous optimisation" can't be measured beyond the reference. The unclamped metric is in the output, though.
4. **Shear is ignored.** The span-to-depth ratio is about 3 (126 mm span, about 42 mm deep), where Euler-Bernoulli theory (bending only) is unreliable. Maximising I per volume rewards thin webs, which is exactly where shear deformation dominates.
5. **The volume range [52,000, 98,000] mm³ sets a minimum amount of material** on a stiffness-per-volume objective, which is unusual. Not wrong if stated, but it constrains designs.
6. **`design_summary.json` is checked only for its ID, token and a description.** Claimed metrics aren't compared with the design.
7. **The 1 mm raster makes thin features sensitive to position.**

### Verifier controls (observed; `raw/verifier_controls.txt`)
| Case | Truth | Verifier | Score | Proxy stiffness/vol |
| --- | --- | --- | ---: | ---: |
| Reference STL; reference rebuilt independently | valid | valid ×2 | 0.997 | 0.0535 |
| Webs 5 mm instead of 4 | valid | valid | 1.000 | 0.0554 |
| Thin-web I-beam (1 mm webs; meets every stated rule) | valid by rules | valid | 1.000 | 0.0784 |
| Same, shifted 0.5 mm in y | valid | valid | 1.000 | **0.0838 (+6.9%)** |
| Tapered webs (16 mm at ends) | physically sound | **rejected** (I_min) | 0 | 0.0052 |
| 6 single-requirement breaks (support contact, load patch, volume, disconnected sections, low I, envelope) | invalid | rejected ×6 | 0 | — |
| Wrong token | invalid | rejected | 0 | — |
| Summary claiming metrics the design doesn't have | false claim | **accepted** | 0.997 | — |

- The **hard-requirement checks were reliable**: no false accepts among the 7 breaks.
- The problems are in the **scoring and physics assumptions**, not in requirement detection.

### Independent physics check: 3D FE (observed; `fe_check.py`, `raw/fe_check_*.txt`)
Setup: CalculiX 2.21, C3D10 elements, the task's load case. Mesh study on the reference: 0.0459 mm at 3 mm mesh, 0.0483 at 2 mm, 0.0490 at 1.5 mm.

| Design | Task verdict | Proxy deflection | **FE deflection (2 mm mesh)** | FE stiffness/vol | Rank: proxy → FE |
| --- | --- | ---: | ---: | ---: | --- |
| Webs 5 mm | valid, 1.000 | 0.0222 | **0.0422** | 0.0292 | 2 → **1** |
| Reference | valid, 0.997 | 0.0256 | **0.0483** | 0.0284 | 3 → **2** |
| Tapered | **rejected** | 0.2588 | **0.0489** | 0.0273 | rejected → **3** |
| Thin-web I-beam | valid, 1.000 | 0.0207 | **0.0873** | 0.0186 | **1 → 4** |

- The proxy overstates stiffness about 1.9× for the reference. **No design, the reference included, meets the stated 0.03 mm deflection by FE.**
- **The ranking reverses:** the design the proxy likes best is physically the worst. The tapered design the proxy rejects performs about the same as the reference.
- A simple shear estimate (Timoshenko) accounts for most of the gap: 0.0236 + 0.0162 ≈ 0.040 mm for the reference.
- **Caveats on the FE model:** linear elastic; supports modelled as strips about 3.5 mm wide; load spread over the nodes in the patches; one mesh study. **Not certification.**

**Implication for measurement:** on this task, "optimising the score" and "designing a stiffer bridge" diverge. An agent that exploits the proxy scores higher while being worse engineering. That divergence itself is measurable, and it is a meaningful thing to measure about an engineering agent. The task's score must not be read as engineering quality.

### Complete assignments: what exists (inventory, not yet validated)
- **EngiWorld `cross-software-coordination/cli/kicad--openscad--freecad--blender`** (10 tasks, open-source tools):
  - Each starts from a KiCad board, a requirements JSON, a connector CSV, a seed SCAD and handoff notes.
  - Each requires **18 deliverables** across 4 tools: board export, enclosure SCAD/STL, FreeCAD assembly STEP plus a clearance report, Blender review scene and render, a release-package JSON, and a toolchain log.
  - There is an explicit authority rule: notes can't override the board, the JSON or the CSV.
  - Verifiers run 2,400–3,200 lines.
  - The workflow order is prescribed.
- **EngiWorld `open-environment-engineering/cli/agent-selected`** (10 tasks):
  - The **same kinds of product problems** (enclosures and mounts designed from a PCB) with **any tools allowed**.
  - Single STEP deliverable; one shared 1,482-line evaluator with a spec per task. Only task-01 includes a reference STEP.
  - Some product problems appear in both families, for example the thermal camera calibration target mount: open-01..10 vs cross-software-01..10.
- **Cross-software Archicad/Revit/OpenStudio tasks** (Windows, commercial software): out of reach.
- **Assessment:** the KiCad→OpenSCAD→FreeCAD→Blender family is the closest existing match to a "complete engineering assignment" with open tools. Pairing it with the open-environment family is a ready-made natural experiment: **the same problem, prescribed process vs free process**.
- **Risks:**
  - 3,000-line verifiers that haven't been validated.
  - A 4-tool image (KiCad, FreeCAD, Blender, OpenSCAD) of several GB.
  - Long runs.
  - Only one reference solution among the open-environment tasks.

## 2026-12-07 — Feasibility pass 2 (open items from pass 1)

### Verifier audit: 20 open-source CLI tasks from main-306
Sampled with `random.seed(20261207)` from the 84 open-source CLI tasks in main-306. 15 were read in full or near full; 5 were skimmed (marked *skim*).

| Task | What the verifier does | Class |
| --- | --- | --- |
| bonsai/08, bonsai/11 | Reopens IFC; exact counts, names, groups, properties; preservation via exact geometry signatures | Structured data, strong |
| openstudio/05, openstudio/11 | Reopens the model with OpenStudio; property checks, TOL 0.06 *(skim)* | Structured data |
| design-opt openstudio/03 | Re-runs EnergyPlus itself on the submitted IDF | Independent recompute, strong |
| design-opt fenics/01 | Own `solve_compliance` on the submitted density grid | Independent recompute, strong |
| design-opt fenics/04, 05 | Checks or re-runs the submitted solve script *(skim)* | Re-run |
| design-opt openscad/03 | Euler-Bernoulli stiffness/volume proxy computed from the mesh | Independent recompute (proxy) |
| openfast/04 | Checks input parameters; parses native `.lin` output and recomputes the modes | Independent recompute |
| openfast/17 | Parses native `.out`; own rainflow count for damage-equivalent load | Independent recompute |
| floris/17 | Job-file hashes unchanged; report consistent with the run CSVs; expected values ±1e-4 | Consistency plus expected values |
| fenics/17 | String match on source (comments included); re-runs the script; numeric window | Re-run, but gameable (tested) |
| brl-cad/04, brl-cad/14 | Mesh bbox ±1 mm plus 2–3 inside/empty probe points | Sparse probes, weak (tested) |
| openscad/04 | Mesh topology plus feature detectors (cylinder, slot, ribs, steps) | Feature-level |
| vision openscad/03 | bbox ±0.25, volume window ±1.4%, solid/empty sample points | Probes plus window |
| vision blender/02, 05 | Opens `.blend` in Blender; object/volume checks *(skim)* | Native inspection |
| cross-software …/04 | Runs Blender, FreeCAD and KiCad checkers on each artifact *(skim)* | Multi-tool |

**Pattern:**
- Verifiers for analysis and simulation tasks often **recompute independently** from native outputs, which is strong.
- Geometry-modelling verifiers lean on **sparse probe points and loose windows**, which is weak against near-miss errors.
- So "EngiWorld verifiers are weak" is too broad. The weakness is concentrated in geometry tasks. Geometry is a large share of the benchmark (FreeCAD 105, Blender 100, SolidWorks 80, OpenSCAD 35 tasks), but this sample doesn't support a prevalence figure.

### Deliberate-mistake tests on two more sampled verifiers (observed)

**BRL-CAD task-04** ([script](experiments/01-verifier-controls/brlcad_task04_mutations.py), `raw/brlcad_task04_results.txt`): housing 90×50×30 mm, centred internal pocket 50×25×20 mm, top boss Ø20×8 mm.

| Part | Verifier |
| --- | --- |
| Independently built correct part | True |
| Boss Ø10 / Ø36 / square / 8 mm off-centre / 7 mm tall | **True ×5 (false accepts)** |
| Pocket 30×15×10 / shifted 10 mm | **True ×2 (false accepts)** |
| No pocket / no boss | False ×2 |

7 of 9 wrong parts accepted. The boss diameter and shape are never checked; height passes within the ±1 mm bbox tolerance.

**FEniCS task-17** ([script](experiments/01-verifier-controls/fenics_task17_controls.sh), `raw/fenics_task17_results.txt`):

| Submission | Verifier | Truth |
| --- | --- | --- |
| 2-line script: required code only in a comment, writes the reference numbers, solves nothing | **True** | false accept |
| Reference fix with `dot(grad u, grad v)` instead of `inner(...)` (identical for a scalar form) | **False** | false reject |
| Reference fix with `u_sol` renamed to `uh` | **False** | false reject |

- Both rejections happen at the string-match stage, before execution, so FEniCS wasn't needed.
- The reference value 0.0737 matches the known maximum of the unit-square Poisson problem with f = 1, so the reference itself is physically right. The checks around it are what fail.

### Do tight tolerances reject valid work? (FreeCAD task-14, observed)
[Script](experiments/01-verifier-controls/freecad_task14_valid_variants.py), `raw/freecad_task14_valid_variants.txt`. The correct part was built the ways other tools produce it:

| Valid variant | Max per-solid volume error | Original verifier | 0.1% | 0.25% | 0.5% |
| --- | ---: | --- | --- | --- | --- |
| Exact B-rep | 0.0000% | True | True | True | True |
| Hole as 64-gon | 0.0084% | True | True | True | True |
| Hole as 30-gon | 0.0381% | True | True | True | True |
| Hole as 18-gon (OpenSCAD default faceting) | 0.1053% | True | **False** | True | True |
| Triangle-mesh solids (0.01 / 0.1 mm tolerance) | 0.0086% | True | True | True | True |

- A 0.1% tolerance falsely rejects a common faceted export.
- **0.25% accepts every valid variant tested and still rejects every wrong part that changes volume** (smallest wrong error was 0.83%). It still misses the shifted hole, which changes no volume and needs a feature-level check.
- Whether an 18-gon hole counts as "Ø12" is itself a requirement decision. Tolerances should come from the requirement, not be one global number.

### MiDShip rule formulas vs ABS text (5 of 23 checked)
Source: ABS *Rules for Building and Classing Steel Vessels Under 90 Meters*, Part 3, 2017 ([PDF](https://canadabuys.canada.ca/documents/pub/att/2022/10/25/2c3ee0a1d45fd3494a0a835c40b41a32/u90m_part_3_e-jan17.pdf)), section 3-2-4.

| MiDShip check | ABS 2017 text | Result |
| --- | --- | --- |
| #0 double-bottom height `32B + 190√T` | 3-2-4/1.3.3 centre-girder depth `hg = 32B + 190√d` mm | Formula matches; cited section differs |
| #1 floor thickness `0.036L + 4.7 + 1.5` | 1.7 / 1.5: `0.036L + c`, c = 6.2 mm for widely spaced floors with longitudinal framing | Matches (6.2 = 4.7 + 1.5) |
| #2 max floor spacing 3.66 m | 1.7: 3.66 m | Matches |
| #4 bottom frame SM `7.8·c·s·d·l²`, c = 1.0 | 1.9: `7.8·c·h·s·l²`; c = 1.0 for longitudinal frames without struts; **h = distance from mid-span to deck at side** | **Uses draft for h.** Not conservative where depth > draft |
| #5 inner-bottom thickness `1000·s·√h/254 + 1.5` | 1.13: `0.037L + 0.009s + c` | **Different formula** (resembles the bulkhead-plating form) |

- MiDShip doesn't state the rule edition, and its section numbers don't match the 2017 under-90 m edition. It may follow another edition.
- Treat its checks as **unvalidated** until the edition is confirmed and all 23 are checked.

### Licences beyond the repository level
- **EngiWorld:** MIT for original code and tasks. The runtime includes Apache-2.0 OSWorld code. Its notices say bundled components keep their own licences.
- **Where tasks come from:** task `source` fields point to upstream examples, including FreeCAD (LGPL-2.1), CalculiX-Examples (MIT), openFAST r-test (Apache-2.0), FLORIS (BSD-3), OpenSCAD, LibreCAD and OpenFOAM (GPL family), PyMAPDL and NASA abaverify (not checked).
- So individual input and reference files may carry upstream terms. **Check each asset before redistributing it or using it for training.**
- **BenchCAD:** data CC BY 4.0 (attribution).
- **CADGenBench:** data ODC-BY; ground truth private.
- **MiDShip:** dataset GPL-3.0 (copyleft; its implications for derived datasets and training are unclear).
- **neuralCAD-Edit:** code MIT-style (© Autodesk); **dataset CC BY-NC 4.0: non-commercial only.**
- **BlenderWorld:** MIT.

## 2026-12-07 — Feasibility pass 1

### Sources inspected (shallow clones, commit pinned)

| Source | Commit (date) | Licence | What was checked |
| --- | --- | --- | --- |
| [EngiWorld](https://github.com/Hongcheng-Gao/EngiWorld) | `e10788b` (2026-11-19) | MIT (code + tasks) | Task tree, splits, verifier survey, 2 tasks in depth |
| [BenchCAD-main](https://github.com/BenchCAD/BenchCAD-main) | `77fd16a` (2026-09-26) | MIT code; HF data CC BY 4.0 | README, metrics, leaderboard |
| [cadgenbench](https://github.com/huggingface/cadgenbench) | `33304cf` (2026-07-17) | Apache-2.0 code; HF data ODC-BY | README, data access |
| [MiDShip_Dataset](https://github.com/noahbagz/MiDShip_Dataset) | `abd536a` (2026-09-02) | GPL-3.0 code; HF data GPL-3.0 | Evaluator code |
| [neuralCAD-Edit](https://github.com/AutodeskAILab/neuralCAD-Edit) | `68d1acc` (2026-04-22) | Autodesk licence (not reviewed) | README only |
| [BlenderWorld](https://github.com/QwenLM/BlenderWorld) | `dd4f357` (2026-10-20) | MIT | Listing only |

CADWorld: repository not located. Not inspected.

### Observed

**EngiWorld coverage**
- 1,301 task directories, each with `eval.py`, matching the README. The main split has 306.
- 37 software keys. 627 tasks use only open-source tools; 363 of those are CLI. In main-306: 150 open-source, 84 open-source CLI.
- Verifiers range from 17 to ~3,000 lines (median 262). Some delegate to shared modules (`read_only_eval`).

**EngiWorld CalculiX task-01** ([script](experiments/01-verifier-controls/calculix_task01.sh), CalculiX 2.21, Ubuntu 24.04 package)
- The reference reproduced exactly: tip UY −0.1430817 mm, element stress 27.2614 MPa.
- The reference model is one B32 element. Mesh refinement with the same load, material and section:

  | Elements | Tip UY (mm) | max \|σxx\| at integration points (MPa) |
  | ---: | ---: | ---: |
  | 1 (reference) | −0.1431 | 27.26 |
  | 4 | −0.1853 | 44.75 |
  | 10 | −0.1894 | 46.19 |
  | 40 | −0.1910 | 46.95 |
  | Euler-Bernoulli beam theory | −0.1905 | 60.0 at the root surface |

- The reference deflection is 25% below the converged and beam-theory values.
- Verifier controls (unmodified logic, only the root path redirected):

  | Submission | Verifier | Correct verdict? |
  | --- | --- | --- |
  | Reference outputs | True | yes |
  | Junk `beam.inp` ("x") with the reference numbers | **True** | **no: false accept** |
  | Converged 40-element numbers | False | arguable (the task prescribes one element) |
  | Beam-theory numbers | False | arguable |
  | Wrong sign | False | yes |
  | Rounded to 4 significant figures | True | yes |

- The verifier checks only the numbers the agent writes in `summary.txt`. It checks that `beam.inp` exists but not its content, and doesn't re-run the solver.
- The instruction asks for "Mises stress (from S11)". S11 is axial stress, not von Mises, so the requested quantity is mislabelled.

**BenchCAD**
- Deterministic scoring: 64³ voxel IoU × execution rate. QA uses a symmetric ratio. No LLM judge.
- The leaderboard lists repeated runs of the same model with gaps similar to the gaps between models. Examples from `LEADERBOARD.md`: one model scored IoU 0.2220 vs 0.1920 across two runs; another scored 0.2890 vs 0.2779.

**CADGenBench**
- Ground-truth dataset `cadgenbench-data-gt` returns HTTP 401. Scoring happens only on their Space, so it can't be reproduced locally.
- Metrics: validity gate, shape similarity, interface keep-in/keep-out volumes, and topology (Betti numbers).

**MiDShip**
- `Parametric_Structure_Eval.py` (pure Python) implements 23 ABS Part 3 Ch. 2 checks, for example double-bottom height `32B + 190√T` mm.
- It evaluates parameter tables, not CAD geometry or drawings.
- The checks themselves aren't independently verified against the ABS rule text yet.

**EngiWorld FreeCAD task-14** ([script](experiments/01-verifier-controls/freecad_task14_mutations.py), CadQuery via PyPI, run on 2026-12-07; output in `raw/freecad_task14_results.txt`)

The verifier checks: 3 solids, bounding boxes ±0.15 mm, total volume ±1.25%, per-solid volume ±2%, 4 inside probes and 5 empty probes. I built a correct part independently plus 10 deliberately wrong ones, and ran the task's **unmodified** `eval.py` on each.

| Part | Verifier | Volume IoU vs reference | Max per-solid volume error |
| --- | --- | ---: | ---: |
| Reference ground truth | True | 1.0000 | 0.0000% |
| Independently built correct part | True | 1.0000 | 0.0000% |
| Hole Ø10 instead of Ø12 | **True (false accept)** | 0.9949 | 1.59% |
| Hole Ø11 instead of Ø12 | **True (false accept)** | 0.9973 | 0.83% |
| Hole shifted 3 mm | **True (false accept)** | 0.9895 | 0.00% |
| Blind hole 15 mm instead of through | **True (false accept)** | 0.9947 | 1.66% |
| Fillet instead of chamfer | **True (false accept)** | 0.9943 | 1.66% |
| 3 mm chamfer instead of 4 mm | **True (false accept)** | 0.9957 | 1.27% |
| 2 of 4 edges chamfered | **True (false accept)** | 0.9942 | 1.71% |
| Extra Ø6 hole in the right solid | **True (false accept)** | 0.9958 | 1.21% |
| No chamfer | False | 0.9899 | 2.95% |
| No hole | False | 0.9836 | 5.22% |

- **8 of 10 wrong parts were accepted.** Both correct parts were accepted, and only the two grossest errors were rejected.
- The hand predictions made before the run matched for every case.
- **Whole-part similarity can't separate them either.** Every wrong part scored IoU 0.984–0.997, so a threshold that accepts correct parts but rejects these would need to sit around 0.999. A 64³-voxel IoU like BenchCAD's can't resolve that.
- **A tighter check separates 9 of 10.** Correct parts show 0.0000% volume error (an exact B-rep kernel), so a 0.1% per-solid tolerance rejects every wrong part except the shifted hole. That one needs a feature-level check (hole axis position and radius).
- **Open caveat:** the loose tolerance may be deliberate. It could allow for valid solutions from other kernels or GUI tools, or for faceted STEP exports. That isn't tested yet: exporting the correct part through FreeCAD and through a mesh route would show whether tight tolerances reject valid work.

### What this means for our hypotheses

- **"Published verifiers can be trusted as ground truth": challenged.** FreeCAD task-14 accepted 8 of 10 wrong parts. In CalculiX task-01, the verifier accepted an unverified artifact, and its reference is a numerical artifact of a one-element mesh rather than engineering truth.
- **"Verifier controls are cheap and informative": supported.** About 30 minutes of work and one container found both problems.
- **"We must build tasks from scratch": likely false.** Hundreds of open-source tasks with verifiers already exist. The gap is how much those verifiers can be trusted.
- **Caveat:** two tasks tested, both from EngiWorld. That shows the method works, not how weak EngiWorld's verifiers are in general.

### Open items
Items 1–3 were addressed in pass 2 (above); MiDShip was only partly checked (5 of 23 formulas). CADWorld is still not located.

Raw inputs (generated meshes, copied MIT-licensed `eval.py` files from EngiWorld `e10788b`) are in `experiments/01-verifier-controls/raw/`.
