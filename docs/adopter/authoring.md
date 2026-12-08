# Author and qualify an engineering problem

The template is a runnable aluminium sheet mass-budget problem. Authoring a real evaluator requires choosing engineering requirements, independent instruments and appropriate controls. Start by running the unmodified template so that you can separate installation and setup failures from engineering changes.

```sh
kit=$(mktemp -d)
private="$kit/sheet-mass-budget"
python3 scripts/new_problem.py "$private"
python3 scripts/lint_problem.py "$private"
python3 scripts/check_controls.py "$private"
python3 scripts/lint_problem.py "$private"
python3 scripts/evaluate.py describe "$private"
```

The first lint warns that no qualification record exists. The full control run should report four current cases, empty coverage gaps and a completely covered exact instance. The second lint should report OK without warnings. The evaluator description exposes its requirements, instance interface and recorded qualification.

## Adapt the template

1. Define a problem small enough to check independently. Write the engineering brief and the units, filenames, schemas, tolerances, and any required process evidence in `instruction.md`. Easy-to-parse examples help. Make the expected workspace path and any conditions on missing or extra files explicit.
2. Put trusted parameters and reference calculations in `tests/`. Keep the solver environment free of the grader, oracle and controls. In `task.toml` set the problem family, version, split, source, source licence and deliverable list. Choose appropriate rights for every upstream asset, including control and reference artifacts.
3. Declare the requirements in `tests/requirements.json`. Keep its problem name and version aligned with the directory and metadata. Use gates for engineering acceptance, reporting checks for specified output, process checks where the brief requires observable evidence and objectives for recorded values that do not themselves pass or fail. Express prerequisites with `depends_on`.
4. In `tests/grade.py`, keep submitted work and trusted facts separate. Produce one verdict per requirement. A failed prerequisite or unavailable instrument can leave a dependent value unmeasured. Preserve separate readings when instruments disagree and state which one determines a verdict. Review the [result contract](../result-contract.md). Pin both Docker bases and also pin additional solver or package dependencies where possible. Create the workspace and `/logs/verifier` as the verifier image's default user ([verifier image requirements](../evaluate-contract.md#verifier-image-requirements)); every evaluation checks this first.
5. Add an independently justified solution and controls. Include an ordinary valid case, an awkward but allowed case (a boundary equality, accepted formatting or a different feasible design), and a known failure for each judged requirement. Isolate formatting failures from physics. Explain what each fixture demonstrates in `expected.json`. A control's `base` is a sibling such as `../valid`. It overlays that sibling's raw files, then removes the work-relative paths in `remove` and copies in the case's own work. Only use controls you trust.
6. For parameterised types, read the [beam example](../../problems/cantilever-beam-sizing-parametric) and the [instance contract](../evaluate-contract.md#request). Declare accepted inputs and validity bounds in `tests/instance.json`; derive references inside the evaluator. Exercise complete control suites at distinct instances and within plausible edge combinations.

Lint checks declared deliverables against the instruction and can detect some direct Python reads. When paths are computed or read in a tool or helper, reconcile the deliverable list with those reads by review. Check that known failures fail for the intended engineering reason as well as matching the expected verdict.

## Qualify the evaluator

Run the same lint and control commands after edits. Read `controls/results.json`. A successful process exit alone does not establish coverage. Verify the cases are current, their verdicts match the expected ones and each judged requirement has a successful targeted failing control **per instance**. An evaluator can still report an exact qualification from a record produced by an older foundation entry. Lint flags that evidence for review. Use a complete run after a foundation change. Archive earlier control records before replacing the active record if you need that audit trail.

An exact qualified instance has its own complete suite. A combination within recorded per-input ranges may never have been tested together. Outside-range and unqualified results still carry evidence, with less demonstrated coverage. Keep these distinctions in release policy. Qualification is bounded by the fixtures, the verifier and the assumptions in the task.
