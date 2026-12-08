# From research to an adoptable engineering evaluation foundation: assessment

8 December 2026, revision 3 (agreed direction; revision 2 analysis retained). An independent assessment of how this research becomes something engineering AI teams adopt, extend and build on. Revision 2 responds to review:
- two equally important adoption journeys;
- the workspace as part of adoption;
- logical separation of foundation, library and adopter data;
- upgrade safety;
- the limits of qualification;
- adoption effort vs authoring expertise;
- discovery that informs the work but doesn't block it;
- a path to customer-specific evidence.

This is for discussion, and nothing here has been implemented. **Observed** means run or read in this repository, **docs** means stated by a project's own documentation, and **judgement** means my assessment.

## 1. Problem, users and value

A team building an engineering agent needs to answer:
- Did the system do the engineering correctly?
- Can we trust the check that says so?
- Where and when does it fail?
- Did a change help or hurt?

Teams that put such a system in front of engineers also need to tell those engineers what a particular output was checked against, and what was not checked.

General LLM evaluation tools check text, judge with models, and track traces and scores. Engineering work needs requirements with units and tolerances, physical verification, and evidence that the verifier behaves correctly. Four published engineering verifiers we tested had material false accepts or rejects (REPORT §3.3).

| User | Needs | Relationship |
| --- | --- | --- |
| **Engineering AI team, during development** | Measure capability on public and private problems, investigate weaknesses, track versions, gate releases | Runs the foundation in its own environment |
| **Engineering AI team, in its product** | Evaluate work its product produced, from its own code, and use or show the evidence | Calls the foundation from its own product or workflow |
| **Engineer using that product** | Understand what an output was checked against, what passed, what was not measured, and the limits | Reached only through the adopter. The adopter decides what is shown. |
| **Researchers, including us** | Grow trustworthy problems across disciplines | Build the public library through the same interfaces as adopters |

**Distinctive value** (judgement): trustworthy evaluation of engineering work:
- requirements as data, with one verdict per requirement and `unmeasured` kept distinct;
- independent engineering instruments;
- evaluator qualification;
- generation with feasibility and decisiveness rejection;
- evidence identity.

Execution, tracing, dashboards and hosting are commodities we integrate with rather than rebuild.

## 2. Coherence, and claims we must keep precise

The direction is coherent with the README. Three things must stay precise:
- **What qualification means.** A qualified evaluator behaved as expected on every tested control: valid alternatives accepted, targeted invalid cases rejected, at stated parameters and verifier images. That is evidence over tested cases, not proof of correctness. Every qualification record should state its scope (which requirements have failing controls, which parameter values were tested, which kinds of error were not), and results should carry it.
- **What the agent evidence shows.** Judgement (G3) and change propagation (G4) are *measurable with qualified graders*. The agent trials passed under cued instructions, at ceiling, and the model pilots showed no difference. None of this is yet a discriminating capability result.
- **What a pass means.** A result is evidence against stated requirements. It is not engineering certification or permission to release. Unverifiable requirements stay `unmeasured` or are routed to human review.

## 3. How comparable projects handle adoption

| Project | Unit | Extension | Execution and integration | Results | Deployment and ownership |
| --- | --- | --- | --- | --- | --- |
| **Promptfoo** | Declarative config | Custom assertions and providers | Local CLI, CI exit codes; library use | Local files and viewer | Local first. OpenAI acquisition announced March 2026, with a pledge to stay open source (docs). |
| **DeepEval** | pytest case plus metrics | `BaseMetric`, `GEval` | Wraps pytest, so CI comes for free | Optional hosted platform | Library works alone (docs) |
| **Inspect AI** | Task = dataset + solver + scorer | `@scorer`, community registry | CLI, eval sets, Python API | Portable `.eval` log plus viewer | Local, MIT (docs) |
| **Langfuse** | Traces, datasets, scores | SDK scores, judges | Instrumentation inside the product | Self-hosted UI and storage | MIT core, self-hostable (docs) |
| **MLflow 3** | Runs, `genai.evaluate` scorers | Code or LLM scorers | Library plus tracking server | Tracking UI | Self-hosted, Apache-2.0 (docs) |
| **Harbor** (our runner) | Task folder with a separate verifier | Agents, verifiers, metrics | `harbor run -p`; private registries | Job folders, regrade | Local; telemetry on by default (observed) |
| **SWE-bench harness** | Instance plus predictions file | Dataset format | Grades any system's outputs in Docker | Local logs | Run by anyone (docs) |
| **lm-eval-harness** | YAML task | `--include_path` for external tasks | CLI and Python API | Local JSON | Local (docs) |
| **OpenTelemetry GenAI** | `gen_ai.evaluation.result` event (Development status) | n/a | Emitted into the adopter's observability | Adopter's backend | Experimental standard (docs) |

**Relevant patterns:**
- **Evaluations as files in the adopter's own repository**, versioned with their code.
- **The same evaluation reached two ways:** a CLI and test runner for development, and a library call or emitted event inside the product. Promptfoo, MLflow and Langfuse all serve both journeys this way. None needs a hosted service for that.
- **Grading of any system's outputs** (SWE-bench). This is the root of product-integrated use.
- **Private extension without forking** (`--include_path`, Harbor `-p` and private registries).
- **A portable result log plus a local viewer.** Platforms come later, if at all.

**What none of them provide:**
- engineering instruments;
- evaluator qualification with stated scope;
- `unmeasured` kept distinct in aggregation (Harbor treats missing as 0, observed);
- requirement dependencies.

**Cautions:**
- Keep the core runner-agnostic and vendor-neutral.
- Don't make LLM judges the default for engineering ground truth.
- OpenTelemetry's evaluation event is a possible export target once stable, not a dependency.

## 4. The current implementation against both journeys

| Need | State | Notes |
| --- | --- | --- |
| Adopt public problems, evaluators, examples | Exists, research-shaped | 14 problems, 3 families, controls, runs. The beam family dominates. Only by cloning the research repository. |
| Understand why results can be trusted | Exists (M1b) | Generated problem cards state what each starter problem measures, its qualified instances and ranges, coverage, limits and provenance |
| Evaluate a system without changing it | Exists | Harbor agents, or `grade.py` on any output folder |
| Add own problems and evaluators | Exists (M1b) | Working template, `new_problem.py` and `lint_problem.py`; no parameterised template yet |
| Qualify own evaluators | Exists (M1b) | `check_controls.py` per instance, lint on the record, and an authoring guide on what qualification means |
| Private collections, separate from ours | Exists (M1b) | Collections live anywhere; the workspace reads them through configured roots |
| Upgrade the foundation without losing own work | Partly by accident | Each problem vendors its helper copy and results record grader hashes, so old problems and results keep working. But adopter files would live inside our tree. |
| Track versions, find regressions, gate releases | Mostly missing | No system-under-test identity field, collection report, version comparison or gate policy |
| **Evaluate externally produced work from a product** | **Exists for fixed problems** | `grade.py` takes a folder and returns contract-v1 JSON, with no network and no container left behind. It works only for an already-defined problem instance. |
| **Evaluate a new instance of a known problem type** (customer's parameters) | **Latent** | 11 of 14 graders read trusted inputs from `tests/parameters.json`. The aluminium variant's grader is byte-identical to its parent's. The sizing generator computes per-instance ground truth with an oracle check. Not yet exposed as an operation. |
| Consume evidence programmatically | Partly | Versioned JSON contract plus CLI. No documented invocation contract or stable package. |
| Show evidence to an engineer | Exists (M1b) | The workspace opens collections, runs, saved comparisons and any standalone result under a configured root, with qualification, inputs and evidence identity |
| Operate in own infrastructure; own the data | Exists | Plain files and Docker; no service; telemetry disabled in our script. Heavy toolchain images are friction. |

**Limitations this perspective exposes:**
1. One repository mixes the foundation, the public library, research logs and run records.
2. The system under test is not a first-class identity in results.
3. There is no collection concept and no honest aggregation across results.
4. Qualification scope isn't recorded or carried into results.
5. A problem's *type* (evaluator plus how instance inputs are given) is not separated from its *instance* (the trusted parameter values). Product-integrated evaluation needs that separation.

The rest holds: the Harbor-compatible package, contract v1, the vendored helper, problem-specific graders, controls, evidence identity, and the read-only workspace.

## 5. One core, two journeys

Both journeys reduce to one operation:

> **evaluate(evaluator, instance inputs, submitted work) → result**

- **Evaluator:** a qualified problem type: requirements, instruments, verifier environment and controls.
- **Instance inputs:** trusted parameters, either the problem's own or supplied by the caller.
- **Submitted work:** a folder of deliverables, from any source.
- **Result:** contract v1 plus identities (evaluator, inputs, work, verifier image), the qualification reference, and whether the inputs lie inside the qualified scope.

The operation is **stateless**: no database, queue or service. Storage, scheduling and presentation belong to the caller.

- **Development-time journey:** the caller is a collection runner. It runs a system on each problem (via Harbor, another runner or the adopter's own harness), calls `evaluate` on each output, and writes results under a system and version identity. A comparison over those files gives regressions and improvements, and a stated gate policy gives a CI exit code.
- **Product-integrated journey:** the caller is the adopter's product or workflow. It calls `evaluate` on work it produced, for a known problem type with that job's trusted inputs. It stores the result wherever it keeps its own records, and may derive an engineer-facing evidence summary.

**The simplest integration interface** (judgement): a documented invocation contract with two equivalent forms, both already nearly present:
- **Command line:** what `grade.py` does now, generalised to collections and supplied instance inputs.
- **The verifier image itself:** submitted work streamed in, result JSON out, no network. Any language or product that can run a container can call it.

A library binding or a small stateless HTTP wrapper can be added later if a real integration needs it, without changing the contract. A hosted service, database or tracking layer is not required for either journey.

**Challenges to the product-integrated journey:**
- **Only known problem types can be evaluated.** A product can't send arbitrary engineering work and receive a trustworthy verdict. Something must define requirements and instruments for that kind of work. For a customer's own assignment that means authoring and qualifying a new evaluator, which takes engineering expertise.
- **Instance inputs must be trusted.** If the same product supplies both the work and the parameters, a mistake in the parameters passes silently. The evidence should record where the inputs came from, so the adopter can decide how far to trust them.
- **Some references don't exist for a new instance.** For example, the optimum needed by `near_minimal` is only known if the problem type can compute it. Otherwise that requirement is `unmeasured`, not assumed.
- **Latency and weight.** Solver and CAD verifiers take seconds to minutes and need Docker. That suits post-hoc review and release checks better than inline guardrails. Asynchronous use is the caller's design.
- **Qualification is per tested scope.** Inputs outside the qualified envelope should be flagged. The verdicts may still be right, but they haven't been demonstrated there.

## 6. Logical separation and upgrade safety

| Layer | Contents | Owner | Changes when |
| --- | --- | --- | --- |
| **Foundation** | Contracts and validators, grading helper, `evaluate`, qualification, collection run/report/compare, workspace, templates, adopter docs | Us | Foundation releases |
| **Public library** | Problem types, instances, generators, controls, qualification records, research runs, findings | Us (research) | Research progress |
| **Adopter data** | Private collections and problems, evaluators, controls, results and records, customer inputs | Adopter | Their work |

**Rules** (implementation open):
- The foundation never stores adopter data inside its own tree. Collections are located by configuration, so the public library is just the default collection.
- The public library uses only what adopters can use. Any special case in the tooling for our problems is a foundation defect.
- Problems keep a vendored helper copy and declare the contract version they target. Results record the grader and verifier identity. A foundation upgrade therefore never changes how an existing problem grades. Re-qualification after an upgrade is a deliberate step.
- Historical results are never rewritten. Readers support every published contract version, as the workspace already does for pre-contract results.
- One repository with clear top-level separation is enough for now. A second repository or a package is justified only when an adopter needs to consume the foundation without the research library.

## 7. The engineering workspace in both journeys

The workspace is the human side of the evidence, not a generic dashboard. Its value is engineering-specific:
- schematics drawn from trusted inputs;
- quantities against limits per instrument;
- a requirement strip in which `unmeasured` is visibly not a pass;
- the controls matrix;
- lineage.

| Journey | Workspace role |
| --- | --- |
| Development | Browse public and private collections; compare system versions requirement by requirement; check an evaluator's qualification before relying on it |
| Product-integrated | Open one result produced by `evaluate` anywhere and review it as an engineer would. It is also the reference rendering an adopter can copy, embed or replace in its own product. |

**What it needs:**
- read any configured collection and standalone result files, not only this repository;
- degrade gracefully, through the generic contract-v1 views, for problem types without an engineering adapter;
- stay read-only and file-based.

**Challenge:** it is a separate Node.js application with family-specific engineering adapters. For adopter-authored problem types, the generic contract view must be good enough on its own, because adopters won't write adapters at first.

## 8. Two different costs

| Cost | Who | What the foundation can do | Target |
| --- | --- | --- | --- |
| **Adopting the foundation:** install, run the starter collection, grade outputs, call `evaluate`, wire up CI, open the workspace | Software engineers on the AI team | Make it fast: docs, defaults, examples | Hours, without engineering-domain expertise |
| **Authoring a trustworthy new evaluator:** requirements, instruments, references, controls, qualification | Engineers with domain expertise, plus whoever implements the instrument | Make it disciplined: template, lint, authoring rules, qualification tooling, worked examples, generators for known types | Days per problem type. Expertise cannot be packaged. |

Instances of an already-qualified problem type sit between the two. They are cheap where a generator exists, which is where product use starts.

**The MVP must measure the first cost and be honest about the second.** If teams mainly need the second, evaluation authoring as a service is a complementary offer, not a product failure.

## 9. Alternatives (revised)

| Approach | Verdict |
| --- | --- |
| A. Public benchmark and leaderboard | Side output later. It serves neither private nor product use. |
| B. Adoptable kit: specification + toolkit + qualified library + workspace | **Recommended core** |
| C. Plugins for existing frameworks (Inspect scorer, Harbor dataset, Promptfoo assertion, OTel event) | Adapters on top of the invocation contract, chosen by real requests |
| D. Hosted or self-hosted service with a database | Deferred. The stateless contract leaves room for a thin wrapper if a product needs one. |
| E. Specification only | Folded into B as its stable core |
| F. Evaluation authoring as a service | Complement for the expertise cost. Discuss with Vector OS. |

## 10. Agreed MVP (revision 3): both journeys, one core

Revision 3 records the agreed direction. The test of the MVP is not a feature list. An independent engineering AI team must be able to adopt, extend, integrate, operate and get value from the foundation without depending on us or modifying its core.

**Definitions used from here on:**
- **Problem type:** an evaluator: requirements, instruments, verifier environment and controls. It is independently supported only if it has its own qualification record.
- **Problem instance:** a type plus trusted input values. A parameterised type accepts caller-supplied instances, validated against its declared inputs. Its derived references (for example the minimum height) are computed by the evaluator, never supplied by the caller.
- **Qualification status of a result:**
  - `qualified-instance`: these exact inputs passed a complete control set;
  - `within-qualified-range`: each supplied input lies within the range spanned by qualified instances. Combinations are not individually qualified.
  - `outside-qualified-range`;
  - `unqualified`: no matching record.

  Every status is evidence over tested cases, never proof.
- **Submitted work:** a directory tree of any depth, carrying multiple deliverables. Nested artefacts are preserved, and the evidence identity covers the whole tree.

**M1a: the core operation and a complete product-integrated evaluation**
1. **`evaluate`:** the same implementation whichever way it is invoked.
   - It runs inside an evaluator image: the problem's verifier plus a foundation entry layer and the problem's qualification record.
   - Invocation is a stdin request (work tree plus optional instance inputs), answered with the result JSON on stdout.
   - The foundation command-line tool is a thin client of that image.
   - Request validation covers: regular files and directories only, no links or absolute or parent paths, size and count limits, unknown fields rejected, inputs checked against the type's declaration.
2. **One parameterised type:** sizing, with instance derivation shared with its generator and an independent CalculiX oracle check at evaluation time. It is qualified at several instances spanning its range.
3. **Controls run through the same `evaluate` path** that adopters invoke, so qualification covers the actual product path.
4. **Evidence summary:** human-readable, derived only from the result. It states what was checked, failed and not measured, the qualification status and scope, the input source, and that it is not certification.
5. **An independent product example outside this repository:** its own code and records, no imports from us. It uses only the evaluator image and the documented contract. It evaluates work its own designer produced for a customer's instance, stores the result in its own records and renders the summary for an engineer.

**M1b: the development journey, workspace, extension and readiness**
- Configured collections with private collections outside the repository.
- System and version identity, collection report, version comparison, a gate policy and a CI example.
- The workspace reading configured collections and standalone results.
- Problem template and lint; adopter documentation and per-problem summaries.
- An upgrade rehearsal.
- Licence review and a project licence.
- A clean-machine walkthrough.

**Readiness gate:** the starter collection is not presented as externally ready until per-asset licensing is reviewed, the project has a licence, and a clean-machine walkthrough reproduces the documented adoption steps.

**M1a status (8 December 2026):**
- **Met:**
  - A2: identical results by both paths;
  - A3: caller instances, in-evaluator references and oracle, flagged and refused inputs. Missing references are untested, because this type rejects instances it cannot derive.
  - A8: summaries for passing, failing and partly unmeasured results;
  - A11: request safety and nested trees;
  - A12: independent product outside the repository.
- **A5:** met for `evaluate` and the four requalified beam problems.
- **Found:** a qualified grader can still false-reject valid work outside its tested cases. The first real integration did. This is evidence for the "tested cases, not proof" wording and for adding awkward-but-valid controls.

**M1b status (8 December 2026):**
- On `main`: complete caller instances, execution evidence, hardened isolation, and the collections checkpoint (smoke-tested for A4, A6 and A7 on a private collection outside the repository).
- **M1b-1 integrated:**
  - A6 met (reports keep unmeasured distinct, report gates separately, use no averages, show qualification);
  - A7 met locally (per-requirement regressions, and a CI gate that fails on a seeded regression and passes without it);
  - A4 partly met (a private collection outside the repository runs every collection operation without touching the foundation checkout; the upgrade rehearsal is pending).
- **A stored baseline run is comparable only on matching verifier runtimes,** and a fresh image build changes them. Gate against baseline outputs evaluated in the same job.
- **M1b-2 integrated:** the workspace serves both journeys from configuration alone. Generic views carry an unfamiliar family (the electrical filter) without an adapter. Every read is confined to configured roots.
- **M1b-3 integrated:** A9 met locally for adapting the template (11 s to full qualification; engineering judgement recorded separately). Authoring a new discipline and an outsider rehearsal remain. Six starter records predate the current foundation entry; they are sound evidence, but they are refreshed before external release.
- **M1b-4 integrated:**
  - Apache-2.0 with a scoped NOTICE, and a per-asset distribution review.
  - The starter packages contain no imported upstream files.
  - Historical packages, raw run records and images stay held.
  - External release goes through a curated source release (R1), not the research repository.
- **Demo readiness:**
  - Both journeys and authoring were re-verified on the frozen entry (V1–V3), and two representative records were refreshed.
  - A reproducible demo shows the team's view of both journeys in the workspace.
  - Still open: A1 (outsider, clean environment), A4 (the real upgrade rehearsal), hosted CI, the four remaining record refreshes and the R1 release ([plan](specs/MVP-validation-plan.md)).

**Acceptance criteria:**

| # | Criterion | Milestone |
| --- | --- | --- |
| A1 | An outsider completes both journeys from the adopter docs on a clean machine. Time and every intervention are recorded. | M1b |
| A2 | Command-line and direct image invocation give identical results (verdicts, measurements, identities, qualification status) for the same evaluator, inputs and work | M1a |
| A3 | A caller-supplied instance is graded by an unchanged grader. Derived references are computed and oracle-checked inside the evaluator. Out-of-range or invalid inputs are flagged or rejected, and missing references become `unmeasured`. | M1a |
| A4 | A private collection outside the repository works for every operation. A foundation update changes none of its files, and its historical results still open and validate. | M1b |
| A5 | The public library uses only the documented interfaces | M1a for `evaluate`; M1b for the rest |
| A6 | Collection reports keep `unmeasured` distinct, report gates separately, never average different kinds of quantity, and show qualification status | M1b |
| A7 | Version comparison lists per-requirement regressions; the CI example fails on a seeded regression | M1b |
| A8 | The evidence summary is derived only from the result and is correct for a passing, a failing and a partly unmeasured result | M1a |
| A9 | A template problem reaches full control coverage. The authoring time and the steps that needed engineering expertise are recorded separately from adoption effort. | M1b |
| A10 | No hosted service, database or framework is introduced | Both |
| A11 | Request validation rejects unsafe or malformed requests with a structured error, and a nested multi-deliverable work tree keeps its structure and identity | M1a |
| A12 | The external product example runs from a directory outside this repository, using only the evaluator image and the contract | M1a |

## 11. What we can demonstrate

**With the existing implementation, no new work:**
- **Trust:** an original public verifier accepting wrong engineering work, then our grader and controls rejecting it (bridge, FreeCAD, CalculiX examples).
- **External output grading:** `grade.py` on a folder of deliverables, giving requirement-level evidence (`submissions/` example).
- **Qualification:** the controls matrix in the workspace. G3 and G4 show judgement and change-propagation instruments, honestly described as qualified instruments at ceiling, not model failures.
- **Generation:** a new sizing or revision problem generated from parameters, with oracle agreement and rejection rules.
- **Comparison:** two models on the same problems in the workspace's Compare view. Again, no discrimination yet.

**What the current implementation cannot show convincingly:** a team's private collection kept apart from ours, evaluation from inside a product, evaluation of a customer's new instance, a regression gate, or an engineer-facing summary of one output.

**Additions that most increase usefulness, in order:**
1. `evaluate` with supplied instance inputs plus the evidence summary: opens the product journey with the least work, because graders already read trusted parameters.
2. Private collection separation: makes extension safe.
3. System identity, comparison and the CI gate.
4. The workspace reading external collections and standalone results.
5. Adopter docs, template and lint, and qualification scope records.

## 12. Priorities and dependencies

| Priority | Work | Depends on |
| --- | --- | --- |
| P1 (M1a) | Evaluator entry, request contract, image build, CLI client; nested work trees; validation | None |
| P2 (M1a) | Parameterised sizing type, qualified instances, controls through `evaluate` | P1 |
| P3 (M1a) | Evidence summary; external product example; outside-repository rehearsal | P1, P2 |
| P4 (M1b) | Collections and separation; development journey (identity, report, compare, gate, CI) | P1 |
| P5 (M1b) | Workspace for collections and standalone results | P1, P4 |
| P6 (M1b) | Template and lint, adopter docs, licence review, clean-machine walkthrough | P1–P5 |
| Parallel | **Research:** a substantially different engineering family with nested multi-deliverable work, built only on public interfaces. **Discovery** with Abdullah and Vector OS after M1a. | Neither blocks the MVP |

## 13. Disagreements, risks and open questions

- **"Equally important" journeys, unequal readiness.** Both are worth an MVP path. But the product journey is limited to known problem types, and its value grows with the number of qualified types. Customer-specific evaluation is mostly the authoring cost, not the interface.
- **Trusting caller-supplied inputs.** The product journey moves trust to the adopter. Results must record the input source, and the evidence summary must show it.
- **The workspace as an adoption asset** adds a Node.js runtime and family adapters. Its generic view has to carry adopter problem types alone.
- **Building before discovery:** acceptable because the MVP reuses existing capabilities and adds no infrastructure. Discovery should still shape M1b and M2.
- **Docker-based verification** limits environments and latency. Non-Docker verifiers stay out of scope until needed.
- **Licensing of derived public problems, contamination of published problems, Harbor churn and default telemetry, and vendor ownership of some eval tools** remain as in revision 1.
- **Open questions:**
  - Packaging and language: decide after M1a usage, not now.
  - Do we need an HTTP wrapper? Only if a real integration can't run a container or command.
  - Capability tags: a per-problem small vocabulary, extendable by adopters?
  - How is qualification scope expressed for non-parametric problems, such as multi-tool assignments?
  - Who maintains the public library?

## Sources

- [OpenAI to acquire Promptfoo](https://openai.com/index/openai-to-acquire-promptfoo/), [Promptfoo joining OpenAI](https://promptfoo.dev/blog/promptfoo-joining-openai)
- [DeepEval repository](https://github.com/confident-ai/deepeval)
- [Inspect AI](https://inspect.aisi.org.uk), [inspect_evals](https://github.com/UKGovernmentBEIS/inspect_evals/wiki)
- [Langfuse self-hosting](https://langfuse.com/docs/self-hosting), [Langfuse self-host pricing](https://langfuse.com/pricing-self-host)
- [MLflow 3 for GenAI](https://docs.databricks.com/aws/en/mlflow3/genai/), [MLflow releases](https://www.mlflow.org/releases)
- [Harbor registry](https://www.harborframework.com/news/harbor-registry), [Harbor datasets](https://www.harborframework.com/docs/datasets)
- [SWE-bench evaluation guide](https://swebench.com/SWE-bench/guides/evaluation/)
- [lm-evaluation-harness task guide](https://raw.githubusercontent.com/EleutherAI/lm-evaluation-harness/main/docs/task_guide.md)
- [OpenTelemetry GenAI events](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-events/)
- In this repository: [REPORT.md](REPORT.md), [FRAMEWORK_RESEARCH.md](FRAMEWORK_RESEARCH.md), [ARCHITECTURE.md](ARCHITECTURE.md), [GENERATION.md](GENERATION.md), [FINDINGS.md](FINDINGS.md), [ui/README.md](ui/README.md)
