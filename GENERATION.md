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

### G4 — Revision handoff

**Evidence.** Both models passed all three nominal tasks once; no G4 agent trial exists. At 60 N, verifier-image re-solves show 9.7 mm fails the 1 mm/40 MPa gates (1.069 mm, 47.83 MPa), while 10.7 mm passes (0.797 mm, 39.30 MPa). NASA calls for change-impact assessment and tracking affected-document updates ([§6.2](https://www.nasa.gov/reference/6-2-requirements-management/)).

**Probe.** Freeze the 50 N model/report, then make 60 N authoritative. Re-solve the model; grade report load/design/revision agreement separately with format fixed, since past handoff-format mismatches confounded verdicts ([FINDINGS.md](FINDINGS.md)). Accept a valid 10.7 mm model with matching 60 N report. Controls: valid updated package; stale 9.7 mm package; split package (new model, old report). Same-run agreement tests consistency, not propagation; retain the prior baseline.

## 6. From evidence to system improvement and learning data
- **For system builders:** per-requirement failure patterns say what to fix: formats, missing checks of a second constraint, unverified claims, or proxy exploitation. The sensor pod showed format and scene rules dominating outcomes.
- **For learning data, later:**
  - The task identity links runs to their instruction, provenance and split. The run retains its available trajectory, deliverables and requirement-level evidence.
  - Verified runs plus labelled failures (requirement-level) are candidate training records.
  - Generated variants multiply *verified* records only if they pass the distinctness test (assumption 1).
  - Held-out families must be self-authored, because public sources are contaminable.
- **Not built yet:** export formats, dataset cards, rights review per family. Those come after the controlled evaluation shows which records are informative.
