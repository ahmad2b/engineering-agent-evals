# Starter collection

From the foundation checkout, check the eight entries with Docker and Python 3.12.

```sh
python3 scripts/collection.py check collections/starter/collection.json
```

Seven entries were qualified at their exact instance. The 55 N caller instance supplies all seven declared inputs and is within the range spanned by qualified instances. That combination has no dedicated qualification run.

The saved [GPT-6.1 Sol report](records/codex/gpt-6.1-sol/harbor-replay/report.md) and [GPT-6.2 Sol report](records/codex/gpt-6.2-sol/harbor-replay/report.md) reuse existing Harbor jobs. Both models submitted work on five structural problems. The electrical problem and two parameterised entries report no output. Their qualification can be checked separately with the command above.

To repeat the replay, use a temporary outputs directory. This example selects the GPT-6.2 Sol arm and takes its conditions from the recorded run. Choose a new run ID for every replay.

```sh
tmp=$(mktemp -d)
python3 scripts/collection.py outputs-from-harbor \
  runs/g34-complete-sol62-01 runs/g34-missing-sol62-01 runs/g34-revision-sol62-01 \
  runs/pilot-model-deflection-sol62-01 runs/pilot-model-stress-sol62-02 --to "$tmp/outputs"
python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["conditions"]))' \
  collections/starter/records/codex/gpt-6.2-sol/harbor-replay/run.json > "$tmp/conditions.json"
python3 scripts/collection.py evaluate collections/starter/collection.json \
  --system codex --version gpt-6.2-sol --outputs "$tmp/outputs" \
  --conditions "$tmp/conditions.json" --run-id replay-02
```

The other arm uses the same job names with `sol61` and stress trial `01`. Source trajectories remain with the Harbor jobs and are passed as evidence. The evaluation results bind them by hash. The comparison changes only the model condition and allows the three entries for which neither model has output.

```sh
python3 scripts/collection.py compare \
  collections/starter/records/codex/gpt-6.1-sol/harbor-replay \
  collections/starter/records/codex/gpt-6.2-sol/harbor-replay \
  --policy collections/starter/comparison-policy.json
```

For private work, keep your collection manifest, outputs and records in your own directory. Problem paths can point into the foundation checkout. Output folders are keyed by entry ID, so several entries can reference one evaluator with different instances. A missing `work/` folder records no output. An existing empty folder is a submission and is graded. Use a fresh comparison path with `--out` to retain JSON without modifying either run. See the [CI example](../../examples/ci/README.md) for a policy requiring complete candidate coverage.
