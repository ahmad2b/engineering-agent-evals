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
- Engineers and engineering AI teams who want to understand a problem.
- People judging whether a grader can be trusted.
- Anyone comparing systems, or deriving a new version of a problem.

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
| Icons | lucide, `aria-hidden`, with text beside them | — |

**Visualisation rules:**
- **Read the contract, not the grader.** Requirements and limits come from `tests/requirements.json`; results from `result.json`. Never parse grader code. A contract-v1 result is drawn only from what it records: its limits, its references, and the measurements each verdict cites.
- **Draw historical runs against their own definitions.** Legacy results (no `contract` field) are read-only. Their limits come from the requirement statements recorded with the run, and references from the run's own measurements. Anything read from the problem's *current* files is labelled "from current files". A reference the record lacks is named, not filled in.
- **A re-grade is its own grading.** It is shown under the problem it was graded against, labelled "re-graded", never merged with the original verifier's verdicts.
- **Never merge instruments.** Proxy and FE readings are separate rows on one shared scale. A reference value applies only to the instrument it belongs to.
- **Unmeasured is an empty, hatched track with words, never a zero-length bar.** A requirement with no verdict reads "no verdict".
- **Differently defined quantities are not compared.** On Compare, they get separate blocks. A quantity defined the same way but with a different reference per version shows each row's own reference.
- **Rows on a shared scale must have identical track geometry,** so the value column has a fixed width.
- **"Not required" is not a pass.** Show it when a requirement does not exist in that version.
- **Keep tables and text where they read better:** requirement statements, evaluation basis, provenance. Do not turn qualitative judgements into charts.

**Interaction conventions:**
- Navigation uses links; actions use buttons.
- Every interactive element has a visible `focus-visible` ring, and forms have labels.
- Validation is inline and only appears after a field is touched (on blur).
- A Skip to content link is the first element on the page.
- The UI never writes to `problems/` or `runs/`. Changes are handed over as a command (for example `@scripts/derive.mjs`) whose preview is generated by the same code (`@lib/derive.mjs`).

## Do's and Don'ts

- **Do** lead with the engineering: the schematic, the parameters, the artifact, and quantities against limits. Put tables second.
- **Do** say where every value came from: the file, or "recorded with the run".
- **Do** offer only what the system can do. Parameter edits are planned, not applied, because graders keep their own copies of parameters.
- **Don't** show unmeasured as 0, as an empty bar, or in green.
- **Don't** build a single score, a percentage of checks passed, or a ranking.
- **Don't** use decorative badges, gradients, extra cards, sidebars, meaningless charts or explanatory filler.
- **Don't** add a new colour for emphasis. Reuse a state token, or use weight and spacing.
- **Don't** hand-tune one page to fix a recurring problem. Change the shared component or this file.

## Intentional decisions vs. temporary limitations

**Intentional — keep them:**
- Read-only UI.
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
