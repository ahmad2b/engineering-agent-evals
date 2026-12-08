# M1b-4: Licence and per-asset review

**Status:** integrated (`5ee2382`) · **Branch:** `codex/M1b-4` · **Owns:** `LICENSE`, `NOTICE`, `docs/licensing.md` · **Reads:** everything (see [specs/README.md](README.md))

## Objective

Make the repository legally adoptable:
- a project licence;
- correct third-party attributions;
- a per-asset review that says, for every problem and dependency in the starter collection, what may be redistributed, modified and used for evaluation or training.

The starter collection is not presented as externally ready until this lands (ADOPTION.md readiness gate).

## Decision already made

**The project licence is Apache-2.0** (decided by the project owner). It covers our own code, our documentation and self-authored problems. Third-party assets keep their own licences.

## Context

- Problems record provenance in `task.toml [metadata]`: `source`, `source_commit`, `source_license`, `preserved`, `changes`.
  - Beam problems derive from EngiWorld (MIT) and CalculiX-Examples (MIT).
  - The cable-tray bridge and sensor pod derive from EngiWorld (MIT). Some upstream task inputs may come from other projects (REPORT.md §3.8 notes GPL/LGPL inputs in parts of EngiWorld).
  - `antialias-filter-design` is self-authored.
- **Verifier and agent images** install Ubuntu packages (CalculiX, ngspice, TetGen, KiCad, OpenSCAD, FreeCAD AppImage, Blender). We distribute Dockerfiles. An exported evaluator image (`scripts/evaluate.py export`) redistributes the binaries inside it, so record the obligations that creates.
- **Records** (`runs/`) contain model outputs and trajectories from third-party services. State their status.

## Scope

1. Add `LICENSE` (Apache-2.0, full text) and `NOTICE` with attributions required by included third-party material (EngiWorld, CalculiX-Examples, and any others found).
2. Write `docs/licensing.md`. For each problem (starter collection first, then the rest), each vendored or bundled asset, and the toolchains in our images, record:
   - its source and licence, verified against the upstream repository at the recorded commit;
   - what we changed;
   - whether redistribution in this repository is permitted, and with what notices;
   - obligations when an evaluator image is exported and shared;
   - any restriction on using the asset or derived data for model training;
   - open questions.
3. List any asset whose licence cannot be verified, or whose terms conflict with Apache-2.0 redistribution, as **blocking for external readiness**, with options (remove, replace, obtain permission).
4. Do not edit problem files (frozen). If a `task.toml` licence field is wrong, record the correction in the report; the integrator will create a new problem version where needed.

## Constraints

- Verify against primary sources (upstream licence files at recorded commits) and cite them.
- Mark legal interpretation as such. This is an engineering review, not legal advice. Flag anything that needs a lawyer.

## Acceptance criteria

| # | Criterion | Evidence |
| --- | --- | --- |
| 1 | `LICENSE` is the Apache-2.0 text; `NOTICE` lists required attributions | Files |
| 2 | Every starter-collection problem and every image toolchain has a licensing row with a verified source link | `docs/licensing.md` |
| 3 | Blocking items, if any, are listed with options | `docs/licensing.md` |
| 4 | Exported evaluator image obligations are stated | `docs/licensing.md` |

## Implementation report

Added the canonical [Apache-2.0 licence](../LICENSE), a [third-party notice](../NOTICE) and the [distribution review](../docs/licensing.md). Based on `06497e1`, including the M1b-3 authoring template. The review documents release gates. It does not approve external release.

| # | Result | Evidence |
| --- | --- | --- |
| 1 | Met for identified included source | `cmp` matched LICENSE byte-for-byte to the ASF text. NOTICE embeds the MIT texts from the pinned EngiWorld repository and shadcn registry source, and Martin Kraska’s notice from the identified CalculiX-Examples repository. Unverified material is explicitly held. The CalculiX notice records the ancestry without asserting a match to an exact deck. |
| 2 | Met for the inventory; per-asset clearance is partial | Seven starter package rows cover all eight entries, with nine remaining historical problem rows. Reviewed the tracked Docker recipes and principal toolchains against primary sources. Exact package and binary-layer samples corroborate the recorded terms. The review states which transitives and source/notice bundles still need to be checked for a concrete release image or workspace build. |
| 3 | Met | The release-blocker table distinguishes imported CAD and beam assets, historical evidence and submissions, model records and training, exported images, and prebuilt workspace bundles. Each has a clearance, replacement or exclusion route. |
| 4 | Met | The export section documents the exact-layer inventory, notice and corresponding-source obligations, as well as potential combined-work and network terms. Inspected an existing antialias evaluator without running the grader. Its package copyright file is present, while the project licence and NOTICE are absent from the evaluator layer. |

### Verification

- Compared Git blob IDs against EngiWorld’s pinned tree and instruction text against each pinned task manifest. Exact matching found copied inputs, checkers and reference files in packages and record trees; the sensor reference PCB matches after the upstream-declared CRLF conversion. The reference [CalculiX-Examples tree](https://github.com/calculix/CalculiX-Examples/tree/316273e9105e44ce7e3ee05059dac1bc3f256a69) has MIT terms and neither exact beam deck. This does not exclude an adapted or historic ancestor.
- Compared the four tracked workspace components with shadcn’s base-nova registry outputs, allowing final newline normalization. Matched Blender and FreeCAD release checksums to the pinned sensor recipes.
- Read package copyright files and component notices from existing beam, antialias, corrected bridge and sensor images in offline disposable containers. In particular, the TetGen 0.8.4 installed wheel contains both its MIT wrapper licence and the native AGPL-3.0-or-later licence. No evaluator or model run was launched.
- Checked local file links and reconciled the package table with the starter manifest and the tracked problem inventory. Compared the committed licence bytes and notice text to upstream. No problem, history, image recipe or existing execution record was changed.

### Corrections and handover

- The source fields in the bridge and sensor `task.toml` files record an MIT repository-level provenance. The upstream grant explicitly identifies original code and preserves separate terms for bundled components. Future versions should identify the rights for individual asset classes and reference the exact notices. Original task text, mesh, scene and input bytes need scoped confirmation before publication. The beam field should describe CalculiX-Examples as a cited upstream lineage until the exact imported decks are traced.
- Both sensor tasks call the reference generation scripts unpublished. They are present at the pinned source under `_internal/`, though the local oracle uses the reference deliverables. Their provenance strengthens the generation claim and does not establish a grant for all outputs.
- Prioritise a curated source release containing the foundation, self-authored material and reviewed generated problems. Omit unresolved historical assets and record payloads, including duplicates and history, from the proposed artifact. Build evaluator images locally until an artifact-specific binary licence/source process is ready. A full-checkout or image release still needs the documented rights and legal decisions.
- The clean-machine walkthrough remains a separate adoption gate. Integration should keep the external release status blocked for affected artifacts until those decisions are made.

## Integration review (Claude)

Reviewed `ae7123c`, which is documentation only, and checked its central claims independently:
- `LICENSE` is byte-identical to the canonical Apache-2.0 text.
- `NOTICE` scopes the project licence and carries the EngiWorld, CalculiX-Examples and shadcn notices.
- **Starter packages are free of imported files.** No byte-for-byte copy of an imported EngiWorld file (beam, bridge, sensor) appears in the starter packages or in any foundation, example, documentation or UI path.
- **The starter beam briefs are new.** They do not reuse the upstream brief text.
- **The starter generators** copy only project-authored files from the historical corrected package, and they delete the imported deck from their output.

The audit's split into confirmed obligations, unresolved provenance and interpretations holds. No changes were needed.

**What integration adds:**
- a release-scope assessment: the smallest independently adoptable source release, R1, built by allowlist export;
- the implications of the repository already being public;
- the decisions needed.

These are in the [final MVP validation plan](MVP-validation-plan.md). External release remains blocked as the audit states.
