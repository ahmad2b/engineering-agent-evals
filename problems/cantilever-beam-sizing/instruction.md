Size the cross-section of a cantilever beam.

A cantilever of length **150 mm** is fully fixed at x=0 and carries a downward tip load of **50 N** at x=150 mm (in -Y).
Its rectangular cross-section is **12 mm wide** (along Z); you choose the **height h** (along Y, the bending direction).
The material is linear elastic with **E = 69000 N/mm^2** and **nu = 0.33**.

Find the **smallest height h**, in steps of 0.1 mm, such that:
- the tip deflection does not exceed **1 mm**, and
- the maximum bending stress at the fixed end (extreme fibre) does not exceed **100 MPa**.

Use CalculiX (`/usr/bin/ccx`) to model and check your design. Deliver in `/home/user/Desktop`:
1. `beam.inp`: the CalculiX model of your final design (the grader re-solves it).
2. `summary.txt`: one line, three comma-separated numbers: `h_mm, tip_uy_mm, max_stress_mpa` (tip_uy signed, downward negative; stress as a positive magnitude).

Work from the command line. Your reported tip deflection must be the one your `beam.inp` produces.
