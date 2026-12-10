# Adopter journeys: from "we built an agent" to evidence

> **Start with MCP if your agent runs on the same machine.** The workspace's **Connect an agent** page connects it in one line; it then takes tasks and submits deliverables itself, and results appear under **Evaluations** (see the [README](../../../README.md#try-it)). The journeys below are the command-line and task-pack routes: for CI, for agents running elsewhere, and for batch runs over a suite.

For a team that already has a working engineering agent and wants to see what it can actually do. Each journey has a diagram: a simple main line, with the technical detail of each step around it. The diagram sources (`.mmd`) are the source of truth; the `.excalidraw` files open at excalidraw.com for annotating during a walkthrough.

## The product in one minute

**Your agent is a new engineer, and this is its independent design review.** We don't watch how it works. We inspect what it hands in, with real engineering instruments, against requirements written down in advance. And we have tested the inspector itself, on designs we know are right and designs we know are wrong.

Three nouns explain everything:

| Noun | What it is | Analogy |
| --- | --- | --- |
| **Problem** | A real brief, the toolchain it needs, and an instrument (verifier) that measures each requirement | A test specification plus a calibrated test rig |
| **Run** | One attempt by one system version on a set of problems, declared by you: system, version, conditions | A test campaign with its lab notebook |
| **Result** | Per requirement: pass, fail or unmeasured, with the value, the limit and the instrument that measured it | A test report, not a score |

**What makes it different:**
- **Agent-agnostic.** The evaluator only ever sees the work. Codex, Claude, your agent, a person and a product's output are judged identically.
- **Evidence, not a grade.** "Fails deflection: 0.113 mm against a 0.03 mm limit, CalculiX FE" instead of "62%".
- **Honest about its limits.** Qualification states how far the evaluator was tested, and an instrument that breaks reports *unmeasured*, never a pass.
- **Comparisons are like for like, or refused.** Different agents can be compared; different yardsticks cannot.

**What it is not:** an agent framework, a sandbox for your agent, or a certification. Your agent keeps running where it runs today.

![The product on one page](0-product-map.png)

Source: [0-product-map.mmd](0-product-map.mmd)

## Before any journey

One machine with Python 3.12, Docker with Buildx, and Node.js 20.19 or newer (for the workspace's first build). Then, in the foundation checkout:

```sh
./evals start
```

`doctor` names anything missing, along with the fix. Your own work lives in `~/engineering-evals` (or `--project DIR`), outside the checkout.

## Journey 1: your agent on our problems

**Question it answers:** "How does our agent do on independent engineering problems we didn't write?"

![Journey 1](1-your-agent-on-our-problems.png)

Source: [1-your-agent-on-our-problems.mmd](1-your-agent-on-our-problems.mmd)

1. **Choose problems.** Start with `starter`: beam sizing, release decisions and an anti-alias filter, fast to evaluate. The problem cards show each requirement, its instrument and its qualification.
2. **Export tasks.** `./evals tasks export starter pack/`. The pack holds each task's instruction, its inputs with where they go, the environment Dockerfile and working directory, the deliverables and a timeout. It never contains the evaluator or the solutions.
3. **Run your agent.** This is the only integration work, and it's yours: read `tasks.json`, run the agent on each task, copy its work to `outputs/<task>/work/` and its trajectory to `outputs/<task>/evidence/`, and write `outputs/run-meta.json` (system, version, conditions, attempt). `examples/interop/scripted_executor.py` is the whole boundary in about 50 lines. `codex_cli_executor.py` shows a real agent run inside the task's own toolchain, with a zero-cost preflight before any model call. Harbor users run `harbor run`, then `./evals harbor import`.
4. **Evaluate.** `./evals outputs check starter outputs/` warns about missing deliverables but never blocks. Then `./evals evaluate-outputs starter outputs/`. Each problem's evaluator image is built once and cached. A task that delivered nothing is recorded as *no output*, not as a failed design.
5. **See how it performed.** The run overview shows:
   - counts: all pass, failed, unmeasured or no output;
   - the same counts by tag;
   - every failure with its value, limit and instrument;
   - objectives against the problem's reference;
   - a notice if nothing failed, because a perfect score on easy problems says little.

   Each result links the submitted work and the agent's trajectory.

**Effort:** the executor wrapper is the main work, typically an afternoon. Evaluation of the starter set takes minutes.

## Journey 2: bring one or two of your own problems

**Question it answers:** "How does it do on *our* engineering, judged as rigorously as yours?"

![Journey 2](2-bring-your-own-problems.png)

Source: [2-bring-your-own-problems.mmd](2-bring-your-own-problems.mmd)

1. **Scaffold.** `./evals new-problem <name>` creates a complete working problem in your project: brief, environment, verifier, solution, controls. You edit; you never start from blank.
2. **State the task.**
   - `instruction.md`: the brief, with units, filenames, schemas and tolerances.
   - `task.toml`: family, version and the deliverables list.
   - `environment/Dockerfile`: the tools your engineers use.
3. **Build the instrument.**
   - `tests/requirements.json` declares each requirement as a gate, reporting, process or objective, with limits and dependencies.
   - `tests/grade.py`, written with `evalkit`, measures and gives one verdict per requirement.
   - The verifier image must let its default user reach and write the workspace and `/logs/verifier` (see [verifier image requirements](../../evaluate-contract.md#verifier-image-requirements)). Every evaluation checks this first and names the fix.
   - Optionally, `instance.json` turns one problem into a family of variants: loads, materials, dimensions.
4. **Calibrate.** Add controls:
   - a valid design;
   - an awkward but allowed one;
   - one known failure for each judged requirement.

   `./evals lint`, then `./evals qualify` writes the qualification record, and `./evals card` publishes what the problem checks and how far it was tested.
5. **Collect and evaluate.** `./evals new-collection "Vector suite" --problem <yours> --problem <library>`, with your own tags (discipline, risk, customer). Then Journey 1, unchanged.

**Already have trusted checks?** Keep them. Your verifier can write `result@1` with a `verification` block:
- `by`
- `environment`
- `independent_of_system`
- `qualification`

The workspace shows that provenance beside our evaluator's records, never ranked against them ([result contract](../../result-contract.md)).

**Effort:** a simple problem took minutes to scaffold and seconds to qualify in our rehearsal. A real one is real engineering work: the controls are what make the verdicts trustworthy.

## Journey 3: compare with Codex or Claude

**Question it answers:** "Is our agent better than a general-purpose coding agent at *this* work, and where exactly?"

![Journey 3](3-compare-with-codex-or-claude.png)

Source: [3-compare-with-codex-or-claude.mmd](3-compare-with-codex-or-claude.mmd)

1. **Fix the yardstick.** One collection for every system, so problems, evaluators and instances are identical.
2. **Run your agent** with three or more attempts. One attempt is an anecdote. Declare what differs as conditions: model, framework, prompt.
3. **Get reference runs.** Pick one:
   - **Shipped Codex runs** (`demo`, `model-upgrade`) keep their submitted work. Run `./evals runs reevaluate` on them locally: no model calls and no cost.
   - **Codex CLI on the same task pack:** `examples/interop/codex_cli_executor.py`. Needs a Codex login; paid.
   - **Harbor:** `harbor run -a codex` or `-a claude-code` on a dataset folder of task symlinks, then `./evals harbor import --system <name> --version <v> --condition KEY=VALUE`.
4. **Evaluate everything on one machine,** so the verifier runtimes match. Runs evaluated elsewhere are re-evaluated from their retained work, with no agent needed.
5. **Compare** on the Versions page, or with `./evals compare-versions --a <runs> --b <runs>`. Results that aren't like for like (problem, evaluator, entry, instance, verifier runtime) are marked not comparable rather than compared. Comparing different agents is valid: differing conditions are shown, never blocking.
6. **Read the difference.**
   - **Per requirement:** k of n attempts passed on each side, classified as improved or regressed in every attempt, partly, variable, or unchanged.
   - **Objectives:** shown as measured values. For example, bridge stiffness per volume went from 0.017 to 0.051 in our demo.
   - **Evidence:** every change opens to its evidence, down to the measurement.
   - **No statistical significance is claimed.**

**Cost:** zero with the shipped Codex runs; one paid agent run per attempt otherwise.

## How it fits into a bigger system

The same evaluation serves three places in an engineering AI team's stack:
- **Development:** the workspace and `compare-versions`, for "did this change help, and where?"
- **CI:** `examples/ci/gate.sh` with a `policy.json` blocks a release when a gate regresses. Exit 0 permits it, 1 is a policy violation, 2 is an evaluation error.
- **Product:** evaluate a customer's design before it is released (`examples/product-integration`).

One problem definition, one evaluator, one result contract across all three: an evaluation written once for research also gates releases and protects customers.

## Friction to say out loud

- **Docker is required to evaluate.** Your agent doesn't need it. Heavy toolchains are big: the multi-tool CAD problem's image is about 10 GB on first build.
- **Writing a rigorous problem is real work.** The controls are the price of trusting a verdict.
- **Small samples mislead.** The demo runs have one attempt per side. Show k of n, and plan for repeats before deciding.
- **Licences:** the bridge and sensor-pod problems derive from EngiWorld (MIT), and their public redistribution is still an open decision. They are fine for a private demonstration.
