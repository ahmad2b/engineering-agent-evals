# Evaluation operation: invocation contract

Version `engineering-evals/evaluate-request@1` and `engineering-evals/evaluation@1`, foundation 0.1.0. One operation serves development-time and product-integrated evaluation:

> **evaluate(evaluator, instance inputs, submitted work) → result**

It is stateless. Storage, scheduling, access control and presentation belong to the caller. The result format is [contract v1](result-contract.md) plus an `evaluation` block.

## The evaluator image

An evaluator image is a problem's verifier image (`tests/Dockerfile`) plus a foundation layer at `/opt/engineering-evals/`:
- `evaluate.py`, the entry (one implementation for every path);
- `check_result.py`, the contract validator;
- `problem.json`, the problem identity and provenance;
- `qualification/results.json`, the problem's qualification record, if any.

`python3 scripts/evaluate.py build <problem>` builds it. `export` writes it to a tar for `docker load` elsewhere. The image needs no network, and no files are mounted from the host.

| Call | Input | Output |
| --- | --- | --- |
| `docker run --rm -i $ISOLATION <image>` | request tar on stdin | result JSON on stdout (logs on stderr) |
| `docker run --rm -i $ISOLATION <image> summary` | result JSON on stdin | Markdown evidence summary |
| `docker run --rm $ISOLATION <image> describe` | none | `engineering-evals/evaluator@1`: requirements, accepted inputs, base inputs, qualification status, identities |

`$ISOLATION` is the runtime policy in [Trust boundaries and isolation](#trust-boundaries-and-isolation): `--network none --cap-drop ALL --security-opt no-new-privileges --pids-limit 512`, plus `--cpus` and `--memory` from the problem's `[verifier.environment]` and its timeout. Call the image with all of it, not with `--network none` alone.

`scripts/evaluate.py run` is a client of the same call with the same policy. Given the same image and request, both paths produce their results through the same entry.

## Request

An uncompressed tar containing:
- `request.json`: `{"contract": "engineering-evals/evaluate-request@1", "inputs": {...}?, "inputs_source": "..."?}`. Unknown fields are rejected.
- `work/`: the submitted work, a tree of regular files and directories of any depth. Nested deliverables keep their paths. The problem's grader decides which deliverables it reads (see its instruction).
- `evidence/` (optional): observable execution evidence, such as a trajectory, logs or tool records. It is staged apart from the work (at `/evaluation/evidence`, announced to the grader as `EVALUATION_EVIDENCE`), so it never changes the work identity. It has its own identity in the result. Graders with `process` requirements may judge it. Otherwise it is recorded, not assessed, and the summary says so.

The entry validates every member before writing it. It refuses:
- links, devices and other non-regular entries;
- absolute paths, `..`, backslashes and duplicate entries;
- more than 20,000 files or 4 GiB;
- any other top-level entry.

A refused request grades nothing.

**Inputs** are accepted only by a parameterised problem type, which declares them in `tests/instance.json` (`engineering-evals/instance@1`: names, types, units, validity ranges, the files they derive). Rules:
- Unknown names and out-of-range values are rejected.
- **A caller's instance states every essential input.** If any input is supplied, every declared input must be, unless the declaration marks it `"required": false`. The evaluator does not substitute the problem's own values for omitted engineering facts: grading against facts nobody supplied is the failure the missing-information problems test systems for. A request with no inputs evaluates the problem's own instance.
- Derived references (for example the minimum feasible height) are computed **inside the evaluator** by the type's derivation, and may be checked by an independent solver there. A caller never supplies them.
- `inputs_source` is a free-text label, recorded but not verified.

## Response

Exit code 0, with a contract-v1 result that validates. It adds:

```json
"evaluation": {
  "contract": "engineering-evals/evaluation@1",
  "foundation_version": "0.1.0",
  "entry_sha256": "...",
  "problem": {"name": "...", "identity": {...}, "verifier_image_id": "...", "metadata": {...}},
  "evaluator_sha256": "...",
  "instance": {"parameterised": true, "source": "caller" | "problem", "inputs_source": "...",
               "supplied_inputs": {...}, "supplied_inputs_sha256": "...", "effective_inputs": {...},
               "parameters_sha256": "...", "derivation": {...}},
  "work": {"sha256": "...", "files": 4, "bytes": 3210},
  "qualification": {"status": "...", "basis": "...", "record": {...}},
  "statement": "Evidence against the stated requirements ... not engineering certification ..."
}
```

Errors: exit 2 (`invalid-request`) or 3 (`evaluator-failure`), with `{"contract": "engineering-evals/evaluation-error@1", "error": {"kind", "message"}}`. A partial result is never returned.

## Identities a caller can check

- **Work:** SHA-256 over the work tree. For each file, in sorted path order, hash its relative POSIX path, a zero byte, then the SHA-256 digest of its bytes. A caller recomputes it over what it sent (as the product example does).
- **Inputs:** `supplied_inputs` equals what was sent; `supplied_inputs_sha256` is the SHA-256 of the canonical JSON (sorted keys, no spaces).
- **Evaluator:** `evaluator_sha256` uses the same tree hash over the problem's `tests/`, excluding caches and the type's derived files. It identifies the problem type independently of the instance. `problem.identity` identifies the problem version the image was built from.
- **Grader and verifier inputs:** `grader.files_sha256` and `grader.inputs_sha256` are as in contract v1. The latter covers the derived instance files.

## Qualification status

The status comes from the record carried in the image. It is evidence over tested cases, never proof.

| Status | Meaning |
| --- | --- |
| `qualified-instance` | These exact parameters were evaluated with a complete control set through this operation. Every case behaved as expected, and every judged requirement failed on a targeted control. |
| `within-qualified-range` | Caller-supplied inputs each lie within the range spanned by qualified instances. This combination was not itself qualified. |
| `outside-qualified-range` | At least one input lies outside that range, or the problem's own inputs were not qualified. The verdicts may still be right; they have not been demonstrated there. |
| `unqualified` | No record for this evaluator identity, or its controls did not all pass with full coverage |

A problem that is not parameterised can only be `qualified-instance` or `unqualified`.

## Trust boundaries and isolation

- The submitted work and evidence are untrusted. They are validated (types, paths, limits), staged, and read only by the grader. Graders parse and solve submitted files with engineering tools, so the container is the boundary. Run it as `scripts/evaluate.py` does:
  - `--network none`;
  - `--cap-drop ALL`;
  - `--security-opt no-new-privileges`;
  - `--pids-limit 512`;
  - the problem's declared verifier CPU and memory, with its timeout.

  The image holds no credentials or other secrets, and the evaluator returns only the result, never the work.
- **Residual risk:** graders run as root inside the container, and some verifiers run large CAD tools on submitted files. For work from parties you do not trust, add your own sandbox layer (a rootless or VM-backed runtime such as gVisor or Kata). Treat a crashed or timed-out evaluation as `evaluator-failure`, never as a pass.
- Caller-supplied inputs are untrusted for safety (they are validated), but they are trusted as the engineering facts of the instance. The evaluator cannot know whether they reflect the customer's real requirement. Results and summaries therefore show the input source.
- Graders, references and qualification records belong to the evaluator image. A caller who needs assurance pins the image ID (or loads a tar it verified) and checks the identities above.
- A pass means the work met the stated requirements, by the instruments named, for this work. It is not certification or permission to release. Requirements reported `unmeasured`, and items listed in `not_measured`, are neither passed nor failed.

## Verifier image requirements

The evaluator runs the verifier image's default user (as Harbor does when `[verifier].user` is unset) under the isolation above, so with **no Linux capabilities**: root inside the container obeys ordinary file permissions. Using those permissions only, that user must be able to:

- reach the workspace, `/home/user/Desktop` (or the path set by `ENV EVALUATOR_WORKSPACE` in the image), which must be empty in the image;
- replace it, which needs write access to its parent directory, and write inside it;
- write `/logs/verifier`.

Create these paths in `tests/Dockerfile` as the image's default user, as the template does (`RUN mkdir -p /home/user/Desktop /logs/verifier`). Do not place them inside another user's home: `useradd -m` creates homes that other users cannot enter (mode 0700 on Debian 13, 0750 on Ubuntu 24.04). If the verifier needs the agent's user to exist, create it without a home (`useradd -M`).

**Checked before every evaluation.** After building the evaluator image, `scripts/evaluate.py` runs a preflight in a throwaway container with the same isolation and default user. The preflight performs each operation above. If one fails, nothing is graded, and the error names the path, its owner and mode, and the fix. The preflight changes neither the image nor the runtime isolation.

## Compatibility

- Contract versions are part of every document.
- A new foundation version does not change how an existing problem grades. Problems keep a vendored helper, and the entry only stages, derives and wraps.
- Historical results are never rewritten.
- Callers should reject a contract version they do not know.
