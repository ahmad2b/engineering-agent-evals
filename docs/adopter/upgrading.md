# Upgrade the foundation and re-baseline your comparisons

Keep the foundation checkout, the private collection and its evidence in separate directories. Pin the foundation revision and the problem or evaluator versions used by a release. Keep original results, manifests, inputs, baseline work, optional execution evidence and conditions available. A result JSON alone is insufficient to re-baseline.

1. **Stage the upgrade.** Check out the new foundation version separately. Point it at the existing private manifest. For an evaluator change, create a new version of the problem and a staged manifest that selects it; keep prior input sources and artifacts available. A foundation-only upgrade can keep the same private manifest and vendored helper.
2. **Refresh qualification deliberately.** Lint your private problem with the target foundation and review any vendored-helper difference. Keep the existing helper unless you intend an evaluator change. Run the full controls for each evaluator and archive the old qualification record if needed. Read the exact tested scope and coverage in the new record. Use a staging copy if you want the old checkout and active qualification record to stay available.
3. **Re-evaluate the frozen baseline outputs and candidate outputs under the same new manifest and runtime.** Use new run IDs. A changed foundation `entry_sha256`, evaluator, problem identity, instance or verifier runtime can make old result records incomparable. An evaluator change can also make old work fail for a sound reason. Review the fresh baseline before promoting it. Preserve the old run as historical evidence.
4. **Review and promote.** Inspect the report and comparison, compare the new baseline with its original requirements and acceptance policy, and document changes in scope, qualification, readings or accepted work. If the old work cannot satisfy the new problem, establish a new approved baseline or keep the old evaluator for that evaluation. Continue passing protected baseline outputs to CI on the new foundation.

For example, run these commands from the target foundation. In your shell set `manifest` to the staged private collection, `baseline_outputs` and `candidate_outputs` to the protected and proposed output trees, and `baseline_conditions` and `candidate_conditions` to the JSON conditions that actually produced the two work trees. The example uses the manifest's default `records/` path.

```sh
python3 scripts/collection.py check "$manifest"
BASELINE_CONDITIONS="$baseline_conditions" bash examples/ci/gate.sh \
  "$manifest" "$baseline_outputs" "$candidate_outputs" "$candidate_conditions" \
  designer upgrade-candidate upgrade-01
python3 scripts/collection.py report "$(dirname "$manifest")/records/designer/baseline/upgrade-01"
```

Use a fresh run ID on retries. The gate retains the new baseline and candidate runs and writes the comparison next to the candidate run. If the gate fails, inspect both run reports and the comparison before changing the policy. Never carry a gate verdict from the old run into the new baseline.
