# Roadmap

## Current objective

Ship the evaluation harness and feedback loop for engineering AI agents so that a team with an agent in production
can install it, connect its agent, evaluate it on library and own problems, and compare versions without our help.
Engineering research continues through the same public interfaces. Product description: [README](README.md);
architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

## Completed

| Milestone | Outcome | Evidence |
| --- | --- | --- |
| Foundation | Result contract, vendored helper, controls with coverage, run script, first variation | [ARCHITECTURE.md](ARCHITECTURE.md) (historical review §9) |
| M1a: evaluation operation | Evaluator image and contract; parametric problem type qualified at 5 instances; independent product example | [FINDINGS.md](FINDINGS.md), [docs/evaluate-contract.md](docs/evaluate-contract.md) |
| M1b: adoption foundation | Collections and CI gate, workspace, authoring kit, licence review, demo | [specs/README.md](specs/README.md) |
| Execution interoperability | Task material out, deliverables back, from any executor; portable run records | [specs/execution-interoperability.md](specs/execution-interoperability.md) |
| M3: bring-your-own-agent product | MCP endpoint, system-centric workspace, agent-assisted authoring skill, first-run path | [specs/M3-mcp-product-plan.md](specs/M3-mcp-product-plan.md) |
| Real-agent acceptance | Four Codex runs through MCP: library problem, re-run and comparison, custom problem authored and qualified, solved by a separate session | [FINDINGS.md](FINDINGS.md#2026-12-09--real-agent-acceptance-through-mcp) |

## Remaining work

| Priority | Work | Done when |
| --- | --- | --- |
| 1 | **Fresh-clone check** | A clean checkout on a clean account installs (`npm ci` included), starts, connects an agent and evaluates with no help. Fresh projects have been verified; a fresh clone has not. |
| 2 | **Release review of shared material** | Historical run records and research packages are reviewed for distribution rights and private details before wider external sharing ([docs/licensing.md](docs/licensing.md)). |
| 3 | **Short demonstration** | A recorded walkthrough: connect, solve, inspect, compare, author, solve the authored problem. |
| 4 | Refresh library qualification records | `lint_problem.py` reports control records from an earlier foundation entry for eight library problems (the beam sizing, release and revision problems, the parametric type, the portable stress variant and the corrected bridge). Re-run their controls on the current entry. |

**Later, on evidence:** remote agents (Streamable HTTP through an authenticated tunnel plus upload), repeated
trials through MCP, timing and cost, model-based grading for what code cannot judge, a held-out family before any
generalisation claim, and a publishable results page.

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
- **2026-12-09, M3 and real-agent acceptance.** The bring-your-own-agent product shipped: MCP in the workspace, systems view, comparison, authoring skill and tools, optional requirement basis. Four Codex runs through MCP passed every requirement, including a custom spring problem authored and qualified by one session and solved by another. Friction fixed along the way: agent naming, where to start each session, a restart that moved the port, and two skill gaps. Docs now present the product first; research framing moved to `docs/direction.md`.
- Use [README](README.md) for commands, [architecture](ARCHITECTURE.md) for boundaries, [findings](FINDINGS.md) for observations and [generation](GENERATION.md) for the experiment design. Update this handover after a qualification, run or scope decision.
