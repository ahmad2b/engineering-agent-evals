# Evaluate system changes in development and CI

Check the [starter collection](../../collections/starter/README.md) from the foundation checkout, then run the [provider-neutral CI rehearsal](../../examples/ci/README.md). The latter builds a private collection in a temporary directory, saves a report and exercises good and bad candidates without model calls.

```sh
python3 scripts/collection.py check collections/starter/collection.json
bash examples/ci/rehearse.sh
```

The starter contains eight entries, with one problem type used twice. Read the qualification of each entry before relying on a result. The rehearsal accepts identical work and rejects a stress regression. Inspect the example's policy and choose the events your pipeline must block.

In your own repository:

1. Store the collection manifest, problem versions you own, and results separately from the foundation. A manifest selects each problem or caller instance and tags it. Relative paths are relative to the manifest. Keep entry IDs stable.
2. Have your system write submitted deliverables to `outputs/<entry-id>/work/`. Store optional trajectories and other execution evidence separately in `outputs/<entry-id>/evidence/`. An absent work directory records no output. An empty one is evaluated.
3. Accept and preserve a reviewed **baseline outputs tree**. Use the CI example to evaluate baseline and candidate in the same job. Use a unique run ID and record actual system, model, tools and execution conditions. Set `BASELINE_CONDITIONS` to the baseline's recorded conditions when they differ. Protect the policy and baseline from candidate changes.
4. Inspect the saved run reports and comparison in the [workspace](../../ui/README.md#use-the-workspace-with-your-own-data) or as files. An unavailable or incomparable verdict needs investigation. A regression gate can pass even when the baseline itself has failures, so review baseline acceptance separately.
5. Follow the [upgrade procedure](upgrading.md) before switching the evaluation job to a new foundation or evaluator.
