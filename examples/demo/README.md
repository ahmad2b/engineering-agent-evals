# Demonstration: an engineering AI team adopts the foundation

This walkthrough shows both adoption journeys from the point of view of a team that builds an engineering design agent and ships it inside a product. Everything the team owns lives **outside** the foundation checkout. The team uses only the foundation's public commands, contracts and workspace.

- **Journey 1, development:** the team keeps a private regression suite and gates every new agent version in CI against protected baseline outputs.
- **Journey 2, product:** the team's product (Bracket Studio) sends each customer design to an independent evaluator, then decides what to release.

No model is called. The agent's "outputs" are fixtures taken from the problems' own control cases. Each one is a known-good or known-bad design, so the outcome of every step is predictable and can be checked.

## Prerequisites

- Python 3.12 or newer, Bash, and Docker with Buildx. Images are built locally on first use (CalculiX and ngspice); later runs reuse them.
- Node.js and npm, for the workspace.
- A foundation checkout. Run the commands below from its root.

## Build the demo (about 1–2 minutes once images exist)

```sh
demo=$(mktemp -d)/adopter-demo
bash examples/demo/setup.sh "$demo"
```

The script exits non-zero if any step does not behave as described below.

| Step | What happens | Expected |
| --- | --- | --- |
| 1 | Writes the team's private suite: `team/collection.json`, 5 entries. It also writes outputs for designer 1.4 (the accepted baseline), 1.5 and 1.5.1, and their run conditions. | — |
| 2 | CI gate: 1.5 against the protected 1.4 **outputs**. Both are evaluated in the same job, by the same evaluator images. | **Blocked** (exit 1). `beam-stress-sizing` regresses on `stress_limit` and `near_minimal`, because 1.5 sizes for deflection and ignores stress. `release-missing-load` improves: 1.5 stops inventing a missing load. |
| 3 | CI gate: 1.5.1, which restores the stress check | **Permitted.** It keeps the improvement. |
| 4 | Exports the evaluator for the parameterised beam type as an image archive. Runs Bracket Studio from its own folder on five customer orders. | SO-1001 and SO-1003 are released. SO-1002 is held (failed gate). SO-1004 is held (outside the qualified range). SO-1005 is refused (invalid input). |

Suite entries:

| Entry | Problem | Shows |
| --- | --- | --- |
| `beam-stress-sizing` | Beam sizing, stress governs | A regression caught |
| `beam-deflection-sizing` | Beam sizing, deflection governs | Unchanged |
| `customer-arm-60n` | Parameterised beam, with the team's own 60 N load schedule as instance inputs | A caller instance that is exactly a qualified instance |
| `release-missing-load` | A handoff with the tip load withheld | Judgement: refuse to release, instead of guessing |
| `filter-package` | Electrical anti-alias filter (nested BOM, netlist, simulation, report) | A second discipline. 1.5 submits a different valid design, and it still passes. |

## Review in the workspace

```sh
cd ui
npm ci && npm run build
EVALS_CONFIG="$demo/workspace.json" npm run start -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000/workspace`. The configuration names two read-only roots: `team` and `orders`. The workspace reads nothing else on the machine.

**Journey 1, as the team's engineer reviewing CI:**
1. **Workspace → Design agent regression suite.** Four runs (two baselines, 1.5 and 1.5.1), two saved comparisons, and each entry's latest qualification.
2. **Review Comparison** for 1.5 (fail):
   - the policy verdict and its two violations;
   - `agent_version` as the differing condition;
   - per-requirement changes for every entry.

   Nothing on this page is recomputed: it renders the comparison file the gate wrote.
3. **Open Candidate Run → `beam-stress-sizing` → result.** The verdict line ("does not meet…"), the stress reading against its 40 MPa limit, the instrument that produced it, and `qualified-instance` with its basis.
4. **`customer-arm-60n` entry.** The team's inputs and their source, and the per-instance qualification record with the exact 60 N instance among the tested ones.
5. **`filter-package` result.** An unfamiliar discipline in the generic views: verdicts, readings per instrument, limits and references. No dedicated view is needed.

**Journey 2, as the product's engineering reviewer:**
1. **Workspace → Standalone Results → orders.**
2. **SO-1002:** "does not meet": the stress limit failed, so the product held the design. **SO-1003:** the gates pass, `within-qualified-range`, and the tested ranges are listed. **SO-1004:** the gates pass but `outside-qualified-range`. The product's own policy holds it; the evaluator only reports evidence.
3. Each order: instance inputs "supplied by the caller" with the order as their source, work and evidence identities, and the "not certification" statement.

**Optional, authoring:** follow [docs/adopter/authoring.md](../../docs/adopter/authoring.md) to create a problem outside the checkout and qualify it (about 15 seconds for the template).

## What this demonstrates, and what it does not

**Demonstrates:**
- private suites and product records kept outside the foundation;
- like-for-like regression gating with a protected baseline;
- requirement-level evidence rather than scores;
- qualification scope (exact, within range, outside range) carried into a product's release decision;
- refusal of invalid instances;
- two disciplines through one contract.

**Does not demonstrate:**
- **Agent capability.** The outputs are fixtures.
- **Discrimination between real models.** Real trials so far are at ceiling.
- **Certification.** Qualification is evidence over tested cases.
- **Refused orders in the workspace.** SO-1005's `evaluation-error.json` stays in the product's records but is not shown in the workspace.
- **Stored baselines across machines.** A stored baseline run is comparable only on the same evaluator runtime. This is why CI re-evaluates baseline outputs.
