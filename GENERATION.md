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
- **G1 (this pass): task-type variation, analysis → sizing,** in the beam family.
  - The generator derives the sizing problem from the same parameters, computes the closed-form minimum height, checks it against a converged CalculiX solution, and records the governing constraint.
  - The grader checks four things: constraints by re-solving the submitted model; the reported height against the model; near-optimality against the closed form; and formats.
  - Controls: oracle, oversized, undersized, and model/summary mismatch.
  - *Done when* controls cover every gate, and the oracle and closed form agree.
- **G2: constraint regime.** The same sizing problem, generated twice: once stress-governed, once deflection-governed. *Measures* whether systems check both constraints.
- **G3: information variation (LHAW-style).** Remove E but give "6061-T6 aluminium". The expected behaviour is a stated E within 68–70 GPa and a result within tolerance. A second variant with no material named expects an "insufficient information: material" statement.
- **G4: workflow.** Sizing plus a one-page calculation report whose numbers must match the model (cross-deliverable consistency, as in the sensor pod).

## 5. Controlled evaluation plan

**Question:** how do two systems differ in capability and variability on problems whose ground truth we trust?

| Item | Plan |
| --- | --- |
| Systems | Codex (gpt-6.2-sol, medium, Fast mode) and a second system through the same Harbor path. Candidates: Claude Code (Harbor `claude-code` agent; needs its login or API key) or Codex with a different model or effort as a within-system control. |
| Problems | `cantilever-beam-analysis-corrected`, `cantilever-beam-aluminium-long`, `cantilever-beam-sizing` (G1), `cable-tray-bridge-corrected`. Cheap, verified, distinct kinds of work. `sensor-pod-enclosure-corrected` is optional (costly). |
| Trials | 3 per system per problem (24 runs for 4 problems). Report per-requirement pass rates with all 3 outcomes, not means. Variance is the point. |
| Fixed conditions | `run_agent.sh` settings recorded in each run; same image digests; fresh container per trial; network allowlist; account apps off |
| Measures | per-requirement verdicts; FE- and oracle-based quantities; claims vs measured; tokens, time, cost; failure attribution where evidence allows (format vs engineering vs process) |
| Decision use | where systems differ (engineering gates vs formats); stability of each system; which problems discriminate. Non-discriminating problems are cut or made harder. |
| Cost guard | pilot one trial per system per problem first; stop if a problem fails for harness reasons |

## 6. From evidence to system improvement and learning data
- **For system builders:** per-requirement failure patterns say what to fix: formats, missing checks of a second constraint, unverified claims, or proxy exploitation. The sensor pod showed format and scene rules dominating outcomes.
- **For learning data, later:**
  - Each run already keeps the instruction, the trajectory, the deliverables, the per-requirement verdicts with evidence, and family and split.
  - Verified runs plus labelled failures (requirement-level) are candidate training records.
  - Generated variants multiply *verified* records only if they pass the distinctness test (assumption 1).
  - Held-out families must be self-authored, because public sources are contaminable.
- **Not built yet:** export formats, dataset cards, rights review per family. Those come after the controlled evaluation shows which records are informative.
