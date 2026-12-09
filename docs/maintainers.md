# Maintainer workflows

Commands for maintaining the problem library and running agents through Harbor, moved from the README. Adopters start with the [README](../README.md).

## From a clean checkout

Requires Docker and Python 3.12 (standard library only for the scripts). Agent runs also need Harbor and an agent login.

```bash
git clone https://github.com/ahmad2b/engineering-agent-evals && cd engineering-agent-evals
python3 scripts/check_result.py --all                                   # requirements declarations are valid
python3 scripts/check_controls.py problems/cantilever-beam-aluminium-long   # grader accepts valid work, rejects invalid
python3 scripts/grade.py problems/cantilever-beam-aluminium-long \
        submissions/cantilever-beam-aluminium-long/external-manual-01 /tmp/ee-manual-grade
```

Evaluating any work, from a script or a product ([contract](evaluate-contract.md)). The work is a folder of any depth; parameterised problem types also accept instance inputs:
```bash
python3 scripts/evaluate.py run problems/cantilever-beam-sizing-parametric <work dir> --inputs inputs.json --out <out dir>
python3 scripts/evaluate.py describe problems/cantilever-beam-sizing-parametric      # requirements, accepted inputs, qualification
python3 scripts/evaluate.py export problems/cantilever-beam-sizing-parametric evaluator.tar   # self-contained evaluator image
```
The evaluator image takes a request on stdin and returns the result on stdout. Products can call it directly with the full isolation policy in the [contract](evaluate-contract.md#trust-boundaries-and-isolation), not with `--network none` alone. [`examples/product-integration/bracket-studio`](../examples/product-integration/bracket-studio) is an independent product doing this from outside the repository. Results carry a qualification status (`qualified-instance`, `within-qualified-range`, `outside-qualified-range`, `unqualified`): evidence over tested cases, not proof.

Development journey: evaluate a system's outputs on a collection, report, and compare versions like for like ([starter collection](../collections/starter/README.md), [CI gate](../examples/ci/README.md)):
```bash
python3 scripts/collection.py check collections/starter/collection.json
python3 scripts/collection.py evaluate <collection.json> --system <name> --version <v> --outputs <dir> --conditions <file>
python3 scripts/collection.py compare <baseline run> <candidate run> --policy <policy.json>
```

Running an agent (Harbor 0.28.0 in a local virtualenv; Codex uses your existing `~/.codex` login):
```bash
uv venv .venv && VIRTUAL_ENV=.venv uv pip install harbor==0.28.0
scripts/run_agent.sh cantilever-beam-aluminium-long oracle              # reference solution, no model calls
scripts/run_agent.sh cantilever-beam-aluminium-long codex               # Fast mode, account apps off, network allowlist
```
`run_agent.sh` writes `runs/<job>/` with per-trial actual image IDs and task fingerprints and validates the result files. It then runs `scripts/sanitize_run.py`, which replaces this checkout's and your home folder's paths in text records and flags common credential patterns and login files it finds. It does not remove everything sensitive: review a run before committing or sharing it. For controlled Standard-mode work, set `CODEX_CONFIG=scripts/codex-standard.toml` and pin `MODEL` and `EFFORT`. Use a fresh job name or standalone output directory for each execution.

Authoring and extending:
- **With an agent:** the [authoring skill](../skills/engineering-eval-problem/SKILL.md) turns a brief into a qualified problem through the workspace's MCP tools; see the README's "Bring your own problems".
- **By hand:** the [authoring guide](adopter/authoring.md) walks through the template, requirements, grader, controls and qualification.
- **New problem:** copy a problem folder. Declare requirements in `tests/requirements.json`, state every machine-read deliverable format in `instruction.md`, keep grading inputs in `tests/` (trusted), add controls (at least one valid, one invalid per gate, and one format-only), then run `scripts/sync_shared.py` and `scripts/check_controls.py`.
- **New variation of the beam family:** `python3 problems/cantilever-beam-analysis-corrected/make_variant.py <name> key=value ...`, then add controls and validate them.
- **New sizing problem:** use `make_sizing.py` in the corrected beam-analysis folder, followed by `make_sizing_controls.py` and a full control run. The verified siblings show the supported deck format.
- **Missing-input pair or revision problem:** `make_release.py <complete> <missing>` and `make_revision.py <name>` in the same folder generate the problems and their controls; run `check_controls.py` on each.
