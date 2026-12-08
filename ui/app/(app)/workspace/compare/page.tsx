import Link from "next/link";
import { notFound } from "next/navigation";
import { Callout, SectionTitle, Verdict } from "@/components/evidence";
import { EvidenceFields, EvidenceTable, reviewLink, actionClass, fieldClass } from "@/components/workspace-evidence";
import { fileHref, fmtDate } from "@/lib/summary";
import { collectionRuns, entryResult, loadCollection, queryValue, savedComparisons, workspaceHref,
  type RunRef, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare System Runs" };

function runLabel(run: RunRef) {
  return `${run.data.system.name} · ${run.data.system.version} · ${run.data.run_id} · ${fmtDate(run.data.date_utc)}`;
}

function sideBySide(baseline: RunRef, candidate: RunRef) {
  const ids = [...new Set([...baseline.data.entries, ...candidate.data.entries].map((row) => row.id))];
  return ids.map((id) => {
    const sides = [baseline, candidate].map((run) => {
      const row = run.data.entries.find((entry) => entry.id === id);
      return row ? { outcome: row.outcome, saved: entryResult(run, row) } : { outcome: "Entry absent", saved: null };
    });
    const requirements = [...new Set(sides.flatMap(({ saved }) => saved?.result.requirements.map((r) => r.id) ?? []))];
    return { id, sides, requirements };
  });
}

export default async function ComparePage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const collection = loadCollection(id);
  if (!collection) notFound();
  const runs = collectionRuns(collection);
  const baseline = runs.find((r) => r.id === queryValue(query.baseline));
  const candidate = runs.find((r) => r.id === queryValue(query.candidate));
  const matches = baseline && candidate ? savedComparisons(collection, [baseline, candidate])
    .filter((m) => m.baseline.id === baseline.id && m.candidate.id === candidate.id) : [];
  const selection = queryValue(query.artifact);
  const saved = matches.find((m) => m.ref === selection) ?? (!selection && matches.length === 1 ? matches[0] : null);
  const comparison = saved?.data;
  return <>
    <Link href={workspaceHref({ collection: id })} className={reviewLink}>{collection.name}</Link>
    <h1 className="mt-2 text-xl font-semibold tracking-tight">Compare System Runs</h1>
    <form action="/workspace/compare" className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="collection" value={id} />
      {(["baseline", "candidate"] as const).map((side) => <label key={side} className="grid min-w-0 basis-full gap-1 text-sm sm:basis-auto sm:flex-1">
        {side === "baseline" ? "Baseline" : "Candidate"}
        <select className={fieldClass} name={side} required defaultValue={(side === "baseline" ? baseline : candidate)?.id ?? ""}>
          <option value="">Select a Run</option>
          {runs.map((r) => <option key={r.id} value={r.id}>{runLabel(r)}</option>)}
        </select>
      </label>)}
      <button className={actionClass}>Compare</button>
    </form>
    {baseline && candidate ? <>
      <div className="mt-3 flex flex-wrap gap-4">
        <Link className={reviewLink} href={workspaceHref({ collection: id, run: baseline.id }, "/run")}>Open Baseline Run</Link>
        <Link className={reviewLink} href={workspaceHref({ collection: id, run: candidate.id }, "/run")}>Open Candidate Run</Link>
        {saved ? <Link className={reviewLink} href={fileHref(saved.ref)}>Open Comparison JSON</Link> : null}
      </div>
      {matches.length > 1 ? <div className="mt-4 text-sm">
        <p className="font-medium">Saved Comparisons</p>
        <ul className="mt-1 space-y-1">{matches.map((m) => <li key={m.ref}>
          <Link className={reviewLink} aria-current={m.ref === saved?.ref ? "page" : undefined}
            href={workspaceHref({ collection: id, baseline: baseline.id, candidate: candidate.id, artifact: m.ref }, "/compare")}>{m.ref}</Link>
        </li>)}</ul>
      </div> : null}
      {comparison ? <>
        <SectionTitle id="policy">Recorded Policy Verdict</SectionTitle>
        <Verdict v={comparison.verdict} />
        {comparison.violations?.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {comparison.violations.map((message, i) => <li key={i}>{message}</li>)}
        </ul> : null}
        <SectionTitle id="conditions">Differing Conditions</SectionTitle>
        {comparison.differing_conditions?.length ? <EvidenceTable headers={["Condition", "Baseline", "Candidate"]}>
          {comparison.differing_conditions.map((key) => <tr key={key}><td className="font-mono text-xs">{key}</td>
            {[comparison.baseline, comparison.candidate].map((side, i) => <td key={i} className="max-w-md break-all font-mono text-xs">{JSON.stringify(side.conditions[key]) ?? "Not recorded"}</td>)}
          </tr>)}
        </EvidenceTable> : <p className="text-sm text-muted-foreground">No differing conditions recorded.</p>}
        <SectionTitle id="entries">Recorded Entry Comparisons</SectionTitle>
        {comparison.entries.map((entry) => <section className="mt-4" key={entry.id}>
          <h3 className="font-mono text-sm font-medium">{entry.id}</h3>
          <div className="mt-1 mb-2">
            {entry.status === "not-comparable" ? <Callout><span className="font-medium">not-comparable</span>
              {entry.notes?.length ? <ul className="mt-1 list-disc pl-5">{entry.notes.map((note, i) => <li key={i}>{note}</li>)}</ul> : null}
            </Callout> : <span className="font-mono text-xs text-muted-foreground">{entry.status}</span>}
          </div>
          {entry.requirements?.length ? <EvidenceTable headers={["Requirement", "Kind", "Baseline", "Candidate", "Recorded Change"]}>
            {entry.requirements.map((r) => <tr key={r.requirement}>
              <td className="font-mono text-xs">{r.requirement}</td><td>{r.kind}</td>
              <td><Verdict v={r.baseline} /></td><td><Verdict v={r.candidate} /></td>
              <td className={r.change === "regression" ? "text-fail" : r.change === "improvement" ? "text-pass" : "text-muted-foreground"}>{r.change}</td>
            </tr>)}
          </EvidenceTable> : null}
        </section>)}
      </> : <>
        <div className="mt-4"><Callout>{matches.length > 1
          ? "Select a saved comparison above to see its recorded changes."
          : "No saved comparison matches these runs. Run the collection compare command to record changes."}</Callout></div>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium">Run Conditions</summary>
          <div className="mt-2 grid gap-6 md:grid-cols-2">
            {[baseline, candidate].map((run, i) => <div className="min-w-0" key={i}><h3 className="font-medium">{i === 0 ? "Baseline" : "Candidate"}</h3>
              <EvidenceFields values={run.data.conditions} /></div>)}
          </div>
        </details>
        <SectionTitle id="entries">Recorded Verdicts</SectionTitle>
        {sideBySide(baseline, candidate).map((entry) => <section className="mt-4" key={entry.id}>
          <h3 className="mb-1 font-mono text-sm font-medium">{entry.id}</h3>
          <p className="mb-2 text-sm text-muted-foreground">Baseline {entry.sides[0].outcome} · Candidate {entry.sides[1].outcome}</p>
          {entry.requirements.length ? <EvidenceTable headers={["Requirement", "Baseline", "Candidate"]}>{entry.requirements.map((rid) =>
            <tr key={rid}><td className="font-mono text-xs">{rid}</td>{entry.sides.map(({ saved }, i) => {
              const r = saved?.result.requirements.find((req) => req.id === rid);
              const v = saved?.result.verdicts.find((verdict) => verdict.requirement === rid);
              return <td key={i}>{r ? <><Verdict v={v?.verdict} /><div className="mt-1 text-xs text-muted-foreground">{r.statement}</div></>
                : <span className="text-muted-foreground">{saved ? "Not required" : "No result"}</span>}</td>;
            })}</tr>)}</EvidenceTable> : null}
        </section>)}
      </>}
    </> : null}
  </>;
}
