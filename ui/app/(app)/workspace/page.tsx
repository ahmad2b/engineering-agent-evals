import Link from "next/link";
import { notFound } from "next/navigation";
import path from "node:path";
import { Callout, Kind, SectionTitle } from "@/components/evidence";
import { ActionForm, EntrySource } from "@/components/action-form";
import { ExampleTag, ReadOnlyNote } from "@/components/workspace-actions";
import { activeJob, catalogue, examplesIn, isExampleCollection, problemKey } from "@/lib/project";
import { actionsEnabled } from "@/lib/trust";
import { presentation } from "@/lib/presentation";
import { PageHeader } from "@/components/labels";
import { EvidenceFields, EvidenceTable, QualificationRecord, reviewLink, fieldClass, actionClass } from "@/components/workspace-evidence";
import { fileHref, fmtDate } from "@/lib/summary";
import { PROJECT, ROOT, sources } from "@/lib/sources";
import { collectionRuns, controlRecord, entryResult, loadCollection, problemFiles, queryValue, savedComparisons, standaloneResults,
  workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Collections" };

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
            {isExampleCollection(key) ? <span className="ml-2"><ExampleTag title="Recorded runs of real agents, shipped with the foundation" /></span> : null}</td>
          <td className="font-mono">{collection?.entries.length ?? "—"}</td>
        </tr>;
      })}
    </EvidenceTable>
    <SectionTitle id="new">New Collection</SectionTitle>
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
    <SectionTitle id="results">Standalone Results</SectionTitle>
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
      <SectionTitle id="inputs">Collection Entry</SectionTitle>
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
      <SectionTitle id="declared">Current Requirements</SectionTitle>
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
      {isExampleCollection(id) ? <ExampleTag title="Recorded runs of real agents, shipped with the foundation" /> : null}</h1>
    {isExampleCollection(id) ? <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">Example: recorded runs of real agents over the starter problems, with a saved comparison. Read-only; create your own collection to evaluate your system.</p> : null}
    {running ? <p className="mt-3 text-sm">A job is running: <Link className={reviewLink} href={`/jobs/${running.id}`}>{running.title}</Link>.</p> : null}
    <SectionTitle id="runs">System Runs</SectionTitle>
    {runs.length ? <>
      <EvidenceTable headers={["System", "Version", "Run", "Recorded"]}>
        {runs.map((run) => <tr key={run.id}>
          <td>{run.data.system.name}</td><td className="font-mono text-xs">{run.data.system.version}</td>
          <td><Link href={workspaceHref({ collection: id, run: run.id }, "/run")} className={reviewLink}
            aria-label={`Open ${run.data.system.name} ${run.data.system.version} run ${run.data.run_id}`}>{run.data.run_id}</Link></td>
          <td className="text-muted-foreground">{fmtDate(run.data.date_utc)}</td>
        </tr>)}
      </EvidenceTable>
      {runs.length > 1 ? <Link className={`${reviewLink} mt-3 inline-block`} href={workspaceHref({ collection: id }, "/compare")}>Compare System Runs</Link> : null}
    </> : <p className="text-sm text-muted-foreground">No runs yet.</p>}
    {own ? <>
      <SectionTitle id="evaluate">Evaluate a Version</SectionTitle>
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
        <SectionTitle id="compare">Compare Two Runs</SectionTitle>
        <p className="mb-3 max-w-[75ch] text-sm text-muted-foreground">Compares requirement by requirement under the default like-for-like policy: a gate regression, a missing entry, or a change of evaluator or conditions fails it.</p>
        <ActionForm action={`/api/collections/${id}/compare`} submit="Compare" note="Writes a new comparison in your project">
          <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-2">
            {(["baseline", "candidate"] as const).map((side, i) => <label key={side} className="grid gap-1 text-sm capitalize">{side}
              <select className={fieldStyle} name={side} defaultValue={runs[Math.min(runs.length - 1, 1 - i)]?.id}>
                {runs.map((r) => <option key={r.id} value={r.id}>{r.data.system.name} {r.data.system.version} · {r.data.run_id}</option>)}
              </select></label>)}
          </div>
        </ActionForm>
      </> : null}
    </> : null}
    {comparisons.length ? <>
      <SectionTitle id="comparisons">Saved Comparisons</SectionTitle>
      <EvidenceTable headers={["Baseline", "Candidate", "Policy Verdict", "Evidence"]}>
        {comparisons.map((m) => <tr key={m.ref}>
          <td>{m.baseline.data.system.name} {m.baseline.data.system.version}</td>
          <td>{m.candidate.data.system.name} {m.candidate.data.system.version}</td>
          <td className="font-mono text-xs">{m.data.verdict}</td>
          <td><Link className={reviewLink}
            href={workspaceHref({ collection: id, baseline: m.baseline.id, candidate: m.candidate.id, artifact: m.ref }, "/compare")}>Review Comparison</Link></td>
        </tr>)}
      </EvidenceTable>
    </> : null}
    <SectionTitle id="entries">Collection Entries</SectionTitle>
    <EvidenceTable headers={["Entry", "Tags", "Latest Saved Qualification"]}>
      {collection.entries.map((e) => {
        const last = recent(e.entryId);
        return <tr key={e.entryId}>
          <td><Link className={reviewLink} href={workspaceHref({ collection: id, entry: e.entryId })}>{presentation(path.basename(e.dir), {}).title}</Link>
            <div className="mt-0.5 font-mono text-xs text-muted-foreground">{e.entryId}{path.dirname(e.dir) === path.join(ROOT, "problems") ? <> · <Link className="hover:underline" href={`/problems/${path.basename(e.dir)}?tab=results`}>all results for this problem</Link></> : null}</div>
            {e.inputs ? <div className="mt-1 text-xs text-muted-foreground">Caller instance</div> : null}</td>
          <td>{e.tags?.join(" · ") || "—"}</td>
          <td>{last ? <Link className={reviewLink} href={workspaceHref({ collection: id, run: last.run.id }, "/run")}>{last.row.qualification}
              <span className="pl-2 text-xs text-muted-foreground">{last.run.data.system.version}</span></Link>
            : <span className="text-muted-foreground">No evaluated run</span>}</td>
        </tr>;
      })}
    </EvidenceTable>
  </>;
}
