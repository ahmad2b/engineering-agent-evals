# cantilever-beam-sizing-stress-verified

Generated sizing problem (task-type variation: analysis -> design): minimum section height of a cantilever under deflection and stress limits (stress-governed).

Version **verified-2** · Family `cantilever-beam-analysis` · Split `development`

Read the [problem instruction](../../../problems/cantilever-beam-sizing-stress-verified/instruction.md) and [requirement definitions](../../../problems/cantilever-beam-sizing-stress-verified/tests/requirements.json) for the exact formats and limits.

## Requirements

### Gate

- `deliverables` — Nonempty beam.inp and summary.txt
- `deck_conforms` — Deck models the specified mesh, section, material, support and tip load
- `height_grid` — Section height within 2–40 mm and on the 0.1 mm grid
- `numerical_agreement` — Mesh resolves tip displacement within 2% of Timoshenko theory
- `deflection_limit` — Re-solved tip deflection magnitude <= 1 mm
- `stress_limit` — Root extreme-fibre bending stress <= 40 MPa from verified section and load
- `near_minimal` — Verified section height is between the discrete minimum and 5% above it

### Reporting

- `summary_format` — One line with three finite values: positive height, negative tip UY, positive stress
- `height_report` — Reported height within 0.001 mm of the deck height
- `deflection_report` — Reported tip UY within 1% of CalculiX re-solve
- `stress_report` — Reported root stress within 1% of M*c/I from the verified model

## Instruments and references

Labels read from literal measurement and reference calls in the verifier source. An individual result identifies the instruments and references it used.

- CalculiX re-solve
- M*c/I from verified model inputs
- summary.txt
- verified beam.inp
- verified deck height vs minimum

Reference kinds: `analytical`, `tool-reproduction`

## Inputs and qualification

Uses the problem's fixed inputs. The evaluator accepts no caller input fields.

Declared control cases: 16.

Recorded controls: [results.json](../../../problems/cantilever-beam-sizing-stress-verified/controls/results.json) · 2026-12-08T02:58:12+00:00.

Recorded current cases with expected outcomes: 16.

Gaps in declared failing controls: None recorded.

Gaps in recorded successful failing controls: None recorded.

**Run controls for this checkout to refresh the evidence.**

- 16 cases were run with a different foundation entry

| Exact recorded instance | Inputs | Cases | Coverage |
| --- | --- | --- | --- |
| Problem `3e6daabb0336` | Fixed problem inputs | 16 | Complete |

## Known limits

Closed-form Timoshenko deflection and M*c/I stress; a design within the stated tolerance of h* is accepted (many valid decks).

- Outside measurement scope: manufacturability or standard stock sizes
- Outside measurement scope: buckling
- Outside measurement scope: local 3D stress concentrations

## Provenance and licence

- Source: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/calculix/task-01
- Source licence as declared in the package: MIT (EngiWorld Authors); task derived from CalculiX-Examples (MIT)
- Parent: `cantilever-beam-sizing-stress`

## Evaluate a submission

Pass the problem directory and your submitted work folder to the [evaluation quickstart](../README.md). Read the verdicts, measurements and qualification in the result before deciding how to use it.
