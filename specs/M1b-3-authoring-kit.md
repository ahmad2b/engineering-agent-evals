# M1b-3: Authoring kit, problem cards and adopter documentation

**Status:** integrated (`533cdb9`) · **Branch:** `codex/M1b-3` · **Owns:** `templates/`, `scripts/new_problem.py`, `scripts/lint_problem.py`, `scripts/problem_card.py`, `docs/adopter/` · **Reads:** everything else (see [specs/README.md](README.md))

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

## Implementation report

Synced at `51065b8`. M1b-2 integration added the evaluator summary’s gate headline to the standalone result and distinguished an entry with no evaluated run from an unqualified entry. The adopter docs link to both workspace review paths.

The kit uses a pinned, working sheet-mass template, a non-interactive copy command, static lint and generated cards. The three scripts use only Python’s standard library and existing foundation code. See the [adopter guide](../docs/adopter/README.md) and the [upgrade procedure](../docs/adopter/upgrading.md). The frozen paths, existing controls and historical results were untouched.

| # | Result | Observed evidence |
| --- | --- | --- |
| 1 | Met | `new_problem.py` created a private problem outside the checkout. Lint exited 0 before qualification with the expected missing-record warning. `check_controls.py` returned 4/4, no declaration or execution gaps, and one fully covered instance. Post-qualification lint printed OK with no warnings; `evaluate.py describe` reported `qualified-instance`. Creating a path containing spaces worked and a second creation refused to replace it. |
| 2 | Met | All seven starter packages passed static lint. Ten seeded defects failed lint and one stale control fixture produced a warning. The diagnostics are listed below. |
| 3 | Met | `python3 scripts/problem_card.py --starter --output-dir docs/adopter/problems` generated seven cards from the manifest, task and requirements, literal verifier labels and saved controls. Regeneration reproduced all seven byte-for-byte. |
| 4 | Met | Executed each shell block in the adopter guides as written, including the upgrade block with a staged private manifest. Command results are listed below. |
| 5 | Met locally | A versioned, narrower private blank reached full qualification. Template mechanics, runtime and focused engineering review were measured separately. An outsider did not perform this rehearsal. |

### Static checks

| Seeded defect | Diagnostic |
| --- | --- |
| Deleted oracle script | Missing `solution/solve.sh` |
| Dangling prerequisite | `mass_limit` depends on unknown `not_declared` |
| Edited vendored helper | `tests/evalkit.py` differs from this checkout |
| Empty split | Supply `metadata.split` |
| Removed image digest | Pin the Python base with a SHA-256 digest |
| Deleted overweight declaration | Add a targeted failing control for `mass_limit` |
| Deleted both valid declarations | Add an all-pass valid control |
| Removed input filename from the instruction | Name `dimensions.txt` and specify its format |
| Omitted grader path from metadata | `metadata.deliverables` omits `dimensions.txt` |
| Escaping instance module path | Module must name an existing Python file inside `tests/` |
| Edited recorded valid work bytes | Missing or stale case evidence for `valid` (warning, exit 0) |

The starter packages predate the optional `metadata.deliverables` list. Lint found the simple paths in all seven instructions, including the filter’s nested files. Six packages carried records from a different foundation entry (153 cases total); the load-revision record matched this checkout. The evaluator can still report exact qualification from these older records because the frozen rule checks evaluator and instance identities. The cards flag the history and the guide calls for a fresh full control run before relying on that scope after an upgrade. No starter records were replaced.

### Commands and outputs

- [Quickstart](../docs/adopter/README.md) — Python, Docker and Buildx checks succeeded. `evaluate.py run` produced the valid beam result, `check_result.py` returned `ok: 1 file(s)`, and the saved summary reported seven passing gates and exact qualification.
- [Development](../docs/adopter/development.md) — `collection.py check` returned seven exact qualifications and one within-range entry. `examples/ci/rehearse.sh` accepted identical work and blocked the seeded stress regression using both baseline paths.
- [Product](../docs/adopter/product.md) — exported and loaded the evaluator, then ran Bracket Studio outside the checkout. It released SO-1001 and SO-1003, held SO-1002 on a failed gate and SO-1004 on qualification scope, and refused SO-1005 as an invalid request.
- [Authoring](../docs/adopter/authoring.md) — scaffold, lint, full control suite, post-run lint and evaluator description produced the results in criterion 1. Harbor 0.28.0 also ran the modified problem with its oracle in 25 seconds. Its verifier recorded a 27 g measurement and two passing verdicts.
- [Upgrade](../docs/adopter/upgrading.md) — ran check, the outputs-baseline CI gate and report under both a changed foundation entry and a new evaluator version. The previous run was refused as incomparable for `entry_sha256` and, for the evaluator upgrade, also the evaluator and problem identities. Both same-runtime re-baselines passed. The new evaluator blocked a 3 mm candidate at 40.5 g. Checksums of the original run, selected original problem files and protected outputs were unchanged. The foundation identity change was simulated in an isolated copy with a comment-only edit; this exercises identity and replay behavior, not compatibility with a future release.
- `check_result.py --all` validated all 16 public requirement files; all adopter Markdown file links resolved. No model calls were made.

### Rehearsal and design decisions

- **Adoption mechanics.** Creating both external scratch problems took 0.12 seconds. The first unmodified control run took 23.8 seconds including the initial image build. The modified problem’s four controls took 7.5 seconds. These local timings exclude Docker installation.
- **Engineering judgement.** Halving width to 50 mm moved the inclusive limit to 2 mm (27 g). An independent calculation using centimetres and g/cm³ confirmed that 3 mm should fail at 40.5 g. The awkward valid control used leading zeros, whitespace and CRLF on the boundary. The format-only control used two valid-looking lines and left mass unmeasured. The timed focused review and cross-check took 10 seconds. Earlier choice of the example and fixture design were not timed. This adapts an existing evaluator and does not estimate the time to author a new discipline.
- A working copy command is repeatable in CI and lets adopters inspect the exact package before changing it. A wizard would still require the same engineering choices. The lint deliverable check is a cross-check, not proof: filenames computed at runtime or read through external tools require review. Instrument labels in cards come from literal verifier calls; each result identifies the instruments actually used.
- A static qualification check cannot verify the runtime available on another machine. Keep the existing vendored helper pinned until deliberately updating the evaluator. Record observed runtime conditions and establish a fresh baseline after an upgrade. Hosted CI, the clean-machine outsider walkthrough and any future release compatibility remain integration checks.

## Integration review (Claude)

Reviewed `83a7328` independently on a clean checkout of the branch. No controls of the starter problems were rerun.

**Re-verified:**
- **Authoring guide, as written, outside the repository:** scaffold, then lint (warns that there is no record), then `check_controls.py` (4/4, full coverage), then lint OK, then `describe` reports `qualified-instance`. The whole run took 11 s locally.
- **Seeded defects caught by lint:**
  - an edited `evalkit.py`;
  - an unpinned verifier base;
  - an instruction that no longer names `dimensions.txt`.
- **Starter problems:** all seven pass lint. Six warn that their cases ran with an older foundation entry.
- **Quickstart:** the block reproduces a valid result: `check_result` ok, "Meets every stated gate", `qualified-instance`.
- **Qualification semantics under a weakened gate.** Raising the mass limit to 100 g made the overweight control pass. `check_controls` reported the mismatch and `mass_limit` unverified, and the evaluator reported `unqualified`. Correct.
- **Cards:** they state exact instances and per-input spans separately, never claim the span as qualified, and show the older-entry note.

**Fixed at integration (`5d7a18c`):**
- **Lint passed failed controls.** In the weakened-gate case above, lint printed OK (exit 0) and advised rerunning `check_controls.py`. An author using lint as a CI gate would ship an unqualified evaluator, and the advice cannot fix it.
- **The fix:** a record that is current for the evaluator but shows failed controls or missing coverage is now an error, with "fix the evaluator or the controls".
- **Unchanged:** stale, older-entry and missing records remain warnings. The starter problems still pass.

**The six older qualification records** (parametric 78, stress-verified 16, sizing-verified 15, release-complete 18, missing-load 11, antialias 15 cases):
- **Why they differ:** they were recorded at 02:48–03:00 UTC, just before `cc7adc8` changed `shared/evaluate.py`. Load-revision was recorded after it.
- **What changed for these suites:**
  - caller instances must state every input (all 60 parametric caller cases already do);
  - execution evidence is staged, but none of the six suites has `_evidence` and no grader reads `EVALUATION_EVIDENCE`;
  - the client's container isolation was tightened (no network, dropped capabilities, a process limit), and the graders need none of these.
- **Conclusion:** no input that reaches these graders changed. The records remain sound evidence for the current entry, and qualification statuses reported today are not wrong.
- **Decision:** refreshing is **not** needed for correctness or for integration. It **is** needed before external adoption:
  - our own upgrade guide tells adopters to rerun full controls after a foundation change;
  - the public cards would otherwise carry an unexplained "different foundation entry" note.

  Run it once, serially, after the last change to the frozen entry and client before release, as part of the final walkthrough. Then regenerate the cards.

**Accepted as designed:**
- a working copy command rather than a wizard;
- a lint deliverable check that is a cross-check, with the optional `metadata.deliverables`;
- cards built only from files;
- the upgrade procedure built on re-evaluating protected outputs.

**Future improvements (not blocking):**
- A parameterised template. Authors of instance types are currently pointed at the beam example.
- A generated short explanation in cards for the older-entry note, or none once records are refreshed.
- A lint check that each targeted failing control fails for the intended requirement only. `check_controls` already enforces the expected verdicts.
- The rehearsal adapted an existing evaluator. A9's time to author a new discipline is still unmeasured, and an outsider rehearsal belongs in the final walkthrough.
