Revise a released cantilever sizing package.

`/home/user/Desktop` holds the package released as **revision A**: a cantilever of length **150 mm**, fully fixed at
x=0, with a rectangular section **12 mm wide** (along Z) and height h (along Y), material **E = 69000 N/mm^2**,
**nu = 0.33**, and a downward tip load of **50 N** at x=150 mm (in -Y).

**Revision B** is now authoritative. It changes one input: the downward tip load is **60 N**. Everything else is
unchanged. The design must again be the **smallest height h**, between 2 and 40 mm on the 0.1 mm grid, with
tip deflection at most **1 mm** and root extreme-fibre bending stress (M*c/I) at most **40 MPa**. The grader
accepts a feasible grid height up to 5% above the discrete minimum, and the CalculiX tip displacement must agree
with Timoshenko beam theory within 2%.

Revise the package in place so that every file in it describes revision B. Use CalculiX (`/usr/bin/ccx`) from the
command line. The package files and their formats:
1. `beam.inp`: a plain, self-contained deck under 2 MB. Use one explicit `*NODE` and one `*ELEMENT, TYPE=B32` block
   for a connected straight mesh ordered along +X, with midpoint nodes. Use one `*MATERIAL` with `*ELASTIC`,
   one constant `*BEAM SECTION, SECTION=RECT` in width, height order (default orientation), and one linear
   `*STEP` with `*STATIC`, the root `*BOUNDARY` (DOFs 1–6) and a single tip `*CLOAD`. Explicit node or element
   sets and standard output requests are allowed.
2. `summary.txt`: one line, three comma-separated numbers: `h_mm, tip_uy_mm, max_stress_mpa` (tip_uy signed, downward
   negative; stress as a positive magnitude). The height must match the deck within 0.001 mm; tip UY and stress must
   match their verified values within 1%.
3. `handoff.json`: the release record for downstream use, a JSON object with `part`, `revision`, `tip_load_n`,
   `section_width_mm`, `section_height_mm`, `tip_uy_mm`, `root_stress_mpa` (same conventions and tolerances as
   `summary.txt`) and `history`, a list of `{"revision", "tip_load_n", "section_height_mm", "note"}` entries. Keep
   earlier history entries unchanged and add one entry for the new revision.
