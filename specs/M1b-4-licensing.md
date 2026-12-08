# M1b-4: Licence and per-asset review

**Status:** ready · **Branch:** `codex/M1b-4` · **Owns:** `LICENSE`, `NOTICE`, `docs/licensing.md` · **Reads:** everything (see [specs/README.md](README.md))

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
