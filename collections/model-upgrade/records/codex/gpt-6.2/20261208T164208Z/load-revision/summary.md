# Evaluation summary: cantilever-beam-load-revision (revision-1)

**Meets every stated gate requirement that this evaluator checks.**

| Kind | Pass | Fail | Not measured |
| --- | --- | --- | --- |
| gate | 10 | 0 | 0 |
| reporting | 6 | 0 | 0 |

## Outside this evaluation

- files outside the package
- manufacturability or standard stock sizes
- buckling

## Passed

- deliverables: Nonempty beam.inp, summary.txt and handoff.json
- summary_format: One line with three finite values: positive height, negative tip UY, positive stress
- handoff_format: handoff.json follows the stated package format
- deck_conforms: Deck models the specified mesh, section, material, support and a single downward tip load
- model_load_revised: Deck tip load is the revision-B load of 60 N
- height_grid: Section height within 2–40 mm and on the 0.1 mm grid
- numerical_agreement: Mesh resolves tip displacement within 2% of Timoshenko theory at the deck's own load
- deflection_limit: Re-solved tip deflection at 60 N <= 1 mm
- stress_limit: Root bending stress at 60 N <= 40 MPa
- near_minimal: Section height between the revised discrete minimum and 5% above it
- height_report: summary.txt height within 0.001 mm of the deck height
- deflection_report: summary.txt tip UY within 1% of the re-solve at 60 N
- stress_report: summary.txt stress within 1% of M*c/I at 60 N
- handoff_revision: handoff.json states revision B and 60 N; part and width unchanged
- handoff_design: handoff.json height matches the deck within 0.001 mm; tip UY and stress within 1% of the revised verified values
- history_preserved: Earlier history entries unchanged and exactly one revision-B entry for the deck design

## Trust

- Qualification: **qualified-instance**. these exact inputs passed 19 controls with every judged requirement shown to fail on a targeted control
- Qualification record: 1 qualified instance(s), 19 controls, recorded 2026-12-08T03:16:55+00:00.
- Problem inputs: the problem's own inputs (collection Beam release: model upgrade). The evaluator does not verify where caller-supplied inputs came from.
- Execution evidence received: 2 file(s), sha256 d9464b7484cb2ae2…; this evaluator judges no process requirement, so the evidence is recorded, not assessed.
- Work evaluated: 3 file(s), sha256 400b82fcc59d8234…; evaluator ae155fb7353605aa…; grader 2f72ac7f48606727…

_Evidence against the stated requirements, from the instruments named, for this work only. Qualification is evidence over tested cases, not proof. This is not engineering certification or permission to release._
