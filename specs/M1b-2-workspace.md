# M1b-2: Engineering workspace for collections, runs and standalone results

**Status:** integrated (`f9a4092`) · **Branch:** `codex/M1b-2` · **Owns:** `ui/` · **Reads:**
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

## Implementation report

Implemented the workspace in `ui/app/workspace/`. The routes share the design system’s verdict strip, evidence language, measurement gauges and semantic tokens. The existing library and Harbor history remain available. `ui/lib/sources.ts` applies one filesystem boundary to the legacy and new Node routes, including file previews and raw downloads. `ui/lib/workspace.ts` reads the frozen contracts. See the [adopter workflow](../ui/README.md#use-the-workspace-with-your-own-data) and [fixture and review instructions](../ui/evidence/README.md).

Synced at `6d04c31` and reviewed the M1b-1 integration. The CI outputs-baseline gate re-evaluates reference outputs in the candidate runtime so verifier evidence is comparable. Already recorded runs with different runtime identities can still be incomparable. The UI preserves the recorded decision. No frozen contracts, historical results or other workstreams changed.

| # | Result | Observed evidence |
| --- | --- | --- |
| 1 | Met | Chromium opened the external [private collection](../ui/evidence/private-collection.png), [candidate run](../ui/evidence/private-run.png), result and saved comparison through the workspace. It also opened both external standalone results. The [exact config and fixture recipe](../ui/evidence/README.md) use only file configuration. |
| 2 | Met | The [standalone order](../ui/evidence/standalone-order.png) displayed `within-qualified-range`, tested ranges, the order load-schedule label, the recorded evidence digest and unmeasured gates. The [collection entry](../ui/evidence/qualification-controls.png) displayed the exact qualified 60 N case and the five tested control suites. |
| 3 | Met | Compared every rendered requirement row, entry status, notes and differing-condition row against the [saved JSON](../ui/evidence/comparison.json). It records regressions for `lightweight-beam`, improvements for `revised-beam`, a not-comparable `revised-load` and a changed model condition. The [comparison view](../ui/evidence/private-comparison.png) also shows the policy failure. Reversed run selection showed the verdict-only fallback. |
| 4 | Met | The [generic filter review](../ui/evidence/antialias-generic.png) showed all 13 recorded verdicts, the instrument readings and limits. The evaluator consumed the oracle’s nested files without a family adapter. |
| 5 | Met | Absolute path, parent traversal and external symlink requests returned HTTP 404 from raw file and result endpoints. The file preview showed its refusal message without file contents. A configured result returned HTTP 200. See the [requests](../ui/evidence/README.md). |
| 6 | Met | Production SSR returned HTTP 200 with page content for Home, Runs, Compare, all 16 problem pages, 31 historical Harbor trials and both historical regrades (52 URLs). Problems with saved controls had their controls section. See the [route and rendering smoke check list](../ui/evidence/legacy-smoke.txt). |
| 7 | Met | `npm run lint` exited 0. `npm run build` compiled and type-checked successfully and listed four dynamic workspace routes. |

The fixture ran `collection.py evaluate` on both arms, `collection.py compare` (exit 1 for the intentionally failing policy), then `evaluate.py run` for the order and electrical fixtures. Both standalone calls exited 0. Chromium passed the navigation flow, comparison assertions and viewport overflow checks on four 375 px pages, with no page errors. No model calls were made.

### Decisions and limits

- File configuration supports versioned, reviewable adoption without introducing workspace state. The operator chooses each read root. Everyone who can reach the server shares those roots, so private use assumes loopback or adopter-managed access. Embedding would reuse the renderer and tokens with product-owned authorization and record loading.
- Standalone rendering preserves the evaluator’s recorded semantics. Controls and ranges are distinct, conflicting instruments remain separate, and empty work stays visible. Collections label qualification as the latest saved status for the entry ID. A fresh `collection.py check` is required to assess a changed manifest or evaluator. File digests shown by the UI are recorded values.
- The standalone view can show verdicts, readings and recorded identities from the JSON alone. A record containing only work or evidence digests cannot provide those artifacts. Recursive browsing is intended for scoped directories and skips JSON over 16 MiB. Direct result links can still open those files.
- Production-browser verification used Chromium. Independent clean-machine and private-upgrade walkthroughs remain integration checks.

## Integration review (Claude)

Reviewed `88e761c` and re-ran the checks independently from a clean checkout of the branch. The fixture script ran from scratch and reproduced the evidence. No expensive experiments were repeated: the fixture only replays outputs that are already checked in.

- **Build:** `npm ci`, `npm run lint` and `npm run build` pass.
- **Boundaries:** one module (`ui/lib/sources.ts`) resolves every read against configured roots, both lexically and by real path. URLs carry logical references (`@root/...`), never absolute paths. The following returned 404 from both `/api/file` and `/workspace/result`:
  - `/etc/passwd`;
  - `@team/../inputs.json`;
  - an external symlink inside a root;
  - `problems/../README.md`.

  The preview did not leak contents. A configured result returned 200.
- **Journeys, walked in the browser as an adopter:**
  - private collection, then a run, then an entry result, then the saved comparison;
  - the reversed selection falls back to the runs side by side;
  - the starter collection with its real Harbor replays and saved PASS comparison;
  - standalone order and filter results from a folder outside the repository.

  The UI renders the comparison's verdicts, not-comparable reasons and differing conditions from the file, and computes no regressions.
- **Historical:** all 31 Harbor trials and every problem page return 200 with content.
- **Generic view:** `antialias-filter-design` reads fully without an adapter: verdicts, readings per instrument, limits, references and the "outside this evaluation" list.

**Fixed at integration (`9c37520`):**
- **No overall verdict line.** The standalone result had no headline, so an empty-work order with one failed gate and ten unmeasured gates read only as a strip of colours. The product-integrated journey treats this view as the reference rendering, and the spec asks for `summary()` semantics. The view now leads with the summary's gate-only headline. Checked against both fixtures: "does not meet" for the order, "meets every stated gate" for the filter.
- **"Not recorded" qualification.** Entries without an evaluated run said "Not recorded", which reads as "unqualified" even for problems with 78/78 controls. They now say "No evaluated run". The entry page points to `collection.py check` for the current status.

**Accepted as designed:**
- configuration only, with no "add collection" UI;
- qualification shown as recorded, never recomputed;
- a shared-roots access model that assumes loopback or adopter-managed access;
- embedding by reusing the renderer and tokens.

**Future improvements (not blocking):**
- Show the entry's own qualification status before any run, from a saved `collection.py check` output, and highlight which tested instance (if any) equals the entry's inputs. Computing ranges in the UI would duplicate the evaluator's logic.
- Collapse not-comparable entries' per-requirement rows. A large private collection after a foundation upgrade would otherwise be a long wall of "not-comparable".
- Make the fixture's caller-instance work a valid design for its own load. It reuses the 50 N oracle deck, so `deck_conforms` fails in both arms. That is correct but distracting in a demo.
