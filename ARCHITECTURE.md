# Architecture

How the system is built today: an evaluation harness beside your agent, with independent evaluation, authoring
and an evidence trail. The original foundation review is kept below as a historical record.

## Overview

```mermaid
flowchart LR
    subgraph agent[Your environment]
        A[Agent<br/>own runtime, model, tools]
    end
    subgraph ws[Workspace on 127.0.0.1]
        M[MCP endpoint /mcp<br/>bearer token]
        UI[Browser UI<br/>Systems · Evaluations · Problems]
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

## Historical record: foundation review and proposal (7 December 2026)

7 December 2026. An assessment of the system against the README's objectives, based on three problem families and their runs. The goal: what's genuinely missing before external teams can adopt, run and extend the problem sets, and the smallest architecture that closes those gaps. Evidence references point to [FINDINGS.md](FINDINGS.md) passes.

*Kept as written at the seven-problem checkpoint. Its gaps and next steps were addressed by the result contract, evaluator image, qualification, collections and workspace that followed; the current architecture is described above. Current priorities: [ROADMAP.md](ROADMAP.md).*

### 1. State at the foundation review

| Family | Problems | Kind of work | Controls | Agent runs |
| --- | --- | --- | --- | --- |
| cable-tray-bridge | original, corrected | Geometry design optimisation (STL; beam proxy and 3D FE) | 11, 11 | Codex: pilot plus 2 Harbor runs |
| cantilever-beam-analysis | original, corrected | Structural analysis (solver input deck plus results) | 4, 6 | Codex: 2 runs (Fast mode) |
| sensor-pod-enclosure | original, corrected | Complete 4-tool assignment, 17 deliverables | 6, 8 | Codex: 1 run, re-graded under the corrected version |

**What works and should stay:**
- Harbor task folders as the problem package.
- An independent grader per problem.
- Requirements, measurements and verdicts kept separate, with `unmeasured` kept distinct.
- Originals preserved, with corrected versions as separate problems.
- Controls to validate graders.
- Pinned environments, and re-grading from stored artifacts.

The same design took on a 17-deliverable, 4-tool assignment without a redesign.

### 2. Assessment against the README dimensions

| Dimension | State | Evidence |
| --- | --- | --- |
| Engineering outcomes | **Works, per problem.** Independent instruments (FE, re-solve, FreeCAD measurement) catch what the original checkers missed | Passes 3, 5, 7 |
| Agent evaluation | **Partly.** Transcripts and tokens are kept; claims are compared with measurements on two families; behaviour isn't analysed systematically | Passes 4, 5 |
| Runtime evaluation | **Partly.** Isolation, allowlist and pinned toolchains work; recovery and authority aren't measured | Passes 5–7 |
| Model evaluation | **Not yet.** One agent, one model; no controlled comparison | — |
| Task generation (variations) | **Blocked** by how parameters are stored (see 3d) | UI derive-version finding |
| Learning data | **Not started.** Records exist, but there's no labelled export or split enforcement | — |
| Adoption by external teams | **Fragile.** Running needs tribal knowledge (Codex flags, sanitising, cleanup); outputs differ per family | Passes 5–7, UI adapters |

### 3. Demonstrated gaps, in priority order

**a. Hidden interface formats decide verdicts.**
- *Evidence:*
  - The bridge summary needed a token the instruction never mentions.
  - In the sensor pod, the mechanical-map columns, parameter keys and report key names were all unstated. Codex's geometry was correct, yet it failed three times on formats alone.
- *Need:* an **authoring rule**: every machine-read deliverable format is stated in the instruction. Format conformance is its own `reporting` requirement, never a prerequisite for engineering requirements. Each problem gets at least one *format-only* control (sensor-pod `handoff-format-only`).

**b. Bundled and fail-fast checks hide requirements.**
- *Evidence:*
  - EngiWorld's evaluator stops at its first failure.
  - Its FreeCAD stage bundles geometry with the agent's report format. Splitting them showed a geometry that passes every clearance and aperture requirement.
  - A missing numpy was first graded as the submission's failure.
- *Need:* **one verdict per requirement**, with explicit dependencies. A blocked requirement is `unmeasured`; an instrument error is `unmeasured`, not `fail`.

**c. The result format isn't standardised.**
- *Evidence:*
  - Seven graders write `result.json` differently (`original_checker`, `summary`, `diagnostics`, measurement shapes).
  - The UI needed per-family adapters to read them.
- *Need:* a **minimal versioned result contract**:
  - `requirements[]`: id, kind, statement, origin, depends_on
  - `measurements[]`: id, value, unit, instrument, status
  - `verdicts[]`: requirement, verdict, basis, evidence, conflict
  - `not_measured[]`
  - `conditions`

  Plus a validator script.

**d. Parameters are duplicated between inputs and graders.**
- *Evidence:*
  - The bridge grader hard-codes `CASE_SPEC`, and the FE instrument hard-codes the 100 N load, separately from `environment/constraints.json`. Changing a parameter means editing several files consistently, by hand.
  - The sensor-pod evaluator does it right: it derives expectations from **trusted inputs** (`tests/trusted/`).
- *Need:* graders **derive expectations from trusted inputs**. That's the precondition for any variation generation.

**e. Running an agent needs tribal knowledge.**
- *Evidence:* six manual run setups produced several distinct failures:
  - stdin hang
  - Node.js install timeout
  - GitHub blocked by the allowlist
  - login ignored
  - account apps exposed as tools
  - local paths in the public records
  - leftover Docker images filling the disk
- *Need:* **one run script** with fixed, recorded settings, plus sanitise and cleanup steps.

**f. Control coverage isn't visible.**
- *Evidence:*
  - Some requirements have no failing control (e.g. sensor-pod `blender_review`).
  - Two of my controls were wrong: a boolean edited as a number, and an unused SCAD variable changed. Only the expectations caught them.
- *Need:* `check_controls.py` reports, per requirement, whether some control shows it can fail. Each control states the single fact it changes.

**g. Nothing checks that the deliverables agree with each other.**
- *Evidence:* sensor-pod control `low-u1-clearance` changes the enclosure SCAD and STL so U1 clearance is about 3.3 mm. Clearance is measured on the separate FreeCAD assembly STEP, which still holds the reference lid, so it reads 7.1 mm and passes.
- *Need:* in assignments, **consistency between deliverables** is its own requirement (e.g. the assembly enclosure matches the rendered STL), per problem.

### 4. Hypothetical needs: defer until evidence appears
- Package registry or problem catalogue service, a database or run store beyond Harbor job folders.
- An automated variant generator. First, prove one variant by hand once 3d is fixed.
- Learning-data export pipeline and training formats. First, decide splits and rights per family (already recorded).
- An Inspect adapter, cloud execution, multi-agent orchestration, LLM judges.
- A plugin system for instruments. Instruments are plain scripts in `tests/` until reuse across families appears; the FE instrument and the KiCad/FreeCAD toolchain are each used by one family so far.

### 5. Standardise, keep problem-specific, or reuse

| Standardise (small, shared) | Keep problem-specific | Existing tools already cover |
| --- | --- | --- |
| Result contract and validator | Requirements, instruments, tolerances, reference kinds | Sandboxing, artifact capture, job records, re-grading (Harbor) |
| Verdict semantics: dependencies, `unmeasured`, instrument errors, conflicts | Trusted inputs and how expectations are derived from them | Agent CLIs and their trajectories (Harbor) |
| Authoring rules: stated formats, trusted inputs, format-only control, `[metadata]` provenance and split | Controls and their expected verdicts | CAD and solver tools (KiCad, OpenSCAD, FreeCAD, Blender, CalculiX, TetGen) |
| Run script: settings, isolation, sanitise, cleanup | Environment Dockerfiles | Reproducibility (image digests, apt snapshots, checksums) |
| Control coverage report | | |

### 6. Decisions challenged by the evidence
- **"No shared code until repetition appears":** repetition has now appeared. All graders repeat the result writing and the verdict and dependency logic, and two sensor-pod graders repeat the stage runner. Extract **one small helper module, vendored** (copied) into each problem's `tests/` so problem folders stay self-contained for Harbor. Still not a package.
- **"Originals preserved, corrections separate":** keep. But originals are mainly evidence about the source; corrected versions are what should be used to measure systems. Say so in the README.
- **"The Harbor format is canonical":** holds. But Harbor's built-in Codex agent needed three workarounds, and its reward and metrics are unused. Harbor is a runner, not a framework we build on.
- **"Pass/fail per problem":** drop it as a headline. The only honest summaries are per requirement and per kind (gates, reporting, process, objectives).

### 7. Smallest coherent architecture

```
problems/<name>/                      Harbor task folder (unchanged)
  instruction.md                      states every machine-read format
  environment/  solution/  task.toml  [metadata]: provenance, licence, split, parent, changes
  tests/trusted/                      single source of parameters and inputs for grading
  tests/grade.py                      problem-specific requirements and instruments
  tests/verdicts.py                   vendored helper: stages, dependencies, result contract v1
  controls/<case>/expected.json       one changed fact per case; at least one format-only case
scripts/run_agent.sh                  standard run: settings, isolation, sanitise, cleanup
scripts/check_controls.py             grader validation plus per-requirement coverage
scripts/check_result.py               validates result.json against contract v1
runs/                                 Harbor job folders (evidence)
ui/                                   reads contract v1; family adapters only for engineering views
```

### 8. Next implementation steps (before adding problems)
1. **Result contract v1 plus validator,** and migrate the 7 graders to it, extracting the vendored `verdicts.py`. *Done when* all controls behave as before and the UI reads every family generically.
2. **Run script** encoding the settings found by trial and error (allowlist, pinned Codex, Fast mode, apps off, login), plus sanitise and cleanup. *Done when* a repeat run needs no manual steps.
3. **Control coverage report.** Add the missing failing controls (sensor-pod Blender, beam deliverables).
4. **Single parameter source for the bridge** (grader and FE read `tests/trusted/`), then **one hand-made variant** end to end, e.g. a different load or span with re-established ground truth and controls. *Done when* the variant needs no grader edits. That's the evidence a variant generator would need.
5. **Merge the UI branch** once it reads contract v1.
6. Then grow the problem set, with repeated runs and a second agent or model.


### 9. Consolidated foundation: acceptance criteria and status (2026-12-07)

Each criterion is checkable from a clean checkout.

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every problem declares requirements (with structured limits where numeric) in `tests/requirements.json`, valid under contract v1 | **met** (7/7) | `python3 scripts/check_result.py --all` |
| 2 | Every grader writes contract-v1 results; every control result validates | **met** | `check_controls.py` validates each result: 11, 11, 4, 6, 4, 6, 9 controls behave as expected |
| 3 | One canonical helper; problems stay independently executable | **met** | `shared/evalkit.py`, `scripts/sync_shared.py --check`; each problem builds and grades from its own folder |
| 4 | Grading needs no agent framework; Harbor and Codex are replaceable | **met** | `scripts/grade.py` grades any folder (stdin tar, `--network none`); Harbor is only used in `run_agent.sh` |
| 5 | Work from another system is accepted without changing problem or grader | **met** | `submissions/cantilever-beam-aluminium-long/external-manual-01` (hand-built 30-element model): 5/5 pass, contract ok |
| 6 | One authoritative parameter source; one meaningful variation end to end with new ground truth and controls | **met** | `cantilever-beam-aluminium-long`: only `parameters.json` changed; grader byte-identical; analytical reference within 0.6% of converged CalculiX; 4/4 controls including swapped-section and parent-answer |
| 7 | Cross-deliverable consistency is a requirement, with a control | **met** | `deliverables_consistent` (assembly vs STL vs SCAD rerender); control `low-u1-clearance` fails it |
| 8 | Blender mismatch explained and handled | **met** | presentation meshes (ground plane, panels) counted as enclosure. Unstated rule, now correction 4 plus control `extra-scene-mesh` |
| 9 | Execution from a clean checkout is documented and scripted, with sanitising and cleanup | **met** | README workflow; `scripts/run_agent.sh` (oracle run: 45 s, contract ok, sanitised, images removed) |
| 10 | Evidence for future learning data: provenance, licence and family split in `task.toml`; runs sanitised; variants inherit family and split | **met** (no pipeline, by design) | `task.toml [metadata]`; `scripts/sanitize_run.py` |
| 11 | The UI reads contract v1 instead of parsing grader code | **met** | PR #1 merged in `da5a1bf`; requirements and recorded gradings read through `ui/lib/repo.ts` |

**Decisions made while implementing, with evidence:**
- **Requirements are data** (`requirements.json`), not code. The UI was regex-parsing `grade.py`, and graders duplicated requirement lists.
- **Pre-contract results are not migrated.** They stay as historical evidence, and re-grades are written alongside them (`regrade-contract-v1/`). Each result records its grader's file hash, so historical reproducibility doesn't depend on reading code.
- **Variation tooling is family-specific** (`make_variant.py` in the parent). Which files embed a parameter is problem knowledge; a generic generator would need a schema we have no evidence for yet.
- **Problem-specific graders stay; shared logic lives in one vendored module.** Two graders reuse the original's mapping via a copied `grade_original.py` (bridge and sensor-pod corrected).
- **Codex's sensor-pod deliverables, re-graded:** all engineering gates pass (consistency, clearances, interference, apertures). Failures are 3 unstated formats plus the unstated scene rule, which shows why stated formats matter.

**Still hypothetical (not built):**
- registry or database
- generic variant generator
- learning-data export
- Inspect adapter
- cloud execution
- LLM judges
