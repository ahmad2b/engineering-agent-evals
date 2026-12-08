import Link from "next/link";
import { notFound } from "next/navigation";
import { Callout, Kind, SectionTitle } from "@/components/evidence";
import { EvidenceFields, EvidenceTable, QualificationRecord, reviewLink, fieldClass, actionClass } from "@/components/workspace-evidence";
import { fileHref, fmtDate } from "@/lib/summary";
import { sources } from "@/lib/sources";
import { collectionRuns, controlRecord, entryResult, loadCollection, problemFiles, queryValue, savedComparisons, standaloneResults,
  workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Workspace" };

export default async function Workspace({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const settings = sources();
  if (!id) return <>
    <h1 className="text-xl font-semibold tracking-tight">Workspace</h1>
    {settings.error ? <div className="mt-4"><Callout>{settings.error}</Callout></div> : null}
    <SectionTitle id="collections">Collections</SectionTitle>
    <EvidenceTable headers={["Source", "Collection", "Entries"]}>
      {Object.keys(settings.collections).map((key) => {
        const collection = loadCollection(key);
        return <tr key={key}><td className="font-mono text-xs">{key}</td>
          <td>{collection ? <Link className={reviewLink} href={workspaceHref({ collection: key })}>{collection.name}</Link>
            : <span className="text-muted-foreground">Manifest unavailable or unsupported</span>}</td>
          <td className="font-mono">{collection?.entries.length ?? "—"}</td>
        </tr>;
      })}
    </EvidenceTable>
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
    }) : <p className="text-sm text-muted-foreground">Configure result folders in EVALS_CONFIG to browse them here.</p>}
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
  return <>
    <Link href="/workspace" className={reviewLink}>Workspace</Link>
    <h1 className="mt-2 text-xl font-semibold tracking-tight">{collection.name}</h1>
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
    </> : <p className="text-sm text-muted-foreground">No collection runs found. Check the manifest’s records directory.</p>}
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
          <td><Link className={reviewLink} href={workspaceHref({ collection: id, entry: e.entryId })}>{e.entryId}</Link>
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
