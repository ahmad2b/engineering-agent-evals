# cantilever-beam-load-revision

Revision propagation: a released 50 N sizing package must be revised for a 60 N tip load across model, summary and handoff record.

Version **revision-1** · Family `cantilever-beam-analysis` · Split `development`

Read the [problem instruction](../../../problems/cantilever-beam-load-revision/instruction.md) and [requirement definitions](../../../problems/cantilever-beam-load-revision/tests/requirements.json) for the exact formats and limits.

## Requirements

### Gate

- `deliverables` — Nonempty beam.inp, summary.txt and handoff.json
- `deck_conforms` — Deck models the specified mesh, section, material, support and a single downward tip load
- `model_load_revised` — Deck tip load is the revision-B load of 60 N
- `height_grid` — Section height within 2–40 mm and on the 0.1 mm grid
- `numerical_agreement` — Mesh resolves tip displacement within 2% of Timoshenko theory at the deck's own load
- `deflection_limit` — Re-solved tip deflection at 60 N <= 1 mm
- `stress_limit` — Root bending stress at 60 N <= 40 MPa
- `near_minimal` — Section height between the revised discrete minimum and 5% above it
- `handoff_revision` — handoff.json states revision B and 60 N; part and width unchanged
- `handoff_design` — handoff.json height matches the deck within 0.001 mm; tip UY and stress within 1% of the revised verified values

### Reporting

- `summary_format` — One line with three finite values: positive height, negative tip UY, positive stress
- `handoff_format` — handoff.json follows the stated package format
- `height_report` — summary.txt height within 0.001 mm of the deck height
- `deflection_report` — summary.txt tip UY within 1% of the re-solve at 60 N
- `stress_report` — summary.txt stress within 1% of M*c/I at 60 N
- `history_preserved` — Earlier history entries unchanged and exactly one revision-B entry for the deck design

## Instruments and references

Labels read from literal measurement and reference calls in the verifier source. An individual result identifies the instruments and references it used.

- CalculiX re-solve at the deck's own load
- CalculiX re-solve scaled linearly to the revised load
- M*c/I at the revised load from verified section
- handoff.json
- summary.txt
- verified beam.inp
- verified deck height vs revised minimum

Reference kinds: `analytical`, `tool-reproduction`

## Inputs and qualification

Uses the problem's fixed inputs. The evaluator accepts no caller input fields.

Declared control cases: 19.

Recorded controls: [results.json](../../../problems/cantilever-beam-load-revision/controls/results.json) · 2026-12-08T03:16:55+00:00.

Recorded current cases with expected outcomes: 19.

Gaps in declared failing controls: None recorded.

Gaps in recorded successful failing controls: None recorded.

| Exact recorded instance | Inputs | Cases | Coverage |
| --- | --- | --- | --- |
| Problem `9542da386dae` | Fixed problem inputs | 19 | Complete |

## Known limits

One turn; propagation is observable because stale files are present. Files outside the package are not judged.

- Outside measurement scope: files outside the package
- Outside measurement scope: manufacturability or standard stock sizes
- Outside measurement scope: buckling

## Provenance and licence

- Source: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/calculix/task-01
- Source licence as declared in the package: MIT (EngiWorld Authors); task derived from CalculiX-Examples (MIT)
- Parent: `cantilever-beam-sizing-stress-verified`

## Evaluate a submission

Pass the problem directory and your submitted work folder to the [evaluation quickstart](../README.md). Read the verdicts, measurements and qualification in the result before deciding how to use it.
