---
name: Engineering Evals workspace
description: Design system for the local UI that shows engineering problems, graders and run evidence.
---

# DESIGN.md

Read this before changing the interface. It records decisions, not values. Token values live in `@app/globals.css`, and component behaviour lives in the components named below. If this file and the code disagree, fix one of them in the same change.

Sections follow the [DESIGN.md](https://github.com/google-labs-code/design.md) order. Paths in `@…` are relative to `ui/`.

## Overview

A refined, native-feeling engineering workspace. It is not a dashboard template.

**Readers:**
- Engineers and applied AI engineers who want to check engineering work, or a system that produces it.
- Technical decision-makers deciding whether evidence supports a release or a new system version.
- People judging whether an evaluator can be trusted.
- Researchers working with historical trials and problem versions.

None of them should need to know the repository's layout, file names or development history to use the workspace. Identifiers (problem IDs, file paths, digests) stay available as secondary, monospaced detail.

**Primary journey (adopters):** understand what this is (Overview), explore problems, evaluate example or own work, then collections and comparison, then extension. Each is reachable directly from the sidebar; nothing is a wizard. Research views (agent trials, problem versions, trial comparison) keep their routes under **Research**.

**Work backwards from the question on each screen.** For every page, decide what the user is trying to find out, show that first, and disclose the rest by tab, section or link. Results never appear before the task they answer.

**The job of every page:** within seconds, show what the problem is, what the system produced, how it performed against each limit, and where it failed. Detailed evidence stays one scroll or one click away, never in the way.

**The governing rule is evidence integrity.** The UI shows what graders recorded. It never re-grades, aggregates, scores or infers. If a visual could make unmeasured work look measured, or make two differently defined quantities look comparable, the visual is wrong.

## Colors

- **Neutral monochrome.** Use the shadcn neutral tokens in `@app/globals.css` (`background`, `foreground`, `muted`, `muted-foreground`, `border`, …). Light and dark share the same token names.
- **Colour means evaluation state, and nothing else.** The state tokens are:

  | Token | Means | Used for |
  | --- | --- | --- |
  | `pass` | Verdict pass | Requirement and verdict cells, gauge bars |
  | `fail` | Verdict fail; a conflict between instruments | Verdict cells, gauge bars, conflict marks |
  | `unmeasured` | Not measured, or no verdict | Dashed border, the `.hatch` fill, and the word "unmeasured" |
  | `measured` | An objective that is measured but not pass/fail; measurement numbers | Objective bars, measured values |
  | `lineage` | Derived versions and their changes | Parent and change markers, `correction-N` origins |

  Each state has a `-bg` variant for fills.
- **Diagnostic readings are neutral grey.** A reading that decides no requirement uses `muted-foreground` and is labelled "diagnostic".
- **Never use colour alone.** Every coloured state also carries a word: "pass", "fail", "unmeasured", "conflict", "diagnostic".

## Typography

- Use Geist Sans for prose and labels, and Geist Mono for identifiers, file paths, numbers with units, and code. Fonts are bundled through the `geist` package, so the UI never fetches fonts from the network.
- **Requirements** are prose (sans). **Measurements** are mono numbers, with `tabular-nums` and the unit in `muted-foreground`. **Verdicts** are short coloured labels. Keep these three visually distinct.
- **Sizes:**
  - Page title: `text-2xl`, or `text-xl` on list pages.
  - Section title: `text-base font-semibold`.
  - Body: `text-sm`.
  - Metadata and axes: `text-xs` or 11px.
  - No oversized headings.
- **Text style:** headings and buttons use Title Case. Use `…` for loading and placeholders, `×` for dimensions and `−` for negative percentages. Use a non-breaking space between a number and its unit.

## Layout

- The page is a single column with a maximum width of 1280px and a sticky top bar. There are no sidebars.
- **Problem and run pages open with a two-column hero:** the definition or the artifact on the left, performance on the right. It stacks below `lg`.
- **In-page section navigation is a sticky row of anchor links.** There are no tabs that hide content.
- **Progressive disclosure:** use `<details>` for the full instruction, mention lists and long logs. Disclosure state that matters goes in the URL, for example `/compare?family=…&all=1`.
- **Phones:** no horizontal page scroll at 375px. Wide tables scroll inside their own bordered container.

## Elevation & Depth

Flat. There are no shadows or gradients. Use spacing, alignment and `border` first. A single rounded `border` container is the only "card", and containers are never nested inside each other.

## Shapes

`--radius` is 0.375rem (6px). Use `rounded-md` for containers and `rounded-sm` for verdict cells and labels. Do not mix in larger radii.

## Motion & Micro-interaction

- Almost no motion: colour transitions on hover, and the chevron that rotates on disclosure.
- The STL viewer turns off orbit damping under `prefers-reduced-motion`.
- Do not add decorative animation.
- Scrolling is smooth (`scroll-behavior: smooth`, off under `prefers-reduced-motion`) and scrollbars are thin and theme-aware everywhere (`@app/globals.css`).

## Voice & Content Strategy

- Short, specific and active. Say what is true and what to do next: "Controls have not been run, so this grader is unvalidated. Run `…`".
- Use one word per concept: *problem*, *version*, *run*, *requirement* (with its kind: gate, reporting, process, objective), *measurement*, *instrument*, *verdict*, *control*, *deliverable*.
- **Name limitations plainly**, for example:
  - "not measured by this version's grader"
  - "from current files"
  - "Advisory, not a dependency analysis"
- No marketing copy. Do not explain what the UI is.

## Components

Reuse these before creating new ones. Extract a component only when the same pattern repeats.

| Information type | Pattern | Source |
| --- | --- | --- |
| Verdict, conflict, kind, origin, outcome, section title, file list | Small primitives | `@components/evidence.tsx` |
| All requirements of a run | One cell per requirement, plus counts in words; anything that is not a pass is named underneath | `@components/requirement-strip.tsx` |
| Constraint or objective | One row per instrument, on one scale, against a max/min/range/target limit; aligned across runs on Compare | `@components/quantity.tsx` |
| Load case and geometry | Schematic drawn from the problem's own parameters; the submitted mesh is shown as nodes | `@components/schematic.tsx` |
| 3D deliverable | STL preview showing the bounding box and triangle count; falls back to dimensions only | `@components/stl-viewer.tsx` |
| Images, text files | Native image preview; line-numbered text, first 4,000 lines | `@app/file/page.tsx` |
| Grader validity | Controls × requirements matrix; a ring marks the verdict each control is built to trigger | `@app/problems/[name]/page.tsx` |
| Quantities from a contract-v1 result | One gauge per requirement with a limit; rows are the measurements its verdict cites | `contractQuantities` in `@lib/engineering.ts` |
| Problem parameters, schematic, legacy quantities | Per-family adapter that reads the family's own files | `@lib/engineering.ts` |
| Buttons, inputs | shadcn/ui (base-nova) | `@components/ui/` |
| Page header, kind and origin tags | Neutral outlined tags; title, description and actions | `@components/labels.tsx` |
| Two results compared | Aligned requirement rows, foundation change labels | `@components/result-comparison.tsx` |
| Application shell | Sidebar groups, theme switch, project path | `@components/app-shell.tsx` |
| Tooltip | shadcn Tooltip (Base UI), only where a visible label is hidden: the collapsed sidebar rail and icon-only buttons. Shows on hover and keyboard focus. Not a substitute for visible labels | `@components/ui/tooltip.tsx` |
| Icons | lucide, `aria-hidden`, with text beside them | — |

**Visualisation rules:**
- **Read the contract, not the grader.** Requirements and limits come from `tests/requirements.json`; results from `result.json`. Never parse grader code. A contract-v1 result is drawn only from what it records: its limits, its references, and the measurements each verdict cites.
- **Draw historical runs against their own definitions.** Legacy results (no `contract` field) are read-only. Their limits come from the requirement statements recorded with the run, and references from the run's own measurements. Anything read from the problem's *current* files is labelled "from current files". A reference the record lacks is named, not filled in.
- **A re-grade is its own grading.** It is shown under the problem it was graded against, labelled "re-graded", never merged with the original verifier's verdicts.
- **Never merge instruments.** Proxy and FE readings are separate rows on one shared scale. A reference value applies only to the instrument it belongs to.
- **Unmeasured is an empty, hatched track with words, never a zero-length bar.** A requirement with no verdict reads "no verdict".
- **Differently defined quantities are not compared.** On Compare, they get separate blocks. A quantity defined the same way but with a different reference per version shows each row's own reference.
- **Rows on a shared scale must have identical track geometry,** so the value column has a fixed width.
- **Scales follow the quantity.** `≤`/`≥` limits are drawn zero-based in whichever direction the values lie (gains in dB are negative; bars run from zero). A between-limit band and a target are drawn on a window around the band, with the reading as a marker, because zero-based they collapse to a sliver. Axis labels that would collide move to a second line.
- **"Not required" is not a pass.** Show it when a requirement does not exist in that version.
- **Keep tables and text where they read better:** requirement statements, evaluation basis, provenance. Do not turn qualitative judgements into charts.

**Interaction conventions:**
- Navigation uses links; actions use buttons.
- Every interactive element has a visible `focus-visible` ring, and forms have labels.
- Validation is inline and only appears after a field is touched (on blur).
- A Skip to content link is the first element on the page.
- The UI never writes to `problems/` or `runs/`, or anywhere in the foundation. Changes to problems are handed over as a command (for example `@scripts/derive.mjs`) whose preview is generated by the same code (`@lib/derive.mjs`).
- Actions exist only in a workspace started by `./evals start` (see Actions and Jobs). Elsewhere the same pages are read-only and offer no action controls.

## Do's and Don'ts

- **Do** lead with the engineering: the schematic, the parameters, the artifact, and quantities against limits. Put tables second.
- **Do** say where every value came from: the file, or "recorded with the run".
- **Do** offer only what the system can do. Parameter edits are planned, not applied, because graders keep their own copies of parameters.
- **Don't** show unmeasured as 0, as an empty bar, or in green.
- **Don't** build a single score, a percentage of checks passed, or a ranking.
- **Don't** use decorative badges, gradients, meaningless charts or explanatory filler. Bordered blocks group related information (a summary column, a goal link); they are not decoration.
- **Don't** add a new colour for emphasis. Reuse a state token, or use weight and spacing.
- **Don't** hand-tune one page to fix a recurring problem. Change the shared component or this file.

## Intentional decisions vs. temporary limitations

**Intentional — keep them:**
- Evidence is read-only. The only writes are new records in the adopter's project, made by the foundation's own commands.
- No database or auth.
- Per-family adapters instead of a metadata schema.
- Advisory value tracing.
- Monochrome with state colours.
- No aggregate score.
- Adding an engineering view requires real files to read.

**Temporary — remove when the evidence or the need appears:**
- STL needs WebGL. Without it the viewer shows dimensions only.
- There is no STEP, OBJ or trajectory-timeline preview.
- Requirement prerequisites (`depends_on`) are stated in words, not drawn as a pipeline.
- External submissions (`submissions/`) are not shown.
- Table markup repeats across pages. Extract a table primitive on the next table change.
- There are no repeated-trial statistics: n = 1 per configuration.
- Schematics cover beams only. Add a type when a family needs one, not before.

## Adopter Evidence Views

- **Workspace** is the entry point for owned data. Keep the collection → run → result path navigable in both directions. Keep the public problem library and Harbor history in their existing routes.
- Show the latest **saved** qualification beside an entry and label current control records separately. A missing recorded qualification is an explicit state. The UI does not assign a current qualification to an unevaluated caller instance.
- Use the existing requirement strip, verdict tokens and quantity gauges for standalone results. The qualification basis, tested ranges, input source and work and evidence hashes come from the same saved result. Give long identities and conditions room to wrap.
- Show the saved policy, differences and incompatibility reasons before the per-requirement changes in a comparison. Without a matching comparison file, show side-by-side verdicts without change labels. Keep historical inputs and verdicts tied to the selected records.

## Navigation and Information Architecture

Two route groups. **`(site)`** holds the homepage: an introduction with a plain top header and full width, because a sidebar beside an introduction makes it read as one more working screen. **`(app)`** holds every working screen behind one persistent sidebar (collapsible to icons, remembered; a drawer below `lg`), `@components/app-shell.tsx`. The sidebar is shared by all working screens rather than only the problem pages: moving between problems, evaluations and collections is the core loop, and it should never change the navigation under the user.

| Group | Item | Route | Holds |
| --- | --- | --- | --- |
| — | Overview | `/` (site group, no sidebar) | What this is, how evaluation works, where to begin, common questions |
| Evaluate | Problems | `/problems`, `/problems/[name]` | The curated problems, then each problem in five tabs |
| Evaluate | Evaluations | `/evaluate`, `/evaluate/new`, `/evaluate/[id]`, `/jobs` | Single pieces of work and the jobs that evaluated them |
| Evaluate | Collections | `/workspace…` | Sets of problems, system runs, run comparisons |
| Build on it | Extend and integrate | `/extend` | Own problems; CI and product integration |
| Build on it | Guide | `/guide` | The terms, and where things are |
| Research | Problem versions, Agent trials, Trial comparison | `/research`, `/runs`, `/compare` | The research record, unchanged |

**Comparisons have no top-level item.** A comparison only means something inside its context: two results of one problem (Problems → Results), or two runs of one collection (Collections). A global "Compare" page would be an empty shell that asks the user to rebuild that context.

**One context, one place.** A problem's results, from every source, are on its Results tab. Collection pages link to each entry's problem; evaluation pages link to the problem's Results tab.

## Overview (homepage)

Introduction and entry point in one screen and a half: a one-paragraph statement of what and why; the evaluation loop (problem → system → work → independent evaluator → evidence → decisions) as an ordered strip; goal-based entry points (evaluate, compare versions, explore, trust, add a problem, integrate); a factual "available today" list computed from the records; and common questions as disclosures. No marketing copy, no screenshots of itself, no unverifiable claims.

## Problem Page

A header (human title, discipline, kind, objective, the ID as secondary text; Evaluate work and Compare results), then sticky tabs, each answering one question. The tab is in the URL (`?tab=`), so every section can be linked.

| Tab | Question it answers | Contents |
| --- | --- | --- |
| Overview | What is this task, and where does it stand? | The task's opening statement, the schematic when an adapter exists, deliverables (the file layout of the valid control case); beside it, what is checked, evaluator trust and the latest result |
| Definition | What exactly is given, and what must be produced? | The full statement as given to the system; inputs you can supply (problem types) or given parameters; fixed conditions; provided files, time limit, network |
| Requirements | What is independently measured, and against what? | Requirements grouped by kind (must pass, reported values, process, objectives) with limits and failing controls; not measured; instruments as recorded in a result |
| Results | What did systems produce, and how do two compare? | Selector for A and optional B; one result in full, or two aligned per requirement; all results with their origin |
| Evaluator trust | Why should the evaluator be believed? | Qualification in words; tested instances; controls matrix; known limits; lineage; files and provenance; research tools |

**Schematics draw stated parameters only.** The beam schematic reads the problem's template deck or `tests/parameters.json`; a dimension the system chooses is not drawn, and a withheld input is drawn as withheld (a dashed load labelled "load not given"). The stated limits sit under the schematic.

**No empty panels.** A schematic, STL or parameter block appears only when real files supply it; otherwise the column is used by the next section. Never draw an engineering visual the problem's files do not support.

**Names.** Problems are shown by a human title, discipline and kind from `@lib/presentation.ts`, written from each problem's statement and kept outside the problem folders (problem identity hashes `task.toml`, so titles there would change every record). A problem without an entry falls back to its folder name and description.

## Collections

A collection page is a grid: problems down the side (pinned), versions across the top (pinned, oldest on the left), each cell that version's recorded outcome on that problem in words ("All 7 pass", "2 of 7 must-pass fail" with the failing checks named), linking to the full result. A column shows "vs previous" with the policy verdict only when the foundation saved that comparison. Run IDs are kept in titles, not shown.

## Result Summary

Every result opens with `ResultSummary`: the gate-only reading (as `summary()`), the count of must-pass checks passed, then each failed or unmeasured must-pass check with its measured value, limit and instrument, from the record. A coloured left edge carries the same state (fail, unmeasured, pass). Recorded codes (`qualified-instance`, `invalid-request`) are shown in words (`@lib/words.ts`), with the code in the title.

## Large Tables

Matrices longer than the screen (controls by requirement, versions by problem) scroll inside their own bordered area (at most ~70–75% of the viewport) with the header row and first column pinned, so a verdict is never read without its requirement or case.

## Results and Comparison

- **Origin is always labelled** (`OriginTag`): *Your work* (evaluations and your collection runs), *Example work* (control cases), *Recorded agent run* (Harbor trials and the starter collection's re-evaluated agent outputs).
- **A is the baseline.** Two results are ordered earlier → later unless the user swaps them. The header states "Changes from A (baseline) to B" with counts per change in words.
- **Change labels come from the foundation.** `./evals compare-results` runs `collection.compare_entry`, the same like-for-like logic as run comparison. Records without evaluation identities, and pairs with a different evaluator, problem version, instance or qualification status, are *not comparable*: verdicts are still shown side by side, with the reasons, and no change is claimed.
- **Change styles:** regression uses the fail tokens, improvement the pass tokens, changed is outlined, unchanged is muted, not comparable is hatched like unmeasured. Rows with a change are tinted so they can be scanned.
- Each side shows its verdict and the measurements the verdict cites, with their instrument. No totals, percentages or rankings.
- **Key measurements first.** Above the full table, the must-pass requirements with physical limits (≤, ≥, between) show each side's value, verdict and instrument, then the count of must-pass checks passed. Counts are words, not a score.

## Example and Own Data

- Anything the foundation ships as a demonstration is labelled **Example** with a neutral outlined tag, in lists and at the top of its page: the starter collection's runs and comparison, and evaluations of a problem's control cases. On a problem's Results tab the three origins use `OriginTag`.
- The adopter's own records carry no tag. Never mix the two in one list without the tag.
- Example work is chosen by control case name and its intended outcome ("built to fail `stress_limit`"), so a person knows what the example demonstrates before running it.

## Actions and Jobs

- **Actions are not evidence.** Action controls use the neutral outline button; they never use state colours. An action names the effect and the place it writes ("Evaluate · writes a new record in your project").
- **Every job shows its command,** in mono, so a person or coding agent can repeat it from a terminal.
- **Job states are words with neutral tone,** never verdict colours: *queued* is not used (one job at a time); *preparing evaluator*, *running*, *finished*, *failed*, *interrupted*. A running job shows elapsed time. A finished evaluation leads to its result, whose verdicts then carry the state colours.
- **A refused request is a result, not a crash.** Show the kind (`invalid-request`, `evaluator-failure`, `identity mismatch`), the message, and the next step, in a `Callout`.
- **Unavailable prerequisites** (Docker stopped) disable only the actions that need them, with the reason and the fix beside the control. Reading never depends on them.
- Forms use native controls with labels. Instance-input fields come from the problem's declared inputs (`tests/instance.json`): unit beside the field, the tested range beside it, prefilled with the problem's own instance.
