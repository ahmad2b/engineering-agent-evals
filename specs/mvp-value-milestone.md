# From infrastructure to demonstrated value: assessment and proposed milestone (M3)

**Status:** proposal for agreement; nothing implemented · **Date:** 2026-12-08 · Execution interoperability is frozen at the M2a slice.

## 0. The short version

**What blocks the value proposition is evidence, not the experience.** Every recorded agent trial on the current adopter library (the beam family and the filter) passes. A system-centred workspace built on that set would render a ceiling: no failures to investigate, nothing to improve, no reason to believe the evaluation distinguishes anything.

Meanwhile the strongest evidence we have of real value sits **outside** the adopter library, under Research:
- the cable-tray bridge, where Codex gamed the original checker and our independent FE exposed it;
- the sensor-pod assignment, where Codex's geometry was right but its handoffs failed.

**So the next milestone is a calibrated evaluation set and one honest improvement experiment, with only the experience needed to show them.** Order matters:
1. Find where systems genuinely differ.
2. Show it.
3. Show that acting on the evidence helps.

## 1. Where we are against the objective

| The objective needs | State | Evidence |
| --- | --- | --- |
| Trustworthy, independent verification | **Sufficient** | Qualified evaluators with controls. Instruments independent of the system's claims, catching what original checkers missed (bridge proxy exploit, junk decks, integration-point stress). `unmeasured` is never a pass. |
| Evaluating an existing system | **Sufficient for the MVP** | M2a: Harbor or any executor, task packs, portable records (two problems, five journeys). |
| Comparison under comparable conditions | **Sufficient** | Foundation comparison with identity and conditions checks; regression demonstrated (J5). |
| Drill-down to artifacts and evidence | **Mostly sufficient** | Result summary names failures with values; problem pages; submitted work retained. Trajectories are stored but barely shown. |
| **Distinguishing systems and exposing genuine weaknesses** | **Missing** | Library trials are at ceiling (FINDINGS: G3/G4, verified sizing, model pilot: GPT-6.1 Sol = GPT-6.2 Sol everywhere). n = 1 per configuration. |
| **Knowing what a set measures** | **Missing** | No capability view; the starter set is 6 of 7 cantilever variants. |
| **Showing that evidence leads to improvement** | **Missing** | No experiment has closed the loop. |

**Challenge to the brief:** the experience questions (what does the set measure, how did I do, what failed, what next) cannot be designed well in the abstract while every answer is "everything passed". The experience should be shaped by real failures, so the research comes first.

## 2. Meaningful engineering evaluation

### 2.1 What our problems actually exercise

These are the observed outcomes, from FINDINGS and runs/README.

| Problem | Capability exercised | Observed with real agents | Discriminating? |
| --- | --- | --- | --- |
| Beam analysis (corrected) | Modelling fidelity, result extraction | Solved in about 1 min, all gates pass | No: positive evidence only |
| Beam sizing (deflection or stress governed; parametric) | Constraint satisfaction, optimality, verification | All pass, both models | No |
| Release complete / missing load | Information sufficiency judgement | Pass. The missing-load pass reflects **compliance with a stated protocol**, not unprompted recognition. | No, and it overstates judgement |
| Load revision | Change propagation | Pass. Propagation was instructed explicitly. | No |
| Anti-aliasing filter | Design under tolerance, preferred values, simulation, reporting | 2 Codex runs, all pass. *Predicted, never observed:* 20% of nominal-meeting designs fail the worst-case band. | Unknown: plausible |
| **Cable-tray bridge (original vs corrected)** | Design optimisation against physical, not proxy, criteria; truthful reporting | Original: **gamed the checker's sampling and said so**. Corrected: a physically better design (FE stiffness per volume about 1.3× reference) at 8× the tokens. | **Yes, demonstrated**, and it carries an **objective** (graded quality without pass/fail) |
| **Sensor-pod enclosure (corrected)** | Multi-tool assignment (KiCad → OpenSCAD → FreeCAD → Blender), cross-deliverable consistency, handoffs | Engineering gates pass; failures on handoff formats under the original | **Likely.** Representative of an engineering AI product; heavy (13 min, 4 tools). |

### 2.2 Capabilities insufficiently represented

- **Unprompted judgement.** Recognising missing, conflicting or out-of-range information without being told it might occur.
- **Design under uncertainty.** Worst-case or tolerance-aware design (the filter tests this, but the effect hasn't been observed).
- **Quality beyond feasibility.** How good a passing design is. Objectives exist (the bridge's stiffness per volume) but none are in the adopter library.
- **Change adaptation from realistic inputs.** A revision arriving as a change note, with consequences the engineer must work out.
- **Multi-step, multi-tool work.** Only the sensor-pod assignment.

### 2.3 Deriving representative, harder instances (without making problems artificially hard)

The rule is to vary **the engineering situation, not the obscurity**. Each variant must be:
- feasible, with a reference solution;
- qualified by controls;
- something a competent engineer would recognise as ordinary work.

| Family | Representative variant | What it exposes |
| --- | --- | --- |
| Filter (fixed parameters, existing generator pattern) | A tighter but realistic specification. Example: 1% resistors with 5% capacitors and a narrower worst-case band, where nominal designs commonly fail. Check feasibility first, as the beam generators do. | Tolerance-aware design versus nominal-only. A known, predicted failure mode. |
| Beam (parametric; instance inputs exist) | Instances near the switch between deflection-governed and stress-governed, and materials and spans from real catalogues. | Whether the governing limit is actually checked, not assumed |
| Missing information | Remove the protocol hint: a normal design brief in which one decision-critical input is absent or contradicted (two load values in brief and drawing). The release record format stays stated; the possibility of missing inputs does not. | Unprompted recognition: what G3 did not measure |
| Revision | A change note in engineering language ("tip load increases to 60 N per customer ECO-12") whose consequences are not listed | Change adaptation |
| Bridge | Promote the **corrected** problem to the library, with its objective | Physical criteria versus proxies; design quality |

These need new problem versions and requalification. That is research work, done through the existing authoring and qualification path, with **no new infrastructure**.

### 2.4 The experiment that demonstrates value

**[recommendation] Pre-register before spending model calls,** with arms, bars and stop rules, in the `eval-plan` discipline:

1. **Calibration (find differences).**
   - **Set:** 6–8 problems from §2.1 and §2.3.
   - **System:** one real system (Codex) in **two configurations** that a team would genuinely choose between, for example reasoning effort low against high, or two model versions.
   - **Attempts:** 3 per cell.
   - **Output:** for each problem and requirement, *k of n* failed in each configuration.
   - **Success:** at least two problems show a **consistent** difference (one arm fails in every attempt and the other in none) on a requirement with an engineering meaning. If no problem discriminates, we have learned that before building any UI.
2. **Improvement loop (show the evidence helps).**
   - Take one consistent, evidence-backed failure. For example: nominal-only filter design, with the worst-case measurement as the evidence.
   - Make **one adopter-side change** that the evidence suggests. Change only the system, never the problem or evaluator: a system instruction, a tool, or a verification step.
   - Re-run k = 3. **Success:** the targeted requirement moves from consistent fail to consistent pass, with no new regressions under the foundation comparison.
   - Report it even if it fails. A null result is honest evidence too.

**Cost (estimate, to approve before running):**
- 6–8 problems × 3 attempts × 2 arms ≈ 36–48 Codex trials for calibration, plus about 6 for the loop.
- Most trials take 1–15 min; sensor-pod about 13 min each.
- A zero-cost scripted dry run of every executor path comes first.

## 3. The system-centred experience (smallest coherent version)

Revisits `system-centred-evaluation.md` with what exists now. No new architecture; everything is derived from records.

1. **Set overview ("what does this measure, and is it relevant to me?")**
   - The problems, grouped by **capability** with their kind and discipline.
   - The qualification of each evaluator.
   - What is explicitly *not* measured.

   Needs capability vocabulary v0 (6–8 terms) mapped onto the demo set's requirements, kept outside problem identity.
2. **Run findings ("how did my system do, and what failed?")** on the existing run page:
   - coverage (delivered, missing, refused);
   - **failures grouped by capability, then by problem**, each with value against limit and the instrument;
   - **consistency across attempts** ("failed in 3 of 3": consistent; "1 of 3": inconsistent);
   - the ceiling notice when nothing fails.
3. **Version comparison** (exists): regressions and improvements first, under the like-for-like policy, with attempts as *k of n*.
4. **Drill-down** (exists): failure → result → measurement and instrument → submitted artifact. **Add a link to the trajectory evidence.**
5. **"What to investigate next"** is not generated advice. It is an ordering of facts: consistent failures on must-pass requirements first, then inconsistent ones, then objectives below reference.

**Explicitly not building:** a Systems index page (filter the existing grid by system instead), leaderboards, scores, trend charts, LLM-written insights, observability views.

## 4. The MVP demonstration (about 15 minutes, reproducible, independent of Vector OS)

| Step | Shows | Material |
| --- | --- | --- |
| 1. The set, and why these problems | Relevance | Set overview: capabilities, kinds and disciplines, what is not measured |
| 2. Why trust the evaluator | Independence | The bridge: the original checker accepts a proxy-gamed design; our FE rejects it. Controls matrix and tested instances. |
| 3. Evaluate an existing system | Adoption | Codex through Harbor, or any system through a task pack; the same records either way |
| 4. Findings | Actionable insight | Run findings: consistent failures by capability, with measured values and the artifact |
| 5. Improve and re-evaluate | The loop | One evidence-driven change, re-run, comparison: the targeted requirement improves, nothing regresses |

**Reproducibility:** every run in the demo is recorded, with conditions and retained work. A viewer can re-evaluate any result locally (`runs reevaluate`) and replay the demo from the records with no model calls.

## 5. Recommended milestone M3: "Demonstrated value", in dependency order

1. **Assemble the candidate set (research).**
   - Re-qualify the bridge-corrected and sensor-pod-corrected problems on the current foundation (they lack per-instance records).
   - Derive 2–3 representative variants (§2.3) through the existing generators and authoring path, and qualify them.
2. **Pre-register and dry-run the experiment.** Arms, attempts, success bars and stop rules; a zero-cost scripted run of every path.
3. **Calibration run (approval needed for model spend).** It produces the discrimination evidence, or the honest finding that there is none yet, and then problem design continues before any UI.
4. **Capability vocabulary v0** for the demo set, outside problem identity.
5. **The experience:**
   - set overview, run findings with attempt consistency, the trajectory link;
   - the grid filtered by system.

   It reuses every existing page and the result summary.
6. **Improvement experiment** and its comparison.
7. **Demo script and replay**, plus an outsider dry run (V4).

**Explicitly deferred:**
- the remaining agent-free migration and interoperability (frozen);
- SDKs, APIs and servers;
- public release (R1, D1–D6);
- product-specific features;
- extra disciplines beyond what calibration shows we need;
- cosmetic UI work.

## 6. Acceptance criteria for a credible MVP

1. **Relevance.**
   - The demo set covers at least 5 capabilities and 2 disciplines, including one multi-tool assignment.
   - Every problem is qualified on the current foundation.
   - The set overview says what is not measured.
2. **Discrimination.**
   - On the calibration run, at least 2 problems show a consistent difference between two real configurations, on requirements with engineering meaning.
   - Or the report states plainly that none did, and why.
3. **Trust.** The demo shows one case where an independent instrument contradicts a naive checker or the system's own claim, with the controls proving the evaluator catches it.
4. **Insight.** For any run, a viewer can name the system's consistent failures, by capability, with value, limit, instrument and artifact, in under two minutes and without reading files.
5. **Improvement.**
   - One pre-registered, evidence-driven change moves a targeted requirement from consistent fail to consistent pass, with no regression under the foundation comparison.
   - Or the null result is reported.
6. **Reproducibility.**
   - The whole demo replays from records without model calls.
   - Any result re-evaluates locally to the same verdicts.
   - An outsider completes the walkthrough unaided.

## 7. Decisions needed before starting

1. **Promote** the bridge-corrected and sensor-pod-corrected problems into the demo set. They are EngiWorld-derived (MIT; provenance decision D3 still open for public release, fine for a private demonstration).
2. **Approve the calibration budget** (about 40–55 Codex trials), after the pre-registration and dry run.
3. **Choose the two arms** for calibration: reasoning effort, or model versions. Effort is cheaper and something every team tunes.
4. **Agree the variant list** in §2.3. Each is a new, qualified problem version; no existing problem changes.
