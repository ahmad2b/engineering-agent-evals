# M1b-1: Development journey (starter collection, agent route, CI gate)

**Status:** integrated · **Branch:** `codex/M1b-1` · **Owns:** `scripts/collection.py`, `collections/`, `examples/ci/`, `tests/` (new foundation test suite) · **Reads:** everything else (see [specs/README.md](README.md) for frozen paths and rules)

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

## Implementation report

Implemented on `codex/M1b-1` from `b7d6fd9`. The collection CLI validates manifest entries, preserves completed rows when an evaluation fails, and reserves each run directory before grading. Report and compare consume the saved run and result records. The starter manifest and ten successful evaluations are under [collections/starter](../collections/starter/README.md). The provider-neutral gate, rehearsal and GitHub Actions example are under [examples/ci](../examples/ci/README.md).

### Acceptance evidence

| # | Status | Observed |
| --- | --- | --- |
| 1 | Met | `python3 scripts/check_controls.py problems/cantilever-beam-load-revision` passed 19/19 with full failing coverage. `python3 scripts/collection.py check collections/starter/collection.json` reported seven `qualified-instance` entries and `beam-sizing-55n` as `within-qualified-range`. |
| 2 | Met | Replayed five saved Harbor submissions for each model through `outputs-from-harbor` and `evaluate`. All ten result contracts validated. Work and trajectory digests matched all ten source trees. Conditions came from the Harbor configs and execution records, with the Standard configuration checked against its stored digest. Both reports show five `gates-passed` entries and three `no-output` entries, with counts by tag. |
| 3 | Met | Running `compare` with `collections/starter/comparison-policy.json` yielded policy `PASS`, five comparable entries and 57 unchanged verdicts. Model was the only differing condition. Unit tests cover evaluator, runtime, instance, requirement and qualification changes, as well as missing or differing must-match conditions. Changed identities block verdict classification. |
| 4 | Met | `EVALS_DOCKER_TEST=1 python3 -m unittest tests.test_collection.DockerJourneyTest` executed check, evaluate, report and compare in a private temporary collection using the foundation's problem by path. Git status was identical before and after. The upgrade rehearsal belongs to integration. |
| 5 | Met locally | The Docker rehearsal returned 0 for identical work and 1 for the seeded failure. The recorded gate transitions were `stress_limit` and `near_minimal`, both pass to fail. The GitHub Actions example was reviewed against [workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) and has not run on GitHub. |
| 6 | Met | `python3 -m unittest` passed 10 fast tests without Docker and skipped the opt-in test. |
| 7 | Met | Fixture reports distinguish unmeasured gates, pending evaluations, infrastructure failures and absent outputs. Markdown displays qualification and separates gate, reporting and process counts. Aggregation counts entry outcomes per tag and uses no average. |

### Decisions and limitations

- **Absence is a separate state.** A missing `work/` directory records `no-output` without invoking Docker. Qualification for that entry is `not-checked` in the run report. `check` reports the collection's qualification independently. An explicitly empty directory is graded. The strict CI policy fails on missing and new entries and on entries with no output. The replay policy permits the three entries without output in both runs.
- **Compare checks evidence compatibility before verdict changes.** It requires the same evaluator and entry, problem package, effective instance, verifier runtime and qualification status. The runtime fingerprint retains actual image identity in the result and ignores Docker Compose's project label for equivalence. A must-match setting that is absent or unequal prevents classification even under a permissive policy. Fail to unmeasured is a visible change. Pass to unmeasured fails the default policy as lost evidence. A historical collection run lacking a verifier runtime fingerprint needs a new evaluation to support like-for-like comparison.
- **One run stores one trial per entry.** The pilot uses one trial per model and task. Use separate run IDs for repeats until adopters need variation reporting. Per-requirement verdicts are a usable release gate. Quantitative trends may later help diagnose shrinking margins where units, definitions and instruments agree.
- **Collection storage stayed file-based.** Comparison JSON is opt-in through `--out` and stored outside both runs. Runtime build or invocation failures produce individual error records and a failing command; interrupted entries remain pending. The frozen build client still has shared Docker tags, so simultaneous builders for identically named but different packages can contend. The collection validates the returned identity before trusting the result.
- The replay uses the existing public-development Harbor outputs. It made no model calls and shows no verdict difference across these recorded submissions. The outsider walkthrough, upgrade rehearsal, authoring rehearsal and release licensing remain integration work. No frozen implementation, shared document, or parallel workstream was changed. The load-revision qualification record is the only problem-file change, as requested in scope.

## Integration review (Claude)

**Independently verified:**
- the fast suite (11 tests, the Docker test opt-in);
- the committed comparison recomputed from the saved runs: PASS, only `model` differs, five comparable entries;
- all ten replayed work digests match the source Harbor workspaces, and each result carries its trajectory as evidence with `qualified-instance`;
- the CI rehearsal.

Not repeated: the replay evaluations themselves, and the load-revision qualification. Their records validate and reproduce.

**Material concern, resolved before merge.** Compare correctly refuses verdicts across different verifier runtimes, but that made the documented CI pattern ("store a trusted baseline run") unusable across machines:
- Rebuilding the same tests folder with only file timestamps changed kept the fingerprint, though the image ID changed.
- A no-cache rebuild, as any fresh CI runner does, changed the fingerprint. Every entry would be not comparable, and the gate would fail.

`examples/ci/gate.sh` now accepts the baseline as stored outputs (recommended) and evaluates baseline and candidate in the same job. A stored run still works where runtimes match. The rehearsal covers both patterns; both pass identical work and fail the seeded regression.

**Accepted as designed:**
- absent work is `no-output`, distinct from graded empty work;
- like-for-like blockers: evaluator, entry, problem version, instance, runtime, qualification status, must-match conditions;
- pass to unmeasured is a regression, and fail ↔ unmeasured is a visible change;
- the comparison is written only with `--out`, outside both runs;
- runs are reserved before grading, and failed entries are recorded individually.

**Future improvements (not blocking):**
- **Cross-machine stored baselines.** Run collections against pinned, exported evaluator images instead of rebuilding. This needs a change to the frozen client; propose it in M2.
- **Foundation upgrades re-baseline.** Comparisons also block on `entry_sha256`, so a foundation upgrade makes earlier runs not comparable. The outputs-baseline pattern absorbs this. Document it in the upgrade policy (M1b-3 docs).
- Variability reporting across repeated trials, and quantitative trends with matching units and definitions.
- The GitHub Actions example has not run on a hosted runner. That belongs to the final walkthrough.
