# Engineering Intelligence Evals

## The idea

How do we measure, and then keep improving, the intelligence behind an AI-native engineering system?

Take real engineering tasks with actual project files, written requirements and independently verifiable outcomes. Use the same tasks to evaluate different models, agents and execution strategies.

Over time, verified executions could provide data for improving the system, developing reusable engineering skills and potentially fine-tuning specialised models.

Rather than manually creating thousands of tasks, explore generating meaningful variations of existing tasks while retaining independently verifiable acceptance criteria.

The aim is a data foundation that helps engineering AI systems measure what they can do today and improve tomorrow.

## What we want to explore

- **Model evaluation:** engineering knowledge, reasoning, planning and instruction following.
- **Agent evaluation:** context selection, tool use, decision-making and task completion.
- **Runtime evaluation:** execution reliability, authority, recovery and truthful outcome reporting.
- **Engineering outcomes:** whether the resulting artifacts satisfy the actual requirements.
- **Task generation:** meaningful variations with independently verifiable acceptance criteria.
- **Learning data:** verified executions and labelled failures as potential training candidates.

These are evaluation dimensions, not a prescribed system architecture. The aim is to understand what works, where failures occur and what can be improved, rather than reduce intelligence to a single score.

## Conceptual direction

```mermaid
flowchart TD
    A[Engineering workflows and source data] --> B[Reference tasks and requirements]
    B --> C[Validated ground truth and independent checks]
    B --> D[Controlled task variations]
    C --> D
    D --> E[Versioned evaluation cases]
    E --> F[Model, agent and runtime experiments]
    F --> G[Outputs, artifacts and execution traces]
    C --> H[Independent evaluation]
    E --> H
    G --> H
    H --> I[Results, evidence and failure analysis]
    I --> J[Model selection, regression tests and system improvements]
    I --> K[Reviewed, permissioned learning candidates]
    K -.-> L[Potential reusable skills and future model training]
    J --> M[Updated system]
    L -.-> M
    M --> F
```

This is an illustrative future direction, not a component list or implementation plan. Ground truth and grading criteria remain independent of the system being evaluated. Development tasks and held-out evaluations must be separated; held-out tasks, their derivatives and traces must not enter training or tuning. Evaluation should be repeated on genuinely unseen cases.

## Design principles

1. **Ground truth before scale.** Start from engineering workflows, artifacts and documented requirements. One trustworthy task is worth more than thousands of questionable ones.
2. **Verify independently and test the verifiers.** Inspect actual outcomes where possible. Demonstrate that checks accept valid results and reject meaningful invalid ones, including edge cases.
3. **Measure requirements, not imitation.** Accept different solutions that satisfy the constraints. Distinguish artifact correctness from engineering acceptance or certification.
4. **Make failures informative.** Retain unsuccessful runs and distinguish model, context, agent, runtime and engineering failures where the evidence allows. Do not force attribution when causes are unclear.
5. **Keep the approach portable.** Avoid unnecessary coupling to a model provider, agent framework or engineering application. Introduce abstractions only when a demonstrated need arises.
6. **Preserve evidence and provenance.** Record sources, permissions, evaluation conditions, observed outcomes and limitations so results can be reproduced and interpreted.
7. **Keep evaluation and learning separate.** Use only appropriate, permissioned records for potential training. Prevent leakage across task families and splits; do not assume synthetic data represents production engineering work.
8. **Prefer demonstrated capability over theoretical coverage.** Distinguish what has been tested from what is hypothesised. Let experiments inform the architecture.

## Starting point

The project concerns engineering work across disciplines, not just naval architecture or CAD generation. The underlying method may transfer between naval structures, façades, mechanical parts, buildings and other domains; that transfer must be demonstrated rather than assumed.

Vector OS is one initial reference for identifying relevant workflows and evaluation questions. Its public gallery and tutorials provide examples of the kinds of tasks and distinctions worth investigating. They are not evidence of its internal architecture, production capabilities, customer usage, current evaluation infrastructure or unmet needs.

- [Vector OS workflow gallery](https://vectoros.one/gallery)
- [Vector OS: Ask, Plan and Build](https://vectoros.one/tutorials/ask-plan-build)

The project is independent. It does not require access to Vector OS or assume the interfaces of any existing system, including our own earlier implementations. Existing tools and research may be reused when appropriate and permitted, but should not dictate the approach.

Choose the first workflow based on evidence:

- Availability and quality of relevant source artifacts and requirements.
- Feasibility of independent, meaningful verification.
- Tool access, reproducibility and permissions to use or share the assets.
- Relevance to real engineering work and potential for generalisation.

Naval engineering is a candidate, not a predetermined choice. Investigate existing benchmarks, datasets, file formats and verification methods before committing. See [RESEARCH.md](RESEARCH.md) for the evolving research notes.

## Initial objective

Complete one small, reproducible engineering evaluation experiment end to end:

- Establish a meaningful task and defensible ground truth.
- Develop and validate independent evaluation methods.
- Run controlled experiments and investigate task variations.
- Retain actual outcomes, execution records, failures and limitations.

The experiment should be useful on its own and provide evidence about whether and how to expand the approach. Do not build a general-purpose evaluation platform before establishing the value of the first experiment.

## Working approach

Think from first principles. Challenge assumptions, investigate existing solutions, prefer primary sources and test material decisions through experiments. Let the evidence determine the next step.
