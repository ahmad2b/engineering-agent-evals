import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionTitle } from "@/components/evidence";
import { RequirementStrip } from "@/components/requirement-strip";
import { EvidenceFields, EvidenceTable, reviewLink } from "@/components/workspace-evidence";
import { fileHref, fmtDate } from "@/lib/summary";
import { collectionRuns, entryResult, loadCollection, queryValue, runReport, workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "System Run" };

export default async function RunPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const collection = loadCollection(id);
  if (!collection) notFound();
  const run = collectionRuns(collection).find((r) => r.id === queryValue(query.run));
  if (!run) notFound();
  const report = runReport(run);
  const reportEntries = new Map(report?.entries.map((r) => [r.id, r]) ?? []);
  const tags = Object.entries(report?.by_tag ?? {});
  const outcomes = [...new Set(tags.flatMap(([, counts]) => Object.keys(counts)))];
  return <>
    <Link href={workspaceHref({ collection: id })} className={reviewLink}>{collection.name}</Link>
    <h1 className="mt-2 text-xl font-semibold tracking-tight">{run.data.system.name} <span className="font-mono text-sm">{run.data.system.version}</span></h1>
    <p className="mt-1 text-sm text-muted-foreground">{run.data.run_id} · {fmtDate(run.data.date_utc)}</p>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      <Link href={workspaceHref({ collection: id, baseline: run.id }, "/compare")} className={reviewLink}>Compare With Another Run</Link>
      <Link href={fileHref(run.ref)} className={reviewLink}>Open Run JSON</Link>
    </div>
    <SectionTitle id="outcomes">Entry Outcomes</SectionTitle>
    <EvidenceTable headers={["Entry", "Outcome", "Requirement Verdicts", "Qualification"]}>
      {run.data.entries.map((row) => {
        const saved = entryResult(run, row);
        const view = reportEntries.get(row.id);
        const qualifier = view?.qualification ?? row.qualification;
        return <tr key={row.id}>
          <td>{saved ? <Link className={reviewLink} href={workspaceHref({ collection: id, run: run.id, file: saved.ref }, "/result")}>{row.id}</Link> : row.id}
            <div className="mt-1 font-mono text-xs text-muted-foreground">{row.problem}</div></td>
          <td className="font-mono text-xs">{view?.outcome ?? row.outcome}
            {row.error?.message ? <div className="mt-1 max-w-xs break-words font-sans">{row.error.message}</div> : null}</td>
          <td className="min-w-48">{saved ? <RequirementStrip g={saved.result} /> : <span className="text-muted-foreground">No reviewable result</span>}</td>
          <td className="font-mono text-xs">{qualifier || "Not recorded"}</td>
        </tr>;
      })}
    </EvidenceTable>
    <SectionTitle id="tags">Recorded Counts by Tag</SectionTitle>
    {tags.length ? <EvidenceTable headers={["Tag", ...outcomes]}>{tags.map(([tag, counts]) => <tr key={tag}>
      <td>{tag}</td>{outcomes.map((o) => <td className="font-mono" key={o}>{counts[o] ?? "—"}</td>)}
    </tr>)}</EvidenceTable> : <p className="text-sm text-muted-foreground">No saved report counts. Run the collection report command to produce them.</p>}
    <SectionTitle id="conditions">Run Conditions</SectionTitle>
    <EvidenceFields values={run.data.conditions} />
  </>;
}
