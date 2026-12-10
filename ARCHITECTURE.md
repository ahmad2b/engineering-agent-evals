# Architecture

How the system is built: an evaluation harness beside your agent, with independent evaluation, authoring and an
evidence trail. [Design decisions](#design-decisions) explains the choices that shape it.

## Overview

```mermaid
flowchart LR
    subgraph agent[Your environment]
        A[Agent<br/>own runtime, model, tools]
    end
    subgraph ws[Workspace on 127.0.0.1]
        M[MCP endpoint /mcp<br/>bearer token]
        UI[Browser UI<br/>Evaluations · Problems · Collections]
        J[Job runner<br/>one job at a time]
    end
    subgraph proj[Project folder]
        P[problems/ · evaluations/ · collections/]
    end
    E[Evaluator image<br/>verifier + foundation entry]
    A -- list, get task material --> M
    A -- submit_work: folder path --> M
    M --> J
    UI --> J
    J -- request tar --> E
    E -- result.json --> P
    P --> UI
    M -- get_result / compare, on request --> A
```

## Components

| Component | Role | Where |
| --- | --- | --- |
| Workspace | Next.js server started by `./evals start`: the browser UI and the MCP endpoint, on loopback only | `ui/` |
| MCP endpoint | Streamable HTTP at `/mcp`. Tools to list and read problems, submit work, check status, and, when asked, return results or a comparison; plus authoring tools | `ui/app/mcp/`, `ui/lib/mcp.ts` |
| Foundation scripts | The evaluation operation, task material, collections, qualification, lint; standard-library Python | `scripts/`, `shared/` |
| Evaluator image | Built per problem from its `tests/` plus the foundation entry; takes a request tar, returns a result | `scripts/evaluate.py`, [contract](docs/evaluate-contract.md) |
| Problems | Harbor-compatible task folders: statement, environment, tests (grader, requirements, trusted data), controls | `problems/` (library), `<project>/problems/` (yours) |
| Project folder | Everything the user creates: problems, evaluations, collections, runs, jobs | `~/engineering-evals` by default |
| Authoring skill | Agent Skill that turns a brief into a qualified problem through the MCP authoring tools | `skills/engineering-eval-problem/` |

Storage is plain files. There is no database or hosted service.

## Execution boundary

- **The agent runs where it already runs.** The harness never starts, hosts or holds credentials for it, and does
  not provide its tools; problems state outcomes, inputs and deliverables.
- **Task material** (`get_problem`, `./evals tasks material|export`) carries the statement as written, input files
  and deliverables. It never includes `tests/`, `solution/` or `controls/`.
- **Deliverables come back as files.** Over MCP the agent passes a folder path; the server copies it from the home
  or temporary folder, refusing the checkout, the project folder, symbolic links, special files and oversized
  trees. Other routes: upload in the workspace, an outputs folder (`./evals evaluate-outputs`), or a Harbor job
  (`./evals harbor import`, kept as an internal executor).
- **Identity is metadata.** An optional agent name, otherwise the MCP client's self-reported name; never verified.
- **Local only today.** The endpoint answers on loopback with a per-project bearer token; remote agents are future
  work.

## Evaluation boundary

- Every evaluation runs the problem's evaluator image with the contract's isolation policy: no network, no Linux
  capabilities, no privilege escalation, a process limit, and the problem's declared CPU, memory and timeout. A
  preflight checks the image's filesystem requirements under the same policy before grading.
- The evaluator sees only the submitted work and optional evidence, never how it was produced. Verdicts come from
  re-measuring outcomes; transcripts submitted as evidence are kept for diagnosis.
- Each result records the problem, evaluator and instance identities and the grader's qualification status
  (`qualified-instance`, `within-qualified-range`, `outside-qualified-range`, `unqualified`).
- Graders run as root inside the container; for untrusted parties add a stronger sandbox
  ([contract](docs/evaluate-contract.md#trust-boundaries-and-isolation)). On a local install, grader files are
  readable by an agent on the same machine; independence comes from isolation and outcome checking, not secrecy.

## Authoring flow

```
brief ── agent + skill (or the UI, or an editor) ──> <project>/problems/<name>/
   validate (lint_problem.py: structure, contracts, deliverables)
   qualify  (check_controls.py: grader on every control → controls/results.json)
   status   draft → qualified → changed since qualification
```

Requirements may carry a `basis` (source document, standard, calculation, expert or assumption). The skill
recommends a separate session for solving, and reports assumptions and qualification limits.

## Evidence flow

| Record | Holds | Written by |
| --- | --- | --- |
| `evaluations/<id>/` | `submission.json` (problem, channel, reported identity), `work/`, `result/` (result, summary, verifier log) | workspace or MCP |
| `records/<system>/<version>/<run>/` | Collection runs: per-entry results, retained work, conditions, report | `collection.py`, `./evals evaluate-outputs` |
| `controls/results.json` | Qualification record per problem | `check_controls.py` |
| Comparisons | Requirement-by-requirement changes between two results or two versions | `compare-results`, `compare-versions` |

Results are never rewritten. Re-evaluation produces a new record alongside the old one.

## Design decisions

### Harbor as an internal executor, not the framework

Harbor (0.28.0, Apache-2.0) and Inspect AI were compared by running the same engineering task through both with
no model calls ([experiment](experiments/framework-harbor/README.md)).

- **Reused from Harbor:** the task folder format (plain files: `instruction.md`, `task.toml`, Dockerfiles,
  `tests/`). Its separate verifier container receives only the declared artifacts. It can regrade stored artifacts
  without rerunning the agent, and it maintains agent CLI integrations. The bridge task needed about 60 lines of
  Harbor-specific glue.
- **Not reused: Harbor's scoring.** It treats a missing dimension as 0 and averages every dimension, so
  `unmeasured` and `fail` become indistinguishable and a critical failure can hide in a mean. Its `reward.json`
  holds numbers only, with no units, reasons or unmeasured state.
- **Therefore:** everything that defines good engineering work stays in a small, framework-independent layer.
  That layer is the result contract, the vendored `evalkit` helper, the problem's grader, qualification and the
  evaluator image. Harbor is one way to produce work (`./evals harbor import`) and is not on the evaluation path.
  `HARBOR_TELEMETRY=0` is set, because Harbor's telemetry is on by default.
- **Inspect AI:** the same task folder ran unchanged under `inspect-harbor`. However, it copies `tests/` into the
  agent's container and ignores the separate verifier image, so a dimension that needs the verifier's tools
  silently disappeared. Engineering tasks with a dedicated verifier need a native integration that calls the same
  evaluator.

### Bring your own agent, over MCP

The agent's runtime, model, tools and credentials vary between adopters and change often. The harness therefore
owns only problems, evaluation, qualification and records. A local agent connects over MCP. Other executors
exchange a task pack and an outputs folder ([interop](examples/interop/README.md)). Problems state outcomes, inputs
and deliverables, never solving tools, so the agent manages its own environment.

### One evaluation operation

Every path (workspace, MCP, CLI, collections, CI and product integrations) calls the same evaluator image with the same
request format ([contract](docs/evaluate-contract.md)). Given the same image and request, every path produces its
result through the same entry. The foundation entry (`shared/evaluate.py`, `scripts/check_result.py`) is part of
the evaluator's identity: changing it invalidates every qualification record's provenance. Entry changes are
therefore batched and followed by one refresh of the qualification records.

### Requirement verdicts, never a single score

Each requirement gets `pass`, `fail` or `unmeasured`, with the measurements and references behind it. A blocked
prerequisite makes its dependants `unmeasured`, not failed. There is no aggregate score: summaries count gates and
reporting requirements separately. A single task score was wrong in both directions on the first task audited
([FINDINGS](FINDINGS.md#what-the-evidence-shows)).

### Qualification bounds trust in a grader

A grader is trusted only as far as its samples show: correct work, awkward but valid work, and a targeted failing
sample for every gate. The result reports whether the evaluated instance was qualified, falls within the qualified
range, or falls outside it. Qualification is bounded evidence: it does not prove the grader right on cases
nobody tried.

### Plain files, local first

Problems, evaluations, records and comparisons are files in the project folder, with no database and no hosted
service. Results are never rewritten: re-evaluation adds a record. This keeps evidence inspectable, diffable and
portable between machines.
