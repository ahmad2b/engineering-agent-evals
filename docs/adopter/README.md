# Adopt Engineering Intelligence Evals

Run an independent evaluator against engineering work, then use its recorded requirements, measurements and qualification to decide what the work supports.

## Start the workspace

```sh
./evals start
```

Run it in the foundation checkout. It checks prerequisites, builds the workspace on first start, creates your project directory (`~/engineering-evals`, or `--project DIR`) and opens the browser on a private link. Then:

- **Connect your agent** on the **Connect an agent** page: one line for Codex, Claude Code or any MCP client. Your agent lists problems, reads a task, solves it in its own environment and submits the folder of deliverables. Results appear under **Systems**; compare any two evaluations of a problem.
- **Bring your own problems** with the authoring skill (`skills/engineering-eval-problem`) and the MCP authoring tools, or by hand on the **Problems** page.
- **Explore and evaluate by hand:** browse problems and example results (no Docker needed), upload work from any source, and use collections and version comparison.

Workspace actions run the commands below and show them, so anything done in the browser can be repeated from a terminal or by a coding agent (`./evals --help`).

The rest of this page and the guides below cover the same operations from the command line, for CI, products and scripts.

## Evaluate one submission

Use Python 3.12 or newer, Bash, and a running Docker Engine or Docker Desktop with Buildx. Obtain a checkout of the foundation and open Bash at its root. The evaluation commands use the standard library. Docker needs registry access to build the images; the evaluator itself runs without network access. No model credentials, Harbor or Node.js are needed for this walkthrough.

```sh
python3 --version
docker version
docker buildx version
quickstart=$(mktemp -d)
problem=problems/cantilever-beam-sizing-stress-verified
mkdir "$quickstart/work"
cp "$problem/controls/oracle-minimum/"{beam.inp,summary.txt} "$quickstart/work/"
python3 scripts/evaluate.py run "$problem" "$quickstart/work" --out "$quickstart/result"
python3 scripts/check_result.py "$quickstart/result/result.json"
cat "$quickstart/result/summary.md"
```

This uses a known valid beam. Look for passing gates and the qualification status of the exact instance. Check the requirement verdicts and instrument readings in `result.json`. A successful command means a result was produced; individual requirements can still fail or go unmeasured. For your own work, replace the fixture files with the deliverables named in the problem's instruction and choose a new output directory.

Keep private directories outside the checkout. Restrict access to private references and controls to the evaluator owner.

## Compare versions of your system

You own the improvement loop: what you change, how you run it and what you conclude. The foundation evaluates what each version produced and keeps it comparable.

1. **Declare each run** in `run-meta.json` (or with `harbor import --system --version --condition KEY=VALUE`):
   - system name and version;
   - conditions such as model, framework or brief;
   - a unique attempt id.

   Versions may be different agents entirely. Repeated attempts of a version are separate runs with the same system and version.
2. **Evaluate** with `./evals evaluate-outputs` or `./evals harbor import`. Each run keeps its submitted work and evidence.
3. **Compare** in the workspace (a collection's *Compare versions*), or run:
   ```sh
   ./evals compare-versions --a <runs of A> --b <runs of B>
   ```
   Per requirement, it reports pass counts (k of n) for each side and a change:
   - improved or regressed in every attempt;
   - partly improved or regressed;
   - variable;
   - unchanged.

   Objectives are shown as measured values. Requirements are compared only where the evaluation is like for like (problem, evaluator and instance); otherwise they are marked not comparable. Declared conditions that differ are shown, never blocking. No statistical significance is claimed.

Two shipped collections show this with recorded runs:
- **`demo`:** one agent on two briefs for a bridge. The physical deflection gate improves, and stiffness per volume roughly triples.
- **`model-upgrade`:** two model versions on three release-decision problems. Every requirement passes for both, which is a ceiling worth seeing before trusting a "no change" result.

## Choose your workflow

- [Adopter journeys](journeys/README.md): the command-line and task-pack routes for your agent, your own problems and comparison with Codex or Claude, each with a diagram. For an agent on the same machine, the MCP route above is simpler.
- [Command-line walkthrough](mvp-walkthrough.md) takes a team through the same journeys from a terminal, with expected results and acceptance checks.
- [Evaluate any system](../../examples/interop/README.md): task packs out, outputs back, from Harbor or any runtime, with portable run records.
- [Development and CI](development.md) covers collections, baseline outputs, comparison and review.
- [Product integration and trust](product.md) runs a product from a separate directory using only an image and the contract.
- [Author and qualify a problem](authoring.md) starts with a complete working verifier and controls.
- [Upgrade and re-baseline](upgrading.md) preserves old records and compares both arms on a common evaluator.
- Inspect the starter problem cards for [deflection sizing](problems/cantilever-beam-sizing-verified.md), [stress sizing](problems/cantilever-beam-sizing-stress-verified.md), [caller-supplied sizing](problems/cantilever-beam-sizing-parametric.md), [complete release](problems/cantilever-beam-release-complete.md), [release with a missing load](problems/cantilever-beam-release-missing-load.md), [load revision](problems/cantilever-beam-load-revision.md) and [anti-alias filter design](problems/antialias-filter-design.md).
