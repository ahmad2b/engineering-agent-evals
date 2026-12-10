import Link from "next/link";
import { notFound } from "next/navigation";
import path from "node:path";
import { ArrowLeft, ChevronRight, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Callout, Kind, SectionTitle, Verdict } from "@/components/evidence";
import { ActionForm, EntrySource } from "@/components/action-form";
import { ExampleTag, ReadOnlyNote } from "@/components/workspace-actions";
import { NewCollectionDialog } from "@/components/new-collection-dialog";
import { FormDialog } from "@/components/form-dialog";
import { dialogFooter, dialogSubmit } from "@/lib/dialog";
import { activeJob, catalogue, examplesIn, isExampleCollection, problemKey } from "@/lib/project";
import { gateCounts } from "@/lib/results";
import { GateMarks } from "@/components/evaluation-report";
import { checksOf } from "@/lib/checks";
import { actionsEnabled } from "@/lib/trust";
import { presentation } from "@/lib/presentation";
import { PageHeader, Tag } from "@/components/labels";
import { EvidenceFields, EvidenceTable, QualificationRecord, reviewLink, fieldClass, actionClass } from "@/components/workspace-evidence";
import { fileHref, fmtDate } from "@/lib/summary";
import { PROJECT, ROOT, sources } from "@/lib/sources";
import { runProvenance, collectionRuns, controlRecord, entryResult, loadCollection, problemFiles, queryValue, savedComparisons, standaloneResults,
  workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Collections" };

/**
 * Standalone results: opens result files produced outside this workspace, for example by a product that calls the
 * evaluator image directly (examples/product-integration/bracket-studio), from folders registered with
 * `./evals start --config`. Hidden for now: it is unrelated to collections and most users never need it.
 * When product integration gets its own place (likely Extend and integrate, or a "From a product" source on the
 * Evaluations page), move it there and remove this flag. The /workspace/result viewer it opens stays in use.
 */
const SHOW_STANDALONE_RESULTS = false;

/**
 * Runs are shown as Run 1, Run 2, … in the order they were recorded, with the user's own label. The agent and version
 * the run record stores (the command line and CI use them) are filled in automatically by the workspace; runs recorded
 * elsewhere under a real agent name show it as their label.
 */
type RunRefT = ReturnType<typeof collectionRuns>[number];
function runNames(runs: RunRefT[]) {
  const oldestFirst = [...runs].reverse();
  return new Map(oldestFirst.map((r, i) => {
    const label = typeof r.data.conditions?.label === "string" && r.data.conditions.label
      ? String(r.data.conditions.label)
      : r.data.system.name !== "workspace" ? `${r.data.system.name} ${r.data.system.version}` : "";
    return [r.id, { name: `Run ${i + 1}`, label }];
  }));
}
const shortDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

function ProvenanceTag({ run }: { run: ReturnType<typeof collectionRuns>[number] }) {
  const p = runProvenance(run);
  if (p.imported) return <Tag className={p.mismatched ? "mt-1 border-fail/50 text-fail" : "mt-1"} title={`Imported from ${p.imported.source}${p.mismatched ? `; ${p.mismatched} result(s) differ from the local problem or evaluator, or failed validation` : "; identities match the local problems"}`}>
    Imported{p.mismatched ? " · check identities" : ""}</Tag>;
  if (p.reevaluates) return <Tag className="mt-1" title={`Re-evaluated here from the retained work of run ${p.reevaluates.run_id}`}>Re-evaluated</Tag>;
  return null;
}

const OUTCOME_WORDS: Record<string, string> = { "no-output": "No output delivered", "not-evaluated": "Not evaluated (error)", pending: "Pending" };

/**
 * The collection as engineers think of it: problems down the side, versions across the top, each cell that version's
 * recorded outcome on that problem. A column's comparison verdict is shown only when the foundation saved one.
 */
function VersionGrid({ id, collection, runs, comparisons }: {
  id: string; collection: NonNullable<ReturnType<typeof loadCollection>>; runs: ReturnType<typeof collectionRuns>;
  comparisons: ReturnType<typeof savedComparisons>;
}) {
  const names = runNames(runs);
  const shown = runs;
  const columns = [...shown].reverse(); // oldest on the left, newest on the right
  return (
    <section aria-labelledby="grid" className="mt-8">
      <h2 id="grid" className="text-base font-semibold">Problems and runs</h2>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{runs.length ? "Each run is a column, oldest on the left. Open a cell for the full result." : "Not run yet. Run the collection to see how your agent does on each problem."}</p>
        {runs.length > 1 ? <Link href={workspaceHref({ collection: id }, "/versions")} className={buttonVariants({ variant: "outline", size: "sm" })}>Compare runs</Link> : null}
      </div>
      <div className="mt-3 max-h-[75vh] overflow-auto rounded-md border">
        <table className="w-full border-separate border-spacing-0 text-sm [&_td]:border-t">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-30 min-w-[18rem] border-b bg-background px-4 py-3 text-left text-xs font-medium text-muted-foreground">Problem</th>
              {!columns.length ? <th className="sticky top-0 z-20 min-w-[13rem] border-b border-l bg-background px-4 py-3 text-left text-xs font-medium text-muted-foreground">No runs yet</th> : null}
              {columns.map((run, i) => {
                const vsPrevious = i ? comparisons.find((m) => m.candidate.id === run.id && m.baseline.id === columns[i - 1].id) : undefined;
                return (
                  <th key={run.id} className="sticky top-0 z-20 min-w-[13rem] border-b border-l bg-background px-4 py-3 text-left align-top font-normal">
                    <Link href={workspaceHref({ collection: id, run: run.id }, "/run")} className="font-medium hover:underline" title={run.data.run_id}>
                      {names.get(run.id)?.name}
                    </Link>
                    {names.get(run.id)?.label ? <div className="truncate text-sm">{names.get(run.id)?.label}</div> : null}
                    <div className="text-xs text-muted-foreground">{shortDate(run.data.date_utc)}</div>
                    <ProvenanceTag run={run} />
                    {vsPrevious ? <Link className="mt-1 inline-flex items-center gap-1.5 text-xs hover:underline"
                      href={workspaceHref({ collection: id, baseline: vsPrevious.baseline.id, candidate: vsPrevious.candidate.id, artifact: vsPrevious.ref }, "/compare")}>
                      <Verdict v={vsPrevious.data.verdict === "pass" ? "pass" : "fail"} /> vs previous
                    </Link> : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {collection.entries.map((e) => {
              const name = path.basename(e.dir);
              const foundation = path.dirname(e.dir) === path.join(ROOT, "problems");
              const yours = !!PROJECT && path.dirname(e.dir) === path.join(PROJECT, "problems");
              // Every problem opens on the same problem page as under Problems; the old entry view stays only for
              // problems kept outside both the library and your project.
              const problemHref = foundation ? `/problems/${name}?collection=${encodeURIComponent(id)}`
                : yours ? `/author/${name}?collection=${encodeURIComponent(id)}` : workspaceHref({ collection: id, entry: e.entryId });
              return (
                <tr key={e.entryId} className="align-top">
                  <th scope="row" className="sticky left-0 z-10 bg-background px-4 py-3 text-left font-normal">
                    <Link className="font-medium hover:underline" href={problemHref}>{presentation(name, {}).title}</Link>
                    {e.inputs ? <div className="mt-0.5 text-xs text-muted-foreground">Your inputs{e.inputs_source ? ` · ${e.inputs_source}` : ""}</div> : null}
                  </th>
                  {!columns.length ? <td className="border-l px-4 py-3 text-muted-foreground">—</td> : null}
                  {columns.map((run) => {
                    const row = run.data.entries.find((r) => r.id === e.entryId);
                    const found = row ? entryResult(run, row) : null;
                    if (!found) return <td key={run.id} className="border-l px-4 py-3 text-xs text-muted-foreground">{row ? OUTCOME_WORDS[row.outcome] ?? row.outcome : "Not in this run"}</td>;
                    const c = gateCounts(found.result);
                    const kinds = new Map(found.result.requirements.map((r) => [r.id, r.kind]));
                    const failing = found.result.verdicts.filter((v) => v.verdict === "fail" && kinds.get(v.requirement) === "gate").map((v) => v.requirement.replace(/_/g, " "));
                    return (
                      <td key={run.id} className="relative border-l px-4 py-3 hover:bg-muted/40">
                        <Link href={workspaceHref({ file: found.ref, collection: id, run: run.id }, "/result")} className="flex items-center gap-2 after:absolute after:inset-0">
                          <GateMarks checks={checksOf(found.result)} />
                          <span className={cn("text-xs", c.fail ? "text-fail" : c.unmeasured ? "text-unmeasured" : "text-muted-foreground")}>
                            {c.total - c.fail - c.unmeasured} of {c.total} must-pass</span>
                        </Link>
                        {failing.length ? <div className="mt-0.5 text-xs text-muted-foreground">{failing.join(", ")}</div> : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const fieldStyle = "min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm";

export default async function Workspace({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const settings = sources();
  if (!id) return <>
    <PageHeader title="Collections" actions={actionsEnabled() ? <NewCollectionDialog folder={`${PROJECT}/collections/`}
      problems={catalogue().map((p) => ({ key: problemKey(p), title: presentation(p.name, { description: p.description, keywords: p.keywords }).title, yours: p.origin === "project" }))} /> : null}>
      A set of problems you run every version of your agent on, to see what improved or broke between versions.
    </PageHeader>
    {!actionsEnabled() ? <div className="mt-6"><ReadOnlyNote /></div> : null}
    {settings.error ? <div className="mt-4"><Callout>{settings.error}</Callout></div> : null}
    <ul className="mt-8 divide-y overflow-hidden rounded-lg border">
      {Object.keys(settings.collections).map((key) => {
        const collection = loadCollection(key);
        if (!collection) return <li key={key} className="px-5 py-4 text-sm text-muted-foreground">{key}: manifest unavailable or unsupported</li>;
        const last = collectionRuns(collection)[0];
        const n = collection.entries.length;
        return (
          <li key={key} className="group relative grid gap-x-8 gap-y-1 px-5 py-4 hover:bg-muted/30 sm:grid-cols-[minmax(0,1fr)_7rem_19rem_1rem] sm:items-center">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link href={workspaceHref({ collection: key })} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                {collection.name}
              </Link>
              {isExampleCollection(key) ? <ExampleTag title="Shipped with the foundation, with recorded runs of real agents" /> : null}
            </div>
            <span className="text-sm text-muted-foreground tabular-nums">{n} problem{n === 1 ? "" : "s"}</span>
            <span className="truncate text-sm text-muted-foreground">
              {last ? <>Last run <span className="text-foreground">{last.data.system.name} {last.data.system.version}</span> · {last.data.date_utc ? new Date(last.data.date_utc).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "date unknown"}</> : "Not run yet"}
            </span>
            <ChevronRight className="hidden size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 sm:block" aria-hidden="true" />
          </li>
        );
      })}
    </ul>
    {SHOW_STANDALONE_RESULTS ? <>
    <SectionTitle id="results">Standalone results</SectionTitle>
    <form action="/workspace/result" className="mb-4 flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 gap-1 text-sm sm:max-w-md">Result File
        <input className={fieldClass} name="file" placeholder="@orders/order-1055/evaluation.json" required />
      </label>
      <button className={actionClass}>Open Result</button>
    </form>
    {Object.keys(settings.results).length ? Object.entries(settings.results).map(([name, dir]) => {
      const results = standaloneResults(dir);
      return <section className="mb-4" key={name}>
        <h3 className="mb-2 text-sm font-medium">{name}</h3>
        {results.length ? <EvidenceTable headers={["Result", "Problem"]}>{results.map((r) => <tr key={r.ref}>
          <td><Link className={reviewLink} href={workspaceHref({ file: r.ref }, "/result")}>{r.name}</Link></td>
          <td className="font-mono text-xs">{r.problem}</td>
        </tr>)}</EvidenceTable> : <p className="text-sm text-muted-foreground">No readable results in this source.</p>}
      </section>;
    }) : <p className="text-sm text-muted-foreground">Evaluations you run are under <Link className={reviewLink} href="/evaluate">Evaluate</Link>. Result folders produced elsewhere (for example by a product) can be added with <code className="font-mono text-xs">./evals start --config</code>.</p>}
    </> : null}
  </>;

  const collection = loadCollection(id);
  if (!collection) notFound();
  const runs = collectionRuns(collection);
  const entryId = queryValue(query.entry);
  const entry = collection.entries.find((e) => e.entryId === entryId);
  const recent = (entryId: string) => runs.flatMap((run) => {
    const row = run.data.entries.find((r) => r.id === entryId);
    return row?.outcome === "evaluated" && row.qualification ? [{ row, run }] : [];
  })[0];
  if (entryId) {
    if (!entry) notFound();
    const files = problemFiles(entry.dir);
    const last = recent(entryId);
    const saved = last ? entryResult(last.run, last.row) : null;
    return <>
      <Link href={workspaceHref({ collection: id })} className={reviewLink}>{collection.name}</Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight break-words">{entry.entryId}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{entry.tags?.join(" · ")}</p>
      <SectionTitle id="inputs">Collection entry</SectionTitle>
      <p className="mb-2 text-sm">{entry.inputs ? "Caller instance" : "Problem’s own instance"}{entry.inputs_source ? ` · ${entry.inputs_source}` : ""}</p>
      {entry.inputsValue ? <EvidenceFields values={entry.inputsValue} /> : null}
      {entry.inputs && !entry.inputsValue ? <Callout>Configured instance inputs are unavailable.</Callout> : null}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {files.links.map((f) => <li key={f.ref}><Link href={fileHref(f.ref)} className={reviewLink}>{f.name}</Link></li>)}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">Latest saved qualification{" "}
        {saved ? <Link className={reviewLink} href={workspaceHref({ file: saved.ref, collection: id, run: last!.run.id }, "/result")}>{last!.row.qualification} · {last!.run.data.system.version}</Link>
          : "not available: no saved run evaluated this entry. Run collection.py check for its current status."}
      </p>
      <QualificationRecord record={controlRecord(entry.dir)} />
      <SectionTitle id="declared">Current requirements</SectionTitle>
      {files.requirements?.requirements?.length ? <EvidenceTable headers={["Requirement", "Kind"]}>
        {files.requirements.requirements.map((r) => <tr key={r.id}><td><span className="font-mono text-xs">{r.id}</span><br />{r.statement}</td><td><Kind k={r.kind} /></td></tr>)}
      </EvidenceTable> : <p className="text-sm text-muted-foreground">Requirements unavailable. Check the configured problem path.</p>}
    </>;
  }
  const comparisons = savedComparisons(collection, runs);
  const own = !!PROJECT && actionsEnabled() && path.dirname(collection.manifest) === path.join(PROJECT, "collections", id);
  const running = own ? activeJob() : null;
  return <>
    <Link href="/workspace" className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Collections
    </Link>
    <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
      <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">{collection.name}
        {isExampleCollection(id) ? <ExampleTag title="Shipped with the foundation, with recorded runs of real agents" /> : null}</h1>
      {own ? <FormDialog trigger="Run collection" icon={<Play aria-hidden="true" />} title={`Run ${collection.name}`}
        description="Give each problem the files your agent produced. Every problem is graded by its own evaluator, and the run is added to the grid.">
        <ActionForm action={`/api/collections/${id}/runs`} submit="Run" busyLabel="Starting…" footerClassName={dialogFooter} submitClassName={dialogSubmit}
          before={<span className="min-w-0 flex-1 text-xs text-muted-foreground">Runs as one job; the grid updates when it finishes.</span>}>
          <label className="grid gap-1.5 text-sm font-medium"><span>Label <span className="font-normal text-muted-foreground">(optional)</span></span>
            <input className="h-9 rounded-md border bg-background px-3 text-sm font-normal" name="label" maxLength={80} placeholder="new prompt, gpt-6.2" />
          </label>
          <div className="mt-5 text-sm font-medium">Each problem&apos;s output</div>
          <div className="mt-2 rounded-lg border px-3">{collection.entries.map((e) => <EntrySource key={e.entryId} entry={e.entryId} title={presentation(path.basename(e.dir), {}).title} examples={examplesIn(e.dir)} />)}</div>
        </ActionForm>
      </FormDialog> : null}
    </div>
    <p className="mt-1 text-sm text-muted-foreground">
      {collection.entries.length} problem{collection.entries.length === 1 ? "" : "s"} · {runs.length ? `${runs.length} run${runs.length === 1 ? "" : "s"}` : "not run yet"}
      {isExampleCollection(id) ? " · an example with recorded runs of real agents; create your own collection to run it" : ""}
    </p>
    {running ? <p className="mt-3 text-sm">A job is running: <Link className={reviewLink} href={`/jobs/${running.id}`}>{running.title}</Link>.</p> : null}
    <VersionGrid id={id} collection={collection} runs={runs} comparisons={comparisons} />
    {own ? <>
      {runs.length > 1 ? <>
        <SectionTitle id="compare">Compare two runs</SectionTitle>
        <p className="mb-3 max-w-[75ch] text-sm text-muted-foreground">Problem by problem, requirement by requirement. It fails if a must-pass requirement gets worse or a problem is missing.</p>
        <ActionForm action={`/api/collections/${id}/compare`} submit="Compare" note="Writes a new comparison in your project">
          <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-2">
            {(["baseline", "candidate"] as const).map((side, i) => <label key={side} className="grid gap-1 text-sm">{side === "baseline" ? "Before" : "After"}
              <select className={fieldStyle} name={side} defaultValue={runs[Math.min(runs.length - 1, 1 - i)]?.id}>
                {runs.map((r) => <option key={r.id} value={r.id}>{runNames(runs).get(r.id)?.name}{runNames(runs).get(r.id)?.label ? ` · ${runNames(runs).get(r.id)?.label}` : ""} · {shortDate(r.data.date_utc)}</option>)}
              </select></label>)}
          </div>
        </ActionForm>
      </> : null}
    </> : null}
    {comparisons.length ? <>
      <SectionTitle id="comparisons">Saved comparisons</SectionTitle>
      <EvidenceTable headers={["Before", "After", "Outcome", ""]}>
        {comparisons.map((m) => <tr key={m.ref}>
          <td>{runNames(runs).get(m.baseline.id)?.name ?? m.baseline.id}</td>
          <td>{runNames(runs).get(m.candidate.id)?.name ?? m.candidate.id}</td>
          <td><Verdict v={m.data.verdict === "pass" ? "pass" : "fail"} /></td>
          <td><Link className={reviewLink}
            href={workspaceHref({ collection: id, baseline: m.baseline.id, candidate: m.candidate.id, artifact: m.ref }, "/compare")}>Open comparison</Link></td>
        </tr>)}
      </EvidenceTable>
    </> : null}
  </>;
}
