# M1b-1: Development journey (starter collection, agent route, CI gate)

**Status:** ready · **Branch:** `codex/M1b-1` · **Owns:** `scripts/collection.py`, `collections/`, `examples/ci/`, `tests/` (new foundation test suite) · **Reads:** everything else (see [specs/README.md](README.md) for frozen paths and rules)

## Objective

An engineering AI team can use the foundation during development:
- evaluate its system on a collection of qualified problems (ours, theirs, or both);
- read an honest report;
- compare two versions of its system;
- gate a change in CI on per-requirement regressions measured under like conditions.

This is half of the MVP (ADOPTION.md §10, criteria A4, A5, A6 and A7). The other half, product-integrated evaluation, is complete.

## Why it matters

Teams adopt evaluation that fits their release workflow. The gate must not mislead, which rules out three things:
- comparing results produced under different evaluators, requirement definitions, problem instances or run conditions;
- treating unmeasured as pass;
- averaging different quantities.

## Context: what exists (verified on `main`)

- **`scripts/collection.py` (checkpoint, smoke-tested only):**
  - a collection is a manifest `collection.json` (`engineering-evals/collection@1`);
  - each entry is a problem folder anywhere, plus optional caller `inputs`, `tags` and `id`;
  - `evaluate` writes a run under `<records>/<system>/<version>/<run-id>/`: `run.json` (system, conditions, entries) plus per-entry `result.json`, `summary.md` or `error.json`;
  - `report` writes `report.json` and `report.md`;
  - `compare` compares per requirement under equal requirement definitions and the same problem instance, with a policy and exit code;
  - `outputs-from-harbor` turns Harbor jobs into an outputs folder (`<entry>/work`, `<entry>/evidence`).

  Observed: a two-entry private collection outside the repository went through two runs, the reports, and a compare. The compare passed for identical runs and failed on a seeded stress regression.
- **The evaluation operation** (frozen): `docs/evaluate-contract.md`, `shared/evaluate.py`, `scripts/evaluate.py`, `scripts/check_evaluate.py`. Requests carry `work/` and optional `evidence/`. Caller instances must state every essential input.
- **Qualified through the evaluate path:**
  - `cantilever-beam-sizing-parametric` (5 instances, 78 controls);
  - `cantilever-beam-sizing-stress-verified`;
  - `cantilever-beam-sizing-verified`;
  - `cantilever-beam-release-complete`;
  - `cantilever-beam-release-missing-load`;
  - `antialias-filter-design` (electrical, nested deliverables).

  `cantilever-beam-load-revision` still has a pre-evaluate record, so it reports `unqualified`.
- **Real agent runs exist** (`runs/g34-*`, `runs/pilot-model-*`): Codex with GPT-6.1 Sol and GPT-6.2 Sol on the release, revision and sizing problems. Harbor graded them through each verifier's `test.sh`, not through the evaluate entry.

## Scope

1. **Starter collection.** Create `collections/starter/collection.json`:
   - include the qualified problems above, `cantilever-beam-load-revision` and at least one caller-instance entry of the parameterised type;
   - tag entries by discipline and by capability (for example `structural`, `electrical`, `sizing`, `missing-information`, `revision`);
   - requalify `cantilever-beam-load-revision` through `scripts/check_controls.py` (it is needed for the journey, about 19 fast cases);
   - do not requalify problems outside the starter collection.
2. **Agent route.** Re-evaluate the existing real agent runs through the evaluate path, with no new model calls:
   - convert them with `outputs-from-harbor`, trajectories as evidence;
   - evaluate them as two system versions with their conditions (model, reasoning effort, Codex version, service tier and configuration digest, taken from the run records);
   - compare them;
   - store these runs as the public example records of the starter collection.

   Where the existing outputs do not cover an entry, that entry is legitimately "no output". Show how the report presents that.
3. **Harden `collection.py`** where testing shows a need. Things to examine:
   - comparison semantics for `changed` (fail ↔ unmeasured), entries added or removed, and a qualification status that changes between runs;
   - writing the comparison into the candidate run (is a separate output better?);
   - behaviour when the same problem has several entries with different instances;
   - failure handling when Docker or an image build fails mid-run (the run must stay honest and must not be overwritten);
   - repeated trials: decide whether a run needs more than one trial per entry for development use. If it does, add the smallest design that reports variability without averaging verdicts. If not, explain why in the report.
4. **CI gate.** `examples/ci/`:
   - a documented example workflow that evaluates a system's outputs on a collection, compares against a stored baseline run and fails on policy;
   - a provider-neutral script plus one concrete CI configuration (for example GitHub Actions);
   - a local rehearsal showing it fails on a seeded regression and passes without it.
5. **Tests.** A small foundation test suite under `tests/`, standard library `unittest`, runnable with one command:
   - manifest validation, report counting and compare semantics, using fixture results (no Docker needed);
   - one slow, opt-in end-to-end test that uses Docker.

## Constraints

- Frozen paths stay unchanged; propose changes in the report.
- No hosted service, database or tracking server.
- Records are plain files the adopter owns, written beside their manifest or wherever it points.
- A collection may live outside this repository and reference our problems by path.
- Respect evaluation conditions. Compare must never call something a regression or improvement when the evaluator, instance or requirement definition differs, or when a must-match condition differs. Those are "not comparable", and they are visible.
- No paid model calls.

## Acceptance criteria

| # | Criterion | Evidence expected |
| --- | --- | --- |
| 1 | The starter collection's entries report `qualified-instance`, or `within-qualified-range` for caller instances, through `collection.py check` | Command output in the report |
| 2 | Existing agent outputs re-evaluated through evaluate as two system versions, with trajectories as evidence and conditions recorded. `report.md` shows outcome counts per entry and per tag without averages. | Committed run records under `collections/starter/records/` |
| 3 | Compare of those two versions gives a correct per-requirement result. A seeded regression fails the policy; identical runs pass. A differing must-match condition and a differing instance are reported as not comparable and fail the policy. | Test suite and commands |
| 4 | A private collection outside the repository (temporary directory) runs check, evaluate, report and compare. No file in the foundation checkout changes. | Test or rehearsal output; `git status` clean |
| 5 | The CI example fails on a seeded regression and passes without it | Local rehearsal output |
| 6 | `python3 -m unittest` (fast suite) passes without Docker | Output |
| 7 | Report semantics reviewed: unmeasured distinct, gates separate, no averaging across quantities, qualification status visible per entry | Report text and tests |

## Challenge these assumptions

- That a collection manifest plus a run directory is enough structure, with no index or database.
- That per-requirement verdict changes are the right regression unit. Consider whether measured quantities (for example a reported stress) also need trend reporting, and how to do that without implying a pass.
- That "no output" should be graded as empty work rather than as a separate state.
