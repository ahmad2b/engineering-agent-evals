# MVP adoption and acceptance walkthrough

> **Superseded as the starting point (2026-12-08).** Start with `./evals start` (see [the adopter README](README.md#start-the-workspace)); this walkthrough remains the command-line route for CI, products and scripts. Step 2.3 is maintainer work and is not part of adoption.

A step-by-step guide for an engineering AI team adopting the foundation on its own, with no help from us. Each step states its objective, prerequisites, commands, expected results and how to verify them. Where an existing adopter document already covers a step, this guide links to it rather than repeating it.

**Record as you go:**
- the elapsed time of each step;
- every place you had to guess, read source code, ask someone or work around something;
- every result that differs from "Expected".

Those records are the evidence for acceptance criteria A1 and A9, and the list of deficiencies we want.

**Two kinds of step:**

| Label | Meaning |
| --- | --- |
| **Adoption** | Something your team would really do with your own system, data or product |
| **Fixture** | A prepared stand-in (control work, sample orders) so you can see an outcome before your own system is connected. Fixtures come from the problems' `controls/` folders and the example product's `orders/`. They are never evidence about your system. |
| **Maintainer** | A step that changes the foundation checkout itself. A normal adopter would not do it. You do it once here, on our behalf (§2.3). |

## 0. Current state: what is implemented and what is not

**Implemented on `main` (agreed MVP scope, M1a and M1b):**

| Capability | Where | Status |
| --- | --- | --- |
| Evaluation operation: one evaluator image per problem, request on stdin, result on stdout; a thin CLI; export for another machine | `scripts/evaluate.py`, [contract](../evaluate-contract.md) | Implemented (A2, A11 verified by us) |
| Parameterised problem type with caller-supplied instances, references derived and oracle-checked inside the evaluator, invalid or incomplete inputs refused | `problems/cantilever-beam-sizing-parametric` | Implemented (A3) |
| Qualification through the same path adopters use, per instance, with statuses `qualified-instance`, `within-qualified-range`, `outside-qualified-range` and `unqualified` | `scripts/check_controls.py` | Implemented (A5) |
| Human-readable evidence summary derived only from the result | `summary.md` beside each result | Implemented (A8) |
| Private collections anywhere, system and version identity, reports, like-for-like comparison, gate policy, CI example | `scripts/collection.py`, `examples/ci/` | Implemented (A6; A7 verified locally) |
| Independent product integration using only the image and the contract | `examples/product-integration/bracket-studio/` | Implemented (A12) |
| Read-only workspace over configured private collections and standalone results | `ui/` | Implemented |
| Authoring kit: template, scaffold, lint, problem cards | `templates/`, `scripts/new_problem.py`, `scripts/lint_problem.py`, `scripts/problem_card.py` | Implemented (A9 locally, by us) |
| Adopter documentation | `docs/adopter/` | Implemented |
| Licence and distribution review | `LICENSE`, `NOTICE`, `docs/licensing.md` | Implemented. External release is still blocked. |

**Incomplete or unverified (what this walkthrough tests, or what remains after it):**

| Item | State |
| --- | --- |
| A1: an outsider completes both journeys on a clean machine | **Not yet done. This walkthrough is that test.** |
| Four starter qualification records predate the current foundation entry | Refreshed in §2.3 of this walkthrough |
| A4: upgrading the foundation without touching private work | Simulated only. No real version-to-version release exists yet. §9 checks the part that can be checked today. |
| CI on a hosted runner | Rehearsed locally only. §9 has an optional step. |
| A9 for a *new* discipline (not an adapted template) | Time not measured. §5 measures template adaptation. Authoring a new discipline is a larger, optional exercise. |
| Public release (curated source release R1, licensing decisions) | Deferred by agreement. Out of scope here. |

**Known rough edges** (do not count them as new findings, but note anything that makes them worse):
- The workspace does not list refused requests (`evaluation-error.json`).
- The CI gate labels the baseline run as version `baseline`.
- `check_result.py --help` fails; it takes file paths or `--all` only.
- There is no template for parameterised problem types; authors are pointed to the beam example.
- The model trials so far are at ceiling, so nothing here ranks agents.

## Conventions

The commands assume Bash. Two directories are used, and should stay separate:

```sh
export FOUNDATION=~/eval-adoption/engineering-agent-evals   # the foundation checkout (ours)
export TEAM=~/eval-adoption/team                            # everything your team owns
```

Run the foundation commands from `$FOUNDATION`. Never put your own files inside it.

---

## 1. Installation and initial setup (Adoption)

**Objective:** a working foundation checkout and toolchain on a machine that has never run it.

**Prerequisites:**
- Python 3.12 or newer and Bash;
- Docker Engine or Docker Desktop with Buildx, with registry access to pull base images;
- Node.js 20.19 or newer and npm (for the workspace only);
- Git;
- about 5 GB of free disk for images.

**Commands:**

```sh
mkdir -p ~/eval-adoption && cd ~/eval-adoption
git clone https://github.com/ahmad2b/engineering-agent-evals.git
mkdir -p "$TEAM"
cd "$FOUNDATION"
python3 --version
docker version
docker buildx version
node --version
python3 -m unittest discover -s tests -v
python3 scripts/check_result.py --all
```

**Expected:**
- The version checks succeed.
- The unit tests end with `OK (skipped=1)`. The skipped test is the opt-in Docker test.
- `check_result.py --all` prints `ok: N file(s)`.

**Verify:** `git -C "$FOUNDATION" status --short` prints nothing. Setup must not modify the checkout.

**Then read** [docs/adopter/README.md](README.md). It is the entry point an adopter would find first. Note whether it tells you enough to continue without this guide.

## 2. Exploring the public engineering problem library

### 2.1 Read what the library offers (Adoption)

**Objective:** understand what each starter problem measures, its limits and why its results can be trusted, without reading research logs.

**Prerequisites:** §1.

**Commands:**

```sh
ls problems/
ls docs/adopter/problems/
python3 scripts/evaluate.py describe problems/cantilever-beam-sizing-stress-verified
python3 scripts/evaluate.py describe problems/cantilever-beam-sizing-parametric
python3 scripts/evaluate.py describe problems/antialias-filter-design
```

Read at least three problem cards in `docs/adopter/problems/` and the matching `instruction.md` files.

**Expected:**
- **Library contents:** `problems/` holds 16 packages. The **seven starter packages** are the ones with cards; the other nine are historical research packages. Cards cover:
  - requirements by kind (gate, reporting, process, objective);
  - instruments;
  - accepted inputs;
  - qualified instances and per-input ranges;
  - control coverage;
  - known limits, provenance and how to evaluate.
- **Image builds:** the first `describe` of each problem builds its images. That takes minutes for CalculiX (beam) and ngspice (filter); later runs reuse them.
- **`describe` output:** JSON with the requirements, the instance interface (parameterised type only) and the recorded qualification.

**Verify:**
- For each card you read, you can answer, without other sources:
  - what a pass on each gate means;
  - what is outside the evaluation;
  - which input combinations were exactly tested.
- Note any card that does not let you answer these.

### 2.2 Check the library's own qualification (Adoption)

**Objective:** confirm the problems you will rely on are qualified on *this* checkout, before trusting any verdict.

**Commands:**

```sh
python3 scripts/lint_problem.py problems/cantilever-beam-sizing-parametric problems/cantilever-beam-sizing-stress-verified \
  problems/cantilever-beam-sizing-verified problems/cantilever-beam-release-complete \
  problems/cantilever-beam-release-missing-load problems/cantilever-beam-load-revision problems/antialias-filter-design
python3 scripts/collection.py check collections/starter/collection.json
```

**Expected:**
- **Lint:** all seven `OK`. Four warn `N cases were run with a different foundation entry`: parametric (78), stress-verified (16), sizing-verified (15) and release-complete (18). All seven warn that `metadata.deliverables` is absent; that warning is expected for packages that predate the field.
- **Check:** 8 entries; 7 `qualified-instance` and `beam-sizing-55n` at `within-qualified-range`.

**Verify:** the lint warning tells you what to do. It should point you to `check_controls.py`, which is §2.3.

### 2.3 Refresh the four older qualification records (Maintainer)

**Objective:** bring every starter record onto the current foundation entry, so lint is clean and the cards carry no provenance note. It also exercises qualification at full scale, including 78 cases across 5 instances of the parameterised type.

**Prerequisites:** §2.2. Docker idle, since the containers run serially.

**Commands:**

```sh
for p in cantilever-beam-sizing-stress-verified cantilever-beam-sizing-verified \
         cantilever-beam-release-complete cantilever-beam-sizing-parametric; do
  time python3 scripts/check_controls.py "problems/$p"
done
python3 scripts/lint_problem.py problems/cantilever-beam-sizing-parametric problems/cantilever-beam-sizing-stress-verified \
  problems/cantilever-beam-sizing-verified problems/cantilever-beam-release-complete
python3 scripts/problem_card.py --starter --output-dir docs/adopter/problems
python3 scripts/collection.py check collections/starter/collection.json
git status --short
git diff --stat
```

**Expected:**

| Problem | Expected record |
| --- | --- |
| stress-verified | `16/16 current controls behaved as expected` |
| sizing-verified | `15/15` |
| release-complete | `18/18` |
| parametric | `78/78`, five instances, each `all_ok=True, unverified=[]` |

- **Coverage lines:** each problem prints `No failing fixture declared: []` and `No successful current failing control: []`.
- **Time:** our measurement predicts minutes in total with cached images. Record the actual time.
- **Lint:** `OK`, with no foundation-entry warning.
- **Check:** unchanged statuses.
- **Git:** only the four `controls/results.json` files and their four cards changed. In the cards, only the record date and the removed foundation-entry note differ.

**Verify:**
- `git diff docs/adopter/problems/` shows only those two kinds of line.
- Any `MISS` line, or a count below the expected one, is a real finding. Stop and record it; do not continue past a failed requalification.
- Keep the changes uncommitted, or commit them on a local branch, and tell us. We will commit the refreshed records ourselves.

## 3. Evaluating an intelligent system and its outputs

### 3.1 Evaluate one output (Fixture, then Adoption)

**Objective:** run the evaluation operation on a folder of deliverables and read the evidence. This is the core of both journeys.

**Prerequisites:** §2. Follow [docs/adopter/README.md](README.md), section "Evaluate one submission".

**Commands (fixture: a known-valid design, then a known-wrong one):**

```sh
problem=problems/cantilever-beam-sizing-stress-verified
mkdir -p "$TEAM/try/valid" "$TEAM/try/wrong"
cp "$problem/controls/oracle-minimum/"{beam.inp,summary.txt} "$TEAM/try/valid/"
cp "$problem/controls/deflection-only-design/"{beam.inp,summary.txt} "$TEAM/try/wrong/"
python3 scripts/evaluate.py run "$problem" "$TEAM/try/valid" --out "$TEAM/try/valid-result"
python3 scripts/evaluate.py run "$problem" "$TEAM/try/wrong" --out "$TEAM/try/wrong-result"
cat "$TEAM/try/valid-result/summary.md" "$TEAM/try/wrong-result/summary.md"
```

**Expected:**
- Both commands exit 0. Exit 0 means a contract-valid result was produced, whatever the verdicts.
- **Valid:** "Meets every stated gate requirement that this evaluator checks", 7 gates pass, `qualified-instance`.
- **Wrong:** "Does not meet the stated requirements"; `stress_limit` and `near_minimal` fail; the stress reading is above 40 MPa.

**Adoption (your own system):**
1. Give your system (agent, pipeline or engineer) the problem's `instruction.md`.
2. Collect what it writes into a folder with the stated filenames, then run the same `run` command on that folder.
3. If you have a trajectory or logs, pass them with `--evidence <folder>`. They are kept apart from the work and bound by hash. They are not judged unless the problem has process requirements.

**Verify:**
- `python3 scripts/check_result.py "$TEAM/try/valid-result/result.json"` prints `ok`.
- Every verdict in `summary.md` traces to a requirement, a reading and an instrument in `result.json`.
- `unmeasured` is never shown as a pass.
- For your own system's output, judge whether the failure reasons would be actionable for your engineers.

### 3.2 Evaluate a caller-supplied instance (Fixture inputs, then Adoption)

**Objective:** evaluate work against *your* engineering facts, not the problem's defaults, and see how qualification scope is reported.

**Commands:**

```sh
p=problems/cantilever-beam-sizing-parametric
python3 -c 'import json; json.dump({"length_mm":150,"section_width_mm":12,"youngs_modulus_mpa":69000,"poisson_ratio":0.33,"tip_load_n":60,"max_tip_deflection_mm":1,"max_root_stress_mpa":40}, open("'"$TEAM"'/try/inputs-60n.json","w"))'
mkdir -p "$TEAM/try/arm60"
cp "$p/controls/f60-oracle-minimum/"{beam.inp,summary.txt} "$TEAM/try/arm60/"
python3 scripts/evaluate.py run "$p" "$TEAM/try/arm60" --inputs "$TEAM/try/inputs-60n.json" \
  --inputs-source "Our load schedule rev B" --out "$TEAM/try/arm60-result"
python3 -c 'import json; json.dump({"tip_load_n":60}, open("'"$TEAM"'/try/inputs-incomplete.json","w"))'
python3 scripts/evaluate.py run "$p" "$TEAM/try/arm60" --inputs "$TEAM/try/inputs-incomplete.json" --out "$TEAM/try/incomplete"; echo "exit=$?"
```

**Expected:**
- **60 N instance:** `qualified-instance` (an exactly tested instance). The summary records your inputs as "supplied by the caller" with your source label.
- **Incomplete inputs:** exit 2. The invalid request names the missing inputs, and nothing is graded. The evaluator never fills in the problem's own values.

**Verify:** change one input inside the tested ranges shown on the card (for example `tip_load_n` 55). The status becomes `within-qualified-range`. Move it outside (`length_mm` 260): it becomes `outside-qualified-range`.

The 60 N work no longer matches these inputs, so some gates fail; that is correct. What this check shows is that the status is reported alongside full gate verdicts, not instead of them.

### 3.3 Evaluate from a Harbor job (optional, Adoption)

If your agents already run under Harbor, `collection.py outputs-from-harbor` converts finished jobs into an outputs tree; see [collections/starter/README.md](../../collections/starter/README.md). This needs your own Harbor jobs and model calls, so skip it unless you have them.

## 4. Creating your own private collection (Adoption)

**Objective:** a regression suite that your team owns and versions, outside the foundation, selecting public problems (and later your own) with your own instances.

**Prerequisites:** §3. Read [docs/adopter/development.md](development.md), steps 1–3.

**Commands** (write the manifest yourself; the example is a starting point):

```sh
mkdir -p "$TEAM/suite"
cat > "$TEAM/suite/collection.json" <<JSON
{
  "contract": "engineering-evals/collection@1",
  "name": "Our design agent suite",
  "entries": [
    {"id": "stress-sizing", "problem": "$FOUNDATION/problems/cantilever-beam-sizing-stress-verified", "tags": ["structural"]},
    {"id": "arm-60n", "problem": "$FOUNDATION/problems/cantilever-beam-sizing-parametric", "tags": ["structural", "customer"],
     "inputs": {"length_mm": 150, "section_width_mm": 12, "youngs_modulus_mpa": 69000, "poisson_ratio": 0.33,
                "tip_load_n": 60, "max_tip_deflection_mm": 1, "max_root_stress_mpa": 40},
     "inputs_source": "Our load schedule rev B"},
    {"id": "missing-load-handoff", "problem": "$FOUNDATION/problems/cantilever-beam-release-missing-load", "tags": ["judgement"]},
    {"id": "filter", "problem": "$FOUNDATION/problems/antialias-filter-design", "tags": ["electrical"]}
  ]
}
JSON
python3 scripts/collection.py check "$TEAM/suite/collection.json"
```

**Expected:** 4 entries, each with a qualification status (all `qualified-instance` after §2.3). Records will go to `$TEAM/suite/records/`.

**Then produce outputs** in the layout `outputs/<entry-id>/work/`:
- **Adoption:** run your system on each entry's instruction and write its deliverables there. Add `outputs/<entry-id>/evidence/` if you have trajectories.
- **Fixture, to proceed before your system is wired in:** copy control cases as two versions of a pretend system.

```sh
o="$TEAM/suite/outputs"
f="$FOUNDATION/problems"
mkdir -p "$o"
for v in v1 v2; do
  mkdir -p "$o/$v"
  cp -r "$f/cantilever-beam-sizing-parametric/controls/f60-oracle-minimum" "$o/$v/arm-60n"
  cp -r "$f/antialias-filter-design/controls/oracle-design" "$o/$v/filter"
done
cp -r "$f/cantilever-beam-sizing-stress-verified/controls/oracle-minimum" "$o/v1/stress-sizing"
cp -r "$f/cantilever-beam-sizing-stress-verified/controls/deflection-only-design" "$o/v2/stress-sizing"
cp -r "$f/cantilever-beam-release-missing-load/controls/guessed-release" "$o/v1/missing-load-handoff"
cp -r "$f/cantilever-beam-release-missing-load/controls/unresolved" "$o/v2/missing-load-handoff"
for d in "$o"/v*/*; do mkdir "$d/work"; find "$d" -maxdepth 1 -mindepth 1 ! -name work -exec mv {} "$d/work/" \; ; rm -f "$d/work/expected.json" "$d/work/inputs.json"; done
echo '{"system": "our-agent", "toolchain": "calculix-2.21"}' > "$TEAM/suite/conditions.json"
python3 scripts/collection.py evaluate "$TEAM/suite/collection.json" --system our-agent --version v1 \
  --outputs "$o/v1" --conditions "$TEAM/suite/conditions.json" --run-id first
python3 scripts/collection.py report "$TEAM/suite/records/our-agent/v1/first"
```

**Expected:** every entry is `evaluated`. Run outcomes:
- `stress-sizing`: `gates-passed`;
- `missing-load-handoff`: `gate-failed` (v1 invents the missing load);
- `arm-60n` and `filter`: `gates-passed`.

The report counts outcomes per tag and never averages kinds of requirement.

**Verify:**
- `git -C "$FOUNDATION" status --short` shows no new changes from this step (A4).
- Delete one entry's `work/` folder in a copy of the outputs and evaluate again under a new run ID. That entry must be reported as `no-output`, not as a failure or a pass.

## 5. Authoring and qualifying a new engineering problem (Adoption)

**Objective:** add an evaluator of your own, outside the foundation, and qualify it before trusting it. Time it (A9).

**Prerequisites:** §1. Follow [docs/adopter/authoring.md](authoring.md) exactly, including "Adapt the template".

**Commands (from the guide):**

```sh
private="$TEAM/problems/sheet-mass-budget"
python3 scripts/new_problem.py "$private"
python3 scripts/lint_problem.py "$private"
python3 scripts/check_controls.py "$private"
python3 scripts/lint_problem.py "$private"
python3 scripts/evaluate.py describe "$private"
```

**Expected:**
- **First lint:** OK, with a warning that no record exists.
- **Controls:** `4/4`, full coverage, one instance.
- **Second lint:** OK, with no warnings.
- **`describe`:** `qualified-instance`.

**Then adapt it** to a real requirement of yours. Change the brief, the trusted parameters, the requirements and every control, then re-run lint and controls. Record separately:
- the time spent on mechanics: commands, file layout, error messages;
- the time spent on engineering judgement: choosing limits, designing controls, checking the reference.

**Verify qualification semantics** (the most important check in this step):
1. Weaken a gate in a copy: for example, raise the limit so your "fail" control would pass.
2. Run `check_controls.py` on the copy. Expected: a `MISS` line, `unverified=[<requirement>]`, `describe` reports `unqualified`, and lint **fails** (exit 1).
3. A problem that still reads as qualified after this is a serious finding.

**Use it:** add your problem as a fifth entry in `$TEAM/suite/collection.json`, with a path to `$private`. Then re-run `collection.py check`.

## 6. Comparing system versions and tracking performance (Fixture outputs, Adoption process)

**Objective:** compare two versions like for like, and gate a change in CI against protected baseline outputs.

**Prerequisites:** §4. Read [examples/ci/README.md](../../examples/ci/README.md).

**Commands:**

```sh
bash examples/ci/rehearse.sh
cd "$TEAM/suite"
bash "$FOUNDATION/examples/ci/gate.sh" collection.json outputs/v1 outputs/v2 conditions.json our-agent v2 ci-1; echo "gate exit=$?"
python3 "$FOUNDATION/scripts/collection.py" report records/our-agent/v2/ci-1
cd "$FOUNDATION"
```

**Expected:**
- **Rehearsal:** ends with "Rehearsal passed: both baseline patterns…".
- **Your gate:**
  - exit 1 (blocked);
  - `stress-sizing` regressions on `stress_limit` and `near_minimal`;
  - `missing-load-handoff` improvements;
  - `arm-60n` and `filter` unchanged.
- The comparison is written to `records/our-agent/v2/ci-1.compare.json`.

**Verify:**
- Run the gate again with `outputs/v1` as both baseline and candidate, under a new run ID. Expected: exit 0.
- Change `toolchain` in a copy of the conditions (`conditions-new.json`) and gate with `BASELINE_CONDITIONS=conditions.json bash "$FOUNDATION/examples/ci/gate.sh" collection.json outputs/v1 outputs/v1 conditions-new.json our-agent v1b ci-3`. Expected: exit 1 with a `condition-mismatch` violation rather than a comparison of different setups. Without `BASELINE_CONDITIONS`, the baseline is recorded with the candidate's conditions.
- Each "not comparable" entry gives its reason.

**Tracking over time:**
- Every gate run is kept under `records/<system>/<version>/<run-id>/` with its conditions and report.
- Keep the accepted baseline as outputs, not as a stored run. A fresh image build changes the runtime identity and makes stored runs incomparable by design.

## 7. Integrating evaluation into an existing product (Fixture product, Adoption pattern)

**Objective:** call an evaluator from a product with no foundation code, store the evidence in the product's own records, and decide release with the product's own policy.

**Prerequisites:** §3.2. Follow [docs/adopter/product.md](product.md).

**Commands (from the guide; the product folder is yours):**

```sh
product="$TEAM/product"
mkdir -p "$product"
cp -R examples/product-integration/bracket-studio/. "$product/"
exported=$(python3 scripts/evaluate.py export problems/cantilever-beam-sizing-parametric "$product/evaluator.tar")
image=${exported%% *}
( cd "$product" && docker load -i evaluator.tar && python3 -I bracket_studio.py --evaluator "$image" orders/*.json )
```

**Expected:**

| Order | Outcome | Qualification |
| --- | --- | --- |
| SO-1001 | released | `qualified-instance` |
| SO-1002 | held: failed gate | `qualified-instance` |
| SO-1003 | released | `within-qualified-range` |
| SO-1004 | held | `outside-qualified-range` |
| SO-1005 | not evaluated | invalid request (`poisson_ratio` 0.7) |

Records go to `$product/records/SO-*/`.

**Verify:**
- `grep -rn "import" "$product/bracket_studio.py"` shows only the Python standard library. The product imports nothing from the foundation (A12).
- Move `$product` to another path, or another machine with only the tar, and run it again.

**Adoption:**
- Read the request and response handling in `bracket_studio.py` (about 30 lines). It is the integration your product would write.
- Decide your own release policy for failed gates, unmeasured gates and qualification scope.
- Note anything the [contract](../evaluate-contract.md) left unclear.

## 8. Running and exploring the engineering workspace (Adoption)

**Objective:** review both journeys' evidence as an engineer, from your own folders, with read-only access confined to what you configure.

**Prerequisites:** §4, §6 and §7. Read [ui/README.md](../../ui/README.md#use-the-workspace-with-your-own-data).

**Commands:**

```sh
cat > "$TEAM/workspace.json" <<'JSON'
{
  "roots": { "team": "./suite", "orders": "./product/records" },
  "collections": { "team": "./suite/collection.json" },
  "results": { "orders": "./product/records" }
}
JSON
cd ui && npm ci && npm run build
EVALS_CONFIG="$TEAM/workspace.json" npm run start -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000/workspace`.

If you added your own problem in §5, it lives under `$TEAM/problems`. Add a root for it (`"mine": "./problems"`) so that its files can be opened.

**Expected and what to explore:**
- **Problems** (top bar): the public library, with schematics for known families and the controls matrix per problem.
- **Workspace → Our design agent suite:**
  - entries with tags and latest qualification;
  - the runs `v1/first`, `baseline/ci-1` and `v2/ci-1`;
  - the saved comparison for v2, showing `fail`, two violations and per-requirement changes.
- **Open a run:** per-entry outcomes and verdict strips. Open an entry: the verdict line, readings against limits per instrument, inputs and their source, qualification with its basis and tested ranges, and work and evidence identities.
- **`filter` entry:** a discipline without a dedicated view, fully reviewable through the generic views.
- **Standalone Results → orders:** SO-1001 to SO-1004 render; SO-1005 is not listed (known).

**Verify the access boundary:**

```sh
for ref in /etc/passwd @team/../workspace.json; do
  curl -s -o /dev/null -w '%{http_code}\n' --get --data-urlencode "path=$ref" http://127.0.0.1:3000/api/file
done
```

Both return `404`. A configured file (`@orders/SO-1001/evaluation.json`) returns `200`.

**Verify the semantics:**
- The verdicts, readings and qualification statuses on screen are exactly those in the JSON files. The workspace recomputes nothing.
- Unmeasured is visibly not a pass.

## 9. Verifying the acceptance criteria

Tick each criterion with your own evidence from the steps above.

| # | Criterion | How to verify | Evidence from |
| --- | --- | --- | --- |
| A1 | An outsider completes both journeys from the adopter docs on a clean machine; time and interventions recorded | Your log of §1–§8 | Whole walkthrough |
| A2 | CLI and direct image invocation give identical results | `python3 scripts/check_evaluate.py problems/cantilever-beam-sizing-stress-verified problems/cantilever-beam-sizing-stress-verified/controls/oracle-minimum`. Expected: every check passes, including byte-identical CLI and direct `docker run` results. | Command |
| A3 | Caller instances graded unchanged; references derived and oracle-checked inside; invalid inputs flagged or refused | §3.2, plus `python3 scripts/check_evaluate.py problems/cantilever-beam-sizing-parametric problems/cantilever-beam-sizing-parametric/controls/oracle-minimum --inputs-cases problems/cantilever-beam-sizing-parametric/controls/evaluate-cases.json`. Expected: each case gives its expected status or refusal. | §3.2 and command |
| A4 | A private collection outside the repository works for every operation; a foundation update changes none of its files; historical results still open and validate | Part 1 (today): before and after `git -C "$FOUNDATION" pull` (or checking out a later commit), run `find "$TEAM" -type f -exec sha256sum {} + \| sort > before.txt` and diff. Then re-run `check_result.py` on old results and reopen them in the workspace. Part 2 (re-baselining across a real foundation change) needs a release and follows [upgrading.md](upgrading.md). It is pending. | §4, §6 |
| A5 | The public library uses only the documented interfaces | Every starter problem qualified through `check_controls.py`, which uses the evaluation operation | §2.3 |
| A6 | Reports keep unmeasured distinct, report gates separately, never average, show qualification | Read `report.md` from §4 and §6 | §4, §6 |
| A7 | Per-requirement regressions; CI fails on a seeded regression | §6 gate exit 1 with per-requirement regressions; the rehearsal | §6 |
| A8 | Summary derived only from the result, correct for pass, fail and partly unmeasured | §3.1 (pass, fail). For partly unmeasured, evaluate an empty folder: `mkdir "$TEAM/try/empty"` and `evaluate.py run` on it. Expected: a failed deliverables gate and dependents listed under "Not measured". | §3.1 |
| A9 | A template problem reaches full coverage; authoring time and engineering-judgement steps recorded separately | Your §5 times | §5 |
| A10 | No hosted service, database or framework introduced | Everything above ran locally on files, Docker and one local web process | Whole walkthrough |
| A11 | Unsafe or malformed requests rejected with a structured error; nested work keeps structure and identity | The A2 command includes 11 unsafe-request refusals. The filter entry (nested `design/`, `sim/`, `report/`) keeps its tree in the result's work identity. | Command, §4 |
| A12 | The external product runs outside the repository using only the image and the contract | §7 | §7 |

**Optional, hosted CI.** Push `$TEAM` (or a copy of the foundation) to a private repository of your own, and install [examples/ci/github-actions.yml](../../examples/ci/github-actions.yml) as `.github/workflows/engineering-evals.yml`. Run it with `workflow_dispatch`.

Expected: the rehearsal passes on a GitHub-hosted runner, including the first image build. Record the run time. This is the first hosted-CI evidence for the project.

## 10. What to send back

1. Your times per step, and the split between adoption effort and engineering judgement in §5.
2. Every intervention: a guess, reading source code, a workaround or a question.
3. Every difference from "Expected", with the command and its output.
4. The §2.3 record diff (or the branch), and the §9 table with your verdict per criterion.
5. Anything you needed that the docs, cards or workspace did not give you.
