# System-centred evaluation: assessment and proposed milestone

**Status:** proposal for decision; nothing implemented · **Date:** 2026-12-08

**Question.** Should the workspace start from the *system being improved*, not the *problem*, and drill down to problems, requirements, failed checks, artifacts and evidence?

**Short answer.** Yes for the improvement loop, with three corrections:
1. **The unit of insight is the failure, not a score.**
2. **The central object is the run** (a system version evaluated over a set under recorded conditions), not "the system".
3. **The page must say when the set cannot tell versions apart.** Today it usually cannot: every real trial is at ceiling.

Most of this is reorganising records we already keep. Three gaps are conceptual, not presentational: **capabilities**, **task export** and **repeated runs**.

## 1. Is system-first the right starting point?

For agent builders (Vector OS and applied AI engineers), yes. They come to answer "is this version better, and where does it fail?", which today needs five pages and some guesswork. For engineering reviewers judging one design, and for problem authors, no: the problem and the result stay their entry points. So this is a **second entry point that becomes the default for adopters**, not a reversal.

**What the hypothesis overlooks:**

- **The workspace does not run systems, by design.** Evaluating "my system on the whole library" first needs the system to *produce work* for every problem. That happens in the team's own harness. Today only Harbor users have a smooth path (`outputs-from-harbor`). Everyone else has to read problem folders that also contain the hidden evaluator and reference solution. *Verified:* no command exports the task-side material. This is the real adoption bottleneck, ahead of any dashboard.
- **Discrimination precedes dashboards.** Both recorded starter versions pass every must-pass check on every problem they attempted, and both skipped the same 3 of 8 entries (`no-output`). A system-first page today would show a wall of green and declare nothing. The page must say so plainly ("this set does not distinguish these versions"), and the problem set needs a parallel hardening track. Otherwise the product looks done while measuring little.
- **Agents are stochastic.** One run per version cannot separate a regression from noise. `run_id` already allows several runs per version; nothing reads them as attempts.
- **"How good is it at X capability" has no data model.** *Verified:* capability exists only as collection-entry tags (`structural`, `sizing`, `handoff`, `missing-information`, `revision`, …), set per collection by whoever wrote it. Requirements are problem-specific IDs with a `kind` (gate, reporting, process, objective) and no cross-problem meaning.
- **Coverage before performance.** A team first needs to know whether the set measures what their product does. "Which capabilities does this set exercise, and how well is each evaluator qualified?" belongs on the same page as performance.

## 2. Proposed product model and journey

```
System (name)  ──has──▶  Versions (version + conditions)
                               │ evaluated over
                               ▼
Evaluation set (a collection: library problems, private problems, or both)
                               │ produces
                               ▼
Run ──▶ per problem: attempt(s) ──▶ result ──▶ requirement verdicts ──▶ measurements, artifacts, trajectory
  │                                                   ▲
  └── compared with another run, like for like ──────┘   (foundation comparison, never recomputed)
```

**Journey for an agent team:**

1. **Get the tasks.** Export an evaluation set as task packs (instruction plus inputs only), together with the expected outputs layout.
2. **Run your system** in your own harness, anywhere.
3. **Bring back the outputs** and evaluate the version. This works from the workspace, the command line or CI, and records a run.
4. **Read the run page (the centre of the product):**
   - **Coverage:** which problems were delivered, missing or refused, and evaluator qualification for each.
   - **Failure inventory:** each failed must-pass check with its value and limit, grouped by capability, then by problem.
   - **Ceiling notice:** shown when nothing failed or nothing changed.
5. **Drill down:** failure → result → requirement → measurement and instrument → submitted artifact → the system's trajectory (stored today, barely shown).
6. **Compare with the previous version** (default) or any run of the same set. Show regressions first, then improvements, each with its evidence. Where the evaluator, instance or conditions differ, say "not comparable".
7. **Across versions**, a system page shows a problems-by-versions grid (it exists per collection today), with attempts as *k of n*.

**Information architecture:**

| Group | Page | Change |
| --- | --- | --- |
| Overview | Home | Unchanged |
| Improve your system (new default) | Systems → System → Run → Compare | New, built from records that already exist |
| Evaluate | Evaluations (single work), Problems (reference: definition, requirements, evaluator trust) | Kept; problem pages become the drill-down target |
| Build on it | Sets (today's collections), Extend and integrate, Guide | Collections renamed "Evaluation sets"; task-pack export added |
| Research | Unchanged | — |

## 3. What the implementation supports today (verified)

| Capability | Status | Where |
| --- | --- | --- |
| Run records with system name, version, conditions, date and per-problem outcome and qualification | **Supported** | `run@1` (`collection.py evaluate`) |
| Per-requirement verdicts, measurements, instruments, qualification, problem/evaluator/work identities | **Supported** | `result@1` with `evaluation` block |
| Like-for-like run comparison with a policy (`conditions_must_match`) | **Supported** | `comparison@1`, `compare_entry` |
| Per-tag outcome counts | **Supported** (counts only) | `run-report@1` `by_tag` |
| Private and library problems in one set | **Supported** | manifests point to any folder |
| Execution evidence (trajectory) kept apart from work | **Stored**, barely shown | `evidence/`, `--evidence` |
| Standalone evaluation, product integration, private authoring | **Supported** | `evaluate.py`, examples, authoring kit |
| Problems by versions within one set | **Supported** (UI) | collection grid |
| A system across sets | **Partial**: `system.name` is free text per set, with no cross-set view | — |
| Repeated attempts per version | **Partial**: several `run_id`s per version are allowed; nothing reads them as attempts | — |
| Standalone evaluations tied to a system or version | **Missing**: only a free-text label | `submission.json` |
| Capability vocabulary and requirement-to-capability mapping | **Missing**: only ad-hoc entry tags | — |
| Exporting task material without the hidden evaluator | **Missing** | — |
| Ceiling and discrimination signal | **Missing** | — |

## 4. Reorganisation or architecture?

**Mostly reorganisation.** Systems, versions, run pages, failure inventories, version grids and attempts are all derivable from `run.json` and `result.json` across sets. That needs one read-side index, no new store and no new contract.

**Four genuine gaps:**
1. **Task export.** A new operation that only copies the problem's own instruction and inputs; the evaluator and contracts are untouched.
2. **Capability vocabulary.** A small, versioned list of engineering capabilities, plus a per-problem file mapping requirement IDs to capabilities. It must sit outside the problem's identity (`problem_identity` hashes `task.toml`, `instruction.md`, `environment/`, `solution/`, `tests/`), so adding it cannot change any verdict or invalidate any record.
3. **Attempts semantics.** "k of n attempts failed this check" is a count; a "regression" across attempts needs a stated rule. Proposal: claim a change only when one side fails in every attempt and the other in none; otherwise call it "inconsistent". This would be a foundation rule, not a UI one.
4. **System identity.** Keep it a convention (the same `system.name` across sets), not a registry. Optionally record system and version on standalone evaluations.

## 5. Avoiding misleading conclusions

- **No averages, pass rates or scores across problems.** Problems are not equivalent units, and a weighted average invents a judgement. Show counts with their denominators and named failures.
- **Separate "not delivered" and "refused" from "failed".** Today two of eight starter entries were never delivered; they must not read as weakness.
- **Compare only like for like.** Use the same problem identity, evaluator, instance, and policy-matched conditions. Across sets, compare only the intersection, labelled as such.
- **Conditions are what you compare.** A model or configuration change is an intended difference, declared by the comparison; a toolchain change is not. This is supported via `conditions_must_match`.
- **Attempts:** show *k of n* per problem. Say "insufficient attempts" rather than imply significance from one run.
- **Qualification travels with every number.** Mark failures and passes on outside-range instances, and separate unqualified evaluators.
- **Ceiling:** when nothing fails or nothing changes, say the set does not distinguish these versions. Never present it as success.

## 6. Preserving the principles

- **Independent verification.** The evaluator never sees system identity: it stays in run metadata, never in results. Aggregate views are read-only and can be regenerated from records.
- **Verdicts come only from evaluators.** Capability mapping sits outside evaluator identity and can only group verdicts, never change them.
- **Provenance.** Every aggregate links down to the record files and their identities.
- **Standalone evaluation, product integration and private authoring** are unchanged. A set is still just a manifest of folders.

## 7. Recommended next milestone: M2, "Improve a system"

**In scope:**
1. **Task-pack export:** `./evals export-tasks <set> <dir>`, per problem the instruction, inputs and expected outputs layout, plus `./evals check-outputs` to validate a returned outputs folder before evaluating. *This unblocks every non-Harbor team.*
2. **Systems index and run-centred pages:**
   - Systems, then a system page, then the run page (coverage, failure inventory, ceiling notice), then the existing comparison;
   - attempts shown as *k of n*.

   All read-only, derived from existing records.
3. **Capability vocabulary v0:**
   - about 6–8 terms, for example: constraint satisfaction, model fidelity, optimality, reporting consistency, handling missing information, revision propagation, deliverable conformance;
   - mapping files for the 7 starter problems, outside problem identity;
   - a capability breakdown showing failed checks per capability with drill-down. Counts only.
4. **Attempts rule** in the foundation comparison, with tests. Single-attempt comparisons stay exactly as today.

**In parallel (research track, not UI):** harden the set until real systems fail it somewhere. Candidates:
- parametric instances in harder regions;
- multi-step assignments;
- the second discipline's harder variants.

Without this, M2 renders the ceiling beautifully.

**Explicitly avoided:**
- Leaderboards, aggregate scores, pass rates or "overall performance" numbers.
- Trace or observability features (spans, tokens, latency, cost dashboards).
- Running agents or models from the workspace.
- Experiment tracking: sweeps, charts of arbitrary metrics over time, tagging systems for runs.
- LLM judges or generated "insights".
- Weighting schemes, or rankings across different sets.
- A database or results service.
- Accounts.

**Acceptance (outline):**
- A non-Harbor team exports a set, runs any harness, and evaluates outputs without reading problem internals.
- The run page answers "what failed, where, by how much, with which evidence" in one screen. Every number drills down to a record.
- On today's starter runs, the page states the ceiling and the two undelivered entries correctly.
- A version with a planted regression shows it as a regression with evidence. A flaky check across attempts shows as inconsistent, not as a regression.
- No verdict, identity or comparison changes. Existing tests and records still validate.
