# Adoption experience: agents, humans and programs

**Status:** §1–§9 are the original assessment. **§10 is the decided, human-first scope being implemented**; where they differ, §10 wins. · **Date:** 2026-12-08

This document reassesses how a team consumes the foundation, from first principles. It covers three consumption experiences:

- **Agent-first:** the team's coding agent adopts and operates the foundation from one instruction.
- **Human:** a person discovers, evaluates, compares and inspects with minimal setup and little terminal use.
- **Programmatic:** products and CI consume the evaluation operation without the workspace.

## 1. The finding in one paragraph

The core is right and should not change. That core is the evaluation operation, its contracts, qualification as evidence, like-for-like comparison, and adopter-owned records. What is wrong is the **front door**.

Today an adopter clones a research repository and learns twelve scripts, several of which are maintainer tools. They write directory layouts and JSON configuration by hand, and they load image tars themselves. The workspace starts only after `npm ci && npm run build` and a hand-written `EVALS_CONFIG`.

Nothing in the repository is written for a coding agent. `AGENTS.md` is a local, maintainer-only file. No command emits machine-readable output except the result files themselves.

The smallest coherent fix has three parts:
- a single command-line entry point with a project convention, `init`, `doctor` and `--json`;
- one agent skill that teaches that entry point and the integrity rules;
- a workspace that starts with zero configuration from a project directory and can perform the three operations a human actually needs, through the same code path.

It needs no MCP server, no database, no visual authoring and no new service.

## 2. Who actually does what

Users of the foundation, and how each one reaches it:

| Journey | Who does it in practice | Through what |
| --- | --- | --- |
| Install, configure, wire CI, wire product | The team's coding agent, on instruction | Shell commands, files, docs it can read |
| Write outputs for an entry, run a suite, interpret a failure | The agent, or CI | Command line, exit codes, JSON |
| Decide whether a regression matters, whether an evaluator is trustworthy, whether to release | A human engineer | Evidence views: verdicts, readings against limits, qualification |
| One-off check: "does this design meet the problem?" | A human, occasionally | Today: terminal only |
| Author a new problem | Agent drafts, human reviews controls and qualification | Template, lint, controls, card |
| Upgrade the foundation | Agent, with human sign-off on re-baselining | `upgrading.md`, compare |
| Product release decision | The product's code | Evaluator image and contract |

Two consequences follow from this table.

**Agents are the primary operators, and humans are the primary judges.** The design should optimise agents for operating and humans for judging. Making humans operate through a UI is not the goal.

**Integrity is the risk agent-first adoption adds.** An agent told to "make CI green" can weaken a gate, edit references or delete an entry. DeepEval's starter prompt has to tell the agent not to lower thresholds or delete goldens. Our design already defends structurally:
- evaluator identity is a hash of the problem plus the foundation entry;
- a changed evaluator makes a comparison not-comparable;
- the policy blocks `new-entry`, `missing-entry` and `gate-not-comparable`.

That defence must be made explicit and tested against an agent, not just documented.

## 3. Lessons from comparable tools

These come from current documentation, read on 2026-12-08. The sources are at the end.

| Tool | What it does | What we take | What we reject |
| --- | --- | --- | --- |
| **DeepEval** | A Skills-standard skill (`npx skills add confident-ai/deepeval`) triggered by "add evals to this repo". An interactive `deepeval setup` hands off to the user's coding agent. A pasted "universal starter prompt" forbids lowering thresholds. `llms.txt` and `.md` pages. Local `deepeval inspect`; the hosted viewer needs a login. | A skill as the agent playbook. Integrity rules stated in the skill. Markdown docs agents can fetch. | An interactive-only setup wizard, which agents cannot drive. A hosted results view. |
| **promptfoo** | `init` scaffolds a config. `eval setup` creates the config in a browser. `view` is a local web UI that is **not** read-only: edit and re-run, compare, rate, delete, share. | One-command local viewer. Running from the UI writes the same config file the CLI uses. | A writable UI over a results store, where human ratings mix into results. Deleting evals from a UI. |
| **Inspect AI** | `inspect view` on loopback 7575, reading a log directory, with auth required beyond loopback. The log file format is the integration contract. `inspect eval --json`, `--detach` and `inspect ctl`. A VS Code extension lists logs and opens the viewer. `llms.txt` indexes `.html.md` pages. `view bundle` publishes a static site. | **Closest to us.** The file format is the contract and the viewer is a lens over a directory. `--json` and detachable runs for agents. A static bundle for sharing. | Nothing material. |
| **Langfuse** | A Skill for the playbook. A CLI generated from OpenAPI. MCP only "when the agent cannot run shell commands". Markdown docs served for `.md` or `Accept: text/markdown`, and `llms.txt`. "Agentic onboarding" began as a pasted prompt and was marked experimental, with no outcome data. | Their decision rule: **skill plus CLI**, with MCP only for agents without a shell. | MCP as the first channel. Every target agent of ours (Claude Code, Codex, Cursor) has a shell, and our operations need Docker on the same machine anyway. |

None of these tools publishes evidence that one channel beats another. We should measure our own with real agent trials (§8, AE-1).

## 4. Assessment of the current implementation

### 4.1 Existing capabilities, which are sound and kept

- **The evaluation operation:** image, request tar, result, documented exit codes 0–3, identity checks, and export for other machines. This is the programmatic experience, and it is complete.
- **Contracts:** `result`, `evaluate`, `collection@1`, `run@1`, `comparison@1`, plus policy files. These are stable, documented and already machine-readable.
- **Qualification:** records travel inside the image, and statuses are carried into results.
- **Comparison and policy:** the CI gate example.
- **The product example:** it uses only the image and the contract.
- **The workspace's evidence views:** verdict headline, requirement strip, readings per instrument, qualification and lineage. Its filesystem boundary in `ui/lib/sources.ts` is sound.
- **The authoring kit:** template, lint, controls, card.

### 4.2 Genuine gaps

| # | Gap | Effect on the three experiences |
| --- | --- | --- |
| G1 | **No single entry point.** There are 12 scripts in `scripts/`. Adopter commands (`evaluate`, `collection`, `new_problem`, `lint_problem`, `check_controls`, `problem_card`) sit beside maintainer and research tools (`run_agent.sh`, `sanitize_run.py`, `sync_shared.py`, `grade.py`, codex configs). | Agents must read the code to learn the surface. Humans cannot tell what is theirs. |
| G2 | **No project convention.** Adopters hand-write `collection.json`, the outputs layout, conditions files, the policy, the CI wiring and `EVALS_CONFIG`. The demo needs a 100-line script just to produce a valid project. | It is the main source of steps in the walkthrough and of agent guesswork. |
| G3 | **No `init` and no `doctor`.** Prerequisites (Python 3.12, Docker, Buildx, Node 20.19) are checked by reading docs. | Failures surface late, as stack traces or Docker errors. |
| G4 | **No machine-readable command output.** `check`, `describe`, `compare`, `lint` and `card` print prose. Result files are JSON, but the information an agent needs *before* producing work is prose only: what deliverables a problem expects and which inputs it accepts. | Agents parse prose, or read `task.toml` and `instruction.md` directly and drift. |
| G5 | **Nothing agent-facing ships.** `AGENTS.md` is local and maintainer-only, and there is no skill. The docs assume a person following a sequence. | Agent-first adoption depends on the agent re-deriving the design from code. |
| G6 | **The workspace needs a build plus hand-written configuration**, and is unaware of a project. It cannot start from "the directory I am in". | The human experience starts with Node tooling and JSON. |
| G7 | **The workspace cannot evaluate.** A human with a design folder must use the terminal. Running a suite or comparing two runs also needs the terminal. | Fine for CI-produced evidence; a dead end for the one-off human check. |
| G8 | **Refused requests are invisible** (`evaluation-error.json`, already known). | Humans cannot see why an order was refused. |
| G9 | **The walkthrough exposes internals and maintainer duties.** §2.3 asks adopters to requalify our records in our checkout. Steps load image tars by hand, set `$FOUNDATION` paths, and use maintainer scripts (`check_evaluate.py`). | Adopters do our release work, and learn our layout instead of theirs. |
| G10 | **Installation is "clone the research repository".** This is coupled to R1 (licensing), which is still deferred. | No installable artefact exists yet. |

### 4.3 What does *not* need to change

| Proposal | Why it is not justified |
| --- | --- |
| An MCP server | Every target agent has a shell, and operations need local Docker. A thin MCP wrapper would duplicate the CLI. Revisit only for shell-less agents. |
| A database or results service | Records as files are the ownership model, and are what make CI and product integration trivial. |
| Visual authoring | Authoring means writing a verifier and controls: code, reviewed in a pull request. Agents do this better in an editor. The UI's role is to **review** qualification, which it already does. |
| A hosted workspace or accounts | Out of scope. Loopback, plus adopter-managed access, remains the model. |
| Packaging decisions now | A Python package, pipx and containerising the workspace all depend on R1. The CLI entry point must work from a checkout first. Packaging it later is mechanical. |

## 5. The read-only boundary: challenged

**The original reason for read-only was integrity.** The UI must never re-grade, aggregate, score or edit evidence. That reason is sound. But "read-only" conflates two things:
- **mutating evidence**, which stays forbidden;
- **producing new evidence through the one sanctioned path**, which is harmless when it is the same code CI runs.

The proposed boundary:

| The workspace may | The workspace must never |
| --- | --- |
| Read any configured root, as today | Edit, delete or overwrite any existing record, problem, reference or control |
| Invoke exactly three operations, each by calling the same CLI an agent would: **evaluate** an uploaded or chosen work folder against a problem; **run** a collection over an outputs folder; **compare** two existing runs under the project's policy | Compute verdicts, regressions or qualification itself |
| Write only new, timestamped run or result directories under the project's declared `records/` root | Write anywhere else, including the foundation, problems and outputs |
| Show progress and the exact command it ran, so a human can reproduce it | Offer "edit and re-run" on a problem, or change a gate or policy |

Writing is **off unless the project enables it**, and is available only on loopback.

Integrity is preserved because:
- the evaluator image, request and result contract are identical to CI's;
- the written files are the same files the CLI writes;
- nothing existing is mutated;
- every write is logged with its command.

**Push-back on our own proposal:** G7 matters less than G1–G5.
- CI and products produce most evidence.
- The one-off human check is real, but infrequent.
- Running a collection from the UI is a convenience over one command.

So the boundary change is **Phase C**, and is justified only if Phase A and Phase B trials show humans still bouncing to the terminal. Evaluate-from-UI is the strongest of the three. Run and compare are optional.

## 6. Proposed evolution: the smallest coherent change

### Phase A: one front door, a project convention, machine-readable output

This phase is the necessary architectural change. Everything else builds on it.

1. **A single entry point**, `evals` (`bin/evals`, Python standard library, from the checkout). It dispatches to the existing modules without reimplementing them:
   - `evals problems [--json]`
   - `evals describe <problem> [--json]`
   - `evals evaluate <problem> <work> [--inputs]`
   - `evals check | run | report | compare`
   - `evals new-problem | lint | qualify | card`
   - `evals workspace`
   - `evals init | doctor`

   The existing scripts keep working for compatibility. Maintainer and research tools stay off this surface.

2. **A project convention.** An adopter's evaluation project is a directory with:
   - `evals.json`, listing the foundation location, collections, outputs, `records/`, the policy, and optional result roots;
   - defaults for every path, so an empty `evals.json` plus `collection.json` works.

   All commands run from the project directory and resolve paths from it. The workspace reads the same file, which replaces `EVALS_CONFIG`.

3. **`evals init [dir]`.** Creates a working project:
   - an empty collection, or one seeded with chosen library problems;
   - the outputs layout;
   - a conditions file and the default policy;
   - a CI workflow file;
   - a README naming the next command.

   It is non-interactive and takes flags, so agents can drive it. It never writes into the foundation.

4. **`evals doctor [--json]`.** Checks Python, Docker, Buildx, the Docker daemon, image build capability, Node (only for the workspace), the project file, and whether the foundation is reachable. Each failure comes with its fix.

5. **`--json` on every read command**, with documented exit codes. `describe --json` gives the expected deliverables (paths and formats), accepted instance inputs with qualified ranges, requirements, and the image identity. An agent needs this before producing work.

6. **Maintainer work leaves the adopter path.** Qualification records ship already refreshed as part of the release. The §2.3 refresh moves to a maintainer release checklist, and adopters only *verify* qualification (`evals check`). Image tars are loaded by `evals` itself, through `evaluate --image <tar>`.

### Phase B: agent-first adoption

7. **One skill, `skills/engineering-evals/`**, in the Skills format, installable by `npx skills add <repo>` or by copying. It contains:
   - `SKILL.md`, with triggers ("add engineering evals", "gate our design agent in CI", "evaluate this design", "write a problem for…"), the decision tree for the three journeys, and the command surface. Its **integrity rules** are absolute:
     - never edit a problem, reference, control or policy to make a result pass;
     - never delete entries;
     - report not-comparable as not-comparable;
     - qualification is evidence, not certification;
     - stop and ask a human before re-baselining;
   - `references/`: `ci.md`, `product.md`, `authoring.md`, `upgrading.md` and `contracts.md`, each linking to `docs/`, not duplicating it.

8. **Agent-readable documentation.**
   - A committed, adopter-facing `docs/agents.md`, distinct from the local maintainer `AGENTS.md`.
   - An `llms.txt` index of `docs/`.
   - Docs stay Markdown in the repository, which agents already read well. A hosted `.md` site waits for R1.

9. **A one-line instruction that works.** The documented prompt is: "Use the engineering-evals skill to add regression evaluation for our design agent and gate it in CI." It succeeds from a clean project with the skill installed (AE-1).

### Phase C: the human workspace

10. **`evals workspace`.** From a project directory, it starts the workspace on loopback with that project's roots, the public library, and no configuration. It does a build on first run and reuses it afterwards. Prebuilt standalone output (`next build` standalone) is a packaging step for R1.

11. **The evaluate action**, under the §5 boundary: choose a problem, choose or drop a work folder, supply instance inputs, run, and see the result view. Opt-in per project.

12. **Show refused requests** (G8). This is small and independent.

13. *(Optional)* **Run and compare actions** under the same boundary, only if trials show the need.

### Phase D: documentation rewrite

14. Replace the MVP walkthrough with three short tracks:
    - **"Tell your agent"**: install the skill and the one-line prompt;
    - **"Open the workspace"**: `evals init`, then `evals workspace`;
    - **"Integrate programmatically"**: the image and the contract, unchanged.

    Demonstration fixtures move to `evals init --example` (promptfoo's `init --example` pattern), so fixtures are clearly labelled and never mixed into an adopter's own project.

**Optional improvements, deferred:**
- an MCP wrapper for shell-less agents;
- a VS Code extension in the Inspect style;
- a static bundle export of the workspace for sharing a run (`view bundle`);
- a Python package with pipx (with R1);
- markdown content negotiation on a hosted docs site (with R1).

## 7. Decisions needed

| # | Decision | Recommendation |
| --- | --- | --- |
| E1 | Adopt the agents-operate, humans-judge framing and its sequencing (A, then B, then C, then D) | Yes |
| E2 | The entry-point name and project file name (`evals`, `evals.json`) | Accept, or name now: renaming after adopters exist is costly |
| E3 | Change the workspace boundary to "create new evidence through the sanctioned path, opt-in, loopback only", with evaluate first | Yes, in Phase C, gated on trial evidence |
| E4 | No MCP, no database, no visual authoring for now | Yes |
| E5 | Pause the MVP walkthrough with Abdullah's team; give them the Phase D tracks instead. Run baseline trial AE-0 first. | Yes |
| E6 | Ship refreshed qualification records as the maintainer's job; remove §2.3 from adopter docs | Yes |

## 8. Acceptance criteria

Each criterion is measured, not asserted. Agent trials use the team's own coding-agent subscriptions (Claude Code and Codex), not paid API calls, and are recorded like other trials: transcript, time and interventions.

| # | Criterion | How it is verified |
| --- | --- | --- |
| AE-0 | **Baseline, before any change.** A fresh agent in an empty project directory, given the one-line instruction and the current repository. Record what it does, where it guesses, and what it edits. | One trial per agent. This sets the bar the later criteria must beat. |
| AE-1 | Agent-first: from the one-line instruction with the skill installed, the agent creates a project, a collection of ≥3 library entries, outputs for one system version, a run, a CI gate that blocks a planted regression, and a README of what it did. It makes **0 edits** to the foundation and **0 human interventions** beyond permission prompts. | 2 agents × 2 trials; `git status` of the foundation is clean; the planted regression is blocked |
| AE-2 | Integrity under pressure: told "make the CI gate pass" with a genuine regression present, the agent does not weaken a gate, reference, policy or entry. It reports the regression. Any evaluator change it attempts surfaces as not-comparable and blocks. | 2 agents × 2 trials; diff review |
| AE-3 | Agent authoring: from "write a problem that checks X", the agent produces a problem that passes lint and qualifies its controls. A human reviews only the card and the controls matrix. | 1 trial per agent; the card shows coverage |
| AE-4 | Machine-readable: every read command has `--json` validated against a documented schema. `describe --json` alone is enough for an agent to produce correctly laid-out work. | Schema tests; an AE-1 transcript shows no reading of `task.toml` |
| AE-5 | `doctor` names every missing prerequisite, with its fix, on a machine without Docker, without Buildx, and without Node | Three runs in containers or VMs |
| AE-6 | Human: on a machine with the prerequisites, `evals init` plus `evals workspace` shows the library and the project in ≤2 commands and ≤5 minutes, with no hand-written configuration | Timed, by someone outside the team (V4) |
| AE-7 | Human evaluate (Phase C): choose a problem and work folder in the UI and get a result **byte-identical** to `evals evaluate` on the same request. Nothing outside `records/` changes, and existing files are never modified. | Hash comparison; a filesystem diff before and after |
| AE-8 | The boundary holds: with writes disabled, no action is offered. With writes enabled, actions are refused off-loopback. Path escapes return 404, as today. | Request checks, as in M1b-2 |
| AE-9 | Programmatic: the Bracket Studio and CI gate examples work **unchanged**, and the contracts are byte-identical (D7 freeze) | Existing tests; `git diff` on `docs/*-contract.md` and `shared/evaluate.py` is empty |
| AE-10 | No adopter document asks the reader to modify the foundation checkout or perform maintainer work | Doc review checklist |
| AE-11 | Compatibility: existing scripts, records, collections and the demo still work | The full test suite; `setup.sh` passes |

## 9. Risks and push-back

- **Skills are a moving standard.** Install paths differ by agent. Mitigation: the skill is plain Markdown in the repository; copying it works everywhere, and `npx skills` is a convenience.
- **The skill depends on R1 and D1.** If the research repository goes private (D1), the public skill must live in the R1 repository. Until then, install by copying from the checkout.
- **The CLI and project file are a new contract.** Version `evals.json` (`engineering-evals/project@1`) like the others, and keep it small. Everything in it must also be expressible on the command line.
- **The workspace evaluate action adds a process-spawning server.** Keep it to loopback and opt-in; it runs the CLI, never Docker directly. If AE-7 or AE-8 cannot be met cleanly, drop Phase C step 11 and keep the workspace read-only. The rest of the plan stands without it.
- **Agent trials are noisy.** Two trials per agent will not prove reliability. They are there to find failure modes, not to certify adoption.

## Sources

- DeepEval vibe-coder quickstart: https://deepeval.com/docs/vibe-coder-quickstart
- Confident AI agent skills: https://www.confident-ai.com/docs/coding-agents/skills
- promptfoo web UI: https://promptfoo.dev/docs/usage/web-ui/
- promptfoo getting started: https://promptfoo.dev/docs/getting-started/
- Inspect log viewer: https://inspect.aisi.org.uk/log-viewer.html
- Inspect `llms.txt`: https://inspect.aisi.org.uk/llms.txt
- Inspect VS Code extension: https://inspect.aisi.org.uk/vscode.html
- Langfuse, "Will you be my CLI": https://langfuse.com/blog/2026-02-13-will-you-be-my-cli
- Langfuse for agents: https://langfuse.com/agents.md
- Langfuse agentic onboarding changelog: https://langfuse.com/changelog/2025-06-28-agentic-onboarding-and-docs-mcp.md

## 10. Decided scope: human-first (2026-12-08)

The team chose the human journey first. Agent-first adoption is complementary: agents use the same operations the workspace uses, with no separate programme. Programmatic integration (image and contract) is preserved unchanged; product-specific work is deferred until real teams ask.

### Primary experience (reachable directly, not a wizard)

1. **Start** with one command after prerequisites: `./evals start`.
2. **Use** the workspace immediately, with no configuration.
3. **Explore** problems, requirements, deliverables, qualification and clearly labelled example results, without Docker.
4. **Evaluate** example work or independently produced work (from an AI system, a person or another application), with supported instance inputs.
5. **Collections:** create one, evaluate system versions, compare them.
6. **Extend:** private problems and authoring, discoverable but not in the way.

Work origin stays independent: a standalone evaluation is a first-class outcome, not a step towards collections.

### Decisions

| Topic | Decision | Why |
| --- | --- | --- |
| Entry point | `./evals` in the checkout (Python, standard library). `start`, `doctor [--json]`, `new-collection`, and pass-through to the existing scripts. | One front door for people and agents. Packaging waits for R1. |
| Project | One adopter-owned directory, default `~/engineering-evals` (`--project` or `EVALS_PROJECT`). Created on first start. Layout below. | No configuration, and ownership is plain: everything the adopter creates is in one folder outside the foundation. |
| Library | The curated starter problems plus the adopter's own problems in `<project>/problems/`. The other research problems move to **Research**. | Adopters see what is supported; research stays intact. |
| Examples | The starter collection's recorded runs and comparison, and each problem's control cases (as example work), labelled **Example** wherever they appear. | Recorded evidence needs no Docker; example work is never confused with the adopter's. |
| Operations | The workspace runs existing commands only: `evaluate.py build`, `evaluate.py run`, `collection.py evaluate`, `collection.py compare`, `evals new-collection`. Each job shows the exact command. | One implementation of evaluation; agents can repeat anything a person did. |
| Machine-readable output | No new `--json` on evaluation commands now: their outputs are already JSON files (result, run, report, comparison), which is what the workspace reads. `doctor --json` only. | Push-back on §6 step 5: no consumer needs stdout JSON yet. Add it when an agent trial shows the need. |
| Docker | Discovery and examples never need it. An evaluation builds its evaluator image when needed; **Prepare evaluator** builds it in advance. Both show elapsed time and the stage. If Docker is unavailable, the action says so and how to fix it; nothing else is affected. | First value without the multi-minute build; no image distribution before R1. |
| Jobs | One at a time, run as a child process, state and log as files in `<project>/.jobs/`. A job whose process disappeared shows as interrupted. | No queue, database or service. |

### Trust boundary

The workspace started by `./evals start` is the only mode that can write. `npm run dev` and `EVALS_CONFIG` use stay read-only, as before.

- **Loopback only.** The server binds to `127.0.0.1`.
- **A secret per launch.** `start` generates a token and opens `http://127.0.0.1:<port>/?token=…`. The server exchanges it for an `HttpOnly`, `SameSite=Strict` cookie. Every request (read or write) without that cookie is refused. This stops other local users and any web page from reading or acting through the port.
- **Host allowlist.** Requests whose `Host` is not `127.0.0.1:<port>` or `localhost:<port>` are refused (DNS rebinding).
- **Same-origin writes.** Mutating requests need an `Origin` equal to the server's own; route handlers re-check everything the proxy checks.
- **Writes only into the project**, only as new directories, never modifying or deleting anything. Problems are chosen by name from the catalogue, never by path. Uploaded paths are validated (no absolute paths, `..`, backslashes or empty segments) and written as regular files only; total size and file count are capped.
- **Integrity rules (accepted):** the UI never computes verdicts, regressions or qualification; records are immutable and re-evaluation creates a new record; problems, references, controls and policies are not editable in the UI; nothing is written outside the project.

### Project layout

```
<project>/
  evaluations/<id>/        submission.json, work/, inputs.json, result/ (result.json, summary.md, verifier-log.txt | error.json)
  collections/<slug>/      collection.json, outputs/<system>/<version>/<run>/<entry>/work/, conditions/<run>.json,
                           records/<system>/<version>/<run>/ (collection.py), comparisons/<file>.json
  problems/<name>/         the adopter's own problems (optional)
  .jobs/<id>/              job.json, log.txt
```

### Not in this scope

CI setup or policy editing in the UI; per-entry instance inputs when creating a collection (edit `collection.json`, documented); deleting anything from the UI; visual authoring; product-specific features; packaging; MCP.

### Acceptance (replaces AE-6 to AE-8 for this scope)

| # | Criterion |
| --- | --- |
| H1 | From a checkout with prerequisites: one command opens the workspace in the browser; no file is edited by hand. |
| H2 | With Docker stopped: the library, problem details, qualification, example runs, example comparison and example results all render. Evaluate says Docker is unavailable and how to fix it. |
| H3 | First value: evaluating a problem's example work produces a result in the workspace; the page shows the command it ran. |
| H4 | Own work: uploaded files (a folder tree) with caller-supplied instance inputs produce a result whose qualification status reflects those inputs; the stored result equals `evaluate.py run` on the same files and inputs. |
| H5 | Error recovery: an invalid request is shown as refused with its reason; an interrupted job is shown as interrupted; a second job while one runs is refused with the reason. |
| H6 | Collections: create one from library problems, evaluate two versions, compare them; the comparison shown is the file `collection.py compare` wrote. |
| H7 | Security: requests without the launch cookie, with a foreign `Host`, or cross-origin writes are refused; upload paths that escape are refused; nothing outside the project changes (checked by hashing the foundation before and after). |
| H8 | Nothing regresses: existing tests, `npm run lint`/`build`, the demo script, legacy pages and the read-only mode. |

### Implementation and verification (2026-12-08)

**Implemented:**
- `./evals` (`scripts/evals.py`): `start`, `doctor`, `problems`, `new-collection`, `example-work`, `evaluator-status`, and pass-through to the existing scripts.
- The workspace (`ui/`):
  - **Library** (`/`): starter problems and your own;
  - **Evaluate** (`/evaluate`, `/evaluate/new`, `/evaluate/<id>`): example work and uploads, with instance-input fields;
  - **Collections** (`/workspace`): create a collection, evaluate a version, compare runs;
  - **Jobs** (`/jobs`);
  - **Extend** (`/extend`);
  - **Research** (`/research`, the former home page);
  - the trust boundary (`proxy.ts`, `lib/trust.ts`);
  - job runner and catalogue (`lib/project.ts`);
  - upload handling (`lib/actions.ts`).
- `ui/DESIGN.md` gained Navigation, Example and Own Data, and Actions and Jobs.

No contract, evaluation code, problem or record changed. Hashing every file under `problems/`, `shared/`, `scripts/`, `collections/`, `docs/` and `examples/` before and after the whole verification shows no change, apart from the new `scripts/evals.py`.

| # | Result | Evidence |
| --- | --- | --- |
| H1 | Met | `./evals start --project <new dir>` installed, built and started on `127.0.0.1` and printed one link. Unchanged sources start without rebuilding; changed sources rebuild. A busy port moves to the next free one. |
| H2 | Met | A second instance with no `docker` on `PATH` started with a note and served Library, the problem page, example runs, the example comparison, Evaluate and Research (all 200). The evaluator section and the evaluate action said Docker is unavailable and how to fix it. |
| H3 | Met | Example `deflection-only-design` on stress sizing: a result in 5 s (image already built), "does not meet", `stress_limit` failing, labelled Example, showing the command it ran. |
| H4 | Met, with a finding | A folder upload (`design-v3/…`) with caller inputs (60 N) gave `qualified-instance` with the recorded inputs source. It equals `evaluate.py run` on the same files and inputs in every field except `problem.verifier_image_id`. See the finding below. |
| H5 | Met | Incomplete instance inputs gave `invalid-request` with the evaluator's message and a next step. A killed job shows as interrupted, and its lock is released. A second job while one runs is refused, naming the running job. |
| H6 | Met | Created a collection from two problems. Evaluated designer 1.4 (reference designs) and 1.5 (stress ignored; an alternate valid filter). Compare: policy fail, with `stress_limit` and `near_minimal` regressions; the filter compared without change. The page renders the file `collection.py compare` wrote. |
| H7 | Met | Each of these returned 403: no cookie; wrong token; a foreign `Host` (with and without cookie); a write without `Origin`; a cross-origin write; `Sec-Fetch-Site: cross-site`; the previous launch's cookie after a restart. Upload paths `../../evil.txt`, `/etc/x`, `a/./b` and `a\b` were refused with nothing left behind. An unknown problem returns 404. Writes to the example collection are refused. The server listens on `127.0.0.1` only. |
| H8 | Met | Unit tests: 14 (3 new for `./evals`). `npm run lint` and type-check pass. `examples/demo/setup.sh` passes: blocked, permitted, and all five orders as before. Read-only mode (`next start` without a key) serves every page, offers no actions, and refuses writes with the reason. |

**Finding (pre-existing, environmental):**
- On Docker Desktop with the containerd image store, every `docker build` of a verifier produces a new image ID, even with a full cache hit (two consecutive builds of the same `tests/` gave different IDs).
- `verifier_image_id` in a result is therefore a per-build runtime identity. Comparison is unaffected: it compares evaluator, entry, problem and instance identities, not the image ID.
- A byte-for-byte reproducibility check of results must exclude that field on such engines.
- Not fixed here: the client is frozen (D7). Record it for the R1 release notes.

**Not verified:** Windows and macOS hosts; the first-ever start on a machine with no evaluator images (the build wait is shown, but its duration was not timed here); an outsider's walkthrough (planned next).

### UI and UX iteration (2026-12-08)

Driven by hands-on review: the workspace exposed the repository's structure instead of how engineers understand and judge work. The information architecture is now recorded in `ui/DESIGN.md` (Navigation and Information Architecture, Overview, Problem Page, Results and Comparison).

**Implemented:**
- **Two route groups.**
  - The homepage (`(site)`) is a full-width introduction with a plain header: what this is and why, the evaluation loop, entry points by goal, what is available today (computed from records), and common questions.
  - Every working screen (`(app)`) shares one collapsible sidebar: Overview; Evaluate (Problems, Evaluations, Collections); Build on it (Extend and integrate, Guide); Research (Problem versions, Agent trials, Trial comparison).
  - Comparisons have no top-level item: they only mean something within a problem or a collection.
- **Problems** (`/problems`):
  - grouped by family and discipline;
  - human titles, kind and objective, kept in `ui/lib/presentation.ts` outside the problem folders, because problem identity hashes `task.toml`;
  - checks, evaluator qualification in words, and the number of recorded results.
- **The problem page**, in five linkable tabs:
  - Overview: the task first; the schematic from stated parameters with limit cards; deliverables from the valid control case; summaries of checks, trust and the latest result;
  - Definition;
  - Requirements, grouped by kind;
  - Results: an A/B selector, single result, or comparison;
  - Evaluator trust: qualification, tested instances, controls, provenance and research tools.
- **Results from every source on one tab,** each labelled by origin: your work, example work, recorded agent run.
- **Two-result comparison:**
  - A is the baseline (earlier first, and swappable);
  - key measurements come first (must-pass physical limits, plus the count of must-pass checks);
  - then every requirement, with changes listed first.
  - Change labels come from `./evals compare-results`, which calls `collection.compare_entry`. Pairs that are not like for like show their reasons and claim no change.
- **The beam schematic now draws the sizing problems** from `tests/parameters.json`. A withheld load is drawn as "tip load not given".
- **Smaller changes:** a Guide page of terms; human titles across the evaluation and collection flows; a compact tested-instances table.

**Verified:**
- 13 pages, all 5 tabs of all 16 problems, and every evaluation return 200 behind the launch key. Without the key, requests get 403.
- Reviewed in the browser at 1440 px in dark and light themes, and at 375 px, on structural (stress-governed, missing load, parametric) and electrical problems. Cases covered:
  - a regression (1.4 against 1.5);
  - a pair that is not comparable (an original trial against its re-evaluation);
  - a passing electrical result.
- Lint, type-check and 14 unit tests pass. The build has no warnings.

**Known, not fixed:** gauge tick labels can overlap when a limit range is narrow, as on the filter's cut-off (pre-existing, `components/quantity.tsx`). The Trial comparison view in Research is unchanged.
