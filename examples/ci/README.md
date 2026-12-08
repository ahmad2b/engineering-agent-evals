# Gate a change in CI

Run the provider-neutral rehearsal with Docker and Python 3.12.

```sh
bash examples/ci/rehearse.sh
```

The rehearsal creates a private collection and a stored baseline in a temporary directory. It runs the gate on identical work and then on a beam that meets deflection but exceeds the stress limit. The rehearsal succeeds only when the gate returns the expected outcomes.

For your own pipeline, have your system write `OUTPUTS/<entry-id>/work/` and optionally `evidence/`. **Store the trusted baseline as outputs, not as a run.** The gate evaluates baseline and candidate in the same job, with the same evaluator images, so their results are comparable by construction.

A stored baseline *run* also works, but only where its verifier runtimes match. A fresh image build (any new CI runner) changes the runtime fingerprint, and compare then reports every entry as not comparable and fails. It does not compare evidence produced by different runtimes. Run the gate on a fresh run ID.

```sh
bash examples/ci/gate.sh collection.json path/to/baseline-outputs path/to/outputs conditions.json designer candidate build-123
```

Exit 0 permits the change. Exit 1 indicates a policy violation. Exit 2 indicates a setup or evaluation error. The example checks a caller-defined `toolchain` condition. Set `EVAL_POLICY` to a policy JSON file and list the settings you require to match. Protect the baseline and policy from changes by the candidate. This gate checks regressions relative to that baseline, so establish baseline acceptance before using it for release.

[github-actions.yml](github-actions.yml) runs the rehearsal when installed under `.github/workflows/`. The file here is an example and does not enable CI in the foundation repository.
