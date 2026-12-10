# Result contract v1

Two JSON files connect a problem, its grader and every consumer (reports, the UI, future learning data). Consumers never parse grader code or prose.

| File | Written by | Purpose |
| --- | --- | --- |
| `problems/<name>/tests/requirements.json` | problem author | What must hold, and how each requirement is judged (declared, versioned with the problem) |
| `result.json` (Harbor: `<trial>/verifier/result.json`) | `tests/grade.py` | What was measured and the verdict for each requirement, for one submission |

`scripts/check_result.py` validates both. The canonical helper `shared/evalkit.py` writes them correctly; problems carry an identical copy in `tests/` so they stay independently executable (`scripts/sync_shared.py --check`).

## requirements.json
```json
{
  "contract": "engineering-evals/requirements@1",
  "problem": {"name": "cable-tray-bridge-corrected", "version": "corrected-1"},
  "requirements": [
    {"id": "physical_deflection", "kind": "gate", "origin": "correction-2",
     "statement": "3D linear FE mid-span deflection <= 0.03 mm",
     "limit": {"quantity": "midspan_deflection", "op": "<=", "value": 0.03, "unit": "mm"},
     "depends_on": []}
  ],
  "not_measured": ["strength, buckling and local stresses"]
}
```
- `kind`:
  - `gate`: must hold.
  - `reporting`: deliverable formats and claims.
  - `process`: prescribed workflow.
  - `objective`: a quantity to optimise. It has no pass/fail.
- `origin`: `original`, or `correction-N` / `variation-N` naming the change that introduced it.
- `limit` (optional, structured):
  - `{"op": "<=" | ">=" | "<" | ">", "value", "unit"}`
  - `{"op": "between", "low", "high", "unit"}`
  - `{"op": "within", "reference": "<reference id>", "tolerance": 0.02, "tolerance_kind": "relative" | "absolute", "unit"}`
  - objectives: `{"direction": "maximize" | "minimize", "quantity", "unit"}`

  Some requirements are judged by logic that isn't a single number (e.g. "all deliverables present"). Those have no `limit`, and their statement is authoritative.
- `measurable` (optional, default true): `false` marks a requirement the grader can't judge by design (it's always `unmeasured`). It's exempt from control coverage.
- `basis` (optional): why the requirement and its limit are right, `{"type": "source-document" | "standard" | "calculation" | "expert" | "assumption", "source": "<where it comes from>", "note": "<optional>"}`. `assumption` marks a limit that has no independent ground truth yet; reviewers and reports should treat it as such. Problems without `basis` remain valid.
- `depends_on`: requirement ids. If any isn't `pass`, this requirement is `unmeasured`, never `fail`.

## result.json
```json
{
  "contract": "engineering-evals/result@1",
  "problem": {"name": "...", "version": "..."},
  "grader": {"files_sha256": "<hash of tests/*.py and requirements.json>", "evalkit": "1"},
  "requirements": [ ...copied from requirements.json at grading time... ],
  "measurements": [
    {"id": "fe_midspan_deflection@maxvol3", "quantity": "midspan_deflection", "value": 0.0271, "unit": "mm",
     "instrument": "fe_deflection.py (TetGen C3D10 + CalculiX)", "status": "measured"}
  ],
  "references": [
    {"id": "tip_reference", "quantity": "tip_deflection", "value": -0.191, "unit": "mm",
     "kind": "numerical", "source": "40 x B32 CalculiX; Euler-Bernoulli 0.1905, Timoshenko 0.1920"}
  ],
  "verdicts": [
    {"requirement": "physical_deflection", "verdict": "pass", "measurements": ["fe_midspan_deflection@maxvol3"],
     "basis": "both mesh levels on the same side of the limit", "conflict": false}
  ],
  "not_measured": ["..."],
  "diagnostics": {}
}
```
- **Measurement `status`:** `measured` or `unmeasured` (with `reason`). An unmeasured measurement has `value: null`, never 0. Measurements from different instruments are separate entries.
- **Verdict values:** `pass`, `fail` or `unmeasured` for gates, reporting and process; `measured` or `unmeasured` for objectives.
- **Conflicts:** `conflict: true` with `conflict_with` when instruments disagree on the verdict.
- **References:** `kind` is `analytical`, `numerical`, `rule`, `tool-reproduction` or `expert`.
- **Problem-specific detail** goes in `diagnostics` and must not be required by consumers.
- **Historical results:** results written before this contract have no `contract` field. They stay unchanged as evidence; re-grading a stored run writes a new result next to the old one.

## Verification provenance

A result records who verified it, where, how independently of the system, and on what qualification:

- **Verified by the foundation's evaluator:** the `evaluation` block records the evaluator and entry identities and the qualification status.
- **Verified elsewhere:** for example, with the team's own tools in its own environment. The verifier may add an optional `verification` block:

```json
"verification": {
  "by": "the team's structural checks, CI job 412",
  "environment": "native: CalculiX 2.21 on the team's build agents",
  "independent_of_system": true,
  "independence_basis": "separate pipeline; the agent has no access to the checks or their inputs",
  "qualification": "controls/results.json of our beam family, 2026-12-01"
}
```

Only `by` is required. `independent_of_system` is `true`, `false`, or left out when unknown. The block is optional and validators ignore it, so it is backward compatible.

`runs import` records the provenance of each imported result in `import.json`, and the workspace shows it with each result. Both sources are shown as recorded, side by side. Neither is ranked: isolation and independence are facts about how the result was produced, not a measure of its reliability. Missing facts are shown as not declared.

## Execution identity

New results add `grader.inputs_sha256` and `submission_sha256`. Each is a hash of sorted relative file names and content digests. The verifier input digest includes the entire tests tree, including its trusted parameters, references and Dockerfile. Python caches are omitted from source-tree hashes. The earlier `grader.files_sha256` stays readable for legacy results.

The standalone grader adds `execution` to the result. The Harbor runner records `execution.json` beside the trial's original records, with the task declaration, instruction, environment, solution and verifier fingerprints, the Codex config digest when applicable, and image IDs read from the actual Docker containers. For cross-trial comparison, it also fingerprints image layers and defaults after excluding Docker Compose's run-specific project label. This leaves the verifier result independent of the harness.

A control row records its expectation, staged submission, task fingerprints and actual verifier image. `uncovered_requirements` means no failing fixture was declared. `unverified_requirements` means no current control successfully demonstrated the declared failure. Partial reruns retain old rows with their own evidence. Current coverage requires matching task and fixture digests and equivalent image layers and runtime defaults, even if Docker assigned different image IDs.
