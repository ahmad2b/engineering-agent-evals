import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Callout } from "@/components/evidence";
import { ChangeLabel } from "@/components/result-comparison";
import { buttonVariants } from "@/components/ui/button";
import { fieldClass } from "@/components/workspace-evidence";
import { presentation } from "@/lib/presentation";
import { compareVersions } from "@/lib/results";
import { fmt } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { collectionRuns, loadCollection, queryValue, workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare versions" };

const RANK: Record<string, number> = { "consistent-regression": 0, "partial-regression": 1, "consistent-improvement": 2, "partial-improvement": 3,
  variable: 4, "not-comparable": 5, values: 6, "not-evaluated": 7, unchanged: 8 };

function Counts({ side }: { side: { passed: number; attempts: number; values?: (number | null)[] } }) {
  if (side.values) return <span className="font-mono text-xs tabular-nums">{side.values.map((v) => (v === null ? "—" : fmt(v))).join(", ") || "—"}</span>;
  if (!side.attempts) return <span className="text-muted-foreground">—</span>;
  return <span className="tabular-nums">{side.passed} of {side.attempts} <span className="text-muted-foreground">pass</span></span>;
}

export default async function VersionsPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const collection = loadCollection(id);
  if (!collection) notFound();
  const runs = collectionRuns(collection);
  const groups = new Map<string, typeof runs>();
  for (const r of runs) {
    const key = `${r.data.system.name}/${r.data.system.version}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const keys = [...groups.keys()];
  const a = queryValue(query.a) || keys[1] || keys[0] || "";
  const b = queryValue(query.b) || keys[0] || "";
  const ga = groups.get(a) ?? [];
  const gb = groups.get(b) ?? [];
  const report = ga.length && gb.length && a !== b ? await compareVersions(ga.map((r) => r.dir), gb.map((r) => r.dir)) : null;
  const titleOf = (entryId: string) => {
    const e = collection.entries.find((x) => x.entryId === entryId);
    return presentation(e ? path.basename(e.dir) : entryId, {}).title;
  };
  const label = (key: string) => `${key.replace("/", " ")} · ${groups.get(key)?.length ?? 0} attempt${groups.get(key)?.length === 1 ? "" : "s"}`;
  return <>
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <Link href="/workspace" className="hover:text-foreground hover:underline">Collections</Link><span className="px-1.5">/</span>
      <Link href={workspaceHref({ collection: id })} className="hover:text-foreground hover:underline">{collection.name}</Link>
    </nav>
    <h1 className="mt-2 text-2xl font-semibold tracking-tight">Compare versions</h1>
    <p className="mt-2 max-w-[85ch] text-[15px] text-muted-foreground">
      Each version is what its runs declare (system and version); its runs are attempts. Versions may come from different agents or configurations.
      Results are compared only where the evaluation is like for like.
    </p>
    <form className="mt-4 grid gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <input type="hidden" name="collection" value={id} />
      {(["a", "b"] as const).map((side) => <label key={side} className="grid min-w-0 gap-1 text-xs text-muted-foreground">{side === "a" ? "Version A" : "Version B"}
        <select name={side} defaultValue={side === "a" ? a : b} className={cn(fieldClass, "h-9")}>
          {keys.map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </select></label>)}
      <button className={buttonVariants({ variant: "outline" })}>Compare</button>
    </form>
    {a === b ? <p className="mt-6 text-sm text-muted-foreground">Choose two different versions.</p> : !report ? <div className="mt-6"><Callout>The comparison could not be computed for these versions.</Callout></div> : <>
      {report.differing_conditions.length ? <p className="mt-6 max-w-[85ch] text-sm"><span className="font-medium">Declared conditions that differ:</span>{" "}
        <span className="font-mono text-xs">{report.differing_conditions.join(", ")}</span>. They describe how each version was run; they do not prevent comparison.</p> : null}
      <div className="mt-6 space-y-4">
        {[...report.entries].sort((x, y) => Math.min(...x.requirements.map((r) => RANK[r.change] ?? 9), 9) - Math.min(...y.requirements.map((r) => RANK[r.change] ?? 9), 9)).map((e) => {
          const reqs = [...e.requirements].sort((x, y) => (RANK[x.change] ?? 9) - (RANK[y.change] ?? 9));
          const moved = reqs.filter((r) => r.change !== "unchanged");
          return (
            <details key={e.id} open={moved.length > 0} className="rounded-md border">
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <span className="font-medium">{titleOf(e.id)}</span>
                <span className="text-xs text-muted-foreground">A: {e.a.evaluated} of {e.a.attempts} evaluated{e.a.no_output ? `, ${e.a.no_output} no output` : ""} · B: {e.b.evaluated} of {e.b.attempts} evaluated{e.b.no_output ? `, ${e.b.no_output} no output` : ""}</span>
                <span className="ml-auto flex flex-wrap gap-1.5">{[...new Set(moved.map((r) => r.change))].map((c) => <ChangeLabel key={c} change={c} />)}{!moved.length ? <ChangeLabel change="unchanged" /> : null}</span>
              </summary>
              {e.notes.length ? <div className="px-4 pb-3"><Callout><span className="font-medium">Not like for like.</span> {e.notes.join("; ")}.</Callout></div> : null}
              {reqs.length ? <table className="w-full border-t text-sm">
                <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-4 py-2 font-medium">Requirement</th><th className="px-4 py-2 font-medium">A</th><th className="px-4 py-2 font-medium">B</th><th className="px-4 py-2 font-medium">Change</th></tr></thead>
                <tbody>{reqs.map((r) => <tr key={r.requirement} className={cn("border-t align-top", r.change !== "unchanged" && "bg-muted/40")}>
                  <td className="px-4 py-2.5"><div className="text-pretty">{r.statement ?? r.requirement}</div>
                    <div className="font-mono text-xs text-muted-foreground">{r.requirement} · {r.kind}{r.direction ? ` · ${r.direction}` : ""}</div></td>
                  <td className="px-4 py-2.5 whitespace-nowrap"><Counts side={r.a} /></td>
                  <td className="px-4 py-2.5 whitespace-nowrap"><Counts side={r.b} /></td>
                  <td className="px-4 py-2.5"><ChangeLabel change={r.change} /></td>
                </tr>)}</tbody>
              </table> : <p className="border-t px-4 py-3 text-sm text-muted-foreground">No evaluated attempt on either side.</p>}
            </details>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Pass counts per side. A change seen in every attempt is marked as such; otherwise it is partial or variable. No statistical significance is claimed. Objectives show measured values per attempt; which is better is yours to judge.</p>
    </>}
  </>;
}
