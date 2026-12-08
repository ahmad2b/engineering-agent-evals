# Evaluation and execution interoperability: architecture proposal

**Status:** proposal for review; nothing implemented · **Date:** 2026-12-08 · **Refines:** [system-centred-evaluation.md](system-centred-evaluation.md) (its M2 depends on the decisions here)

**Labels:** **[verified]** means read in source or observed. **[inferred]** means follows from verified interfaces but has not been run. **[recommendation]** and **[open]** are as named.

## 0. Summary

**Recommendation: one verification contract, any executor, portable run records.**

- **The foundation owns** problems, evaluators, qualification, the deliverable contract, run records and the workspace.
- **It does not own execution.** Harbor is the recommended executor for agents it already supports. Every other system runs wherever it already runs, and hands back files in one documented layout.
- **No SDK, API server, database or new runtime is justified yet.** The interfaces are a task pack going out, an outputs folder coming back, and a run directory that is a self-contained record any workspace can import.

**Two findings change the earlier plan:**

1. **Problems are coupled to one agent.** **[verified]** Every starter problem's `environment/Dockerfile` installs a pinned Codex CLI (`npm install -g @openai/codex@0.174.0`), and its network allowlist names OpenAI's hosts. `environment/` is part of problem identity (`problem_identity` hashes it). Evaluating Claude Code fairly therefore means changing the problem, which makes its results incomparable with Codex's. **The engineering environment must be separated from the agent harness** before cross-system comparison means anything.
2. **There are two verification paths.** **[verified]** Harbor's in-run verifier (`tests/test.sh` in a separate container) and our evaluator image (`evaluate.py`: verifier plus foundation entry, request tar, identity checks) both exist. The starter records come from re-evaluating Harbor outputs through our evaluator (`harbor-replay`). **[recommendation]** Make our evaluator the only verification of record, and treat Harbor purely as an executor.

## 1. First principles

**The invariant** is engineering verification: given *work* (files) and an *instance*, produce requirement verdicts with evidence. It must not care how the work was produced. **[verified]** This is already true: `evaluate.py run <problem> <work dir>` and the evaluator image take only a request tar.

**What varies** is everything about execution: model, framework, runtime, tools, operating system, orchestration, where it runs, who holds credentials.

**So there are three boundaries, and only three:**

| Boundary | Direction | Content |
| --- | --- | --- |
| **Task material** | foundation → system | Statement, inputs, engineering environment (tools and paths), deliverable spec, limits. Never the evaluator or reference solution. |
| **Deliverables and evidence** | system → foundation | Work files in the stated layout, plus optional execution evidence (trajectory, logs) kept apart from the work. |
| **Run record** | foundation → anyone | Who produced it (system, version, conditions, attempt), against what (set, problem and evaluator identities), the verdicts, and where the work is. |

**The README's objective** is to evaluate *any* system on engineering work and use the evidence to improve it. That implies the foundation must never require a system to be rebuilt as something else (a Harbor agent, an SDK client) just to be evaluated. Adapters are conveniences, not gates.

## 2. Findings

### 2.1 Harbor 0.28.0 (read from the installed package)

| Question | Finding | Label |
| --- | --- | --- |
| Agent interface | `BaseAgent`: `name()`, `version()`, `async setup(env)`, `async run(instruction, env, context)`. `BaseInstalledAgent` adds `install(env)` and runs the agent *inside* the sandbox. | verified |
| Built-in agents | About 45, including claude-code, codex, gemini-cli, aider, cursor-cli, goose, openhands, opencode, swe-agent, mini-swe-agent, devin, **langgraph**, strands. No OpenAI Agents SDK agent. | verified |
| Existing LangGraph app | `-a langgraph --ak project_path=… --ak graph=…` installs the team's own LangGraph project in the task sandbox and runs it. | verified (options read) |
| Custom agent | `-a module:Class`, kwargs via `--ak`, environment via `--ae`. | verified |
| Remote or external agent | No remote-agent type. But a plain `BaseAgent` runs in the Harbor host process and touches the sandbox only through `exec` / `upload_dir` / `download_dir` (as `OracleAgent` does). So a custom agent can call any remote service and upload deliverables. | inferred from verified interface |
| Execution environment | Always a sandbox (Docker/Podman locally; many cloud backends; desktop VMs via cua-cloud/use-computer; custom via `--env module:Class`). No "no environment" mode. Windows support is limited. | verified |
| Task distribution | Tasks are folders (`-p` directory = dataset) or registry/git datasets. `tests/` is uploaded only after the agent finishes; `solution/` only for the oracle. There is no export of task material for running outside Harbor. | verified |
| Deliverable collection | `task.toml artifacts` → `trial/artifacts/` with `manifest.json` (and `workspace/`). | verified |
| Verification | `Verifier` runs `tests/test.sh` (shared or separate container) and parses `reward.json`/`reward.txt`. A `result.json` we write lands in `trial/verifier/` and Harbor ignores it. | verified |
| Attempts | `-k/--n-samples`: each sample is its own trial directory. pass@k is computed in job stats. | verified |
| Storage and viewer | Plain job and trial folders. `harbor view` is a local viewer. `harbor serve` is a local FastAPI + SQLite rollout server. Hub (upload/publish/launch) needs an account. | verified |
| Credentials and network | Passed as environment variables (`--ae`). Allowlist network modes. Per-run host allowances (`--allow-agent-host`). | verified (flag exists); exact semantics open |

**What Harbor gives us for free:** about 45 agent integrations including LangGraph projects, sandboxing, artifact collection, trajectories (ATIF), attempts, concurrency, cloud scale-out, regrade and a local viewer. Rebuilding any of this would be waste.

**Where it conflicts with our adoption goals:**
- **Everything runs in Harbor's sandbox.** A proprietary runtime that cannot be containerised (native Windows CAD, licensed desktop tools, an internal service) needs a custom agent or a custom environment.
- **Its scoring is numeric reward averaging.** It conflicts with "unmeasured is never zero" (our earlier research). We already ignore it.
- **It adds a Python toolchain** and its release cadence to anyone who uses it.

### 2.2 This repository

| Item | Finding | Label |
| --- | --- | --- |
| Problem format | Harbor task folders (`task.toml`, `instruction.md`, `environment/`, `tests/`, `solution/`). Harbor can run them unchanged. | verified |
| Agent in problem identity | Starter `environment/Dockerfile` installs Codex 0.174.0, and `[environment] allowed_hosts` lists OpenAI and npm hosts. Both are hashed into problem identity. | verified |
| Statements bound to a sandbox | Instructions name `/home/user/Desktop`, `/usr/bin/ccx` and `/opt/filter/opamp.lib`. | verified |
| Verification of record | `evaluate.py` builds the evaluator from `tests/` plus the foundation entry. It needs Docker, not Harbor. | verified |
| Harbor-specific code | `collection.py outputs-from-harbor` (job → outputs layout); `scripts/run_agent.sh`; `scripts/evidence.py` (container cleanup); `evalkit` writes a numeric `reward.json` "for Harbor's viewer only"; the UI research pages read `runs/` Harbor jobs. | verified |
| Outputs contract | `<outputs>/<entry id>/work/` plus optional `evidence/`. An absent `work/` means no output. Documented in `collection.py`. | verified |
| Run record | `records/<system>/<version>/<run id>/run.json` + `report.json` + `<entry>/result.json`. Self-contained, and references problems by name and identity. | verified |
| Workspace discovery | Reads the project folder plus configured read-only roots (`--config`, `EVALS_CONFIG`). No import step exists. | verified |

**Coupling verdict:** the evaluation core is not coupled to Harbor. Execution history and problem environments are.

## 3. Alternatives

| | A. Harbor-native | B. External execution (task pack + outputs) | C. SDK in the team's code | D. Evaluation API / server | E. Hybrid of A + B on one contract |
| --- | --- | --- | --- | --- | --- |
| **Adopter effort** | None for 45 supported agents; one class for a custom agent | A loop: read the task, run the system, write files (tens of lines, any language) | Same loop, wrapped | A client plus a server to run and secure | A or B, whichever fits |
| **Local agents** | Yes | Yes | Yes | Yes | Yes |
| **Remote services** | Custom host-side agent | Yes, natively | Yes | Yes | Yes |
| **Multi-agent / native apps / Windows CAD** | Hard: custom environment or desktop VM | Yes: runs where it already runs | Yes | Yes | Yes |
| **Who owns execution** | Harbor | Adopter | Adopter | Adopter | Either |
| **Hidden evaluator** | Late upload | Never exported | Never exported | Server-side | Both |
| **Reproducibility** | Strong: pinned sandbox, trajectories | Adopter's responsibility; recorded as conditions | Same as B | Same as B | Per path, recorded |
| **Results in the local workspace** | Import job → evaluate → run record | Evaluate outputs → run record | Same as B | Needs sync from server | One run-record format for all |
| **Our cost to build** | Small (importer exists) | Small (export + check) | Medium, plus per-language upkeep | High: service, authentication, storage | Small: the sum of A and B |
| **Upkeep** | Track Harbor versions | Stable file contract | Versioned client libraries | Operating a service | Low |

- **C is not justified yet.** Everything an SDK would do is reading a JSON file and writing files to folders. A documented layout plus `./evals outputs check` covers it in any language. Revisit only if adopters repeatedly write the same glue.
- **D is not justified.** Nothing needs a network service: evaluation runs locally or in CI, and records are files. A service only becomes necessary with many remote producers writing to one shared store, which is not an MVP user.
- **F, "bring your own sandbox"** (the adopter hosts our task environment image), is a sub-case of B. The task pack includes the environment definition, so teams can reproduce our toolchain or substitute their own.

**[recommendation] E:** Harbor for agents it supports, external execution for everything else, both producing the same outputs layout and evaluated by the same evaluator.

## 4. Recommended architecture

### Ownership

| Component | Owner | Notes |
| --- | --- | --- |
| Problems (statement, engineering environment, deliverable spec, evaluator, controls, qualification) | Foundation library, or the adopter for private problems | The environment holds **tools and inputs only**; no agent. |
| Evaluation sets | Foundation (`starter`) or adopter (manifests) | Existing `collection@1`. |
| Task material distribution | Harbor (reads problem folders) or **task pack** (new export) | The task pack never includes `tests/` or `solution/`. |
| Execution, credentials, models, tools | **Adopter** (directly or via Harbor) | The foundation never holds model credentials. |
| Deliverable and evidence collection | Adopter writes the **outputs layout**; Harbor's job folder is converted by the importer | Existing layout plus a run-metadata file. |
| Verification of record | **Foundation evaluator image** | Same image locally, in CI and in a product. |
| Run records | Foundation format, stored where the adopter wants (project folder, CI artifact, repository) | Portable directory. |
| Discovery | Workspace reads the project; **`./evals runs import`** brings in a run produced elsewhere | No server and no syncing service. |
| Performance, comparison, improvement | Workspace and foundation comparison | See the system-centred spec. |

### Data flow

```
                   problems/ + set manifest
                     │
   ┌─────────────────┼──────────────────────────────┐
   │ Harbor path      │ External path                  │
   │ harbor run -p …  │ ./evals tasks export SET DIR   │
   │  (any of 45      │  → tasks.json + per task:      │
   │   agents, or     │    instruction, inputs,        │
   │   custom agent)  │    environment, deliverables   │
   │      │           │      │ adopter's system runs   │
   │   job folder     │      ▼ anywhere                │
   │      │           │  outputs/<entry>/work/ (+evidence/) + run-meta
   │ ./evals harbor import JOB --set SET ──┐           │
   └──────────────────────────────────────┼───────────┘
                                          ▼
              ./evals outputs check   (layout, deliverables present, no evaluator files)
              ./evals run SET --outputs DIR --system S --version V [--conditions F]
                    = collection.py evaluate (existing): evaluator image per problem
                                          ▼
              run directory: run.json, report.json, <entry>/result.json (+ work digest)
                    │ local project          │ produced in CI or elsewhere
                    ▼                         ▼
                 workspace  ◀── ./evals runs import <dir or archive>  (verifies identities)
```

### Interfaces

1. **Task pack** (`./evals tasks export <set> <dir>`). **[recommendation]**
   - `tasks.json` lists, for each entry:
     - `id`, `problem`, `problem_identity`;
     - instruction text (and its file);
     - `inputs/` (environment files other than the Dockerfile);
     - `environment` (the Dockerfile and an image reference, so the toolchain can be reproduced);
     - `workdir` (as stated, e.g. `/home/user/Desktop`);
     - `deliverables` (declared paths and the valid example's layout);
     - instance inputs for caller-instance entries;
     - `timeout`;
     - the expected outputs path `outputs/<id>/work/`.
   - It never contains `tests/`, `solution/` or `controls/`.
   - It is plain files, readable from any language.
2. **Outputs** (existing): `<outputs>/<entry>/work/` and optional `evidence/`. Plus a `run-meta.json` with `system`, `version`, `conditions` and `attempt`, so CLI flags are optional and CI can stay declarative. `./evals outputs check` reports missing deliverables before anything is evaluated.
3. **Run directory** (existing `run@1`, `run-report@1`, `result@1`). **[recommendation]** Copy each entry's work (or record its location) with the run, so anyone can re-evaluate it. Make `./evals runs import` refuse records whose problem identity does not match the local problem, or mark them "different problem version".
4. **Harbor import:** `./evals harbor import <job> --set <set> --system … --version …`. It wraps the existing `outputs-from-harbor`, maps each Harbor sample to an attempt, carries the trajectory as evidence and the agent and model into conditions, then runs `./evals run`.
5. **Single deliverable** (unchanged): `evaluate.py run`, the exported evaluator image and the request/result contract.

### Prerequisite: separate the agent from the problem

**[recommendation]**
- Each problem's `environment/` declares the **engineering** toolchain and inputs only: CalculiX, ngspice, the inputs, the working directory.
- The agent CLI and its model-API hosts come from the executor. Harbor installs agents itself (`BaseInstalledAgent.install`) and can add allowed hosts per run.
- **Cost:**
  - new versions of the 7 starter problems, recorded through the existing lineage;
  - requalification (cheap: two problems took 28 s);
  - existing Codex records stay valid history, but are labelled as earlier problem versions.

  Without this, "Claude Code vs Codex" compares different problems.

## 5. Journeys

1. **Claude Code (or any Harbor-supported agent).**
   - **Setup:** install the foundation and Harbor (`pip install harbor`).
   - **Run:**
     ```
     harbor run -p problems/<set problems> -a claude-code -m <model> -k 3 --ae ANTHROPIC_API_KEY=… --allow-agent-host api.anthropic.com -o jobs
     ```
     then
     ```
     ./evals harbor import jobs/<job> --set starter --system claude-code --version <cli version>
     ```
   - The workspace shows the run, three attempts per problem and failures with evidence.
   - **The adopter implements nothing.** The host flag's exact behaviour is **[open]**.
2. **An existing LangGraph app.**
   - **(a) Through Harbor:** `-a langgraph --ak project_path=./my-app --ak graph=designer`. Harbor installs the project in the task sandbox, with CalculiX available. **[verified option names; untested end to end]**
   - **(b) External:** `./evals tasks export starter tasks/`, then a loop in their own code: for each task, give the graph the instruction and the input folder, and write deliverables to `outputs/<id>/work/`. Then `./evals outputs check` and `./evals run`.
   - The adopter writes about 20 lines.
3. **An OpenAI Agents SDK app.** There is no Harbor built-in, so use the external path (b) above. A host-side Harbor custom agent is possible but not recommended unless they also want Harbor's sandbox.
4. **Vector OS's proprietary multi-agent runtime with native CAD.**
   - External path. Their orchestrator reads `tasks.json`, runs on their own machines with native tools, and writes deliverables in the stated formats.
   - They evaluate locally or in their CI (`./evals run`; Docker is needed only for the evaluator), and the results appear in their workspace.
   - **Nothing leaves their environment.** Private problems stay local.
   - **Friction [open]:**
     - statements name Linux paths and specific tools;
     - deliverable formats tied to an open solver (a CalculiX deck) may need an export step from their CAD.

     Problems should state the working directory abstractly and keep formats tool-neutral where engineering allows.
5. **CI before release.**
   - A pipeline step runs the system (path A or B) on the set and evaluates the baseline and candidate outputs in the same job. This is the existing `examples/ci/gate.sh` pattern: the policy decides the exit code.
   - The run directory is published as a CI artifact. A developer runs `./evals runs import <artifact>` (or points `--config` at the artifact folder) to inspect it locally.
6. **A product evaluating one deliverable.** Unchanged: export the evaluator image once, then send request tars. This needs no Harbor, no set and no run.

## 6. Attempts, provenance, failure, privacy

- **Attempts.**
  - Harbor `-k` samples, and external repeats, become separate runs with the same system, version and conditions plus an attempt index.
  - The workspace groups them and shows "k of n". No pass@k and no averages.
  - The comparison rule for attempts (from the system-centred spec) is a foundation rule.
- **Provenance.**
  - Every result carries the problem, evaluator, work and instance identities.
  - The run carries system, version, conditions (model, framework version, executor, configuration digest) and attempt.
  - Harbor imports add the trajectory as evidence and Harbor's agent information as conditions.
  - Work is kept, or located, for re-evaluation.
- **Failure handling** (existing distinctions): no output, refused request, evaluator failure and identity mismatch. Harbor trial exceptions become "no output", with the exception kept as evidence.
- **Privacy and isolation.**
  - The evaluator runs with no network.
  - Task packs never contain evaluators.
  - Credentials stay with the executor.
  - Proprietary deliverables and private problems never leave the adopter's machine or CI.
  - Library problems are open source, so their evaluators are public. "Hidden" protects against the agent reading them during a run, not against training contamination. **[open]** Held-out private sets are a later question.
- **Trust.** An evaluation the adopter runs is trustworthy for their own improvement work. For a claim made to others, the recorded work digest lets anyone re-run the same evaluator on the same work. No attestation service is needed now.

## 7. Smallest milestone that validates the architecture: M2a, "any executor, one evaluation"

1. **Separate the agent from the problem** for the 7 starter problems (new versions), and requalify them.
2. **`./evals tasks export`**, **`./evals outputs check`**, **`./evals run`** (an alias of `collection.py evaluate` that also reads `run-meta.json`), **`./evals harbor import`**, and **`./evals runs import`**.
3. **End-to-end validation with zero model cost:**
   - **(a)** Harbor's `oracle` agent and a scripted Harbor agent on the starter set;
   - **(b)** an external script that copies each problem's valid example from the task pack (standing in for a LangGraph or Vector OS loop);
   - **(c)** a CI-style run produced in another directory and imported.
4. **Workspace:** imported runs appear under their system with attempts. This is the first slice of the system-centred pages.

**Acceptance:**
- The same work evaluated through paths (a), (b) and (c) gives identical results apart from the runtime image ID (the known Docker Desktop finding).
- A task pack contains no file from `tests/`, `solution/` or `controls/`. `outputs check` reports a missing deliverable before any evaluation.
- A Harbor job with `-k 2` imports as two attempts. Its trajectory is shown as evidence.
- A run imported from another directory appears in the workspace. One whose problem identity differs is refused, or labelled as a different version.
- Starter problems contain no agent installation. Their qualification is green. Old records are labelled as earlier problem versions.
- No new service, database or SDK. Existing contracts unchanged. Tests pass.

The capability vocabulary and the system-centred pages follow as M2b, on top of runs that can now come from anywhere.

## 8. Explicitly avoid

- Our own agent runner, agent adapters or sandbox runtime (Harbor exists).
- An SDK, a REST or MCP evaluation API, a results server, a database, accounts, or Harbor Hub as a dependency.
- Adopting Harbor's reward averaging or pass@k as our reporting.
- Per-framework adapters (LangGraph, OpenAI SDK, …) maintained by us. The file contract is the adapter.
- Any path where the evaluator or reference solution is shipped to the system.
- A trace or observability viewer: trajectories are evidence linked from results, not a product surface.

## 9. Open questions

1. Make problem statements tool- and path-neutral (`your working directory`) in the new versions, or keep the sandbox paths and document them in the task pack?
2. Keep Harbor's in-run verifier (`tests/test.sh`) for Harbor's own viewer, or make it a no-op and verify only through our evaluator after import?
3. Copy work into run directories (simple; storage grows) or reference it by digest and location?
4. Is `run-meta.json` a new small contract (`engineering-evals/run-meta@1`), or are CLI flags enough?
5. How should native-tool deliverables, such as a CAD export instead of a CalculiX deck, be handled: format converters owned by the adopter, or problems that accept several formats?
6. Which Harbor versions do we support, and how do we pin them?
