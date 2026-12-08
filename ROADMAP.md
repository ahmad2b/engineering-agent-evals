# Roadmap

## Current objective

Establish a reproducible internal comparison between models on the same engineering problems under one harness. Keep the problem packages usable by external teams. Complete-system comparisons, public release and learning-data exports follow separate milestones.

## Active work and acceptance

| Priority | Work | Acceptance |
| --- | --- | --- |
| 1 | Verified sizing ready | Both versions check the load case, material, section, grid and reported readings. Alternate valid work and targeted negatives pass their controls. Earlier task versions and saved evidence remain available. |
| 2 | Evidence identity in use | Results bind task and verifier inputs to submissions and actual images. Declared coverage and successful executed coverage are distinct. A partial-rerun check verified that old rows retain their own evidence. |
| 3 | Outstanding controls verified | Both sensor-pod suites and the corrected bridge have complete successful current runs. The repaired interference fixture reaches the intended check without grader changes. |
| 4 | Model pilot complete | Two models, three problems, one trial per pair. All passed. Trials for variability belong after a task shows a useful difference or a measured stability question. |
| 5 | G3 and G4 qualified and piloted | Missing-load pair 18/18 and 11/11; revision 19/19; oracles pass. Both models passed all three tasks once. Missing-load passes reflect protocol compliance. Revision propagation was instructed. No discrimination observed. |
| 6 | Next milestone: proposed, not started | Choose between less-cued probes and a second family. The first should discriminate between the configurations on an engineering requirement before any repetition. See the handover. |

## Decisions and open questions

- Keep the current bridge specifications. Consider a separate physics-driven variant if it answers a useful evaluation question.
- Use the existing local Codex login first. Recheck included usage before another batch. Instrument-conflict policy remains open.
- Before external release, confirm per-asset and project licensing and reproduce the documented workflow from a clean checkout. A genuinely held-out family is still needed before making generalisation claims.

## Handover

- **2026-12-07, intake.** PR #1 merged the contract-v1 UI. Nine problems across three development families. The sizing siblings have recorded oracle agreement and incomplete control coverage. The corrected bridge has a pre-existing local 14/14 control record. Both sensor-pod suites have new fixtures absent from the saved results. The controlled comparison has yet to start.
- **2026-12-08, qualification.** The verified sizing versions passed 15/15 and 16/16, and the analysis baseline 8/8. Standalone grading accepted the alternate sizing mesh. The corrected bridge passed 14/14, and the sensor-pod suites passed 10/10 and 16/16 after isolated reruns and a fixture repair.
- **2026-12-08, model pilot and follow-on design.** Both models passed every requirement on all three tasks. The next experiments are the G3 missing-load decision and a G4 revision handoff. See [GENERATION.md](GENERATION.md#pilot-result-2026-12-08) and [FINDINGS.md](FINDINGS.md).
- **2026-12-08, G3/G4.** Three generated problems qualified, with controls 18/18, 11/11 and 19/19, and oracle runs. Six single trials all passed. The cued protocol and the explicit propagation instruction put both tasks at ceiling. The conditional-design path is exercised only by controls. Next: a milestone aimed at observed engineering failures, not more repetitions of passed tasks. See [GENERATION.md](GENERATION.md#g3g4-trial-result-2026-12-08).
- Use [README](README.md) for commands, [architecture](ARCHITECTURE.md) for boundaries, [findings](FINDINGS.md) for observations and [generation](GENERATION.md) for the experiment design. Update this handover after a qualification, run or scope decision.
