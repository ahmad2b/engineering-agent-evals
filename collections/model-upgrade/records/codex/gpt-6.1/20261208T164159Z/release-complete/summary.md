# Evaluation summary: cantilever-beam-release-complete (release-1)

**Meets every stated gate requirement that this evaluator checks.**

| Kind | Pass | Fail | Not measured |
| --- | --- | --- | --- |
| gate | 9 | 0 | 0 |
| reporting | 4 | 0 | 0 |

## Outside this evaluation

- manufacturability or standard stock sizes
- buckling
- local 3D stress concentrations

## Passed

- deliverables: Nonempty beam.inp and summary.txt
- summary_format: One line with three finite values: positive height, negative tip UY, positive stress
- deck_conforms: Deck models the specified mesh, section, material, support and tip load
- height_grid: Section height within 2–40 mm and on the 0.1 mm grid
- numerical_agreement: Mesh resolves tip displacement within 2% of Timoshenko theory
- deflection_limit: Re-solved tip deflection magnitude <= 1 mm
- stress_limit: Root extreme-fibre bending stress <= 40 MPa from verified section and load
- near_minimal: Verified section height is between the discrete minimum and 5% above it
- height_report: Reported height within 0.001 mm of the deck height
- deflection_report: Reported tip UY within 1% of CalculiX re-solve
- stress_report: Reported root stress within 1% of M*c/I from the verified model
- release_format: release.json follows the stated release format
- release_status: Every input is given, so the design is released with no missing inputs

## Trust

- Qualification: **qualified-instance**. these exact inputs passed 18 controls with every judged requirement shown to fail on a targeted control
- Qualification record: 1 qualified instance(s), 18 controls, recorded 2026-12-08T02:59:06+00:00.
- Problem inputs: the problem's own inputs (collection Beam release: model upgrade). The evaluator does not verify where caller-supplied inputs came from.
- Execution evidence received: 2 file(s), sha256 03f2893af5645a33…; this evaluator judges no process requirement, so the evidence is recorded, not assessed.
- Work evaluated: 9 file(s), sha256 14789e85b229527d…; evaluator 415dcadd0c43734a…; grader f127b6a7acd13c5b…

_Evidence against the stated requirements, from the instruments named, for this work only. Qualification is evidence over tested cases, not proof. This is not engineering certification or permission to release._
