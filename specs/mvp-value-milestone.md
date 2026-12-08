# From infrastructure to demonstrated value: assessment and proposed milestone (M3)

**Status:** §0–§7 are the first proposal and §8 its revision. **§9 is the agreed scope being implemented; it supersedes both where they differ.** · **Date:** 2026-12-08 · Execution interoperability is frozen at the M2a slice.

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

## 8. Revised milestone M3: a foundation teams can use to answer their own questions

### Direction (agreed)

There are two workstreams:
- **Evaluation foundation:** teams evaluate, understand and continuously improve *their* systems, with our problems or their own.
- **Open-source research:** representative problems, qualified evaluators and findings. It continues separately; its breadth is not a prerequisite for the foundation's usefulness.

We do not set out to establish which agent is better. Deferred: the calibration trials, new problem variants, the capability vocabulary and research expansion.

### What first principles change in the earlier proposal

| Earlier proposal | Revised | Why |
| --- | --- | --- |
| Calibration first, then the experience | **The experience first**, then one small loop | The foundation must be useful on any team's problems. Its correctness does not depend on our library discriminating. |
| Capability vocabulary v0 | **Use the adopter-defined tags** that collections already carry (`by_tag` in `run-report@1`) | Tags are the team's own grouping and work for private problems. A vocabulary of ours is a research artefact. |
| Variants and calibration | **Deferred** | Research workstream |

### Genuine blockers in the revised direction

1. **The improvement loop needs a real system run.** No recorded run on the existing problems leaves anything to improve. The loop therefore needs a **small, pre-registered experiment of at most 12 Codex trials**. That is not the deferred calibration.
   - **It does not require a failure:** the bridge has a measured quality objective (FE stiffness per volume, maximise), and an improvement in a measured objective with every must-pass check holding is a legitimate loop.
   - If a must-pass check fails in v1, that becomes the loop's target instead.
2. **Objectives are compared as values, never as verdicts.** The foundation correctly never calls a numeric difference an improvement. The experience must therefore show objective values side by side, with direction and reference, so the loop's result is visible without a false verdict.
3. **Adoption with a team's own problem is not yet validated.** The adoption journey must include a private problem made with the authoring kit and evaluated by an external executor, not only our library.

### Minimum remaining work, in dependency order

| # | Work | Depends on | Notes |
| --- | --- | --- | --- |
| W1 | **Requalify** `cable-tray-bridge-corrected` and `sensor-pod-enclosure-corrected` on the current foundation (per-instance records, current entry), regenerate their cards, and add them to a **demo set**. | — | EngiWorld-derived (MIT; D3 open): included in the private demonstration, excluded from any public release until D3 is decided. Verifier layers are cached locally. |
| W2 | **Attempts as a first-class view.** Runs of the same system, version and conditions are attempts. The grid and run views show *k of n* per problem and requirement. | — | Read-side only; `attempt` is already recorded (M2a) |
| W3 | **Run performance overview** on the run page: coverage (delivered, missing, refused, not evaluated), outcomes per problem, by-tag counts (adopter tags), failures inventory (consistent first), objective values against reference, and qualification caveats. Ceiling notice when nothing fails. | W2 | Reuses the result summary and run page |
| W4 | **Requirement-level drill-down completeness:** link the trajectory and evidence files from each result; show objectives with direction and reference. | — | Extends existing views |
| W5 | **Version comparison with attempts and objectives:** foundation change labels when single attempts compare like for like; *k of n* per side when there are several attempts, with no change claimed unless consistent; objectives as values. | W2 | No new comparison semantics for single attempts. For several attempts, a **foundation** rule (`compare` across attempt groups) with tests. |
| W6 | **Filter the grid by system,** so one team's versions read as a sequence. | W2 | Replaces a Systems index page |
| W7 | **Loop experiment, at most 12 trials:** pre-registration (arms, attempts, bars, stop rule), a zero-cost dry run, v1 on the demo set's meaningful problems (bridge; filter; sensor-pod if time allows), one evidence-driven change to the system only, v2, comparison. | W1, W3–W5 | Needs budget approval |
| W8 | **External adoption validation:** an unfamiliar engineer follows the docs to (a) evaluate an existing system through Harbor or a task pack, (b) add a private problem with the authoring kit and evaluate it with their own executor, (c) read findings, compare versions and repeat. First as a scripted rehearsal, then with a real outsider (V4). | W1–W6 | Records the time taken and every intervention |
| W9 | **Docs:** one adopter path (`./evals start` → evaluate → findings → compare → repeat), linking the integration guide and authoring kit. | W8 | Replaces the superseded walkthrough |

**Frozen:** execution interoperability (M2a), plus SDKs, APIs, servers, the agent-free migration of the other problems, R1 and D1–D6, product-specific features, cosmetic work.

### Acceptance criteria for the MVP

1. **Qualified demo set.** The bridge and sensor-pod corrected problems requalify on the current foundation (every control as designed, per-instance record). The demo set includes at least one multi-tool assignment and two disciplines.
2. **Performance overview.** For any run, a viewer sees coverage, outcome per problem, by-tag counts and consistent failures, without opening a file. Each failure links down to value, limit, instrument, artifact and trajectory.
3. **Attempts and comparison.**
   - Repeated attempts show as *k of n*.
   - A version comparison claims a change only like for like, and only when it is consistent across attempts.
   - Objectives show values against reference, never a verdict of improvement.
   - Tests cover the multi-attempt rule.
4. **The loop.** One pre-registered loop of at most 12 trials is recorded end to end:
   - the v1 evidence names what to change;
   - the change is to the system only;
   - the v2 comparison shows the targeted measure moving, with no must-pass regression.

   A null result is reported, not hidden.
5. **Adoption with the team's own material.** A private problem from the authoring kit, evaluated by an external executor, appears in the workspace with qualification, findings and comparison, without touching the foundation.
6. **Unfamiliar engineer.** One outsider completes W8 unaided, or every intervention is recorded with its fix.
7. **No regressions.** Contracts unchanged except documented optional fields; all tests, lint and build pass; historical records still render and validate.

### Open questions for review

1. The loop's arms. Proposal:
   - **v1** = Codex at low reasoning effort (a realistic cost-saving configuration);
   - **v2** = the same plus one evidence-driven instruction.

   Or keep the effort fixed and change only the instruction.
2. Include the sensor-pod problem in the loop (about 13 min per trial) or only in the qualified set?
3. The multi-attempt comparison rule: "a change is claimed only if one side fails in every attempt and the other in none". Agree it, or prefer a different stated rule?

## 9. Agreed scope (2026-12-08)

### Product boundary

- **The foundation** evaluates systems, presents trustworthy evidence and enforces **evaluation comparability**: the same problem version, evaluator and instance, and recorded runtime.
- **The adopter** declares system identity, version and execution conditions, and decides how to improve their system.
- **Comparing different agents is as valid as comparing versions of one.** Differing conditions are shown, never forbidden. Comparability is about the evaluation, not about running the same agent.
- **There is no mandatory improvement experiment.** Comparison is demonstrated with existing runs that differ meaningfully. More trials only if that evidence proves insufficient.

### Repeated attempts

- Runs with the same system, version and conditions are **attempts of one version**.
- For each problem and requirement, show **pass counts per side** (*k of n*).
- Classify each change (foundation rule, with tests):

| Class | Meaning |
| --- | --- |
| Consistent improvement | A never passes; B always passes |
| Consistent regression | The reverse |
| Partial improvement | B passes more often than A, but not always |
| Partial regression | The reverse |
| Unchanged | Same outcome in every attempt on both sides |
| Variable | Equal pass counts with mixed outcomes |
| Not comparable | The evaluation is not like for like |

- No statistical significance is claimed.
- Objectives show their values per attempt, never a verdict.

### Work (minimum for a coherent MVP)

1. **Requalify** `cable-tray-bridge-corrected` and `sensor-pod-enclosure-corrected` (previous records kept as `results-before-requalification.json`). Add both to a **demo set**, for private demonstration only until D3. No new agent trials.
2. **Foundation:** an attempt-group comparison (`./evals compare-versions`) implementing the rule above. **Harbor import gains an entry mapping**, so existing deliverables can be evaluated against a named entry.
3. **Demo evidence from existing runs:** re-evaluate the recorded Codex bridge deliverables (original brief, corrected brief) and the sensor-pod deliverables against the corrected problems. Each run declares the brief the agent saw as a condition.
4. **Experience:**
   - a run overview (coverage, outcomes, adopter tags, failures, objectives, ceiling notice);
   - evidence and trajectory links from results;
   - a version comparison by attempt groups;
   - the grid filtered by system.
5. **External adoption rehearsal:** a fresh project with the team's own problem (authoring kit) plus a library problem, an external executor, the workspace, and a version comparison. Times and interventions recorded. Then an outsider (V4), by the team.
6. **Docs:** one adopter path.

### Acceptance (replaces §8)

1. Both problems requalify, with every control as designed and a per-instance record. The earlier records are retained.
2. For any run, the overview answers coverage, outcomes, by-tag counts, failures (value, limit, instrument) and objectives without opening files. Each result links its submitted work and evidence.
3. A version comparison across attempt groups shows *k of n*, classifies changes by the stated rule, includes partial changes, marks variable outcomes, and shows objective values. Tests cover every class.
4. The demo set shows a meaningful difference between two real runs of the same problem (the bridge), with evidence down to the FE measurement.
5. The rehearsal evaluates a team's own problem and an external executor's outputs into the workspace without changing the foundation.
6. No regressions: contracts unchanged except optional fields; tests, lint and build pass.

### Course correction and outcome (2026-12-08)

**Focus moved from problem upkeep to the foundation.** Requalification and new problems are research-side work. The MVP proves the foundation with problems that already evaluate cleanly and with runs that already exist. Items 1 and 3 above are narrowed accordingly.

| Item | Outcome |
| --- | --- |
| 1 | `cable-tray-bridge-corrected` requalified (14 cases, all as designed). Sensor-pod requalification is **deferred** and its earlier record restored. **Known foundation defect:** the evaluator runs as root with `--cap-drop ALL`, so it cannot write a workspace under a home directory owned by another user with mode 0700 (sensor-pod's verifier image). Every case was reported as an evaluator failure, none as a wrong verdict. |
| 2 | Done: `compare-versions`, `harbor import --map/--condition`, shipped collections resolvable by name. Fixed: two Harbor imports started in the same second collided on their staging folder. |
| 3 | Two shipped collections from recorded runs only, with no new trials. Earlier attempts whose agent never started (setup, network and authentication failures of the executor) are excluded. **`demo`:** one Codex run per brief; physical deflection gate 0 of 1 → 1 of 1 (0.113 mm against ≤ 0.03 mm); stiffness per volume 0.017 → 0.051. **`model-upgrade`:** gpt-6.1 vs gpt-6.2 on three release problems; every requirement unchanged (ceiling). |
| 4 | Done; verified in the browser (collection grid, run overview, version comparison). |
| 5 | Done in a fresh project: own problem plus library problem, scripted external executor, comparison showing a consistent regression. No foundation change needed. The outsider (V4) remains for the team. |
| 6 | `docs/adopter/README.md`: "Compare versions of your system". |

Acceptance 1 is met for the bridge only. Acceptance 4 is met with one attempt per side, so changes are counted as k of n with n = 1 and nothing more is claimed.

**Evaluator permissions, resolved (2026-12-08).** The defect was an unstated verifier-image contract, not a gap in the foundation. Changes:

- **Contract:** documented in `docs/evaluate-contract.md`, "Verifier image requirements".
- **Preflight:** `build()` exercises each required filesystem operation under the unchanged runtime isolation, so a non-compliant image fails before any grading.
- **Sensor-pod:** both verifier images create the workspace without a user home (`useradd -M`).
- **Unchanged:** the entry files are byte-identical, so `entry_sha256` and every historical record stay comparable.

Evidence:

- **Preflight:** all 18 problems pass.
- **Requalification:** `sensor-pod-enclosure-corrected` 16/16 controls as designed and `sensor-pod-enclosure` 10/10, both `all_ok` with no unverified requirement, their first records under the current isolation.

Sensor-pod remains outside the MVP demonstration. Separately, `verification` provenance is recorded for results verified outside the foundation's evaluator (result contract, "Verification provenance"), without ranking sources.
