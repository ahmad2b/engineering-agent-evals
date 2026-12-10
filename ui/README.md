# UI

The local workspace: evaluations, grouped by the agent that submitted the work or listed in full, the problem library, problem authoring, collections and standalone evaluation records, plus the MCP endpoint (`/mcp`) that agents connect to. It is read-only unless started with `./evals start`.

**Before changing the interface, read [DESIGN.md](DESIGN.md).** It records the design principles, visual identity and visualisation rules.

```bash
./evals start            # from the checkout root: one command, no configuration, actions enabled
cd ui && npm install && npm run dev      # development: http://localhost:3000, read-only
```

`./evals start` is the adopter path. It starts the production build on `127.0.0.1` with a per-launch key (exchanged for an `HttpOnly`, `SameSite=Strict` cookie), checks `Host` and same-origin on every request (`proxy.ts`, `lib/trust.ts`), and enables the actions: evaluate, prepare an evaluator, create a collection, evaluate a version, compare. Actions run the foundation's own commands as jobs (`lib/project.ts`) and write only new directories in the project (`EVALS_PROJECT`). Without `./evals start` the workspace is read-only, as before.

It reads the repository one level up. To point it at another checkout, set `EVALS_ROOT=/path/to/engineering-agent-evals`. Requires Node.js 20.19 or later.

## Workflows

| An engineer wants to… | Where | What they see first |
| --- | --- | --- |
| See how an agent is doing | **Evaluations**, By agent | Each agent that submitted work (by the name it gave), the latest outcome per problem with each must-pass requirement shown, and its attempt history; each evaluation lists failed requirements first, with evidence, and offers a comparison with earlier evaluations of the same problem |
| Connect an agent | **Connect an agent** | One setup command per agent, then copyable prompts: solve a problem, see and compare results, bring your own problem |
| Author a problem | **Problems → New problem** | The problem's files in order (brief, requirements, evaluator data and toolbox, settings), checks on every visit, sample answers and a Qualify button |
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

- **Plain files, read at request time.** No database or cache. `lib/repo.ts` reads problems and runs; nothing is prerendered. Writes go through action routes and the MCP endpoint, behind the trust check in `lib/trust.ts` (loopback, a per-launch browser key, and a per-project bearer token for MCP).
- **Data comes from the result contract** ([docs/result-contract.md](../docs/result-contract.md)). Requirements, limits and dependencies come from each problem's `tests/requirements.json`. The UI never parses grader code.
  - **Contract-v1 results** (`"contract": "engineering-evals/result@1"`) are drawn from the record alone. Each requirement with a limit gets a gauge. Its rows are the measurements its verdict cites, drawn against the limit and references recorded with the result. Measurements no verdict cites stay in the measurement tables. A limited requirement with nothing measured is drawn as an unmeasured row.
  - **Legacy results** (no `contract` field) are shown read-only, exactly as recorded, through the family adapter.
  - **Re-grades** (`<trial>/regrade-<label>/result.json`) are separate gradings of the same run. The run page lists them and `?grading=` selects one. Problem pages and Compare count a re-grade under the problem it was graded against, so a corrected version can show evidence from a run of the original.
- **Independent of evaluation logic.** The UI shows what graders recorded. It never re-grades, aggregates or scores. A run is described by its required checks: everything except objectives.
- **Evidence stays honest.**
  - Requirements are prose, measurements are mono numbers with their instrument, and verdicts are the only coloured element.
  - `unmeasured` is a dashed, hatched state, never a zero-length bar, a 0 or a pass. A quantity the version's grader does not measure says so (for example, 3D FE on the original bridge).
  - Instruments are never merged: proxy and FE readings are separate rows on the same scale.
- **Historical runs are drawn against their own definitions.**
  - Contract-v1 results carry structured limits and references, so nothing is looked up elsewhere.
  - For legacy results, limits come from the requirement statements recorded with the run (`<= 0.03 mm`, `between 52000 and 98000`), and references from the run's own measurements (`tip_reference_mm`). Where a legacy run recorded no reference (the original cantilever), its values are drawn without a limit and say "reference not recorded with this run".
  - Anything taken from the problem's *current* files instead is labelled "from current files".
  - On Compare, versions that define a quantity differently (for example "Mises from S11" against root bending stress) get separate blocks rather than a shared scale. Versions with different references show each row's own reference.
- **Engineering views are per-family adapters, not a schema.** `lib/engineering.ts` knows where each family keeps its parameters (`constraints.json`, `tests/parameters.json`, `beam_rect.inp`) and draws its schematic. It maps measurements to quantities only for legacy results. Families without an adapter get the generic view (requirements, controls, files, STL/image previews), plus gauges for any contract-v1 result.
- **The UI never writes to the library's `problems/`.** Your own problems live in the project folder and are edited through the authoring pages. Deriving a library version is two steps:
  1. *Planning engineering changes.* This is advisory. Entering a new value lists every line in the problem that mentions the current value. It is a text search, not dependency detection: it misses derived values (references, baselines, expressions such as 48·E·I/L³) and catches unrelated numbers. For the bridge it shows why parameter edits can't be automated: the grader keeps its own copy of the parameters (`CASE_SPEC` in `tests/engiworld_eval.py`, and the 100 N load in `tests/fe_deflection.py`), separate from `environment/constraints.json`.
  2. *Recording the version.* `ui/scripts/derive.mjs` copies the parent, then writes `parent`, `version` and `changes`, and renames the problem in `tests/requirements.json`. It drops `preserved`, marks `known_limits` as inherited, and omits `controls/results.json`, so the new problem shows as an unvalidated grader. The page and the script share `lib/derive.mjs`, so the preview is exactly what gets written.
- **Stack.** Next.js 16 (App Router, server components), TypeScript, Tailwind 4, shadcn/ui (base-nova, neutral), Geist Sans and Mono (bundled), lucide icons, and `three` for STL. Light and dark themes share semantic tokens in `app/globals.css`.

## Assessment: sensor-pod-enclosure

`sensor-pod-enclosure` is a 17-deliverable KiCad → OpenSCAD → FreeCAD → Blender assignment. This assessment checks the UI against it (rendered from the main checkout with `EVALS_ROOT`) without adding an adapter.

What works unchanged:
- The generic problem page.
- Requirements, including the new `process` kind, now counted as required.
- The controls matrix, including controls with no deliverable files.
- Clearance, interference and consistency gauges, once the corrected grader recorded them as contract-v1 measurements (the `regrade-contract-v1` grading of `codex-fast-sensor-pod-enclosure-01`).
- The "everything in /home/user/Desktop/" artifact spec.
- STL preview of the enclosure.
- Image preview of the Blender review render (added for this problem).

What it would need, deferred until a run exists to show what matters:
- **Stage pipeline.** Requirements declare prerequisites (`depends_on`), and a failed early stage makes later ones *unmeasured*. The requirement table states each dependency in words; the stages are not drawn as a pipeline.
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

- External submissions (`submissions/<problem>/<name>/`, with `PROVENANCE.md` and a contract-v1 result) are not shown yet.
- Trajectory timeline (logs open as text).
- Side-by-side or overlaid STL comparison.
- Repeated-trial statistics, once there is more than one run per configuration.
- Running agents from the UI: agents run in their own environments and connect over MCP. (Qualifying your own problems does run from the UI.)
- A shared table primitive: the same table classes repeat across pages.
- The 3D preview needs WebGL. Without it, the viewer reports dimensions only.

## Use the Workspace With Your Own Data

Open **Collections** for the starter collection, configured collections and standalone product results. **Problems** opens the library; Harbor history is under **Research** (**Agent trials**, **Trial comparison**). Start on loopback when reviewing private data.

```sh
npm ci
npm run build
EVALS_CONFIG=/path/to/workspace.json npm run start -- --hostname 127.0.0.1
```

Use Node.js 20.19 or later for the build and lint toolchain. The workspace needs filesystem access to the configured paths when it serves a request. Keep the application source and mount your data separately.

```json
{
  "roots": { "team": "./private-evals", "orders": "./product-records" },
  "collections": { "team": "./private-evals/collection.json" },
  "results": { "orders": "./product-records" },
  "comparisons": { "team": ["./private-evals/reviews/release-gate.json"] }
}
```

Paths in this file are relative to the configuration file. Absolute paths work too. The built-in roots are the checkout's `problems/`, `runs/` and `collections/`. Manifest entries and records can reference files in these or the other explicit roots. Add a separate named root for problems or records stored elsewhere. URLs use logical references such as `@orders/SO-1055/evaluation.json`. Absolute URL paths, parent traversal and links that resolve outside their root are refused. Trust the operator configuration and use narrowly scoped roots. Any web client with access to the workspace can read files from these roots.

1. **Review a collection.** Open its latest saved qualification, current requirements and the tested instances in its controls. Entries without a saved evaluation show that qualification has yet to be recorded here. Use the collection check command for a fresh qualification status.
2. **Review a run.** Open its recorded conditions, per-tag report counts and the result for each evaluated entry. Absent outcomes and incomplete evaluations are displayed as recorded.
3. **Compare two runs.** Open a saved comparison or select a baseline and candidate. The workspace discovers `comparison.json` beside the manifest, the candidate's `<run-id>.compare.json` sidecar, and any explicitly configured comparison. It checks that both run identities and conditions match the file. Without a matching file, review the recorded verdicts side by side.
4. **Review a product result.** Choose it from a configured result folder or enter its logical file reference. Result filenames can vary. The generic view renders limits, instruments, qualification scope, inputs and identities without reading the product's code or contacting its server. The list skips JSON above 16 MiB. Open a larger result by logical reference.

The standalone renderer is a reference view. To embed it in a product, reuse the result components, evidence tokens and contract data with the product's own record access and authorisation. This local workspace exposes a shared set of configured roots and has no per-order access control.
