# M3: Bring-your-own-agent product (MCP, authoring skill, system workspace)

**Status:** P1–P4 implemented and verified with a scripted MCP client; acceptance with a real agent (paid Codex runs) pending. · **Date:** 2026-12-09

**Labels:** **[verified]** means read in source or observed. **[inferred]** means it follows from verified interfaces but has not been run. **[open]** means it needs a decision.

## 0. Recommendation

**Build the MCP as a thin layer over the existing single-evaluation path.**

**Reuse:** the workspace already evaluates one piece of work against one problem:
- `POST /api/evaluations` copies the work into `evaluations/<id>/work/`, writes `submission.json` and runs `evaluate.py run` as a job;
- the result is a self-contained `result.json` **[verified]**;
- `compareResults` already compares two results **[verified]**.

An MCP submission is the same operation, with a local folder path instead of a browser upload.

**What revision 2 removes:**
- sessions, suites and queues in MCP;
- ad-hoc collections;
- upload URLs;
- tool management.

**What is left to build:**
1. an MCP endpoint with six tools;
2. an Agent Skill for authoring;
3. a system-centric workspace view;
4. a first-run path.

Nothing in the evaluation foundation changes.

## 1. Assessment of the simplifications

| # | Decision | Simplifies materially? | Challenge or caveat |
| --- | --- | --- | --- |
| 1 | Local agents first; files exchanged by path | **Yes.** No upload URLs, no transfer protocol; the server copies a folder. | The remote path is future work (§4). |
| 2 | One problem, one evaluation at a time | **Yes.** No sessions, ad-hoc sets, queue or completion logic. MCP maps 1:1 onto the existing single-evaluation route. | The existing one-job lock stays. A submission while a job runs returns a clear "busy, retry" message. Suites remain available internally. |
| 3 | The agent owns its tools; problems define outcomes | **Yes for new problems. Partly for existing ones.** See §2. | Some existing deliverables are tool formats that the evaluator executes (a SPICE netlist), and some statements name absolute paths. |
| 4 | Separate authoring and solving sessions, recommended rather than enforced | **Yes.** No validation infrastructure; it is skill guidance plus the existing lint and qualify. | Locally, grader files remain readable by any agent on the machine (§3). |
| 5 | System-centric view, optional identity, local, MCP and manual authoring, results only on request | No change needed | Identity is fed by MCP `clientInfo`, so it is reliable per agent application but never includes the model (§3). |

## 2. Tools versus outcomes (decision 3)

**The principle holds.** A problem should state **outcomes, inputs and deliverables**. The solving software is the agent's business. The evaluator's dependencies are separate, and they already live separately in `tests/Dockerfile` **[verified]**.

**The existing problems don't fully follow it [verified]:**
- The beam problems say "Use CalculiX (`/usr/bin/ccx`)", and deliver to `/home/user/Desktop`.
- The filter problem's netlist must `.include /opt/filter/opamp.lib`, because the grader re-simulates it with ngspice.

**Tools versus formats.** A *solving tool* (CalculiX) is prescriptive. A *deliverable format* that the evaluator executes (a SPICE netlist) is a legitimate contract: it is part of the outcome, not of how the agent works. Authoring guidance should keep this distinction.

**For existing problems (frozen; no edits):**
- MCP serves the statement unchanged, plus a short fixed preface:
  > Deliver the listed files relative to your work folder. Paths and tools named in the statement describe the reference environment; use any software that produces the required deliverables.
- The input files go to a local folder, with their stated locations.
- Problems with absolute-path contracts (the filter's `/opt/filter`) still work if the netlist keeps the stated include line verbatim. They are a weaker first demo, so lead with the beam problems.

**For new problems:**
- The agent's environment (`environment/Dockerfile`) becomes an advanced, defaulted file: the template's minimal image **[verified: template is a pinned Python image]**.
- Authors and the skill never touch it.
- Lint still requires the file, and Harbor still uses it internally, so no lint change is needed.

Result: authoring is the brief, the requirements, the grader with its evaluator dependencies, and the samples.

## 3. Remaining limitations (not blockers)

- **Independence, not secrecy.** The agent never receives `tests/`, `solution/` or `controls/`. But a local agent can read the project's problem folders if it looks.
  - The skill and the docs recommend a solving session that runs outside the project folder.
  - The workspace states that this is unenforced.
  - The verdict remains independent: our evaluator checks the delivered files, not the agent's claim.
- **Identity.**
  - Order of precedence: an optional explicit `system` label, then MCP `clientInfo.name` and `version` (e.g. the Codex or Claude Code application and its version).
  - The model only appears when the agent supplies it, and is shown as "as reported".
  - Custom runtimes may report a generic SDK name, so the explicit label exists for them.
- **Docker** is still needed for the evaluator, not for the agent. `doctor` already checks it.

## 4. Remote agents later: simplest approach [inferred]

**Streamable HTTP is the standard remote MCP transport.** An authenticated tunnel the user already runs (Cloudflare Tunnel, Tailscale, ngrok) can expose `/mcp` with no infrastructure from us. Static bearer-token headers are accepted by mainstream clients **[open: verify per client]**.

**Two things change when that day comes:**
1. **Files.** A remote agent cannot hand over a path. `submit_work` would accept an upload instead, reusing the workspace's existing multipart upload and `writeUpload`. The agent pushes the files with `curl` against the same tunnel, outside its context.
2. **Trust.** Today `act()` admits only loopback, same-origin requests. A tunnelled request needs token authentication instead, scoped to `/mcp` and the upload route.

The whole remote path is a few days of work later, with no new service.

## 5. Plan

### P1. MCP endpoint

- **Host:** inside the workspace, at `http://127.0.0.1:<port>/mcp` (Streamable HTTP, official TypeScript MCP SDK). Bearer token = the workspace token.
- **Why the workspace:**
  - it's the process that already runs jobs and shows results;
  - the foundation's Python stays standard-library only;
  - the remote path (§4) is the same server.
- **Trust check.** The `act()` trust check gains a token-header path for `/mcp`.

| Tool | Does | Reuses |
| --- | --- | --- |
| `list_problems` | Name, title, objective, deliverables, qualification status | `catalogue()` |
| `get_problem(problem)` | Statement plus preface (§2), a local folder with the input files and their stated locations, deliverables. Never `tests/`, `solution/` or `controls/`. | `interop` input placement and deliverables (a small one-problem export command) |
| `submit_work(problem, path, system?, version?, model?, label?)` | Copies the folder into a new evaluation and starts the evaluator. Returns the evaluation id and workspace link, **never a verdict**. | `/api/evaluations` logic, extracted into a shared function; `submission.json` gains optional identity |
| `get_status(evaluation)` | Queued, running, done or failed | jobs |
| `get_result(evaluation)` | Requirement verdicts, measurements and evidence links. Its description says to call it only when the user asks. | `result.json` |
| `compare(evaluation_a, evaluation_b)` | Requirement-level changes between two evaluations of the same problem | `compareResults` |

**Acceptance:**
1. With one configuration entry, Codex lists problems, fetches one, solves it outside the project folder, submits by path, and the evaluation appears in the workspace under Codex's identity.
2. A second submission while a job runs returns "busy, retry", and nothing is lost.
3. No tool output contains grader, solution or control content.
4. `get_result` and `compare` return only what the result files contain.
5. A request without the token is refused.

### P2. System-centric workspace

Restructure the existing pages; don't rebuild them.

- **Overview:** systems (grouped by identity), each with its evaluations over time and its latest pass/fail per problem.
- **Evaluation page:**
  - failed requirements first, with evidence and the delivered files;
  - "Compare with…" any earlier evaluation of the same problem.
- **Connect page:** the MCP configuration snippet for Codex, Claude Code and Cursor, with the token filled in, plus the authoring-skill install line.
- **Problems:** the brief first, links that relate only to evaluation, the advanced files folded away, and the Sheet panel.
- **Research:** collapsed, unchanged. Harbor stays there.

**Acceptance:** from the Overview, three clicks or fewer to each of:
- a system's latest evaluation;
- a failed requirement's evidence;
- a two-evaluation comparison.

### P3. Authoring: Agent Skill + MCP authoring tools

**MCP tools:**
- `create_problem(name)`: the existing route logic;
- `validate_problem`: lint;
- `qualify_problem`: the existing qualify job;
- `problem_status`: draft, stale or qualified, as the UI already computes it.

The agent writes files with its own tools in `problems/<name>/`.

**Skill:** `skills/engineering-eval-problem/` in the open Agent Skills format. It steps the agent through:
1. the user's source material;
2. the brief and its outcomes, inputs and deliverables, with **no solving tool prescribed**;
3. the requirements, each with its basis;
4. the grader with its evaluator dependencies;
5. **trusted reference values**, justified independently (source, standard or a second method);
6. **correct samples and negative controls**, each with its reason;
7. validate;
8. qualify;
9. a closing **assumptions and qualification-limits** report.

The skill recommends solving in a separate agent session.

**Acceptance:**
- Codex with the skill turns a one-page brief into a qualified problem that has at least one negative control per gate.
- The report names its assumptions.
- The problem is evaluated through P1 by a separate session.

### P4. First run and the package for Abdullah

- **README "Try it":** start → connect → evaluate a problem → open the result → evaluate again → compare → author a problem.
- **For Abdullah:**
  - the message;
  - a demo of about two minutes;
  - the repository.

**Acceptance:** the §7 checklist passes from a fresh clone on a clean account, without our help, recorded as evidence.

## 6. Decisions needed

1. **MCP host in the workspace** (recommended) rather than a separate Python stdio server.
2. **Paid runs.** Acceptance needs real Codex runs: P1 (one or two problems), P3 (one authoring session plus one solve), P4 (the walkthrough). Approve the budget.
3. **Optional `basis` per requirement.** It is additive to `requirements.json`, but the contract is marked frozen. The alternative is to keep the basis in the skill's report only.

## 7. Definition of ready

| # | Item | Phase |
| --- | --- | --- |
| 1 | Install and start easily | P4 |
| 2 | Connect an existing local agent through MCP | P1 |
| 3 | Evaluate a problem, then evaluate it again | P1 |
| 4 | Results appear in the workspace, grouped by system | P1, P2 |
| 5 | Inspect failed requirements and evidence | P2 |
| 6 | Compare two evaluations | P1, P2 |
| 7 | Create a problem through an agent with our skill | P3 |
| 8 | Validate, qualify and evaluate it | P3 |
| 9 | Retrieve feedback on explicit request | P1 |
| 10 | Repeat without our help | P4 |

**Out of scope:**
- remote agents (§4);
- suites through MCP;
- run-to-eval;
- LLM rubric checks;
- grader sandboxing;
- hosting;
- edits to existing problems;
- new problem families.
