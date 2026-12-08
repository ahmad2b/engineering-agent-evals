# Final MVP validation plan

**Status:** proposed. Nothing here has run yet. It consolidates the release scope decision, the outstanding verification from the M1b integration reviews, and the order in which to do it.

It covers two targets with different bars:
- **Demo:** show the MVP to Abdullah from our own environment. This is private, not a distribution.
- **Public release:** an outside team can obtain the foundation and adopt it without us.

## 1. Distribution position

Facts behind the decisions:
- The research repository has been public on GitHub since 2026-12-07, with its full history. At the time of review it had no forks and no stars.
- Its history already contains the uncleared material listed in [docs/licensing.md](../docs/licensing.md#release-blockers):
  - imported beam decks;
  - bridge STLs;
  - sensor CAD, scene and render files;
  - raw run records with model outputs and trajectories;
  - an external submission.
- `LICENSE` (Apache-2.0) and `NOTICE` were added only now. Earlier public commits carried the EngiWorld code with no notice.
- We do not rewrite history or delete research evidence.

### Confirmed restrictions (obligations, no interpretation needed)

| Restriction | Applies to | Consequence |
| --- | --- | --- |
| EngiWorld MIT notice must accompany copies of its code | Historical packages, `runs/`, `experiments/` (checkers, instruction text) | `NOTICE` now carries it. Earlier public commits lacked it. |
| GPL-2 (CalculiX), GPL-3 (KiCad, Blender), LGPL-2.1 (FreeCAD) and AGPL-3 (TetGen, bundled in the bridge verifier's wheel) source and notice duties | Any distributed **image** or image archive | Do not distribute images. Adopters build them locally from recipes. |
| The provider's terms prohibit using outputs to develop competing models | Model outputs in `runs/` and replays | No training dataset from run records without separate review |
| Privacy and confidentiality of prompts, logs and identifiers | Raw run records | No raw record distribution without a scrub of that exact artifact |

### Unresolved provenance (facts we have not established)

- The secondary source of the two imported EngiWorld beam decks. They do not match the CalculiX-Examples tree we checked.
- Whether EngiWorld's MIT grant covers its non-code task assets: bridge STLs, sensor PCB, CAD, scene and renders, task text.
- Rights to sensor component models and scene assets.
- The outward grant for `submissions/.../external-manual-01`.
- Which provider agreement governed each historical run.

### Matters for legal review (interpretations)

- The scope of EngiWorld's MIT grant over task text and assets.
- Whether past public distribution without a notice, and of held assets, needs remediation beyond adding `NOTICE`, and whether making the research repository private is sufficient.
- Whether importing TetGen in-process makes the corrected bridge verifier a combined work under the AGPL. This matters only if that verifier is distributed.
- Distribution of evaluation results computed from model outputs (`result.json`, `summary.md`, replay records).
- Whether a solver executable beside our wrapper is mere aggregation. This matters only for images.

### Verified for this plan (review of M1b-4, observed)

- `LICENSE` is byte-identical to the canonical Apache-2.0 text.
- No imported upstream file, from any EngiWorld beam, bridge or sensor package, appears byte for byte in:
  - the seven starter packages;
  - `collections/`, `templates/`, `examples/`, `docs/`, `ui/`, `shared/`, `scripts/` and `tests/`.

  The only shared blobs are our own `Dockerfile` and `evalkit.py`.
- No starter instruction reuses the upstream brief text.
- Those paths contain no private identifiers beyond the agent path `/home/user` and the public repository owner's handle.
- The starter generators copy only project-authored files from the historical corrected package. They delete the imported deck from their output. They do live inside that package, next to the uncleared deck and the original instruction.

### Smallest independently adoptable source release (R1)

A **separate artifact built from `main` by an allowlist export**. It is published as a new repository (or archive) with its own history. The research repository is not rewritten and keeps every piece of evidence.

| Include | Notes |
| --- | --- |
| `LICENSE`, `NOTICE`, `docs/licensing.md` | Add a release scope note to the notice: what R1 contains and what it does not (EngiWorld appears only as lineage) |
| `shared/`, `scripts/`, `tests/`, `templates/` | The foundation |
| The seven starter packages | Generated or self-authored, with no imported blobs (verified above). Qualification records are refreshed before the export (§2). |
| `docs/` contracts and `docs/adopter/` with the problem cards | Links into excluded paths must be rewritten or removed. The export check fails on a dead link. |
| `collections/starter/` manifest, policy and README | **Records replaced** by a replay of our own control outputs, so no model output is shipped. The model-output replays stay in the research repository. |
| `examples/ci/`, `examples/product-integration/` | Synthetic orders; project-authored |
| `ui/` source and `ui/evidence/` | No built bundle and no fonts. The screenshots render only starter data. |
| Beam generator sources, as a provenance folder | Shipped for transparency, not runnable from R1. Regenerating requires the research repository. Adopters do not need to regenerate. |
| An R1 README | Written for adopters. Research history stays in the research repository. |

**Excluded:**
- `runs/`, `experiments/`, `submissions/`;
- the nine historical problem packages (beam analysis and corrected, aluminium-long, the two early sizing packages, bridge ×2, sensor ×2);
- research logs (FINDINGS, GENERATION) except as a link;
- any image, image archive or built workspace.

**Why this is enough:** it carries both adoption journeys, authoring, qualification and upgrades. It needs none of the unresolved items above. Its only third-party source is shadcn (MIT, noticed), plus EngiWorld lineage as attribution.

**What R1 still needs before publication:**
- a maintainer decision on the starter packages' EngiWorld lineage. The packages are newly generated, with attribution kept. Legal review should confirm that attribution is enough.
- an export check of the actual artifact: blob scan against the held-asset list, link check, identifier scan, full test and adoption run (§3).

### Decisions needed from you

| # | Decision | Recommendation | Needed for |
| --- | --- | --- | --- |
| D1 | Research repository visibility | **Make it private now.** It is a visibility change, not a rewrite, and keeps all evidence. Exposure so far is about a day with no forks, but anything already cloned or cached cannot be recalled. | Public release (and good hygiene now) |
| D2 | Release vehicle | A new public repository built by the allowlist export, tagged R1 | Public release |
| D3 | Ask the EngiWorld authors for written scope of their grant over task assets | Yes. One message could clear most historical holds. I draft it; you send it. | Only needed to publish historical packages later |
| D4 | Legal review of the items above | Required before R1 publication. Scope it to the starter lineage and to R1's contents, not the whole history. | Public release |
| D5 | Who performs the outsider walkthrough | One person outside the project, on a clean machine | Public release |
| D6 | Where hosted CI runs | The R1 repository, or a private copy of it, on GitHub-hosted runners | Public release |
| D7 | Freeze the foundation entry (`shared/evaluate.py`, `scripts/check_result.py`) and the client until R1 | Yes. Any entry change invalidates every record's provenance, so pinned images (M2) wait until after R1. | Both |

## 2. Qualification record refresh

- **Scope:** six records, 153 cases:
  - `cantilever-beam-sizing-parametric` (78), `-sizing-stress-verified` (16), `-sizing-verified` (15), `-release-complete` (18), `-release-missing-load` (11);
  - `antialias-filter-design` (15).

  `cantilever-beam-load-revision` is already current.
- **Why:** they predate the last foundation-entry change. They stand on evidence (M1b-3 review), but the library must follow its own upgrade rule, and the cards show an unexplained note.
- **Precondition:** D7 (entry frozen).
- **Steps:**
  1. Archive each existing record beside it as `controls/results-<date>.json`, to keep the audit trail.
  2. Run `check_controls.py` per problem, serially, smallest first. Stop at the first problem that does not reproduce its previous outcome and investigate. Do not continue in a batch.
  3. Lint all seven: OK with no older-entry warning.
  4. Regenerate the cards with `problem_card.py --starter`. Diff them: only the provenance note and the dates should change.
  5. Re-run `collection.py check` on the starter collection: 7 `qualified-instance` and 1 `within-qualified-range`.
- **Cost:** about 153 container runs, the parametric problem dominating. Estimate 30–60 minutes of serial Docker time. That is a prediction; the actual time gets recorded.
- **Needed for:** both. For the demo it removes the "different foundation entry" notes from what Abdullah sees.

## 3. Validation runs

Each run records its commands, outputs, times and every intervention. Each says what it did not cover.

| # | Run | What it proves | Demo | Public |
| --- | --- | --- | --- | --- |
| V1 | **Development journey** on integrated `main`: quickstart, `collection.py check` on the starter collection, the outputs-baseline gate (identical work passes, seeded regression fails), report, then review of runs and comparison in the workspace | Journey 1 end to end on the integrated code | Required | Required, repeated in V4 |
| V2 | **Product journey:** export the evaluator, run Bracket Studio from outside the checkout (release, hold on a failed gate, hold on scope, refuse an invalid request), open its records in the workspace | Journey 2 end to end | Required | Required, repeated in V4 |
| V3 | **Authoring rehearsal:** template to a modified evaluator to full qualification, outside the repository; one weakened-gate negative check | A9 on integrated `main` | Required (short) | Required, done by the outsider in V4 |
| V4 | **Clean-environment adoption from the R1 artifact:** a person outside the project, with the adopter docs only, on a machine with no prior checkout or images. They run V1, V2 and V3. | A1: independent adoption; the docs alone are enough; images build from recipes | Not needed | **Required** |
| V5 | **Private collection upgrade rehearsal:** a private collection with protected baseline outputs on R1, then a staged foundation change (a real R1 to R1.1 patch, not a comment edit). Lint, refresh, re-baseline from outputs, compare. Confirm the private files are byte-identical afterwards. | A4: upgrades without touching private work, and re-baselining | Optional (describe it) | **Required** |
| V6 | **Hosted CI:** the GitHub Actions example on hosted runners in the R1 repository (D6). One passing change and one seeded regression that the gate blocks. Includes the first image build on a fresh runner. | The CI example works outside our machine | Not needed | **Required** |
| V7 | **R1 export check:** allowlist export, blob scan against held assets, identifier scan, link check, `check_result.py --all`, tests, UI build | The artifact contains what §1 says and nothing else | Not needed | **Required** |

Order:
- **Demo:** D7, §2, V1, V2, V3, then a demo script.
- **Public:** D1–D6, V7, then V4, V5 and V6 on the artifact, then publish.

V4 and V6 can run in parallel once V7 passes.

## 4. Remaining blockers and limitations

**Material blockers for a public release:**
- the licensing decisions D1–D4;
- the R1 artifact does not exist yet (V7);
- independent adoption (V4), hosted CI (V6) and the upgrade rehearsal (V5) have not been observed.

**No material blocker for the demo** once §2 and V1–V3 pass.

**Limitations to state, in both the demo and the release:**
- **No discrimination shown yet.** The model trials are at ceiling: two model versions compare with no verdict differences. The MVP demonstrates the evaluation infrastructure, not a ranking of agents.
- **Narrow library.** Two disciplines (structural and electrical), seven starter packages, six from one beam family.
- **Qualification is not proof.** It is evidence over tested cases. Ranges are per-input spans, not tested combinations.
- **Cross-machine baselines.** Stored runs are not comparable across fresh image builds. The documented pattern re-evaluates baseline outputs in the same job; pinned images come after R1.
- **Unmeasured authoring time.** The time to author a new discipline is not measured; only adapting the template is.
- **Local-only workspace.** It is read-only and has no access control: loopback or the adopter's own gateway. Not embedded; its views are copyable.
- **Heavy local builds.** Images are built locally (CalculiX, ngspice), with no distributed images.

## 5. Not started

Nothing above has been executed. Next step: your decisions D1–D7, then the demo track (§2, V1–V3).
