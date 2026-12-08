# Adopt Engineering Intelligence Evals

Run an independent evaluator against engineering work, then use its recorded requirements, measurements and qualification to decide what the work supports.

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

## Choose your workflow

- [MVP adoption and acceptance walkthrough](mvp-walkthrough.md) takes a team through every step below in order, with expected results and acceptance checks.

- [Development and CI](development.md) covers collections, baseline outputs, comparison and review.
- [Product integration and trust](product.md) runs a product from a separate directory using only an image and the contract.
- [Author and qualify a problem](authoring.md) starts with a complete working verifier and controls.
- [Upgrade and re-baseline](upgrading.md) preserves old records and compares both arms on a common evaluator.
- Inspect the starter problem cards for [deflection sizing](problems/cantilever-beam-sizing-verified.md), [stress sizing](problems/cantilever-beam-sizing-stress-verified.md), [caller-supplied sizing](problems/cantilever-beam-sizing-parametric.md), [complete release](problems/cantilever-beam-release-complete.md), [release with a missing load](problems/cantilever-beam-release-missing-load.md), [load revision](problems/cantilever-beam-load-revision.md) and [anti-alias filter design](problems/antialias-filter-design.md).
