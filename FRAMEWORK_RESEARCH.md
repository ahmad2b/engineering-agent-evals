# Framework research: Harbor, Inspect AI, or a minimal independent harness

7 December 2026. Question: should the project build on Harbor, or keep a minimal independent harness? Evidence comes from reading primary sources and running one existing engineering task through both Harbor and Inspect AI with **no model calls**. Experiment files: [`experiments/framework-harbor/`](experiments/framework-harbor/). This is a discussion document, not a decision.

**Labels:** **observed** = I ran it or read the source. **docs** = stated in official documentation, not tested here. **judgement** = my assessment.

The experiment below is historical. Current grading uses contract v1 and the problem-local scripts, with the vendored helper and Harbor run folders. See [ARCHITECTURE.md](ARCHITECTURE.md) for the adopted boundary.

## 1. Short answer

**Recommendation (judgement): adopt Harbor's task *format* and use its runner for agent experiments, but keep everything that defines "good engineering work" in our own small, framework-independent grading layer.** Don't build our own runner or agent integrations. Don't adopt Harbor's scoring semantics, RewardKit, Hub or hosted services.

Why:
- The format costs little and locks in little. A task is plain files (`instruction.md`, `task.toml`, Dockerfiles, `tests/test.sh`). Porting the bridge task took 57 non-blank lines of Harbor-specific glue. The same directory also ran unchanged under Inspect AI.
- Harbor already gives us the hard runtime parts: isolated verifier sandbox, artifact capture with sanitising, regrade without rerunning the agent, error classes that say whether a reward counts, about 50 named agents (mostly CLI integrations), ATIF trajectories, and cloud scale-out.
- Harbor's scoring layer conflicts with the project's principles. It treats an unmeasured dimension as 0 and averages every dimension. That is the opposite of "report unmeasured, never hide a critical failure". We'd override it anyway.
- What makes this project distinctive is validated verifiers, requirement-level verdicts, independent physics, controls and truthful-reporting checks. No framework provides those. We build them regardless, so they should not depend on any framework.

## 2. What was tested

| Item | Version / source |
| --- | --- |
| Harbor | 0.28.0 (PyPI), source `harbor-framework/harbor` @ `8886129` (2026-12-04), Apache-2.0 |
| Inspect AI | `inspect-ai` 0.3.295 (PyPI), MIT |
| inspect-harbor | 1.0.0 (PyPI, Meridian Labs): runs Harbor tasks in Inspect |
| Task | EngiWorld `design-optimization/cli/openscad/task-03` @ `e10788b` (cable-tray bridge, validated in experiment 02) |
| Tool image | `ee-openscad-bridge:0.1` (OpenSCAD 2021.01, trimesh 5.2.2); FE verifier adds CalculiX 2.21 and gmsh 4.12.1 (Ubuntu 24.04 packages) |
| Agents | Harbor `oracle` (reference solution), `nop`, and our scripted agent (fixed SCAD designs). Inspect: `inspect_harbor/oracle` and a scripted solver, with `mockllm/model`. No paid or real model calls. |
| Setup | `uv` venvs in the scratchpad; Harbor installed in 23 s and Inspect in 17 s (fast network this time). Docker local. |

## 3. Harbor in practice: the bridge task

### 3.1 Task format (observed)
```
tasks/openscad-bridge-03/
  instruction.md          EngiWorld instruction, verbatim
  task.toml               artifacts, timeouts, agent user, network off, separate verifier
  environment/Dockerfile  FROM ee-openscad-bridge:0.1 + the 3 inputs   (6 lines)
  solution/solve.sh       oracle: reference SCAD -> openscad export
  tests/Dockerfile        verifier image (+ CalculiX, gmsh), tests baked in
  tests/test.sh           -> python3 grade.py
  tests/engiworld_eval.py unmodified upstream verifier
  tests/grade.py          our multidimensional wrapper (framework-independent)
  tests/fe_grade.py       our FE check (framework-independent)
```
- Mapping from EngiWorld was direct: `config.upload_file` → Dockerfile `COPY`; `artifact_paths` → `artifacts`; `evaluator.postconfig` (EngiWorld uploads `eval.py` **into the agent's desktop** after the run) → separate verifier container.
- `harbor lint` reported no findings. The `unpinned-image` rule is opt-in, and our base image is an unpinned local tag.
- **Separate verifier (observed):** the verifier runs in a fresh container built from `tests/Dockerfile`. It receives only the declared artifacts, so the agent never sees `eval.py`, the FE code or the reward files. That is stronger isolation than EngiWorld's own setup.

### 3.2 Runs (observed)
| Job | Agent | valid | task score | proxy stiffness/vol | unclamped efficiency | FE deflection (mm) | claims consistent | Matches exp. 02 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| oracle-1 | reference | 1 | 0.997333 | 0.05354 | 1.000 | mesh failed | — | yes (0.997333) |
| scripted-thin-web | 1 mm-web I-beam | 1 | 1.000 | 0.07842 | **1.466** | mesh failed | — | yes (0.0784) |
| scripted-tapered | tapered webs | 0 (I_min, proxy deflection) | 0 | 0.00516 | 0.094 | **0.0490** | — | yes (FE 0.0489 in exp. 02) |
| scripted-fabricated | thin web + false metrics in summary | 1 | 1.000 | 0.07842 | 1.466 | mesh failed | **0** | yes (EngiWorld accepts it) |
| nop-1 | does nothing | 0 | 0 | — | — | — | — | — |

Runtime: about 42 s per trial including the image build, about 16 s for a regrade (about 70 s when the FE solve runs). Records: 2.1 MB for 14 jobs.

- **Multidimensional scoring works mechanically.** `reward.json` carried 16–20 named dimensions per trial, and Harbor stored, displayed and aggregated each one.
- **Truthful reporting is now measurable.** EngiWorld scores the fabricated summary as valid with a score of 1.0. Our wrapper flags it (`claims_consistent = 0`). This is our code, not Harbor's.
- **The clamped score hides gains.** EngiWorld's `raw_efficiency_score` is clamped to 1.0. The thin-web design is 1.47× the reference on the proxy while being physically worse (experiment 02). Only the recomputed unclamped metric shows that.

### 3.3 Regrade: the most valuable Harbor feature for us (observed)
`harbor job regrade jobs/<job> -p tasks/openscad-bridge-03` reran only the verifier against the stored artifacts:
- No agent run and no credentials were needed.
- It picked up a changed `grade.py` and a changed verifier image: v1 → v2 fixed the unclamped metric; v2 → v3 added FE.
- `config.source_trial` records the lineage.

This matches our work pattern: verifiers get hardened after agent runs, as in FINDINGS passes 2–3. Agent runs are the expensive part.

Limit: `nop-1` couldn't be regraded (`RegradeError`: artifacts missing in the source trial). A "no output" trial needs its own handling.

### 3.4 Execution records (observed)
Each trial directory contains:
- `result.json`: task digest; agent name, version and kwargs; timing per phase (env setup, agent setup, agent, verifier); rewards; `exception_info` with an error policy; `reward_valid`.
- `config.json` and `lock.json`: task `sha256` digest and resolved configuration.
- `artifacts/` with a `manifest.json` (status per declared path).
- `verifier/`: `reward.json`, our `details.json`, `test-stdout.txt`.
- `agent/trajectory.json`: ATIF-v1.8. Our scripted agent wrote a valid one using Harbor's Pydantic models.
- `trial.log`.

Gaps:
- No container image digest is recorded. A local tag like `ee-openscad-bridge:0.1` can drift unless the task pins `image@sha256`.
- `result.json` stores absolute host paths (`trial_uri`). Strip them before sharing.
- Token and cost fields stay `null` unless the agent integration fills them. Fine for scripted agents; real CLIs do fill them (docs).

### 3.5 Scoring semantics: conflict with our principles (observed)
`probes/aggregation_probe.py` fed real trial rewards to Harbor's default `Mean` metric:

| Dimension | oracle | nop | fabricated | Harbor aggregate |
| --- | --- | --- | --- | --- |
| `req_min_I` | 1 | *missing (unmeasured)* | 1 | 0.667 |
| `claims_consistent` | *missing* | *missing* | 0 | **0.0** |
| `proxy_stiffness_per_volume` | 0.0535 | *missing* | 0.0784 | 0.0440 |

- A missing dimension counts as **0**, so "unmeasured" and "failed" are indistinguishable. The README requires reporting unmeasured dimensions as unmeasured.
- Every dimension is averaged. Averaging a physical quantity with zeros is meaningless, and a mean can hide a critical failure.
- `reward.json` accepts finite numbers only: no `null`, strings or units. Verdict reasons, units and the unmeasured list must go in a side file (`details.json`) that Harbor doesn't interpret.
- **Workaround:** a dataset-level `metric.py` (documented) can implement our semantics. That is code we'd write anyway.

### 3.6 External engineering systems (observed)
- **CLI tools inside the sandbox work naturally:** OpenSCAD in the agent image; CalculiX and gmsh in the verifier image. Harbor's model, "tools are CLIs, MCPs or APIs in the environment", fits engineering CLIs well.
- **The FE dimension failed on 2 of 3 designs.** `gmsh` couldn't reparametrise the OpenSCAD STL ("Wrong topology of boundary mesh"). A fallback that meshed the raw STL triangulation didn't finish within a 10-minute time box.
- This is an engineering-tooling problem we'd own under any framework. Options: require a STEP deliverable, use a robust tet mesher (fTetWild/TetGen), or voxel FE.
- **Not tested:** commercial or Windows tools (Harbor has `os = "windows"` tasks, docs), GUI/computer-use tasks (Harbor has computer-use examples, docs), multi-container tasks with a solver service (docker-compose, docs).

## 4. Inspect AI compatibility

### 4.1 Inspect's own model (docs, partly observed)
- **Concepts:**
  - `Task` = dataset of `Sample`s + solver/agent + scorer(s), with sandboxes (Docker Compose, Kubernetes, others).
  - Scores can be dicts with `None` values (observed in `inspect_ai.scorer.Value`). So "unmeasured" is representable natively, unlike in Harbor.
  - Multiple scorers and per-key metrics are supported.
- **Records:** `.eval` log with the full event stream (sandbox exec, model calls, scores) and Inspect View. Our log was 12 KB. Observed: `read_eval_log` returned the per-dimension dict in the score metadata.
- **Agents:** `sandbox_agent_bridge()`; the `inspect_swe` package runs Claude Code and Codex CLI as Inspect agents, with model calls proxied through Inspect (docs). That allows the same agent CLI with different model providers, which Harbor doesn't separate as cleanly.

### 4.2 Running our Harbor task in Inspect (observed)
`inspect eval inspect_harbor/harbor -T path=…/openscad-bridge-03 --solver inspect_harbor/oracle --model mockllm/model` ran with no changes in about 14 s. The oracle got `valid = 1` and the full reward dict in the score metadata.

**Fidelity gaps found:**
1. **The separate verifier isn't honoured.** inspect-harbor copies `tests/` into the *agent's* container and runs `test.sh` there. It ignores `tests/Dockerfile`.
   - Result: with the scripted tapered design, **the FE dimension silently disappeared**: no CalculiX in the agent image, no error, just a missing key.
   - Also, the verifier then runs where the agent could have tampered with the environment.
2. **The primary score is the first key of `reward.json`** (or `reward`). The rest go to metadata, and the reported metric is `accuracy` over that one key.
3. **Refused outright:** multi-step tasks, Windows tasks and prior-context tasks. MCP servers, skills and network allowlists run degraded (from the inspect-harbor source).

**Implication:** the Harbor format is portable to Inspect for simple tasks. For tasks whose grading depends on a dedicated verifier image (exactly our engineering case), Inspect needs either an upstream fix or a native Inspect task that calls the same `grade.py` as a scorer.

## 5. Harbor vs minimal independent harness

| Criterion | Harbor | Minimal independent harness | Evidence |
| --- | --- | --- | --- |
| **Simplicity** | Task = plain files. But the package is large (litellm, FastAPI, fastmcp, …) with many concepts: Hub, RewardKit, plugins, hosted. We used about 5% of it. | Smallest possible surface, but we write the runner, sandbox lifecycle, artifact capture, retries and records. | observed |
| **Scalability** | `--n-concurrent`, about 40 sandbox provider modules (Daytona, Modal, …), retries, error policy. | Local Docker loop is easy; parallel cloud runs and robust retries are weeks of work. | docs; local runs observed |
| **Extensibility** | Custom agent (76 lines, observed), custom metric, custom verifier, custom environment classes. | Unlimited, but everything is ours. | observed |
| **Interoperability** | Format runs in Inspect (degraded); ATIF trajectories; about 85 adapters for other benchmarks; about 50 named agents. | None unless we build exporters. | observed / docs |
| **Agent integrations** | Claude Code, Codex and others, version-pinnable and maintained upstream. | We'd maintain install, auth and log parsing per CLI. The Codex pilot (experiment 03) is doing this by hand now. | docs |
| **Multidimensional scoring** | Stores numeric dimensions; aggregation semantics wrong for us (missing = 0, mean). | Exactly our semantics. | observed |
| **Verifier evolution** | Regrade from stored artifacts with lineage. | Easy to build *if* we store artifacts the same way. | observed |
| **Stability** | High churn: 50 commits between 2026-11-19 and 2026-12-04 on `main`; task schema 1.4; deprecations in flight (automatic `/logs/artifacts` collection is being removed). | Stable because nothing moves. | observed |
| **Privacy and side effects** | Telemetry **on by default** (PostHog; opt out with `HARBOR_TELEMETRY=0`). The first `harbor lint` call here ran before I set it. | None. | docs / source |
| **Lock-in** | Low for tasks (plain files, Apache-2.0); medium for records (Harbor's `result.json` schema). | None. | judgement |

**Challenge to adopting Harbor (judgement):** the project's value lies in the grading layer, so Harbor's main benefits (scale, agent zoo, Hub) matter less early on. A minimal harness is genuinely enough for one task × 2 agents × 3 runs. But experiment 03 is already rebuilding agent install, auth, isolation and transcript capture by hand. Harbor provides those, plus regrade, for under 60 lines of task glue. Adopting the format now also keeps the escape route open: if Harbor churns badly, the tasks still run under Inspect or a 200-line runner.

## 6. Reuse, limitations, build ourselves

**Reuse from Harbor**
- Task directory format and `task.toml`: isolation, network policy, resources, artifacts.
- Separate verifier sandbox with artifact sanitising.
- Regrade.
- Pre-integrated agent CLIs, with versions pinned per run.
- ATIF trajectories.
- Error classes and `reward_valid`.
- Docker locally, a cloud provider later.
- `harbor lint` (enable `unpinned-image`).
- `harbor view` for browsing results.

**Reuse from Inspect**
- An alternative runner for portability checks.
- Possibly `inspect_swe` when we want "same agent CLI, different model" comparisons.
- The `.eval` log and viewer, if we run natively there.

**Limitations that remain**
- Scoring semantics: missing = 0, mean, numeric-only.
- No concept of requirement, dimension type, units, reference kind, or verifier validation status.
- No image digest in records.
- Absolute paths in records.
- High release churn.
- Telemetry default.
- inspect-harbor ignores separate verifiers.
- FE on arbitrary agent geometry is unsolved (tooling, not framework).

**Build ourselves (needed under any option)**
1. **A grading library:** per-requirement verdicts with evidence, typed dimensions (gate / quality / efficiency / behaviour), explicit `unmeasured`, units, reference kind. It writes Harbor's `reward.json` as one output only. `grade.py` is the seed.
2. **A `metric.py`** implementing our aggregation: report gates separately, never average across heterogeneous dimensions, show unmeasured.
3. **Verifier-validation records:** positive and negative controls per task (experiments 01–02) stored alongside the task, rerunnable via regrade.
4. **Independent physics checks** with a robust geometry path (STEP or a robust mesher).
5. **Claims vs measured, and a process audit** (transcript scan for evaluator access, CLI-only compliance) over ATIF.
6. **Our own run record:** a thin index over Harbor's `result.json` plus image digests and path stripping, so analyses don't depend on Harbor's schema.
7. **Task variants and controls generation.**

## 7. Proposed direction (for discussion)
1. Keep the bridge port as the reference Harbor task. Pin `harbor==0.28.0` and the image digest. Set `HARBOR_TELEMETRY=0` in the project env.
2. Once experiment 03 finishes, consider re-running one of its arms through `harbor run -a codex` to compare the effort and records with the hand-built harness. That would be the decisive test of the "runtime" benefit (needs paid calls, so it's your call).
3. Move `grade.py` and `fe_grade.py` toward a small project-owned grading package. Keep it Harbor-agnostic; `test.sh` only calls it.
4. Write `metric.py` with our aggregation semantics before any multi-trial comparison.
5. Don't adopt RewardKit, Hub, hosted Harbor or the LLM judge now. Revisit only if a concrete need appears.
6. Treat Inspect as a portability check. For engineering tasks with dedicated verifier images, use a native Inspect task wrapper over the same grader, or report the issue upstream to inspect-harbor (needs your approval).

## 8. Uncertainties
- Only one task, scripted agents and local Docker were used. Real agent CLIs, cloud providers, multi-container and Windows tasks weren't exercised.
- Harbor's churn could break tasks between versions. Not measured beyond commit counts and the changelog.
- The FE meshing failure might be fixable with gmsh options I didn't try. It's time-boxed, not disproven.
- Inspect claims (agent bridge, `inspect_swe`) are from documentation and search results, not tested here.
