# Grader and samples: conventions

## Problem folder

| Path | Holds | Seen by the solver |
| --- | --- | --- |
| `instruction.md` | The statement | yes |
| `environment/` | Input files placed by `COPY` lines, plus the template's default `Dockerfile` | input files only |
| `task.toml` | Metadata, deliverables (`[metadata] deliverables`, `artifacts`), limits, optional `suggested_tools` | no |
| `tests/requirements.json` | Requirements contract `engineering-evals/requirements@1`. Each requirement needs `id`, `kind`, `statement` and `origin` (`"original"` for a new problem); `limit`, `depends_on` and `basis` are optional. | no |
| `tests/grade.py` | The grader | no |
| `tests/parameters.json` | Trusted inputs and reference data | no |
| `tests/Dockerfile` | The evaluator's tools, pinned (`FROM image@sha256:...`) | no |
| `tests/evalkit.py`, `tests/test.sh` | Vendored helper and entry. Leave them as created. | no |
| `solution/solve.sh` | Writes a known-good answer to the workspace | no |
| `controls/<case>/` | A sample answer plus `expected.json` | no |

The evaluator mounts the submitted work at `/home/user/Desktop`. `test.sh` runs `python3 /tests/grade.py /home/user/Desktop /logs/verifier`.

## grade.py skeleton

```python
import json, sys
from pathlib import Path
from evalkit import Grader, Fail, Unmeasured

tests = Path(__file__).parent
work, out = map(Path, sys.argv[1:])
g = Grader(tests)
p = json.loads((tests / "parameters.json").read_text())

def deliverables():
    if not (work / "result.json").is_file():
        raise Fail("missing result.json")
g.stage("deliverables", deliverables)

# A measured quantity, with the instrument that produced it.
value = g.measure("max_stress", "stress", computed_value, "MPa", "independent re-calculation from submitted geometry")
g.reference("allowable", "stress", p["allowable_mpa"], "MPa", "rule", "source of the allowable")
limit = g.limit("stress_limit")
if g.blocked("stress_limit"):
    g.verdict("stress_limit", "unmeasured", "prerequisite not passed")
else:
    g.verdict("stress_limit", "pass" if Grader.compare(value, limit) else "fail", "re-calculated stress against the allowable",
              measurements=["max_stress"], references=["allowable"])

g.write(out)
```

- `g.stage(rid, fn)` runs a check. `fn` returns normally to pass, or raises `Fail("why")` or `Unmeasured("why")`. A requirement with unmet `depends_on` becomes `unmeasured` automatically.
- `Grader.compare(value, limit)` applies a structured limit: `<=`, `>=`, `<`, `>`, `between`, `within` (with a reference value).
- A `within` limit's `reference` is the **id** of a reference the grader records with `g.reference(id, …)`, not a number. Otherwise the result cannot show what the value was compared with.
- Reference `kind` values: `analytical`, `numerical`, `rule`, `tool-reproduction`, `expert`.
- Every requirement must receive a verdict. Never crash on malformed work: catch it and fail or mark unmeasured with evidence.

## expected.json

```json
{"truth": "Why this answer is right or wrong, from the requirements and references",
 "expect": {"stress_limit": "fail", "deliverables": "pass"},
 "others": "any"}
```

- `expect` maps requirement ids to `pass`, `fail` or `unmeasured`.
- `others` is `"pass"` for a fully correct sample, otherwise `"any"`.
- Optional `base: "../valid"` overlays a sibling case's files, and `remove: ["path"]` deletes some of them, so a negative control can differ from a correct case in exactly one respect.

## Coverage the qualification checks

Each judged requirement needs a successful targeted failing sample. `problem_status` reports the outcome, and the workspace shows any coverage gaps.
