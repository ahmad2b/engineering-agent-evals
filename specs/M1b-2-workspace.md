# M1b-2: Engineering workspace for collections, runs and standalone results

**Status:** ready · **Branch:** `codex/M1b-2` · **Owns:** `ui/` · **Reads:**
- `scripts/collection.py` formats (`collection@1`, `run@1`, `run-report@1`, `comparison@1`);
- `docs/evaluate-contract.md` (the `evaluation` block);
- `docs/result-contract.md`.

See [specs/README.md](README.md) for rules.

## Objective

The engineering workspace becomes the human side of both adoption journeys, for evidence the adopter owns wherever it lives:
- **Development:** browse the public library and private collections, open system runs, compare two runs requirement by requirement, and check an evaluator's qualification before relying on it.
- **Product-integrated:** open a single result produced anywhere (for example a product's `records/<order>/evaluation.json`) and review it as an engineer would. This view is also the reference rendering an adopter can copy, embed or replace.

## Why it matters

The workspace's engineering-specific views make evidence understandable:
- schematics drawn from trusted inputs;
- quantities against limits per instrument;
- a requirement strip in which `unmeasured` is visibly not a pass;
- the controls matrix;
- lineage.

Today it reads only this repository's `problems/` and Harbor `runs/`, so an adopter's private collections and product records are invisible to it.

## Context

- `ui/README.md` and `ui/DESIGN.md` hold the design principles. Keep them:
  - read-only, plain files read at request time;
  - no database, cache, authentication or API layer;
  - never re-grade, aggregate or score;
  - `unmeasured` is never drawn as zero or pass;
  - instruments are never merged.
- `ui/lib/repo.ts` resolves `EVALS_ROOT` and reads `problems/` and `runs/`. Contract-v1 results are drawn generically; family adapters (`ui/lib/engineering.ts`) add schematics for known families.
- **New since the UI was built:**
  - results carry an `evaluation` block: problem identity, evaluator identity, instance (source, inputs, parameters), work and evidence identities, qualification status with its basis and tested ranges, and a statement;
  - collections and runs exist (`collections/starter/` once M1b-1 lands; until then, create fixtures by running `scripts/collection.py` on a temporary collection);
  - `controls/results.json` now has per-instance `instances`;
  - a new electrical family, `antialias-filter-design`, has nested deliverables and no engineering adapter.

## Scope

1. **Sources by configuration.** Read the public library, any number of collection manifests, and any number of standalone result folders, all set by configuration (for example environment variables or a small config file; your choice, documented).
   - Every file read must resolve inside a configured root.
2. **Collections and runs.**
   - List collections, their entries and tags, and each entry's qualification status.
   - List runs by system and version with their conditions.
   - Open a run: per-entry outcomes and requirement strips, plus the report's per-tag counts.
3. **Comparison.** Show two runs side by side per requirement, using the `comparison@1` file that `collection.py compare` produced. The UI must not compute regressions itself, because one implementation decides them.
   - Show "not comparable" entries and differing conditions prominently.
   - If no comparison file exists, show the runs side by side without regression labels.
4. **Standalone result.** Open any result file under a configured root and render it with:
   - the requirement strip and measurements;
   - instance inputs and their source;
   - qualification status with basis and tested ranges;
   - work and evidence identity;
   - the "not certification" statement.

   Semantics must match `entry.summary()` in `shared/evaluate.py`.
5. **Qualification view.** Show the per-instance record from `controls/results.json`: instances, inputs, case counts, coverage. Distinguish an exact qualified instance from a combination that is only within the qualified range, as the result does.
6. **Generic contract views must be enough on their own** for problem types without an engineering adapter. Verify this on `antialias-filter-design`. An adapter for it is optional and out of scope unless trivial.

## Constraints

- Read-only. No writes anywhere.
- No new services, databases or authentication.
- Node.js only for the UI, as today.
- Respect `ui/DESIGN.md`. If the new views need design changes, record them there.
- Historical results (legacy, contract v1 without an evaluation block, and with one) must all still render as recorded.

## Acceptance criteria

| # | Criterion | Evidence |
| --- | --- | --- |
| 1 | With only configuration, the UI shows a private collection outside the repository, its runs and a comparison. It renders a product's standalone `evaluation.json` from a folder outside the repository. | Screenshots plus the configuration used |
| 2 | Qualification status, tested ranges, input source and evidence identity are visible on a standalone result. Unmeasured requirements are visibly not passes. | Screenshot |
| 3 | The comparison view shows regressions, improvements, not-comparable entries and differing conditions exactly as in the `comparison@1` file | Screenshot and the file |
| 4 | `antialias-filter-design` results are fully reviewable through the generic views | Screenshot |
| 5 | A path outside the configured roots is refused | Request and response |
| 6 | Existing pages (problems, runs, compare, controls) still work for every historical result | Smoke check list |
| 7 | `npm run build` and `npm run lint` pass | Output |

## Challenge these assumptions

- That configuration via environment or file is enough, with no "add collection" UI. The workspace is read-only by design.
- That the standalone result view should mirror the Markdown summary's semantics exactly.
- Whether an adopter would embed this UI or only copy its views. Report what an embedding would require, without building it.
