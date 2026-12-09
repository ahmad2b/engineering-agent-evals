# Roadmap

## Objective

An evaluation harness and feedback loop for engineering AI agents. It is meant for a team whose agent is already in
production: the team installs it, connects its agent, evaluates the agent on library problems and its own, and
compares versions, with no help from us. [README](README.md) describes what exists today;
[FINDINGS](FINDINGS.md) gives the evidence behind it.

## Next

| Priority | Work | Done when |
| --- | --- | --- |
| 1 | **Fresh-clone check** | A clean checkout on a clean account can install (including `npm ci`), start, connect an agent and evaluate, with no help. |
| 2 | **Release review** | Material marked for review in [docs/licensing.md](docs/licensing.md#evidence-in-this-repository) has a release decision: cleared, replaced or withdrawn. |
| 3 | **Refresh library qualification** | The eight library problems whose qualification records predate the current foundation entry are re-qualified on it. `lint_problem.py` names them. |
| 4 | **Short demonstration** | A recorded walkthrough: connect, solve, inspect, compare, author, then solve the authored problem. |

## Later, when evidence calls for it

- **Remote agents:** Streamable HTTP through an authenticated tunnel, plus upload.
- **Repeated trials through MCP**, with variability reported rather than single outcomes.
- **Model-based grading** for qualities that code cannot judge, qualified like any other grader.
- **Turning failed runs into problems:** a failed run becomes a new regression problem.
- **A held-out problem family**, needed before any claim that results generalise.
- **Problems that separate current agents:** the library sits at the ceiling for the agents tried so far.
- **A publishable results page**, for results the owner chooses to share.

## Open questions

- How should a conflict between two instruments be resolved when both are qualified?
- Should evaluator images be pinned, so that baselines compare across machines?
