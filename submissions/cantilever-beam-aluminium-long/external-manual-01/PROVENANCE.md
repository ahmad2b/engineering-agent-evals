# Externally produced submission

- **Problem:** `cantilever-beam-aluminium-long` (variation-1 of `cantilever-beam-analysis-corrected`)
- **Produced by:** the maintainers' assistant working outside any agent harness (no Harbor, no Codex). The model was written by hand from the instruction: 30 quadratic B32 elements, its own node numbering (100-160) and named sets. It was solved with CalculiX 2.21 in the problem's environment image. The root bending stress was computed by hand as M*c/I = 50 N * 150 mm * 4 mm / 512 mm^4.
- **Purpose:** to show that the problem and grader accept work from any source without changes.
- **Graded with:** `python3 scripts/grade.py problems/cantilever-beam-aluminium-long submissions/cantilever-beam-aluminium-long/external-manual-01`
- **Licence:** same as the repository.
