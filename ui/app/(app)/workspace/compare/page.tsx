import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Callout, Verdict } from "@/components/evidence";
import { ChangeLabel } from "@/components/result-comparison";
import { buttonVariants } from "@/components/ui/button";
import { fieldClass } from "@/components/workspace-evidence";
import { presentation } from "@/lib/presentation";
import { gateCounts } from "@/lib/results";
import { fileHref, fmtDate } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { collectionRuns, entryResult, loadCollection, queryValue, savedComparisons, workspaceHref,
  type RunRef, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare versions" };

const runLabel = (run: RunRef) => `${run.data.system.name} ${run.data.system.version} · ${fmtDate(run.data.date_utc)}`;
const RANK: Record<string, number> = { regression: 0, improvement: 1, changed: 2, "not-comparable": 3, unchanged: 4 };
const words = (code?: string) => (code ?? "").replace(/-/g, " ");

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
  const saved = matches.find((m) => m.ref === selection) ?? (!selection && matches.length ? matches[matches.length - 1] : null);
  const comparison = saved?.data;
  const titleOf = (entryId: string) => {
    const e = collection.entries.find((x) => x.entryId === entryId);
    return presentation(e ? path.basename(e.dir) : entryId, {}).title;
  };
  // Requirement statements, read from either side's saved result.
  const statement = (entryId: string, requirement: string) => {
    for (const run of [candidate, baseline]) {
      const row = run?.data.entries.find((r) => r.id === entryId);
      const result = run && row ? entryResult(run, row)?.result : null;
      const r = result?.requirements.find((x) => x.id === requirement);
      if (r) return r.statement;
    }
    return undefined;
  };

  return <>
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <Link href="/workspace" className="hover:text-foreground hover:underline">Collections</Link><span className="px-1.5">/</span>
      <Link href={workspaceHref({ collection: id })} className="hover:text-foreground hover:underline">{collection.name}</Link>
    </nav>
    <h1 className="mt-2 text-2xl font-semibold tracking-tight">Compare versions</h1>
    <form action="/workspace/compare" className="mt-4 grid gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <input type="hidden" name="collection" value={id} />
      {(["baseline", "candidate"] as const).map((side) => <label key={side} className="grid min-w-0 gap-1 text-xs text-muted-foreground">
        {side === "baseline" ? "Baseline (A)" : "Candidate (B)"}
        <select className={cn(fieldClass, "h-9")} name={side} required defaultValue={(side === "baseline" ? baseline : candidate)?.id ?? ""}>
          <option value="">Choose a version</option>
          {runs.map((r) => <option key={r.id} value={r.id}>{runLabel(r)}</option>)}
        </select>
      </label>)}
      <button className={buttonVariants({ variant: "outline" })}>Show</button>
    </form>

    {baseline && candidate ? <>
      {comparison ? <>
        <section aria-label="Policy verdict" className={cn("mt-6 rounded-md border border-l-4 p-4", comparison.verdict === "pass" ? "border-l-pass" : "border-l-fail")}>
          <div className="flex flex-wrap items-center gap-3">
            <Verdict v={comparison.verdict === "pass" ? "pass" : "fail"} />
            <p className="text-base font-semibold">{comparison.verdict === "pass" ? `${runLabel(candidate)} keeps every requirement the baseline met` : `${runLabel(candidate)} fails the comparison policy`}</p>
          </div>
          {comparison.violations?.length ? <ul className="mt-3 space-y-1 text-sm">
            {comparison.violations.map((message, i) => <li key={i} className="flex gap-2"><span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-fail" />{message}</li>)}
          </ul> : null}
          <p className="mt-3 text-xs text-muted-foreground">Recorded by the foundation’s comparison against {runLabel(baseline)}. Nothing on this page is recomputed.</p>
        </section>

        {comparison.differing_conditions?.length ? <section className="mt-6">
          <h2 className="text-base font-semibold">Conditions that differ</h2>
          <div className="mt-2 overflow-x-auto rounded-md border"><table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-4 py-2 font-medium">Condition</th><th className="px-4 py-2 font-medium">A</th><th className="px-4 py-2 font-medium">B</th></tr></thead>
            <tbody>{comparison.differing_conditions.map((key) => <tr key={key} className="border-t"><td className="px-4 py-2 font-mono text-xs">{key}</td>
              {[comparison.baseline, comparison.candidate].map((side, i) => <td key={i} className="max-w-md px-4 py-2 font-mono text-xs break-all">{JSON.stringify(side.conditions[key]) ?? "Not recorded"}</td>)}</tr>)}</tbody>
          </table></div>
        </section> : null}

        <section className="mt-8">
          <h2 className="text-base font-semibold">Problem by problem</h2>
          <div className="mt-3 space-y-3">
            {[...comparison.entries].sort((a, b) => {
              const top = (e: typeof a) => Math.min(...(e.requirements?.map((r) => RANK[r.change] ?? 5) ?? [e.status === "compared" ? 4 : 3]));
              return top(a) - top(b);
            }).map((entry) => {
              const reqs = [...(entry.requirements ?? [])].sort((a, b) => (RANK[a.change] ?? 5) - (RANK[b.change] ?? 5));
              const moved = reqs.filter((r) => r.change !== "unchanged");
              const counts = reqs.reduce<Record<string, number>>((n, r) => ({ ...n, [r.change]: (n[r.change] ?? 0) + 1 }), {});
              return (
                <details key={entry.id} open={moved.length > 0 || entry.status !== "compared"} className="rounded-md border">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                    <span className="font-medium">{titleOf(entry.id)}</span>
                    {entry.status !== "compared" ? <span className="text-sm text-muted-foreground">{words(entry.status)}</span> : null}
                    <span className="ml-auto flex flex-wrap gap-1.5">{Object.keys(RANK).filter((c) => counts[c]).map((c) => <span key={c} className="inline-flex items-center gap-1"><ChangeLabel change={c} /><span className="font-mono text-xs">{counts[c]}</span></span>)}</span>
                  </summary>
                  {entry.notes?.length ? <div className="px-4 pb-3"><Callout><span className="font-medium">Not like for like.</span> {entry.notes.join("; ")}.</Callout></div> : null}
                  {reqs.length ? <table className="w-full border-t text-sm">
                    <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-4 py-2 font-medium">Requirement</th><th className="px-4 py-2 font-medium">A</th><th className="px-4 py-2 font-medium">B</th><th className="px-4 py-2 font-medium">Change</th></tr></thead>
                    <tbody>{reqs.map((r) => <tr key={r.requirement} className={cn("border-t align-top", r.change !== "unchanged" && "bg-muted/40")}>
                      <td className="px-4 py-2.5"><div className="text-pretty">{statement(entry.id, r.requirement) ?? r.requirement}</div><div className="font-mono text-xs text-muted-foreground">{r.requirement} · {r.kind}</div></td>
                      <td className="px-4 py-2.5"><Verdict v={r.baseline} /></td><td className="px-4 py-2.5"><Verdict v={r.candidate} /></td>
                      <td className="px-4 py-2.5"><ChangeLabel change={r.change} /></td>
                    </tr>)}</tbody>
                  </table> : <p className="border-t px-4 py-3 text-sm text-muted-foreground">A: {words((entry as { baseline_outcome?: string }).baseline_outcome) || "absent"} · B: {words((entry as { candidate_outcome?: string }).candidate_outcome) || "absent"}</p>}
                </details>
              );
            })}
          </div>
        </section>
        <p className="mt-6 text-xs text-muted-foreground">
          {matches.length > 1 ? <>Other saved comparisons of these versions: {matches.filter((m) => m.ref !== saved?.ref).map((m, i) => <span key={m.ref}>{i ? ", " : ""}<Link className="underline underline-offset-4" href={workspaceHref({ collection: id, baseline: baseline.id, candidate: candidate.id, artifact: m.ref }, "/compare")}>{path.basename(m.ref, ".json")}</Link></span>)} · </> : null}
          <Link className="underline underline-offset-4" href={fileHref(saved!.ref)}>comparison record (JSON)</Link>
        </p>
      </> : <>
      <div className="mt-6 rounded-md border border-dashed px-6 py-8 text-center text-sm">
        <p className="font-medium">These two versions have not been compared yet</p>
        <p className="mx-auto mt-1 max-w-[60ch] text-muted-foreground">A comparison is recorded by the foundation, so the result is the same here, in CI and on the command line.
          {" "}Use “Compare two runs” on the <Link className="underline underline-offset-4" href={workspaceHref({ collection: id }) + "#compare"}>collection page</Link>, or open a problem’s Results tab to compare two results side by side.</p>
      </div>
      <section className="mt-8">
        <h2 className="text-base font-semibold">Verdicts side by side</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">As recorded in each version. No change is claimed until the versions are compared like for like.</p>
        <div className="mt-3 overflow-x-auto rounded-md border"><table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-4 py-2 font-medium">Problem</th><th className="px-4 py-2 font-medium">A · {runLabel(baseline)}</th><th className="px-4 py-2 font-medium">B · {runLabel(candidate)}</th></tr></thead>
          <tbody>{[...new Set([...baseline.data.entries, ...candidate.data.entries].map((r) => r.id))].map((entryId) => (
            <tr key={entryId} className="border-t align-top"><td className="px-4 py-2.5 font-medium">{titleOf(entryId)}</td>
              {[baseline, candidate].map((run) => {
                const row = run.data.entries.find((r) => r.id === entryId);
                const result = row ? entryResult(run, row)?.result : null;
                if (!result) return <td key={run.id} className="px-4 py-2.5 text-muted-foreground">{row ? words(row.outcome) : "Not in this version"}</td>;
                const kinds = new Map(result.requirements.map((r) => [r.id, r.kind]));
                const failed = result.verdicts.filter((v) => kinds.get(v.requirement) === "gate" && v.verdict === "fail");
                const c = gateCounts(result);
                return <td key={run.id} className="px-4 py-2.5">{c.fail ? <span className="text-fail">{c.fail} of {c.total} must-pass fail</span>
                  : c.unmeasured ? <span className="text-unmeasured">{c.unmeasured} of {c.total} could not be measured</span> : <span className="text-pass">All {c.total} pass</span>}
                  {failed.length ? <div className="text-xs text-muted-foreground">{failed.map((v) => v.requirement.replace(/_/g, " ")).join(", ")}</div> : null}</td>;
              })}
            </tr>))}</tbody>
        </table></div>
      </section>
    </>}
    </> : null}
  </>;
}
