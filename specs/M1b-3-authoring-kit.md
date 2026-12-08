# M1b-3: Authoring kit, problem cards and adopter documentation

**Status:** ready · **Branch:** `codex/M1b-3` · **Owns:** `templates/`, `scripts/new_problem.py`, `scripts/lint_problem.py`, `scripts/problem_card.py`, `docs/adopter/` · **Reads:** everything else (see [specs/README.md](README.md))

## Objective

An adopter can:
- understand what each starter problem measures and why its results can be trusted;
- create a new private problem;
- validate and qualify its evaluator;
- read documentation written for adopters, not research logs.

Covers ADOPTION.md criteria A9 and the documentation part of A1.

## Why it matters

Adoption has two different costs:
- **Adopting the foundation:** hours, for software engineers.
- **Authoring a trustworthy new evaluator:** days per problem type, needing engineering expertise.

The kit cannot remove the expertise. It can make the discipline cheap and visible:
- every machine-read format stated;
- trusted inputs kept in `tests/`;
- one verdict per requirement;
- unmeasured kept distinct;
- valid and targeted invalid controls;
- awkward-but-valid controls.

The last rule is new. The first real integration found a qualified grader rejecting valid work its controls never exercised (FINDINGS, M1a).

## Context

- **Problem conventions:** `README.md` (authoring rules), `ARCHITECTURE.md` §9, `docs/result-contract.md`, `docs/evaluate-contract.md`.
- **Example problems:**
  - simple: `problems/cantilever-beam-sizing-stress-verified`;
  - parameterised: `problems/cantilever-beam-sizing-parametric`, with `tests/instance.json`;
  - nested deliverables: `problems/antialias-filter-design`, a different discipline, self-authored.
- **Tools:**
  - `scripts/check_controls.py` qualifies through the evaluation operation, and its record lists `instances`;
  - `scripts/check_evaluate.py` checks request safety and path equivalence;
  - `scripts/evaluate.py describe` lists requirements, accepted inputs and qualification.
- The research workstream produced `antialias-filter-design` by following the conventions. Its findings entry records where they were unclear.

**Starter problems** (M1b-1 builds the collection in parallel; use this list):
- `cantilever-beam-sizing-parametric`, `cantilever-beam-sizing-stress-verified` and `cantilever-beam-sizing-verified`;
- `cantilever-beam-release-complete` and `cantilever-beam-release-missing-load`;
- `cantilever-beam-load-revision`;
- `antialias-filter-design`.

## Scope

1. **Template:** `templates/problem/`, a minimal, working problem skeleton. It needs:
   - stated deliverable formats;
   - `tests/requirements.json`, a trusted parameter file, a grader using the vendored `evalkit.py`, and a pinned verifier and agent environment;
   - a `solution/`;
   - controls (one valid, one awkward-but-valid, one failing per gate, one format-only).

   The template's own discipline can be trivial, but it must qualify as is.
2. **`scripts/new_problem.py`:** creates a problem from the template at any path (inside or outside this repository) and syncs `evalkit.py`.
3. **`scripts/lint_problem.py`:** static checks with actionable messages. At least:
   - required files are present;
   - requirements are valid (reuse `check_result.py`) and every dependency is declared;
   - `evalkit.py` is in sync;
   - `task.toml` metadata (family, version, split, source, source_license) is present;
   - base images are pinned by digest;
   - every gate has a declared failing control and at least one valid control exists;
   - the instruction names every deliverable the grader reads;
   - `instance.json` is valid when present;
   - the qualification record is current and complete (or warn that `check_controls.py` must run).

   It must pass on the starter problems, or report real defects in them in the implementation report. Do not edit frozen problem files.
4. **`scripts/problem_card.py`:** generates an adopter-facing summary per problem from its files and records:
   - what it measures;
   - requirements by kind;
   - instruments and reference kinds;
   - accepted inputs and qualified instances or ranges;
   - control coverage;
   - known limits;
   - provenance and licence;
   - how to evaluate.

   Generate cards for the starter problems into `docs/adopter/problems/`.
5. **`docs/adopter/`:** documentation for an outside team. Short, task-oriented, every command tested:
   - quickstart: install, evaluate one output, read the result;
   - development journey, linking to M1b-1's collection and CI docs;
   - product integration (the evaluator image, contract, identities, isolation; link the Bracket Studio example);
   - authoring a problem;
   - qualifying an evaluator, and what qualification does and does not mean;
   - trust boundaries;
   - upgrading the foundation without touching private collections (policy, as in ADOPTION.md §6).
6. **Authoring rehearsal:** create a small new problem from the template outside the repository and take it to full qualification. Record, separately:
   - elapsed time and steps that are adoption mechanics;
   - steps that needed engineering judgement.

   Summarise both in the report.

## Constraints

- Frozen paths stay unchanged.
- Docs are machine-agnostic and written for an outside reader. Research history belongs in FINDINGS, not in adopter docs.
- Never claim qualification beyond the recorded instances and ranges.

## Acceptance criteria

| # | Criterion | Evidence |
| --- | --- | --- |
| 1 | `new_problem.py` creates a problem outside the repository. Without edits, it lints clean and qualifies with full coverage through `check_controls.py`. | Command output |
| 2 | `lint_problem.py` passes or reports specific defects on every starter problem, and catches at least five seeded defects (one per check family) | Seeded-defect output |
| 3 | Problem cards for the starter problems, generated only from files and records | `docs/adopter/problems/` |
| 4 | Every command in `docs/adopter/` was executed as written | List of commands and results |
| 5 | The authoring rehearsal report separates adoption effort from engineering-judgement effort, with times | Implementation report |

## Challenge these assumptions

- That a copied template is the right authoring entry point, rather than a scaffold generator with prompts.
- That lint can check "the instruction names every deliverable the grader reads" without parsing grader code (requirements as data may need a declared deliverable list; propose it if so).
- Which conventions confused the research workstream or you. Propose fixes.
