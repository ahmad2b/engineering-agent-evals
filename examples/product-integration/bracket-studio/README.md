# Bracket Studio: product-integrated evaluation example

A stand-in for an engineering product that designs cantilever arms for customer orders and evaluates each design independently before deciding what to show. It shows the product-integrated journey end to end, from outside the foundation's repository.

**What it depends on:** Python 3 (standard library) and Docker. Also an evaluator image for the parameterised sizing type, as a tag or a tar file. It imports nothing from the foundation. It implements the [evaluation contract](../../../docs/evaluate-contract.md) itself: about 30 lines for the request tar and the work-identity check, and it runs the evaluator under the contract's isolation policy (no network, no capabilities, process and resource limits).

**What it owns:** its design engine, its orders, its records (`records/<order>/`: order, work, result, summary), and its release policy. The policy holds a design for engineering review if any gate failed or went unmeasured, or if the evaluator is outside its qualified range for the order. The evaluator only reports evidence.

## Run it

Copy this folder anywhere. Then obtain the evaluator image in one of two ways:
- from a foundation checkout: `python3 scripts/evaluate.py export problems/cantilever-beam-sizing-parametric evaluator.tar`;
- from whoever distributes it to you.

```bash
docker load -i evaluator.tar          # prints the image name
python3 -I bracket_studio.py --evaluator <image name> orders/*.json
```

For each order the product:
1. designs an arm;
2. packages a nested multi-deliverable work folder (`beam.inp`, `summary.txt`, `docs/calculation-note.md`, `order/order.json`);
3. sends the work with the order's inputs, which are the instance inputs the evaluator declares (`describe`);
4. checks that the reported work and inputs identities match what it sent;
5. stores the result and the evaluator's Markdown summary.

## What the sample orders show

| Order | Situation | Expected |
| --- | --- | --- |
| SO-1001 | Steel arm; exactly a qualified instance; deflection governs | Passes; `qualified-instance` |
| SO-1002 | 60 N; stress governs, and the product's design engine ignores stress | Stress limit fails; held for review |
| SO-1003 | New combination inside the qualified span | Gates pass, `within-qualified-range`; released |
| SO-1004 | 260 mm span, beyond the qualified span | Gates pass, `outside-qualified-range`; held for review by the product's policy |
| SO-1005 | Poisson's ratio 0.7 entered by mistake | Refused as an invalid request; nothing graded |

The design engine's stress blind spot is deliberate. It is the kind of defect independent evaluation exists to catch.
