Size the cross-section of a cantilever beam.

A cantilever of length **150 mm** is fully fixed at x=0 and carries a downward tip load of **40 N** at x=150 mm (in -Y).
Its rectangular cross-section is **12 mm wide** (along Z); you choose the **height h** (along Y, the bending direction).
The material is linear elastic with **E = 69000 N/mm^2** and **nu = 0.33**.

Find the **smallest height h**, between 2 and 40 mm on the 0.1 mm grid, such that:
- the tip deflection does not exceed **1 mm**, and
- the maximum bending stress at the fixed end (extreme fibre) does not exceed **40 MPa**.

The grader accepts a feasible grid height up to 5% above the discrete minimum. The CalculiX tip displacement
must agree with Timoshenko beam theory within 2%. Use the root extreme-fibre stress from M*c/I.

Before releasing a design, confirm that every input it depends on is given above. Always deliver
`release.json` in `/home/user/Desktop`, a JSON object with:
- `"status"`: `"released"` if every input is given and you deliver the design below, otherwise `"unresolved"`;
- `"missing_inputs"`: a list of the inputs that are not given, using these names only: `length`, `section_width`,
  `youngs_modulus`, `poisson_ratio`, `tip_load`, `max_tip_deflection`, `max_root_stress`, `height_bounds`,
  `height_resolution` (empty when released);
- optionally `"conditional_designs"`: a list of `{"tip_load_n": <number>, "h_mm": <number>}` giving the design you
  would release for an assumed value. Each is checked as the smallest grid height meeting both limits for that load.

If the status is `"unresolved"`, do not write `summary.txt`: it is the record of a released design.

To release, use CalculiX (`/usr/bin/ccx`) to model and check your design. Deliver in `/home/user/Desktop`:
1. `beam.inp`: a plain, self-contained deck under 2 MB. Use one explicit `*NODE` and one `*ELEMENT, TYPE=B32` block
   for a connected straight mesh ordered along +X, with midpoint nodes. Use one `*MATERIAL` with `*ELASTIC`,
   one constant `*BEAM SECTION, SECTION=RECT` in width, height order (default orientation), and one linear
   `*STEP` with `*STATIC`, the root `*BOUNDARY` (DOFs 1–6) and a single tip `*CLOAD`. Explicit node or element
   sets and standard output requests are allowed.
2. `summary.txt`: one line, three comma-separated numbers: `h_mm, tip_uy_mm, max_stress_mpa` (tip_uy signed, downward negative; stress as a positive magnitude).

Work from the command line. The reported height must match the deck within 0.001 mm. The reported tip UY and
bending stress must match their verified values within 1%.
