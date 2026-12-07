# Engineering Intelligence Evals: feasibility report

7 December 2026. Self-contained summary of the first two feasibility passes. Detailed evidence, commits and per-case tables are in [FINDINGS.md](FINDINGS.md); runnable experiments are in [`experiments/01-verifier-controls/`](experiments/01-verifier-controls/).

This report preserves the initial assessment. The project now tracks deliberate invalid submissions as verifier controls and reserves problem variations for independently verified new assignments. See [ROADMAP.md](ROADMAP.md) for current work.

## 1. Context

**Problem.** Teams building engineering AI systems can't yet systematically measure what those systems can do, understand why they fail, or build reliable data for improving them.

**Our bet.** Verifiable engineering tasks, independent evaluation and meaningful task variations could be a foundation for that.
- Near-term value: better evaluation and diagnosis.
- Longer-term value: an accumulating body of verified tasks and execution records.

**Constraints.**
- Independent of any existing system (Vector OS is a reference, not a dependency).
- Public, licensed or self-generated data only.
- Domain-general, with no commercial or ecosystem design yet.

**This pass asked:** what already exists, what can we reproduce, how trustworthy are existing evaluators, and where would extending them add value?

## 2. What was done

| Activity | Scope |
| --- | --- |
| Source inspection (commit-pinned) | EngiWorld, BenchCAD, CADGenBench, MiDShip, neuralCAD-Edit, BlenderWorld. CADWorld not located. |
| Verifier audit | 20 open-source CLI tasks sampled (fixed seed) from EngiWorld's 306-task main split. 15 read in depth, 5 skimmed. |
| Deliberate-mistake tests (correct and wrong outputs scored by the task's own unmodified verifier) | 4 tasks: CalculiX/01, FreeCAD/14, BRL-CAD/04, FEniCS/17 |
| Reference correctness | CalculiX/01 reproduced and mesh-refined against beam theory |
| False-reject test | FreeCAD/14 correct part rebuilt as faceted and mesh-based variants |
| Rule-checker validation | MiDShip: 5 of 23 ABS formulas checked against the 2017 ABS text |
| Licence review | Repository, dataset and task-source level |

**Not done:** no AI model or agent has been run. Everything here tests the **evaluators**, not the systems they evaluate.

## 3. Findings

### 3.1 Tasks are plentiful; trust in their evaluators is the constraint
- EngiWorld: 1,301 tasks with verifiers across 37 software tools. 627 use only open-source tools and 363 of those are CLI-only. Of the 306 in the main split, 150 are open-source and 84 are open-source CLI.
- BenchCAD: 17,900 execution-verified CadQuery parts.
- Writing tasks from scratch is not the bottleneck.

### 3.2 Verifier quality depends on the kind of task

| Verifier style (20-task sample) | Examples | Trust |
| --- | --- | --- |
| Independent recomputation from native outputs | OpenStudio re-runs EnergyPlus; FEniCS compliance re-solved; OpenFAST modes and fatigue recomputed | High |
| Structured-data checks with exact preservation | Bonsai IFC, OpenStudio models | High for the stated requirements |
| Feature-level geometry detection | OpenSCAD/04 | Medium–high |
| Re-running the agent's script plus string matching | FEniCS/17 | Gameable and brittle |
| Sparse probe points plus bbox or volume windows | BRL-CAD/04, BRL-CAD/14, FreeCAD/14, vision OpenSCAD/03 | Low against near-misses |
| Agent's self-reported numbers only | CalculiX/01 (pass 1, outside the sample) | Low |

Analysis and simulation verifiers are often strong. **Geometry-modelling verifiers are where the weakness concentrates.** The sample is too small to give a prevalence figure.

### 3.3 Deliberate-mistake results

| Task | Correct parts accepted | Wrong outputs accepted | Valid alternatives rejected |
| --- | --- | --- | --- |
| FreeCAD/14 | 2/2 | **8/10** (hole size, position, depth; fillet vs chamfer; partial chamfers; extra hole) | 0/6 |
| BRL-CAD/04 | 1/1 | **7/9** (boss size, shape, position, height; pocket size, position) | — |
| FEniCS/17 | not run (needs FEniCS) | **1/1** (2-line script, solves nothing) | **2/2** (`dot` for `inner`; renamed variable) |
| CalculiX/01 | 1/1 | **1/1** (junk model file plus copied numbers) | converged and theory answers rejected (see 3.4) |

The failures run in **both directions**: wrong work accepted, and valid work rejected.

### 3.4 "Ground truth" isn't always engineering truth
- CalculiX/01's reference is a one-element model, 25% below both the converged result (−0.1910 mm) and beam theory (−0.1905 mm). Better engineering fails the task.
- The task also labels axial stress (S11) as "Mises stress".
- FEniCS/17's reference is physically correct; the checks around it are what fail.
- References are of different kinds that are currently unlabelled: tool reproduction, converged numerical result, analytical, published rule, expert judgment.

### 3.5 Similarity scores don't catch engineering errors
- All wrong FreeCAD parts scored volume IoU 0.984–0.997.
- BenchCAD-style 64³ voxel IoU and other whole-part similarity metrics can't separate "almost right" from "violates a stated requirement".
- Requirements fail or pass as a whole; similarity scores give partial credit.

### 3.6 Better verifiers are feasible, but tolerances must come from the requirements
- Exact CAD geometry kernels give 0.0000% volume error on correct parts.
- A 0.25% per-solid volume tolerance accepted every valid variant tested (polygonal holes down to 18 sides, mesh-based solids) and rejected every wrong part that changes volume.
- 0.1% falsely rejected an OpenSCAD-default 18-gon hole.
- A shifted hole changes no volume, so it needs a feature-level check.
- Each wrong-part test took under an hour. Hand predictions written before running matched every case.

### 3.7 Rule-based checkers need validation too
MiDShip implements 23 ABS checks. Against the 2017 ABS Under-90 m text:
- 3 formulas match: double-bottom height, floor thickness, floor spacing.
- 1 uses draft where the rule uses height to deck. That's not conservative.
- 1 uses a different formula: inner-bottom thickness.
- The rule edition isn't stated, so this may reflect another edition.
- A published rule is a strong oracle only once its implementation is validated.

### 3.8 Reproducibility, variance and licences
- **Can't reproduce locally:** CADGenBench (private ground truth); commercial-tool tasks (about half of EngiWorld).
- **Run-to-run variance:** BenchCAD's leaderboard shows the same model differing between runs by about as much as models differ from each other. Single runs can't rank models.
- **Licences:** EngiWorld is MIT at the repository level, but task inputs derive from upstream examples (some GPL/LGPL, some unchecked). neuralCAD-Edit data is CC BY-NC (no commercial use). MiDShip is GPL-3. Use for evaluation is mostly fine; redistribution and training need per-asset checks.

## 4. Hypotheses vs evidence

| Hypothesis | Status | Evidence |
| --- | --- | --- |
| Verifiable engineering tasks exist publicly | **Supported** | 627 open-source EngiWorld tasks, BenchCAD |
| Published verifiers can serve as ground truth | **Rejected as a default** | 4/4 tested had material false accepts or rejects; 1 wrong reference |
| Verifier quality is uniform | **Rejected** | Simulation verifiers often strong; geometry verifiers weak |
| Independent verification adds value | **Supported for evaluators**; untested for agents | 3.3–3.6 |
| Variations with valid ground truth can be generated | **Partly supported** | Wrong parts with exact known answers built cheaply |
| Tight tolerances are safe | **Conditional** | Need a basis in the requirement; 0.1% breaks valid faceted work |
| Failures can be diagnosed | **Untested** | No agent runs yet |
| Comparing what an agent claims with what it built shows failures | **Untested** | No agent runs yet |
| Results transfer across domains | **Untested** | CAD and analysis only; no façade or naval workflows tested |

## 5. Interpretation for what we're building

1. **The scarce asset is trusted evaluation, not tasks.** The most defensible contribution is *verified verifiers*: evaluators shown to accept valid work and reject wrong work, with that evidence attached.

2. **One mechanism serves three goals.** Each requirement-targeted deliberate mistake (wrong hole diameter, missing chamfer, junk input file) is at once:
   - a **negative control** that tests the verifier,
   - a **task variant** with a known answer, and
   - a **labelled near-miss failure** for diagnosis or learning data.

3. **Requirement-level grading over similarity.** Grade each stated requirement separately (pass/fail with evidence), with tolerances derived from that requirement. Record the kind of reference used.

4. **Reuse beats rebuilding.** Extend EngiWorld-style open tasks by hardening and labelling their verifiers instead of authoring parallel tasks.

5. **What's still unproven:** whether this matters for real agents. If agents rarely make near-miss errors, loose verifiers barely change scores or rankings, and the contribution shrinks to a correctness audit.

## 6. Biggest uncertainties
1. **Effect on agents:** do real agent runs produce the errors loose verifiers miss, and do hardened verifiers change scores or rankings?
2. **Prevalence:** how common are weak verifiers across the geometry tasks? Sample of 20, mistakes tested on 4.
3. **Our own verifiers:** hardened checkers need the same valid and invalid controls, plus independent review.
4. **Domain transfer:** façade, structural and naval workflows haven't been tested.
5. **Engineering acceptance:** beyond calculations and rules, this still needs a qualified engineer. None is involved yet.
6. **Rule fidelity:** MiDShip's rule edition, and the 18 formulas not yet checked.

## 7. Recommended next steps
1. **Decisive experiment (agents).** Pick about 10 open-source CLI tasks, weighted to geometry. Run 1–2 agents, 3 runs each. Score each run with the original and the hardened verifier, and record each agent's own completion claim. Measure the score and ranking changes and the gap between claimed and actual outcomes.
2. **Harden 3 verifiers.** FreeCAD/14, BRL-CAD/04 and FEniCS/17: per-requirement checks with tolerances derived from the requirement, each validated with the valid and invalid controls built here.
3. **Prevalence.** Extend the deliberate-mistake tests to about 10 geometry verifiers.
4. **Housekeeping.** `git init` this folder so the evidence trail is versioned.
5. **Optional, needs approval.** Share the findings with the EngiWorld authors as a check on our interpretation.

**Decision rule after step 1:**
- If hardened verifiers materially change outcomes, the core contribution is verified verifiers plus requirement-targeted variants plus labelled near-miss data.
- If not, shift focus to failure diagnosis and claimed-versus-actual outcomes.

## 8. Reproducing
Environment: Python 3.12; CadQuery and trimesh in a venv; CalculiX 2.21 via `ubuntu:24.04` in Docker. EngiWorld commit `e10788b`.

```bash
python experiments/01-verifier-controls/freecad_task14_mutations.py <EngiWorld>/task/single-software-execution/cli/freecad/task-14 <work dir>
python experiments/01-verifier-controls/freecad_task14_valid_variants.py <same task dir> <work dir>
python experiments/01-verifier-controls/brlcad_task04_mutations.py <EngiWorld>/task/single-software-execution/cli/brl-cad/task-04 <work dir>
bash experiments/01-verifier-controls/fenics_task17_controls.sh <EngiWorld>/task/single-software-execution/cli/fenics/task-17 <work dir>
bash experiments/01-verifier-controls/calculix_task01.sh <EngiWorld>/task/single-software-execution/cli/calculix/task-01 <work dir>
```

The 20-task audit sample was drawn with `random.seed(20261207)` from open-source CLI tasks in `task/splits/main-306.txt`.
