# Implementation specifications and agent workflow

The repository is the shared source of truth between agents. [ROADMAP.md](../ROADMAP.md) states priorities and the verified state, [ADOPTION.md](../ADOPTION.md) the direction and acceptance criteria, [FINDINGS.md](../FINDINGS.md) the evidence, and this folder holds implementation assignments.

## Roles

| Agent | Responsibilities |
| --- | --- |
| **Claude** (design and integration) | Research, system design, specifications and acceptance criteria. Independent review of the actual changes, verification of acceptance criteria, resolving material concerns, integration into `main`. Owns the shared documents (README, ROADMAP, ADOPTION, FINDINGS, GENERATION). |
| **Codex** (implementation) | Implements one specification per branch or worktree: code, tests, debugging, qualification runs. It is expected to challenge a specification when implementation evidence warrants it. |

## Lifecycle of a specification

1. **Ready:** Claude commits `specs/<id>.md` to `main` with status `ready`.
2. **In progress:** Codex works on branch `codex/<id>` from current `main`.
   - Commit one logical unit per commit.
   - Merge `main` in when needed; never rebase shared history.
3. **Implemented:** Codex appends an **Implementation report** to the end of its own spec file and sets the status to `implemented`. The report covers:
   - what was built and where;
   - commands run and their actual output (summarised);
   - each acceptance criterion: met, partly met or not met, with evidence;
   - deviations from the spec and why;
   - assumptions challenged;
   - open issues and proposals.
4. **Integrated:** Claude reviews the branch diff, re-runs the acceptance checks independently, resolves concerns (asking Codex or fixing small issues), merges to `main` and updates the shared documents. Status becomes `integrated`, with the merge commit.

A specification describes outcomes and constraints, not code. Where it gives a design, the design is a starting point. If evidence shows a better design, implement it and explain it in the report. If evidence shows the spec is wrong, stop and report rather than force it.

## Parallel work without conflicts

Each specification lists the paths it **owns** (it may create and change them) and the paths it may **read only**.

- Two specifications in progress never own the same path.
- **Frozen during M1b:** no workstream changes these without an accepted proposal. Write the proposal in the report; Claude decides.
  - the evaluation operation (`shared/evaluate.py`, `scripts/evaluate.py`, `scripts/check_controls.py`, `scripts/check_result.py`, `shared/evalkit.py`);
  - the contracts (`docs/result-contract.md`, `docs/evaluate-contract.md`);
  - every problem's `tests/`, `task.toml`, `instruction.md`, `environment/` and `solution/`. Changing them changes the problem identity and invalidates its qualification record.
- **Integrator-owned:** `README.md`, `ROADMAP.md`, `ADOPTION.md`, `FINDINGS.md` and `GENERATION.md`. Implementers put what those documents need in their implementation report.
- A workstream may add new files under paths it owns, and may run any script.

## Rules for every implementer

- **Commits:** plain messages. No `Co-Authored-By` lines and no mention of AI assistants. Never commit `AGENTS.md` or `CLAUDE.md`.
- **Docs:** machine-agnostic. No local paths, host names or one-off machine events.
- **Docker:**
  - resources are limited, so run heavy containers serially;
  - remove containers you create (`docker run --rm`);
  - never prune images or caches you did not create.
- **Model calls:** no paid model or agent calls unless the spec says so. Harbor needs `HARBOR_TELEMETRY=0`.
- **Evidence:** keep run records, never rewrite historical results, and sanitise records (`scripts/sanitize_run.py`) before committing runs.
- **Claims:** separate what you observed (ran it) from what you predict. Unmeasured is not a pass.

## Specifications

| Id | Title | Status | Owns | Depends on |
| --- | --- | --- | --- | --- |
| [M1b-1](M1b-1-development-journey.md) | Development journey: starter collection, Harbor route, CI gate | integrated (`2f78cac`) | `scripts/collection.py`, `collections/`, `examples/ci/`, `tests/` | — |
| [M1b-2](M1b-2-workspace.md) | Workspace for collections, runs and standalone results | integrated (`f9a4092`) | `ui/` | run and result formats (read only) |
| [M1b-3](M1b-3-authoring-kit.md) | Authoring kit, problem cards and adopter documentation | integrated (`533cdb9`) | `templates/`, `scripts/new_problem.py`, `scripts/lint_problem.py`, `scripts/problem_card.py`, `docs/adopter/` | — |
| [M1b-4](M1b-4-licensing.md) | Licence and per-asset review | ready | `LICENSE`, `NOTICE`, `docs/licensing.md` | — |

M1b-1, M1b-2, M1b-3 and M1b-4 can run in parallel: they own disjoint paths and only read each other's formats. **Final MVP walkthrough (after M1b-2, M1b-3 and M1b-4 are integrated), run by Claude:**
- the clean-machine walkthrough by an outsider (A1);
- the private-collection upgrade rehearsal (A4);
- the authoring rehearsal timing (A9);
- the CI example on a hosted runner (it has only been rehearsed locally);
- the development journey from the adopter docs alone (starter collection check, an outputs-baseline gate, a report);
- re-baselining after a foundation upgrade (`entry_sha256` blocks comparisons across foundation versions; the outputs-baseline pattern absorbs it);
- refresh the six starter qualification records made before the current foundation entry (153 cases, serially), after the last change to the frozen entry and client, then regenerate the problem cards.

The research workstream (new problem families) follows the same rules. It owns only its new `problems/<name>/` folders and must use the public interfaces (`scripts/check_controls.py`, `scripts/evaluate.py`).
