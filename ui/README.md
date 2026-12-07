# UI

A local, read-only workspace for the problems in `problems/` and the run records in `runs/`.

```bash
cd ui && npm install && npm run dev      # http://localhost:3000
```

It reads the repository one level up. To point it elsewhere, set `EVALS_ROOT=/path/to/engineering-agent-evals`. Requires Node.js 20 or later.

## What it is for

| Question | Where |
| --- | --- |
| Which problems exist, and can their graders be trusted? | **Problems**: one row per problem, grouped by family, with requirement counts, control results and the latest run |
| What exactly is required, and how is it judged? | **Problem**: requirements as declared in `tests/grade.py`, which controls exercise each one, what the grader does not measure, inputs, grader and reference files, provenance |
| How did a system do, and why? | **Run**: one verdict per requirement with its evidence, measurements grouped by instrument, deliverables (produced or modified inputs) with an STL preview, agent logs |
| How do runs differ? | **Compare**: requirements × runs for a family or a selection; by default only the rows where a run fails, is unmeasured or differs |
| How do I make a corrected version or variant? | **Derive Version**: previews the new `task.toml` as a diff and gives the command that creates it |

## Design decisions

- **Plain files, read at request time.** No database, cache, auth or API layer. `lib/repo.ts` is the only module that touches the filesystem; pages are server components that call it. Nothing is prerendered, so edits to `problems/` or `runs/` show on reload.
- **Independent of evaluation logic.** The UI displays what graders recorded and never re-grades or aggregates. A run is described by its required checks (gates and reporting requirements). There is no single score.
- **Evidence stays honest.** Requirements are prose, measurements are mono numbers with their instrument, verdicts are the only coloured element. `unmeasured` has its own dashed, hatched style and is never shown as 0 or a pass. A requirement with no verdict is shown as "no verdict". Conflict flags are shown wherever a verdict is. In comparisons, a requirement that does not exist in a version is "Not required", not a pass.
- **The UI never writes to `problems/`.** Deriving a version runs `ui/scripts/derive.mjs` in your own checkout, so the change arrives as a reviewable diff. The page and the script share `lib/derive.mjs`, so the preview is exactly what is written. The script copies the parent (unchanged), sets `parent`, `version` and `changes`, drops `preserved`, marks `known_limits` as inherited, and does not copy `controls/results.json`, so the new grader shows as unvalidated until `scripts/check_controls.py` is run.
- **Data contracts are the existing files.** Requirements and not-measured lists are parsed from the `REQUIREMENTS` and `NOT_MEASURED` literals in `tests/grade.py`; curator notes come from the tables in `runs/README.md`. If a parse fails the UI says so rather than guessing.
- **Stack.** Next.js 16 (App Router, server components), TypeScript, Tailwind 4, shadcn/ui (base-nova, neutral), Geist Sans and Mono (bundled, no network fetch), lucide icons, `three` for the STL preview. Light and dark themes share semantic tokens in `app/globals.css`; the evaluation states (`pass`, `fail`, `unmeasured`, `measured`, `lineage`) are the only colours.

## Deriving a version from the command line

```bash
node ui/scripts/derive.mjs cable-tray-bridge-corrected cable-tray-bridge-wide \
  --version variant-1 --description "Same bridge with a 160 mm span." \
  --change "span increased to 160 mm" --change "reference solution recomputed" --dry-run
```

`--dry-run` prints the new `task.toml` without writing anything.

## Deferred

- Viewing an agent trajectory as a timeline (logs open as plain text for now).
- Side-by-side STL comparison of two deliverables, and overlays against the reference.
- Repeated-trial statistics, once there is more than one run per configuration.
- Running controls or agents from the UI. These need Docker and credentials and belong in the scripts.
- A shared table primitive: tables repeat the same classes in five places and are the next thing to extract.
- The STL preview needs WebGL; without it, the viewer reports dimensions only.
