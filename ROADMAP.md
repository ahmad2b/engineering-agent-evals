# Roadmap

## Current objective

Show that an independent engineering AI team can adopt, extend, integrate, operate and get value from this foundation without depending on us or modifying its core. The two journeys are development-time and product-integrated evaluation. Engineering research continues in parallel through the same public interfaces. Direction and acceptance: [ADOPTION.md](ADOPTION.md).

## Active work and acceptance

| Priority | Work | Acceptance |
| --- | --- | --- |
| 1 | Verified sizing ready | Both versions check the load case, material, section, grid and reported readings. Alternate valid work and targeted negatives pass their controls. Earlier task versions and saved evidence remain available. |
| 2 | Evidence identity in use | Results bind task and verifier inputs to submissions and actual images. Declared coverage and successful executed coverage are distinct. A partial-rerun check verified that old rows retain their own evidence. |
| 3 | Outstanding controls verified | Both sensor-pod suites and the corrected bridge have complete successful current runs. The repaired interference fixture reaches the intended check without grader changes. |
| 4 | Model pilot complete | Two models, three problems, one trial per pair. All passed. Trials for variability belong after a task shows a useful difference or a measured stability question. |
| 5 | G3 and G4 qualified and piloted | Missing-load pair 18/18 and 11/11; revision 19/19; oracles pass. Both models passed all three tasks once. Missing-load passes reflect protocol compliance. Revision propagation was instructed. No discrimination observed. |
| 6 | **M1a met:** core `evaluate` and a complete product-integrated evaluation | A2, A3, A8, A11 and A12 met; A5 for `evaluate`. Four beam problems requalified on the new path; the others report `unqualified` until rerun. See [FINDINGS.md](FINDINGS.md). |
| 7 | **M1b in progress:** M1b integrated (development journey, workspace, authoring kit, licensing review); final validation planned | Starter collection (8 entries), real agent outputs replayed as two system versions, like-for-like compare, CI gate with an outputs baseline, test suite. The workspace reads configured private collections, runs, saved comparisons and standalone results outside the repository, within enforced read roots. A working template, scaffold, lint and generated problem cards take a new problem outside the repository to full qualification; adopter docs cover quickstart, development, product integration, authoring and upgrades. Apache-2.0 applies to project-authored material. External release is blocked on distribution decisions; the smallest clean release and the final validation are in [specs/MVP-validation-plan.md](specs/MVP-validation-plan.md). The final walkthrough list is in [specs/README.md](specs/README.md). |
| Parallel | Research: a substantially different engineering family, using only adopter interfaces | Qualified with controls. Nested multi-deliverable work where the discipline needs it. |

## Decisions and open questions

- Keep the current bridge specifications. Consider a separate physics-driven variant if it answers a useful evaluation question.
- Use the existing local Codex login first. Recheck included usage before another batch. Instrument-conflict policy remains open.
- Before external release, confirm per-asset and project licensing and reproduce the documented workflow from a clean checkout. A genuinely held-out family is still needed before making generalisation claims.

## Handover

- **2026-12-07, intake.** PR #1 merged the contract-v1 UI. Nine problems across three development families. The sizing siblings have recorded oracle agreement and incomplete control coverage. The corrected bridge has a pre-existing local 14/14 control record. Both sensor-pod suites have new fixtures absent from the saved results. The controlled comparison has yet to start.
- **2026-12-08, qualification.** The verified sizing versions passed 15/15 and 16/16, and the analysis baseline 8/8. Standalone grading accepted the alternate sizing mesh. The corrected bridge passed 14/14, and the sensor-pod suites passed 10/10 and 16/16 after isolated reruns and a fixture repair.
- **2026-12-08, model pilot and follow-on design.** Both models passed every requirement on all three tasks. The next experiments are the G3 missing-load decision and a G4 revision handoff. See [GENERATION.md](GENERATION.md#pilot-result-2026-12-08) and [FINDINGS.md](FINDINGS.md).
- **2026-12-08, G3/G4.** Three generated problems qualified, with controls 18/18, 11/11 and 19/19, and oracle runs. Six single trials all passed. The cued protocol and the explicit propagation instruction put both tasks at ceiling. The conditional-design path is exercised only by controls. Next: a milestone aimed at observed engineering failures, not more repetitions of passed tasks. See [GENERATION.md](GENERATION.md#g3g4-trial-result-2026-12-08).
- **2026-12-08, M1a.** The evaluation operation shipped: evaluator image, contract, client, control runner and grade alias. `cantilever-beam-sizing-parametric` was qualified at 5 instances (78/78). An independent product example ran from outside the repository. Integration found a midpoint false-reject that the controls missed; it is fixed in the family and the type, and older versions are preserved. Requalification was stopped by choice after four beam problems. Next is M1b: route Harbor agent outputs through `evaluate`; collections and the development journey; the workspace; licence review.
- **2026-12-08, M1b checkpoint and workflow change.** The electrical family `antialias-filter-design` was merged (15/15 through evaluate). Caller instances must now state every essential input, with no silent defaults. Requests may carry execution evidence apart from the work. Client invocations drop capabilities and apply the problem's resource limits. `scripts/collection.py` was smoke-tested on a private collection outside the repository. From here, Claude specifies, reviews and integrates; Codex implements specs on `codex/<id>` branches. The remaining M1b work is in four parallel specs with disjoint ownership.
- **2026-12-08, M1b-1 integrated.** Codex implemented the development journey. Review re-verified the records, compare and CI rehearsal, and found that a stored baseline run cannot be compared across fresh image builds, because the runtime fingerprint changes. The CI gate now evaluates baseline outputs in the same job. Pinned evaluator images for cross-machine baselines are proposed for M2.
- Use [README](README.md) for commands, [architecture](ARCHITECTURE.md) for boundaries, [findings](FINDINGS.md) for observations and [generation](GENERATION.md) for the experiment design. Update this handover after a qualification, run or scope decision.
