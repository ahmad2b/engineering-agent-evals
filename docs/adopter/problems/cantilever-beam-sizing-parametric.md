# cantilever-beam-sizing-parametric

Parameterised problem type: minimum section height of a cantilever under deflection and stress limits, for caller-supplied instances.

Version **parametric-1** · Family `cantilever-beam-analysis` · Split `development`

Read the [problem instruction](../../../problems/cantilever-beam-sizing-parametric/instruction.md) and [requirement definitions](../../../problems/cantilever-beam-sizing-parametric/tests/requirements.json) for the exact formats and limits.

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

Caller inputs are accepted. A supplied instance must include each required input.

| Input | Unit | Required | Base | Allowed bounds |
| --- | --- | --- | --- | --- |
| `length_mm` | mm | yes | 150.0 | > 0 |
| `section_width_mm` | mm | yes | 12.0 | > 0 |
| `youngs_modulus_mpa` | MPa | yes | 69000.0 | > 0 |
| `poisson_ratio` | 1 | yes | 0.33 | > -1, < 0.5 |
| `tip_load_n` | N | yes | 50.0 | > 0 |
| `max_tip_deflection_mm` | mm | yes | 1.0 | > 0 |
| `max_root_stress_mpa` | MPa | yes | 40.0 | > 0 |

Declared control cases: 78.

Recorded controls: [results.json](../../../problems/cantilever-beam-sizing-parametric/controls/results.json) · 2026-12-08T02:56:23+00:00.

Recorded current cases with expected outcomes: 78.

Gaps in declared failing controls: None recorded.

Gaps in recorded successful failing controls: None recorded.

**Run controls for this checkout to refresh the evidence.**

- 78 cases were run with a different foundation entry

| Exact recorded instance | Inputs | Cases | Coverage |
| --- | --- | --- | --- |
| Caller `03a619c2d92f` | length_mm=180, section_width_mm=12, youngs_modulus_mpa=200000, poisson_ratio=0.3, tip_load_n=50, max_tip_deflection_mm=1, max_root_stress_mpa=100 | 15 | Complete |
| Caller `30c1bb64b2e4` | length_mm=150, section_width_mm=12, youngs_modulus_mpa=69000, poisson_ratio=0.33, tip_load_n=60, max_tip_deflection_mm=1, max_root_stress_mpa=40 | 15 | Complete |
| Problem `3e6daabb0336` | length_mm=150, section_width_mm=12, youngs_modulus_mpa=69000, poisson_ratio=0.33, tip_load_n=50, max_tip_deflection_mm=1, max_root_stress_mpa=40 | 18 | Complete |
| Caller `7f2402fff3f1` | length_mm=150, section_width_mm=12, youngs_modulus_mpa=69000, poisson_ratio=0.33, tip_load_n=40, max_tip_deflection_mm=1, max_root_stress_mpa=40 | 15 | Complete |
| Caller `f7829a16d455` | length_mm=120, section_width_mm=14, youngs_modulus_mpa=69000, poisson_ratio=0.33, tip_load_n=80, max_tip_deflection_mm=0.6, max_root_stress_mpa=60 | 15 | Complete |

Recorded per-input span across complete cases. A different combination inside these bounds has no exact qualification from these cases.

- `length_mm`: 120 to 180 mm
- `section_width_mm`: 12 to 14 mm
- `youngs_modulus_mpa`: 69000 to 200000 MPa
- `poisson_ratio`: 0.3 to 0.33 1
- `tip_load_n`: 40 to 80 N
- `max_tip_deflection_mm`: 0.6 to 1 mm
- `max_root_stress_mpa`: 40 to 100 MPa

Starter entry `beam-sizing-55n` supplies `length_mm=150`, `section_width_mm=12`, `youngs_modulus_mpa=69000`, `poisson_ratio=0.33`, `tip_load_n=55`, `max_tip_deflection_mm=1`, `max_root_stress_mpa=40`.

## Known limits

Qualification covers the listed instances; other inputs within their span are reported as within-qualified-range, not qualified. Instruction text describes the base instance only.

- Outside measurement scope: manufacturability or standard stock sizes
- Outside measurement scope: buckling
- Outside measurement scope: local 3D stress concentrations

## Provenance and licence

- Source: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/calculix/task-01
- Source licence as declared in the package: MIT (EngiWorld Authors); task derived from CalculiX-Examples (MIT)
- Parent: `cantilever-beam-sizing-stress-verified`

## Evaluate a submission

Pass the problem directory and your submitted work folder to the [evaluation quickstart](../README.md). Read the verdicts, measurements and qualification in the result before deciding how to use it.
