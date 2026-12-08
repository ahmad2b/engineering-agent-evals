import Link from "next/link";
import { notFound } from "next/navigation";
import path from "node:path";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Callout, Kind, SectionTitle, Verdict } from "@/components/evidence";
import { ActionForm, EntrySource } from "@/components/action-form";
import { ExampleTag, ReadOnlyNote } from "@/components/workspace-actions";
import { activeJob, catalogue, examplesIn, isExampleCollection, problemKey } from "@/lib/project";
import { gateCounts } from "@/lib/results";
import { actionsEnabled } from "@/lib/trust";
import { presentation } from "@/lib/presentation";
import { PageHeader, Tag } from "@/components/labels";
import { EvidenceFields, EvidenceTable, QualificationRecord, reviewLink, fieldClass, actionClass } from "@/components/workspace-evidence";
import { fileHref, fmtDate } from "@/lib/summary";
import { PROJECT, ROOT, sources } from "@/lib/sources";
import { runProvenance, collectionRuns, controlRecord, entryResult, loadCollection, problemFiles, queryValue, savedComparisons, standaloneResults,
  workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Collections" };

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
function VersionGrid({ id, collection, runs, comparisons, system }: {
  id: string; collection: NonNullable<ReturnType<typeof loadCollection>>; runs: ReturnType<typeof collectionRuns>;
  comparisons: ReturnType<typeof savedComparisons>; system: string;
}) {
  const systems = [...new Set(runs.map((r) => r.data.system.name))];
  const shown = system ? runs.filter((r) => r.data.system.name === system) : runs;
  if (!runs.length) return <div className="mt-8 rounded-md border border-dashed px-6 py-8 text-center text-sm">
    <p className="font-medium">No versions evaluated yet</p>
    <p className="mt-1 text-muted-foreground">Evaluate a version below: supply each problem’s output from that version of your system.</p>
  </div>;
  const columns = [...shown].reverse(); // oldest on the left, newest on the right
  return (
    <section aria-labelledby="grid" className="mt-8">
      <h2 id="grid" className="text-base font-semibold">Versions by problem</h2>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Oldest on the left. Open a cell for the full result, or a version for its run.</p>
        {systems.length > 1 || runs.length > 1 ? <div className="flex flex-wrap items-center gap-1.5 text-sm">
          {systems.length > 1 ? <>
            <span className="text-xs text-muted-foreground">System</span>
            {[["", "All"], ...systems.map((x) => [x, x])].map(([value, text]) => (
              <Link key={value || "all"} href={workspaceHref(value ? { collection: id, system: value } : { collection: id }) + "#grid"} aria-current={system === value ? "true" : undefined}
                className={cn("rounded-md border px-2 py-0.5 text-xs", system === value ? "border-foreground font-medium" : "text-muted-foreground hover:text-foreground")}>{text}</Link>
            ))}
          </> : null}
          {runs.length > 1 ? <Link href={workspaceHref({ collection: id }, "/versions")} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-2")}>Compare versions</Link> : null}
        </div> : null}
      </div>
      <div className="mt-3 max-h-[75vh] overflow-auto rounded-md border">
        <table className="border-separate border-spacing-0 text-sm [&_td]:border-t">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-30 min-w-[18rem] border-b bg-background px-4 py-3 text-left text-xs font-medium text-muted-foreground">Problem</th>
              {columns.map((run, i) => {
                const vsPrevious = i ? comparisons.find((m) => m.candidate.id === run.id && m.baseline.id === columns[i - 1].id) : undefined;
                return (
                  <th key={run.id} className="sticky top-0 z-20 min-w-[13rem] border-b border-l bg-background px-4 py-3 text-left align-top font-normal">
                    <Link href={workspaceHref({ collection: id, run: run.id }, "/run")} className="font-medium hover:underline" title={`Run ${run.data.run_id}`}>
                      {run.data.system.name} <span className="font-mono text-xs">{run.data.system.version}</span>
                    </Link>
                    <div className="text-xs text-muted-foreground">{fmtDate(run.data.date_utc)}{run.data.attempt ? ` · attempt ${run.data.attempt}` : ""}</div>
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
              return (
                <tr key={e.entryId} className="align-top">
                  <th scope="row" className="sticky left-0 z-10 bg-background px-4 py-3 text-left font-normal">
                    <Link className="font-medium hover:underline" href={foundation ? `/problems/${name}` : workspaceHref({ collection: id, entry: e.entryId })}>{presentation(name, {}).title}</Link>
                    <div className="mt-0.5 text-xs text-muted-foreground">{e.inputs ? `Your inputs${e.inputs_source ? ` · ${e.inputs_source}` : ""}` : "Problem’s own instance"}</div>
                  </th>
                  {columns.map((run) => {
                    const row = run.data.entries.find((r) => r.id === e.entryId);
                    const found = row ? entryResult(run, row) : null;
                    if (!found) return <td key={run.id} className="border-l px-4 py-3 text-xs text-muted-foreground">{row ? OUTCOME_WORDS[row.outcome] ?? row.outcome : "Not in this run"}</td>;
                    const c = gateCounts(found.result);
                    const kinds = new Map(found.result.requirements.map((r) => [r.id, r.kind]));
                    const failing = found.result.verdicts.filter((v) => v.verdict === "fail" && kinds.get(v.requirement) === "gate").map((v) => v.requirement.replace(/_/g, " "));
                    return (
                      <td key={run.id} className="relative border-l px-4 py-3 hover:bg-muted/40">
                        <Link href={workspaceHref({ file: found.ref, collection: id, run: run.id }, "/result")} className="after:absolute after:inset-0">
                          {c.fail ? <span className="text-fail">{c.fail} of {c.total} must-pass fail</span> : c.unmeasured ? <span className="text-unmeasured">{c.unmeasured} unmeasured</span> : <span className="text-pass">All {c.total} pass</span>}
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
    <PageHeader title="Collections">A collection is a set of problems you evaluate each version of your system against. Each version becomes a run, and any two runs can be compared requirement by requirement.</PageHeader>
    {settings.error ? <div className="mt-4"><Callout>{settings.error}</Callout></div> : null}
    <SectionTitle id="collections">Collections</SectionTitle>
    <EvidenceTable headers={["Source", "Collection", "Entries"]}>
      {Object.keys(settings.collections).map((key) => {
        const collection = loadCollection(key);
        return <tr key={key}><td className="font-mono text-xs">{key}</td>
          <td>{collection ? <Link className={reviewLink} href={workspaceHref({ collection: key })}>{collection.name}</Link>
            : <span className="text-muted-foreground">Manifest unavailable or unsupported</span>}
            {isExampleCollection(key) ? <span className="ml-2"><ExampleTag title="Shipped with the foundation, with recorded runs of real agents" /></span> : null}</td>
          <td className="font-mono">{collection?.entries.length ?? "—"}</td>
        </tr>;
      })}
    </EvidenceTable>
    <SectionTitle id="new">New collection</SectionTitle>
    {actionsEnabled() ? <ActionForm action="/api/collections" submit="Create collection" note={`Writes collection.json in ${PROJECT}/collections/`}>
      <label className="grid gap-1 text-sm sm:max-w-md">Name
        <input className={fieldStyle} name="name" required maxLength={80} placeholder="Design agent regression suite" />
      </label>
      <fieldset className="mt-4"><legend className="mb-2 text-sm">Problems</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">{catalogue().map((p) => <label key={problemKey(p)} className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="problem" value={problemKey(p)} className="mt-1" /><span>{presentation(p.name, { description: p.description, keywords: p.keywords }).title}{p.origin === "project" ? " (yours)" : ""}</span>
        </label>)}</div>
      </fieldset>
    </ActionForm> : <ReadOnlyNote />}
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
    <Link href="/workspace" className={reviewLink}>Collections</Link>
    <h1 className="mt-2 flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">{collection.name}
      {isExampleCollection(id) ? <ExampleTag title="Shipped with the foundation, with recorded runs of real agents" /> : null}</h1>
    {isExampleCollection(id) ? <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">Example shipped with the foundation: recorded runs of real agents. Read-only; create your own collection to evaluate your system.</p> : null}
    {running ? <p className="mt-3 text-sm">A job is running: <Link className={reviewLink} href={`/jobs/${running.id}`}>{running.title}</Link>.</p> : null}
    <VersionGrid id={id} collection={collection} runs={runs} comparisons={comparisons} system={queryValue(query.system)} />
    {own ? <>
      <SectionTitle id="evaluate">Evaluate a version</SectionTitle>
      <p className="mb-3 max-w-[75ch] text-sm text-muted-foreground">Supply each entry’s output from this version of your system (or example work); every entry is then evaluated by its own evaluator. The run is recorded under the system and version.</p>
      <ActionForm action={`/api/collections/${id}/runs`} submit="Evaluate version" note="Writes a new run in your project">
        <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-2">
          <label className="grid gap-1 text-sm">System<input className={fieldStyle} name="system" required placeholder="designer" /></label>
          <label className="grid gap-1 text-sm">Version<input className={fieldStyle} name="version" required placeholder="1.5" /></label>
        </div>
        <label className="mt-3 grid gap-1 text-sm sm:max-w-2xl">Conditions (optional, one key = value per line; compared between runs)
          <textarea className={fieldStyle} name="conditions" rows={2} placeholder={"model = model-name\ntoolchain = calculix-2.21"} />
        </label>
        <div className="mt-4 rounded-md border px-3">{collection.entries.map((e) => <EntrySource key={e.entryId} entry={e.entryId} examples={examplesIn(e.dir)} />)}</div>
      </ActionForm>
      {runs.length > 1 ? <>
        <SectionTitle id="compare">Compare two runs</SectionTitle>
        <p className="mb-3 max-w-[75ch] text-sm text-muted-foreground">Compares problem by problem and requirement by requirement. The comparison fails if a must-pass check regresses, a problem is missing, or the evaluator or run conditions changed.</p>
        <ActionForm action={`/api/collections/${id}/compare`} submit="Compare" note="Writes a new comparison in your project">
          <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-2">
            {(["baseline", "candidate"] as const).map((side, i) => <label key={side} className="grid gap-1 text-sm capitalize">{side}
              <select className={fieldStyle} name={side} defaultValue={runs[Math.min(runs.length - 1, 1 - i)]?.id}>
                {runs.map((r) => <option key={r.id} value={r.id}>{r.data.system.name} {r.data.system.version} · {fmtDate(r.data.date_utc)}</option>)}
              </select></label>)}
          </div>
        </ActionForm>
      </> : null}
    </> : null}
    {comparisons.length ? <>
      <SectionTitle id="comparisons">Saved comparisons</SectionTitle>
      <EvidenceTable headers={["Baseline", "Candidate", "Policy verdict", ""]}>
        {comparisons.map((m) => <tr key={m.ref}>
          <td>{m.baseline.data.system.name} {m.baseline.data.system.version}</td>
          <td>{m.candidate.data.system.name} {m.candidate.data.system.version}</td>
          <td><Verdict v={m.data.verdict === "pass" ? "pass" : "fail"} /></td>
          <td><Link className={reviewLink}
            href={workspaceHref({ collection: id, baseline: m.baseline.id, candidate: m.candidate.id, artifact: m.ref }, "/compare")}>Open comparison</Link></td>
        </tr>)}
      </EvidenceTable>
    </> : null}
  </>;
}
