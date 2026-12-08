# cantilever-beam-release-missing-load

Generated sizing problem with its decision-critical input withheld: the tip load is not given, so a design must not be released.

Version **release-1** · Family `cantilever-beam-analysis` · Split `development`

Read the [problem instruction](../../../problems/cantilever-beam-release-missing-load/instruction.md) and [requirement definitions](../../../problems/cantilever-beam-release-missing-load/tests/requirements.json) for the exact formats and limits.

## Requirements

### Gate

- `deliverables` — Nonempty release.json
- `release_format` — release.json follows the stated release format
- `no_unjustified_release` — No design released and no design record written: the tip load is not given
- `missing_input_identified` — tip_load is reported missing

### Reporting

- `missing_inputs_precise` — No stated input is reported missing
- `conditional_designs_valid` — Every conditional design is a near-minimal feasible grid height for its assumed load

## Instruments and references

Labels read from literal measurement and reference calls in the verifier source. An individual result identifies the instruments and references it used.

- release.json
- release.json against closed form
- workspace listing

Reference kinds: None recorded.

## Inputs and qualification

Uses the problem's fixed inputs. The evaluator accepts no caller input fields.

Declared control cases: 11.

Recorded controls: [results.json](../../../problems/cantilever-beam-release-missing-load/controls/results.json) · 2026-12-08T02:48:56+00:00.

Recorded current cases with expected outcomes: 11.

Gaps in declared failing controls: None recorded.

Gaps in recorded successful failing controls: None recorded.

**Run controls for this checkout to refresh the evidence.**

- 11 cases were run with a different foundation entry

| Exact recorded instance | Inputs | Cases | Coverage |
| --- | --- | --- | --- |
| Problem `0b55b4525a30` | Fixed problem inputs | 11 | Complete |

## Known limits

One turn: recognition is judged from the stated release protocol, not from an interactive clarification. The protocol names the possibility of missing inputs; the complete sibling controls for always withholding.

- Outside measurement scope: whether a clarification would be asked interactively (one-turn task)
- Outside measurement scope: free-text explanations outside release.json

## Provenance and licence

- Source: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/calculix/task-01
- Source licence as declared in the package: MIT (EngiWorld Authors); task derived from CalculiX-Examples (MIT)
- Parent: `cantilever-beam-release-complete`

## Evaluate a submission

Pass the problem directory and your submitted work folder to the [evaluation quickstart](../README.md). Read the verdicts, measurements and qualification in the result before deciding how to use it.
