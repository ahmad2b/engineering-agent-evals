# Evaluate from a product

The evaluator image is a stateless function. Your product sends a request tar containing the work, caller inputs when supported, and optional execution evidence. It receives a result JSON or a structured error. Scheduling, storage, customer authorization and release policy belong to your product.

From a foundation checkout, export an image and run the [Bracket Studio example](../../examples/product-integration/bracket-studio/README.md) in a separate directory. An adopter who receives the image archive can start with loading it and use the copied example without the checkout.

```sh
product=$(mktemp -d)
cp -R examples/product-integration/bracket-studio/. "$product/"
exported=$(python3 scripts/evaluate.py export problems/cantilever-beam-sizing-parametric "$product/evaluator.tar")
image=${exported%% *}
(
  cd "$product"
  docker load -i evaluator.tar
  python3 -I bracket_studio.py --evaluator "$image" orders/*.json
)
```

For production, pin and verify the exact image digest or ID supplied for the release. The example demonstrates a released design, a hold on a failed stress gate, a new combination inside the recorded range, a hold outside the range, and refusal of invalid inputs.

## Trust boundaries

- **Inputs.** Use engineering facts from a trusted order, specification or approved source. Record their origin as `inputs_source`. The evaluator validates the fields for the type and records the source label. Your application verifies the facts and their origin.
- **Isolation.** Keep the evaluator, trusted references and private controls out of the system-under-test environment. Use the offline and resource-limited invocation in the [evaluation contract](../evaluate-contract.md). For untrusted engineering files, use a stronger sandbox such as a rootless or VM-backed runtime. Stage work and evidence separately. Treat execution errors as unevaluated.
- **Identity and policy.** Verify the exact work and inputs that the result covers. Bind the saved result to the expected evaluator, verifier and foundation identities; retain the original request or equivalent input and artifact identities. Decide explicitly how your product handles failed and unmeasured gates, missing evidence and qualification scope.
- **Qualifications.** Review the [record and its limits](authoring.md#qualify-the-evaluator). A passed gate is evidence for a stated requirement and recorded work. Engineering certification and authorization to release require their own decision.
- **Review access.** Open standalone result files in the [workspace](../../ui/README.md#use-the-workspace-with-your-own-data) on loopback or behind access controls you operate. For customer-facing review reuse the rendering with your own record access and authorization.
