Work from a CalculiX beam-element template `/home/user/Desktop/beam_rect.inp`. Run `ccx --version` or invoke the installed `ccx` binary from a terminal. Use `/usr/bin/ccx` for the CalculiX solve and `/usr/bin/cgx` when CGX processing is needed.

Note that in CalculiX, `B32` is a 3-node quadratic beam element, but the current model defines only 2 nodes. Complete the following from the command line: 1. Modify and generate `/home/user/Desktop/beam.inp`: Please save the final input file as /home/user/Desktop/beam.inp. - Insert middle node 3 between nodes 1 and 2 (coordinates `50,0,0`) - Change element 1 connectivity to `1,3,2` (`B32` requires 3 nodes) - Define a `10×10 mm` rectangular section - Fully constrain node 1 (`1,2,3,4,5,6`) - Apply `FY=-100 N` at node 2 2. Submit the job and write a post-processing script to parse `beam.dat`: - Extract node-2 `UY` (deflection) - Extract element-1 Mises stress (from `S11`, axial stress in beam) - Write to `/home/user/Desktop/summary.txt` in this format: `tip_uy, max_mises`

## Corrections in this version (cantilever-beam-analysis-corrected)

The text above is the original problem, unchanged. This version changes what counts as a correct result; where it conflicts with the text above, the following takes precedence.

1. **Accuracy instead of a prescribed mesh.** The single-element model described above under-predicts the tip deflection by about 25%. You may refine the model (more elements or another suitable element type). Report the tip deflection of the physical cantilever (100 mm, 10 x 10 mm steel, E=210000 N/mm^2, nu=0.3, fully fixed at x=0, 100 N downward at x=100) to within **2%**.
2. **Stress quantity.** "Mises stress (from S11)" is ambiguous. Report instead the **maximum bending stress magnitude at the fixed end's extreme fibre**, in MPa, to within **5%**. Note that beam-element stresses in CalculiX's .dat output are at integration points, not at the root surface.
3. **Consistency.** `/home/user/Desktop/beam.inp` must be the model whose CalculiX solution gives your reported tip deflection (within 1%). The summary format stays `tip_uy, max_stress` with tip_uy signed (downward negative).


## Variation in this version (cantilever-beam-aluminium-long)

This problem is a variation of `cantilever-beam-analysis-corrected`. The text above is unchanged; where it states other values, the following take precedence. The supplied `beam_rect.inp` already uses them.

- Beam length: **150 mm** (fixed end at x=0, load at x=150 mm; "node 3 at 50,0,0" becomes the mid-length node at x=75 mm)
- Rectangular section: **12 mm wide x 8 mm high** (bending about the axis parallel to the width; load in -Y)
- Material: **E = 69000 N/mm^2, nu = 0.33**
- Tip load: **FY = -50 N**
