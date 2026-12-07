# UI

A local, read-only engineering workspace for the problems in `problems/` and the run records in `runs/`.

**Before changing the interface, read [DESIGN.md](DESIGN.md).** It records the design principles, visual identity and visualisation rules.

```bash
cd ui && npm install && npm run dev      # http://localhost:3000
```

It reads the repository one level up. To point it at another checkout, set `EVALS_ROOT=/path/to/engineering-agent-evals`. Requires Node.js 20 or later.

## Workflows

| An engineer wants to… | Where | What they see first |
| --- | --- | --- |
| Understand a problem | **Problem** | A load-case schematic and the parameters (load, span, material, limits) read from the problem's inputs, next to the latest run: verdict strip and each measured quantity against its limit |
| See how a system did | **Run** | The submitted geometry (STL, or the submitted mesh drawn on the schematic) beside the quantities and the verdict strip. Full verdicts, measurements by instrument, deliverables and logs follow |
| Compare systems or versions | **Compare** | Each quantity on one shared scale across runs, then requirement verdicts (by default only rows that differ or are not a pass) |
| Check a grader can be trusted | **Problem → Grader Controls** | Which requirement each control is built to trip, and what it actually did |
| Derive a correction or variant | **Problem → Derive Version** | Planned parameter changes with every line that mentions the current value, then the version record and the command that creates it |

The detail (instruction, requirement table, files, provenance) stays one scroll or one click away.

## Information types

Problems differ, but the same kinds of information recur. Each has one representation:

| Type | Representation | Component |
| --- | --- | --- |
| Load case and geometry | Schematic drawn from the inputs; STL preview of deliverables; image preview | `schematic.tsx`, `stl-viewer.tsx`, `file/page.tsx` |
| Parameters | Grouped label, value and unit, with the file each came from | `problems/[name]/page.tsx` |
| Constraint | One bar per instrument against the limit (max, min, range, or target ± tolerance) | `quantity.tsx` |
| Objective | Bars against a reference, with a ratio only for the instrument the reference belongs to | `quantity.tsx` |
| Requirements | One cell per requirement in a strip; anything that is not a pass is named | `requirement-strip.tsx` |
| Grader validity | Controls × requirements matrix, ringed where a control is built to fail | `problems/[name]/page.tsx` |
| Lineage | Parent, numbered changes, and requirement origins (`correction-N`) | `problems/[name]/page.tsx` |

Text and tables remain where they communicate better: requirement statements, evaluation bases, and provenance.

## Design decisions

- **Plain files, read at request time.** No database, cache, auth or API layer. `lib/repo.ts` reads problems and runs; nothing is prerendered.
- **Independent of evaluation logic.** The UI shows what graders recorded. It never re-grades, aggregates or scores. A run is described by its required checks: everything except objectives.
- **Evidence stays honest.**
  - Requirements are prose, measurements are mono numbers with their instrument, and verdicts are the only coloured element.
  - `unmeasured` is a dashed, hatched state, never a zero-length bar, a 0 or a pass. A quantity the version's grader does not measure says so (for example, 3D FE on the original bridge).
  - Instruments are never merged: proxy and FE readings are separate rows on the same scale.
- **Historical runs are drawn against their own definitions.**
  - Limits come from the requirement statements recorded with the run (`<= 0.03 mm`, `between 52000 and 98000`).
  - References come from the run's own measurements where recorded (`tip_reference_mm`).
  - Anything taken from the problem's *current* files instead is labelled "from current files".
  - On Compare, versions that define a quantity differently (for example "Mises from S11" against root bending stress) get separate blocks rather than a shared scale. Versions with different references show each row's own reference.
- **Engineering views are per-family adapters, not a schema.** `lib/engineering.ts` knows where each family keeps its parameters (`constraints.json`, `beam_rect.inp`, grader constants) and maps measurement ids to quantities. Families without an adapter get the generic view (requirements, controls, files, STL/image previews), which works unchanged.
- **The UI never writes to `problems/`.** Deriving is two steps:
  1. *Planning engineering changes.* This is advisory. Entering a new value lists every line in the problem that mentions the current value. It is a text search, not dependency detection: it misses derived values (references, baselines, expressions such as 48·E·I/L³) and catches unrelated numbers. For the bridge it shows why parameter edits can't be automated: the grader keeps its own copy of the parameters (`CASE_SPEC` in `tests/engiworld_eval.py`, and the 100 N load in `tests/fe_deflection.py`), separate from `environment/constraints.json`.
  2. *Recording the version.* `ui/scripts/derive.mjs` copies the parent unchanged, then writes `parent`, `version` and `changes`. It drops `preserved`, marks `known_limits` as inherited, and omits `controls/results.json`, so the new problem shows as an unvalidated grader. The page and the script share `lib/derive.mjs`, so the preview is exactly what gets written.
- **Stack.** Next.js 16 (App Router, server components), TypeScript, Tailwind 4, shadcn/ui (base-nova, neutral), Geist Sans and Mono (bundled), lucide icons, and `three` for STL. Light and dark themes share semantic tokens in `app/globals.css`.

## Assessment: sensor-pod-enclosure

`sensor-pod-enclosure` is a 17-deliverable KiCad → OpenSCAD → FreeCAD → Blender assignment. This assessment checks the UI against it (rendered from the main checkout with `EVALS_ROOT`) without adding an adapter.

What works unchanged:
- The generic problem page.
- Requirements, including the new `process` kind, now counted as required.
- The controls matrix, including controls with no deliverable files.
- The "everything in /home/user/Desktop/" artifact spec.
- STL preview of the enclosure.
- Image preview of the Blender review render (added for this problem).

What it would need, deferred until a run exists to show what matters:
- **Stage pipeline.** Its grader runs requirements as stages with prerequisites. A failed early stage makes later ones *unmeasured*. This is visible in the verdict evidence ("prerequisite not passed") but not drawn. The fourth `REQUIREMENTS` element means "prerequisites" here and "evaluator message prefixes" in the bridge grader, so the UI does not interpret it.
- **Clearance quantities.** U1 lid clearance ≥ 4.2 mm and side clearance ≥ 4 mm fit the existing min-limit gauge once the grader records them as measurements.
- **Other formats.** STEP and OBJ previews, and an artifact-per-stage view of the handoff chain.
- **Parameters.** `mechanical_requirements.json` maps directly onto the parameter list.

None of this needs a new abstraction yet. Each item reuses an existing primitive or is a new adapter.

## Deriving from the command line

```bash
node ui/scripts/derive.mjs cable-tray-bridge-corrected cable-tray-bridge-heavy \
  --version variant-1 --description "Same bridge under a 150 N load." \
  --change "Centre load: 100 → 150 N" --change "reference solution recomputed" --dry-run
```

`--dry-run` prints the new `task.toml` without writing anything.

## Deferred

- Trajectory timeline (logs open as text).
- Side-by-side or overlaid STL comparison.
- Repeated-trial statistics, once there is more than one run per configuration.
- Running controls or agents from the UI (needs Docker and credentials; stays in scripts).
- A shared table primitive: the same table classes repeat across pages.
- The 3D preview needs WebGL. Without it, the viewer reports dimensions only.
