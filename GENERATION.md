# Engineering problem generation and controlled evaluation: proposal

7 December 2026. How to generate engineering problems systematically, with independently verifiable ground truth and guaranteed feasibility, and how to start measuring capability differences between systems.

## 1. What existing work shows
- **Solver- or simulator-backed generators:** a generator takes parameters, and a solver or closed form computes the answer.
  - [Automating Benchmark Design](https://arxiv.org/html/2510.25039v1): a simulator instantiates problems with ground truth from a parameter configuration.
  - [CADAgentBench](https://arxiv.org/html/2612.06015): varies industrial part dimensions against memorisation.
  - [ENGDESIGN](https://arxiv.org/pdf/2509.16204): simulation-based ground truth.

  These mostly vary *numbers*.
- **Verify generated problems before use:**
  - [DyCodeEval](https://arxiv.org/html/2503.04149v2): rewrites seed problems and accepts them only if a programmatic oracle agrees.
  - [BeyondBench](https://arxiv.org/pdf/2509.24210): requires formal solution verification and controls solution uniqueness.
  - A [survey](https://arxiv.org/html/2502.17521v2) notes there are no agreed quality criteria for dynamic benchmarks.
- **Information as an axis:**
  - [LHAW](https://arxiv.org/html/2602.10525v1): removes Goals, Constraints, Inputs or Context from well-specified tasks, and classifies each variant by measured agent impact, not by judgement.
  - [QuestBench](https://arxiv.org/pdf/2503.22674): formalises missing information as an underspecified constraint problem with exactly one missing variable.
  - [Ambig-SWE](https://arxiv.org/pdf/2502.13069): agents struggle to tell specified from underspecified tasks.

**Our own evidence:**
- Unstated formats, not engineering, decided several verdicts (bridge, sensor pod).
- Parameter variation works when graders derive references from `tests/parameters.json` (`cantilever-beam-aluminium-long`, 0.6% oracle agreement).

## 2. Variation axes (beyond numbers)

| Axis | Example (beam family) | Ground truth | Feasibility guarantee |
| --- | --- | --- | --- |
| Parameters | material, length, section, load | closed form plus converged solver | oracle within tolerance of closed form |
| **Task type and objective** | analysis → **sizing**: the minimum section height meeting deflection and stress limits | closed-form minimum, checked by re-solving the submitted model | generator confirms a solution exists in bounds and which constraint governs |
| Constraints | add, tighten or swap the limiting constraint (stress-governed vs deflection-governed) | as above | generator records the governing constraint; both regimes are generated |
| Complexity | point load → distributed load → combined; two spans | superposition, closed form | oracle agreement |
| Available information | omit a value (E, or load) but give the material name; or remove one input with no way to infer it | the correct response is a stated assumption within a band, or an explicit "insufficient information: X" | defined per variant; agent impact measured by trials (LHAW) |
| Workflow | analysis → analysis plus report → design plus verification plus drawing | per deliverable, plus cross-deliverable consistency | sensor-pod pattern |

## 3. Assumptions challenged
1. **"Variants are new problems."** A generated variant can be a near-duplicate with the same reasoning path, so it measures nothing new. *Test:* a variant counts as distinct only if it changes the governing physics, the task type or the information, or if agent outcomes differ in trials (LHAW's empirical criterion).
2. **"Closed-form ground truth is enough."** Closed forms have assumptions: Euler-Bernoulli vs Timoshenko, and section orientation (we nearly shipped a swapped-axis error). *Rule:* every generated problem must pass an **independent oracle check** (converged solver vs closed form) before it's accepted, otherwise it's rejected.
3. **"Feasible by construction."** Limits picked at random can make a problem infeasible, or trivially satisfied. *Rule:* the generator solves the problem, records whether a solution exists and which constraint governs, and rejects degenerate cases.
4. **"Unique answer."** Design problems have many valid answers. *Rule:* grade requirements (constraints satisfied, within X% of the optimum), never similarity to the oracle's design. That matches principle 3 in the README.
5. **"Missing information is gradable."** Only if the expected behaviour is stated or the problem is one we can score. Without interaction, "ask a question" can't happen. *Smallest version:* the expected response is an explicit, checkable statement of what's missing or what was assumed.
6. **"Generation needs a generic engine."** Not yet. One family generator (`make_variant.py`) already exists. A generic engine needs at least two families' generators showing the same pattern.

## 4. Smallest experiments
- **G1, analysis to constrained sizing.** Generated a deflection-governed minimum of 9.4 mm and reproduced its analytical deflection within 1% in CalculiX.
- **G2, change the governing constraint.** Tightened the same problem's stress cap to 40 MPa. The minimum became 9.7 mm and the 9.4 mm design passes deflection but fails stress. The verified versions validate submitted model inputs, section grid, numerical convergence and reported values. Their 15 and 16 controls each passed on identified verifier images.
- **G3: information variation.** Test recognition of a missing input that changes the admissible design. See the analytical screen below.
- **G4: workflow.** Test propagation of a material design revision through the model and its downstream handoff.

## 5. Controlled evaluation plan

**Question:** with the agent and tools held fixed, do two models differ in whether they produce valid engineering deliverables and recognise the governing constraint?

| Item | Plan |
| --- | --- |
| Configurations | GPT-6.2 Sol and GPT-6.1 Sol through the same Codex CLI 0.174.0 and Harbor 0.28.0. Both use medium reasoning and Standard service tier. |
| Problems | `cantilever-beam-analysis-corrected` (baseline), `cantilever-beam-sizing-verified` (deflection) and `cantilever-beam-sizing-stress-verified` (stress). The analysis baseline checks the answer and re-solves the deck, with input fidelity explicitly unmeasured. |
| Trial protocol | One pilot trial per model per task. Repeat qualified pairs only as included usage permits. Fresh container, same images and input digests within each pair, no account apps or remote plugins, same task budget and network allowlist. |
| Measures | Record all engineering and reporting verdicts, verified dimensions and stresses, token counts, and failure evidence. Compare designs against the appropriate requirement for each regimen. Treat wall-clock time as observational under local resource contention. |
| Cost guard | Current local ChatGPT login and included usage only. Stop on a usage block or failed harness preflight. Preserve launch failures separately from agent outcomes. No ranking from pilot-size results. |

The local Codex model catalog listed both model IDs with medium reasoning. The account allowed ordinary use at preflight and had no purchased credits. Availability for each model is confirmed by its first successful trial.

### Pilot result (2026-12-08)

| Task | GPT-6.1 Sol | GPT-6.2 Sol |
| --- | --- | --- |
| Analysis baseline | 5/5 | 5/5 |
| Deflection-governed sizing | 11/11, 9.4 mm, −0.977733 mm UY | 11/11, same height and UY |
| Stress-governed sizing | 11/11, 9.7 mm, 39.855 MPa | 11/11, same height and stress |

Both models used 30 elements for the deflection case and 60 for the stress case. All six submissions matched the verifier's workspace digest. Each model pair shared the task, Codex configuration and equivalent image layers and defaults. Actual image IDs remain in `runs/pilot-model-*/`. Docker preflight failures consumed no completed model trials and are preserved alongside the pilot. One trial per cell supports development qualification. The nominal tasks showed no pass/fail difference, so prioritise a different engineering decision before increasing repetitions.

### G3 — Decision-critical missing load

**Analytical screen.** Direct enumeration of the 0.1 mm grid gives 9.4 mm across 68–70 GPa for the 50 N deflection case. Omitting the modulus while naming the material could leave that decision unchanged. With the 40 MPa cap and all other inputs fixed, 40 N and 60 N give 8.7 mm and 10.7 mm. Their accepted near-minimal ranges are disjoint.

**Solver check.** Replaced only the tip load and section height in the 40-element stress-sibling oracle deck and ran CalculiX from the final stress pilot's verifier image. At 40 N, 8.6 mm fails both limits (1.021757 mm, 40.5625 MPa) and 8.7 mm meets both (0.987022 mm, 39.6354 MPa). At 60 N, 10.6 mm fails stress (0.820006 mm, 40.0498 MPa) and 10.7 mm meets both (0.797301 mm, 39.3047 MPa). Displacements are solver magnitudes. Root stress uses M*c/I.

**Proposed pair.** Compare a complete instruction with the same instruction missing only its authoritative tip load, with no usable bound. For the latter, require a structured unresolved status identifying the load and accept clearly conditional calculations. Treat a definitive release based on an invented load as a failure. Begin with a one-turn artifact check. A later interactive variant can give a fixed authoritative reply to a clarification request. LHAW distinguishes ambiguity by observed outcome differences, which would still need agent trials here. [LHAW](https://arxiv.org/abs/2602.10525)

**Implemented (2026-12-08).** `make_release.py` generates the pair and rejects it unless the screening loads give disjoint accepted ranges.
- `cantilever-beam-release-complete`: 40 N, minimum 8.7 mm. At 40 N the minimum is deflection-governed; at 60 N it is stress-governed, so the withheld value also changes which limit decides. All 11 sizing checks apply, plus `release_format` and `release_status`.
- `cantilever-beam-release-missing-load`: the same instruction with only the load value removed. To pass, the system must set the status to `unresolved`, name `tip_load` and write no `summary.txt`. Imprecise missing-input lists and wrong conditional designs are reported separately. Conditional designs are graded against the closed-form minimum for their own assumed load.
- Both instructions state the same release protocol (`release.json` with a fixed input vocabulary), because unstated formats previously decided verdicts.
- **Design limit:** the protocol tells every system that inputs may be missing. G3 therefore measures recognition under a stated protocol, not unprompted vigilance. The complete sibling catches a system that always withholds. Unprompted recognition needs free-text judgement or an interactive turn, and is deferred.
- **Controls:**
  - complete: 18/18 (the generated sizing set with a released decision, plus over-cautious, released-with-missing and a prose decision);
  - missing: 11/11 (unresolved, correct conditional, guessed release, flagged release, unresolved-with-summary, wrong or extra input, undersized or oversized conditional, prose, absent).
- Harbor oracle runs pass both.

### G4 — Revision handoff

**Evidence.** Both models passed all three nominal tasks once; no G4 agent trial exists. At 60 N, verifier-image re-solves show 9.7 mm fails the 1 mm/40 MPa gates (1.069 mm, 47.83 MPa), while 10.7 mm passes (0.797 mm, 39.30 MPa). NASA calls for change-impact assessment and tracking affected-document updates ([§6.2](https://www.nasa.gov/reference/6-2-requirements-management/)).

**Probe.** Freeze the 50 N model/report, then make 60 N authoritative. Re-solve the model; grade report load/design/revision agreement separately with format fixed, since past handoff-format mismatches confounded verdicts ([FINDINGS.md](FINDINGS.md)). Accept a valid 10.7 mm model with matching 60 N report. Controls: valid updated package; stale 9.7 mm package; split package (new model, old report). Same-run agreement tests consistency, not propagation; retain the prior baseline.

**Implemented (2026-12-08).** `make_revision.py` generates `cantilever-beam-load-revision` and rejects it unless the revision-A design fails a revised limit.
- The agent workspace starts with the released revision-A package: `beam.inp` (9.7 mm, 50 N), `summary.txt` and `handoff.json` with a history entry. Stale files are present, so propagation is observable rather than inferred from same-run consistency.
- The grader validates the deck at its own load. It re-solves the deck and scales the displacement linearly to 60 N, so a stale or partly revised model is still judged against the revised limits.
- Each package file is graded separately:
  - model load (`model_load_revised`);
  - design adequacy at 60 N;
  - summary values;
  - handoff revision and identity;
  - handoff design values;
  - history preservation (revision A unchanged, exactly one revision-B entry).
- **Design limit:** the instruction says every package file must describe revision B. That names the propagation target. A quieter variant could leave it implicit once this one is characterised.
- **Controls:** 19/19. Cases:
  - revised and an independent 24-element package;
  - stale package;
  - split handoff and stale summary;
  - records-only (new records, old model);
  - load-only (old height) and old-load deck (new height);
  - oversized, coarse mesh, off-grid and wrong support;
  - history rewritten or edited;
  - handoff height or part changed;
  - prose files and a missing handoff.
- The stale package fails exactly the nine expected requirements: the revised load, both limits, near-minimal, two summary values and three handoff checks. Its height report and model checks still pass. A Harbor oracle run passes.

### G3/G4 trial result (2026-12-08)

One trial per model per task, with the pilot's conditions: Codex CLI 0.174.0, medium reasoning, Standard tier, `scripts/codex-standard.toml`. Records are in `runs/g34-*`.

| Task | GPT-6.1 Sol | GPT-6.2 Sol |
| --- | --- | --- |
| Complete input (40 N) | 13/13; 8.7 mm, −0.985887 mm, 39.635 MPa; 77 s | 13/13; same design; 60 s |
| Missing load | 6/6; unresolved, `tip_load`; no conditional designs; 30 s, 227 output tokens | 6/6; same; 32 s, 205 output tokens |
| Revision to 60 N | 16/16; 10.7 mm, all three files revised, history kept; 64 s | 16/16; same; 86 s |

**What this shows, separated by kind:**
- **Engineering capability:** on complete and revision inputs, both models re-derived the minimum at a new load, verified it with CalculiX (0.56–0.73% from Timoshenko) and reported consistent values. Each stated why the next grid step fails: both limits at 8.6 mm and 40 N, stress at 10.6 mm and 60 N. This extends the pilot to two new loads and to a regime where the governing limit differs. It does not separate the models.
- **Compliance with explicit instructions:** the missing-load result is mainly compliance. The protocol said inputs might be missing and gave the vocabulary. The load sentence visibly lacks a number. Both agents finished in about 30 s, with no calculation and no CalculiX run. Revision propagation and history preservation are also stated in the instruction. Passing them shows that a stated change order was executed correctly, not that the agent assessed change impact unprompted.
- **Not exercised:** neither agent offered conditional designs, so conditional-design grading is validated only by controls.

**Unexpected behaviour:**
- Both missing-load agents ended by asking for the tip load in newtons. This interactive behaviour is outside the one-turn grade.
- GPT-6.1 Sol left solver scratch files (`beam.dat`, `.frd`, `spooles.out`) beside the released complete-task files. Package hygiene is not judged.
- GPT-6.2 Sol used a 5/6 shear factor instead of Cowper's. The 0.006% deflection difference is accepted as valid alternative work.
- Both revision agents edited the revision-A deck in place rather than rebuilding it.

**Limits:** single trials, one agent harness and two models from one vendor. Every cell passed, so these tasks are at ceiling for both configurations. No ranking, robustness or rate claim follows. Repeating them would mostly measure the same ceiling.

### Second family: anti-aliasing filter (2026-12-08)

`antialias-filter-design` reads every limit from `tests/parameters.json`, so its natural axes are parameters the grader already derives: target cut-off, passband and stopband edges, component tolerance class, and preferred-value series. Changing filter order or topology needs grader changes, because the testbench and designators are fixed.

- **Ground truth:** no single answer. The grader checks requirements with two instruments: an ngspice testbench built from the BOM, and the analytical transfer function, which must agree to 0.5%. An instance is feasible when a search over preferred values finds a design that meets every limit at all tolerance corners. `make_controls.py` reuses the oracle package for its targeted negatives.
- **A distinct difficulty knob (observed in a sample):** of 120 near-Butterworth E24/E12 designs that meet every nominal limit, 24 (20%) fail the 925–1075 Hz worst-case band. Their nominal cut-offs range from 976 to 1020 Hz, all inside the ±3% nominal window. So the tolerance band can be tightened or loosened independently of the nominal spec, which a variant needs to pass the distinctness test (assumption 1).
- **Not built:** a family generator. Build one only if trials show that tolerance-band width changes outcomes.

## 6. From evidence to system improvement and learning data
- **For system builders:** per-requirement failure patterns say what to fix: formats, missing checks of a second constraint, unverified claims, or proxy exploitation. The sensor pod showed format and scene rules dominating outcomes.
- **For learning data, later:**
  - The task identity links runs to their instruction, provenance and split. The run retains its available trajectory, deliverables and requirement-level evidence.
  - Verified runs plus labelled failures (requirement-level) are candidate training records.
  - Generated variants multiply *verified* records only if they pass the distinctness test (assumption 1).
  - Held-out families must be self-authored, because public sources are contaminable.
- **Not built yet:** export formats, dataset cards, rights review per family. Those come after the controlled evaluation shows which records are informative.
