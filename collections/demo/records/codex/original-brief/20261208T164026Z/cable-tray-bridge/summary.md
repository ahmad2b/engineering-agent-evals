# Evaluation summary: cable-tray-bridge-corrected (corrected-1)

**Does not meet the stated requirements: at least one gate failed.**

| Kind | Pass | Fail | Not measured |
| --- | --- | --- | --- |
| gate | 10 | 1 | 0 |
| reporting | 0 | 1 | 0 |
| objective (recorded, not judged) | 1 measured | | 0 |

## Failed

- **summary_file** (reporting): design_summary.json with case_id, token and design text (stated in correction 1). Evidence: design_summary:token_mismatch
- **physical_deflection** (gate): 3D linear-elastic FE mid-span deflection <= 0.03 mm, decided only when two mesh levels agree. Evidence: both mesh levels on the same side of the limit (change 1.2%)

## Outside this evaluation

- strength, buckling and local stresses (FE reports stiffness only)
- accuracy of any metrics the agent reports in design_summary.json

## Passed

- solid: One watertight, winding-consistent, edge-connected positive-volume solid
- envelope: Inside x=[0,130], y=[0,38], z=[0,45] mm with the underside at z=0
- min_spans: Bounding spans at least [124,32,36] mm
- volume_range: Volume between 52000 and 98000 mm^3
- support_contact: Each support zone x=[0,5] and [125,130] has >= 170 mm^2 of z=0 contact
- load_patches: Each top load patch has >= 20 mm^2 of bearing area at z>=40
- connected_sections: Every sampled Y-Z section is one connected load path
- min_I: Minimum sampled I_y >= 75000 mm^4
- proxy_deflection: Euler-Bernoulli centre deflection P*L^3/(48*E*I_min) <= 0.03 mm
- proxy_stress: Calculated bending stress <= 12 MPa
- physical_stiffness_per_volume: Maximise FE mid-span stiffness divided by volume

## Trust

- Qualification: **qualified-instance**. these exact inputs passed 14 controls with every judged requirement shown to fail on a targeted control
- Qualification record: 1 qualified instance(s), 14 controls, recorded 2026-12-08T16:29:40+00:00.
- Problem inputs: the problem's own inputs (collection Bridge design: two briefs). The evaluator does not verify where caller-supplied inputs came from.
- Execution evidence received: 2 file(s), sha256 83efe4e71fe130f2…; this evaluator judges no process requirement, so the evidence is recorded, not assessed.
- Work evaluated: 6 file(s), sha256 79b3d299aefc8b38…; evaluator fe54aa21accac760…; grader a30cda5cef33eeea…

_Evidence against the stated requirements, from the instruments named, for this work only. Qualification is evidence over tested cases, not proof. This is not engineering certification or permission to release._
