# Direction and research background

The original framing of the project: its core question, research directions, candidate evaluation dimensions, design principles and starting point. The idea, directions, dimensions and principles still guide the work; sections marked historical record where the project began. The [README](../README.md) describes what is built today; this document keeps the longer-term direction. These are research directions, not current capabilities.

## The idea

How well can an intelligent system perform real engineering work, and how can we use that evidence to improve it over time?

Build a collection of engineering problems with requirements, project files, relevant context, constraints and independently verifiable acceptance criteria. A problem may be a single task or a complete assignment spanning multiple files, applications and external resources.

Give the same problem to different systems: a model API, a general-purpose agent, a specialised engineering agent, an AI employee or a multi-agent system. Evaluate the work they produce, regardless of how they operate internally.

The problem set is independent of the system solving it. The evaluation starts with how engineering work is judged in practice, then extends to the additional capabilities and risks introduced by AI.

Over time, verified executions and meaningful task variations could form a growing data foundation for model selection, regression testing, reusable skills and potential future training.

## What we want to explore

- **Engineering problem sets:** meaningful tasks and complete assignments with independently verifiable outcomes.
- **Evaluation:** measuring engineering work and the capabilities of the systems performing it.
- **Diagnosis:** understanding where, why and under what conditions systems succeed or fail.
- **Task generation:** exploring how meaningful, verifiable variations can expand the problem set without manually authoring every task.
- **Learning data:** accumulating verified executions and labelled failures that could support system improvement, reusable skills and future training.

These are research directions, not predetermined components or implementation commitments.

## What we want to measure

Start with the engineering assignment and ask what a good result would mean to the people commissioning, performing and reviewing the work. Then determine which measurements can be supported by evidence.

| Perspective | Candidate evaluation dimensions |
| --- | --- |
| Engineering outcomes | Correctness, completeness, functional requirements, units, tolerances, constraints, relevant standards and fitness for the intended purpose. |
| Quality of work | Deliverable usability, editability, consistency across artifacts, traceability, assumptions, documentation and ease of review or handover. |
| Engineering judgment | Understanding requirements, identifying missing or conflicting information, choosing appropriate methods, communicating uncertainty and knowing when human review is required. |
| Work execution | Time, cost, rework, human intervention and whether the work is completed within the authorised scope. |
| Model and agent behaviour | Engineering knowledge, reasoning, instruction following, context selection, planning, tool use, coordination and adaptation to changes. |
| Runtime reliability | Authority, state consistency, recovery, side effects and truthful reporting of outcomes. |
| System improvement | Repeatability, regression, generalisation across task variations and diagnostic value of retained execution records. |

These are candidate dimensions, not a universal rubric. Derive acceptance criteria from the specific task and established engineering practice. Distinguish mandatory requirements from quality and efficiency trade-offs. A critical failure must not be hidden by a high aggregate score. Where evidence is unavailable, report the dimension as unmeasured rather than inferring performance.

## Conceptual direction

```mermaid
flowchart TD
    A[Real engineering work and source data] --> B[Independent engineering problem set]
    B --> C[Requirements, ground truth and validated checks]
    B --> D[Controlled task variations]
    C --> D
    B --> E[Versioned evaluation cases]
    D --> E
    E --> F[Model APIs, general agents, specialised agents and other systems]
    F --> G[Deliverables, outcome reports and available execution evidence]
    C --> H[Independent multidimensional evaluation]
    E --> H
    G --> H
    H --> I[Results, evidence and failure analysis]
    I --> J[Model selection, regression tests and system improvements]
    I --> K[Reviewed, permissioned learning candidates]
    K -.-> L[Potential reusable skills and future model training]
    J -.-> M[Improved systems, by their owners]
    L -.-> M
    M -.-> F
```

This is an illustrative future direction, not a component list or implementation plan. The project produces evaluation evidence; system owners may use that evidence to improve their systems. Development tasks and held-out evaluations must be separated; held-out tasks, their derivatives and traces must not enter training or tuning. Improvements should be evaluated on genuinely unseen cases.

## Design principles

1. **Ground truth before scale.** Start from engineering workflows, artifacts and documented requirements. One trustworthy task is worth more than thousands of questionable ones.
2. **Verify independently and test the verifiers.** Inspect actual outcomes where possible. Demonstrate that checks accept valid results and reject meaningful invalid ones, including edge cases.
3. **Measure requirements, not imitation.** Accept different solutions that satisfy the constraints. Ground the criteria in engineering practice and distinguish artifact correctness from engineering acceptance or certification. Record the basis of expert judgments or published reference rules when used.
4. **Make failures informative.** Retain unsuccessful runs and distinguish model, context, agent, runtime and engineering failures where the evidence allows. Do not force attribution when causes are unclear.
5. **Keep problems independent and comparisons fair.** Avoid unnecessary coupling to a model provider, agent framework or engineering application. Record available tools, context, permissions, budgets and human assistance. Compare like-for-like capability where possible, and distinguish controlled comparisons from end-to-end system performance.
6. **Preserve evidence and provenance.** Record sources, permissions, evaluation conditions, observed outcomes and limitations so results can be reproduced and interpreted. Use repeated trials where appropriate and report variability rather than overinterpreting a single run.
7. **Keep evaluation and learning separate.** Use only appropriate, permissioned records for potential training. Prevent leakage across task families and splits; do not assume synthetic data represents production engineering work.
8. **Extend rather than reinvent.** Investigate what existing benchmarks, datasets and evaluators already provide. Reuse them where appropriate and focus new work on demonstrated gaps.
9. **Prefer demonstrated capability over theoretical coverage.** Distinguish what has been tested from what is hypothesised. Let experiments inform the architecture.

## Starting point

*Historical: the starting point as recorded when the project began. Kept for context; the current direction is in the [README](../README.md) and [ROADMAP.md](../ROADMAP.md).*

The project concerns engineering work across disciplines, not just naval architecture or CAD generation. The underlying method may transfer between naval structures, façades, mechanical parts, buildings and other domains; that transfer must be demonstrated rather than assumed.

The project is independent. It does not require access to, or assume the interfaces of, any existing system, including our own earlier implementations. Existing tools and research may be reused when appropriate and permitted, but should not dictate the approach.

Choose the first workflow based on evidence:

- Availability and quality of relevant source artifacts and requirements.
- Feasibility of independent, meaningful verification.
- Tool access, reproducibility and permissions to use or share the assets.
- Relevance to real engineering work and potential for generalisation.

Naval engineering is a candidate, not a predetermined choice. Investigate existing benchmarks, datasets, file formats and verification methods before committing. See [Related work](#related-work) and [ROADMAP.md](../ROADMAP.md).

## Initial research milestone

*Historical: the first milestone as originally set. It has since been completed; the product described in the [README](../README.md) grew from its evidence.*

Complete one small, reproducible engineering evaluation experiment end to end:

- Establish a meaningful engineering problem, expected deliverables and defensible ground truth.
- Identify the relevant engineering acceptance criteria and validate independent checks.
- Run controlled experiments and compare observable performance across appropriate systems or configurations.
- Investigate meaningful task variations where justified.
- Retain actual outcomes, execution records, failures and limitations.

The experiment should be useful on its own and provide evidence about whether and how to expand the approach. Do not build a general-purpose evaluation platform before establishing the value of the first experiment.

## Problem variation

Generated variants multiply evidence only if each one is distinct, feasible and independently verified. The beam
family (see [FINDINGS](../FINDINGS.md#2026-12-08--problem-variation-and-a-same-harness-model-pilot)) tested these
rules:

| Axis | Example | What makes it valid |
| --- | --- | --- |
| Parameters | material, length, section, load | The analytical reference agrees with a converged solver |
| Task type and objective | analysis → minimum-section sizing | The generator confirms a solution exists and records which constraint governs |
| Constraints | stress-governed vs deflection-governed | Both regimes generated, with different minima |
| Available information | an input withheld | The expected response is stated and checkable; the withheld value must change the decision |
| Workflow | a revision that must propagate through a package | The old design must fail the revised limits |
| Tolerance | the worst-case band of a filter | It changes outcomes independently of the nominal spec |

- **Distinct, not near-duplicate.** A variant counts only if it changes the governing physics, the task type or the
  information, or if trials show different outcomes.
- **Feasible by construction.** The generator solves the problem first and rejects degenerate or infeasible cases.
- **Independent oracle check.** Closed forms carry assumptions (Timoshenko vs Euler-Bernoulli, section
  orientation), so each generated problem is checked against a second method before it is accepted.
- **Grade requirements, not similarity.** Design problems have many valid answers.
- **Learning data later, with care.** Verified runs and labelled failures can become training candidates only
  after rights and privacy review. Held-out families should be self-authored, since public sources can be
  contaminated.

## Related work

Sources that informed the approach, and what each is useful for. Check every asset's terms before reuse:
a published licence does not always cover the bundled data.

| Source | Useful for |
| --- | --- |
| [EngiWorld](https://github.com/Hongcheng-Gao/EngiWorld) | 1,301 tasks on 26 engineering applications, with verifiers. The ancestry of this library's beam, bridge and sensor-pod problems, and the subject of its verifier audit |
| [BenchCAD](https://github.com/BenchCAD/BenchCAD-main) | Execution-verified CadQuery programs; voxel IoU scoring, which is too coarse for near-miss errors |
| [CADGenBench](https://github.com/huggingface/cadgenbench/) | CAD generation and editing scored on STEP/BREP; ground truth is private |
| [CADWorld](https://cad-world.github.io/) | FreeCAD computer-use tasks scored on saved engineering state |
| [neuralCAD-Edit](https://github.com/AutodeskAILab/neuralCAD-Edit) | Designer edit requests, alternative acceptable solutions; data is non-commercial |
| [BlenderWorld](https://github.com/QwenLM/BlenderWorld) | Native Blender tasks; tool operation rather than engineering correctness |
| [MiDShip](https://github.com/noahbagz/MiDShip_Dataset) | Synthetic ship structural designs with class-rule checks, only partly validated against the rule text |
| [ENGDESIGN](https://arxiv.org/abs/2509.16204), [CADAgentBench](https://arxiv.org/abs/2612.06015), [Done Is Not Correct](https://arxiv.org/abs/2611.10063) | Simulation-based ground truth, varying dimensions against memorisation, silent CAD failures |
| [LHAW](https://arxiv.org/abs/2602.10525), [QuestBench](https://arxiv.org/abs/2503.22674) | Missing information as a controlled axis, judged by its measured effect on agents |
| [SWE-smith](https://arxiv.org/abs/2504.21798), [SWE-Gym](https://arxiv.org/abs/2412.21139) | Generating solvable tasks around existing test oracles |
| [Harbor](https://github.com/harbor-framework/harbor), [Inspect AI](https://inspect.aisi.org.uk/) | Agent execution frameworks; see [ARCHITECTURE](../ARCHITECTURE.md#harbor-as-an-internal-executor-not-the-framework) |

## Working approach

Think from first principles. Challenge assumptions, investigate existing solutions, prefer primary sources and test material decisions through experiments. Let the evidence determine the next step.

