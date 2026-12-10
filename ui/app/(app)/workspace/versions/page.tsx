import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, ChevronRight } from "lucide-react";
import { CHANGE, ChangeChip, CheckRows, GRID, RowFilter, changeOf, compareRows, rowCounts, type Row } from "@/components/check-comparison";
import { GateMarks } from "@/components/evaluation-report";
import { Callout } from "@/components/evidence";
import { fieldClass } from "@/components/workspace-evidence";
import { checksOf } from "@/lib/checks";
import { presentation } from "@/lib/presentation";
import type { GraderRecord } from "@/lib/repo";
import { compareVersions } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { collectionRuns, entryResult, loadCollection, queryValue, workspaceHref, type RunRef, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare runs" };

/**
 * Two versions of an agent across a whole collection: a column per version, a row per problem, the biggest changes
 * first. Open a problem to see its checks side by side, exactly as two evaluations are compared. Whether a problem got
 * worse or better is decided by the foundation (collection.compare_versions), which also handles several attempts per
 * version; the drift against limits is computed from the records when each side has one attempt.
 */

type Attempt = { run: RunRef; result: GraderRecord | null; ref: string | null; outcome: string };

function AttemptMarks({ attempts, collection, label }: { attempts: Attempt[]; collection: string; label: string }) {
  if (!attempts.length) return <p className="text-xs text-muted-foreground">Not run</p>;
  return (
    <div className="grid content-start gap-1.5">
      {attempts.map((a, i) => {
        if (!a.result || !a.ref) return <p key={a.run.id} className="text-xs text-muted-foreground">{attempts.length > 1 ? `Attempt ${i + 1}: ` : ""}{a.outcome === "no-output" ? "No output delivered" : "Not evaluated"}</p>;
        const checks = checksOf(a.result);
        const gates = checks.filter((c) => c.kind === "gate");
        const passed = gates.filter((c) => c.verdict === "pass").length;
        return (
          <Link key={a.run.id} href={workspaceHref({ file: a.ref, collection, run: a.run.id }, "/result")} title={`Open ${label}'s result`}
            className="relative z-10 flex w-fit items-center gap-2 rounded-sm hover:underline hover:underline-offset-4">
            <GateMarks checks={checks} />
            <span className={cn("text-xs", passed < gates.length ? "text-fail" : "text-muted-foreground")}>
              {attempts.length > 1 ? `Attempt ${i + 1} · ` : ""}{passed} of {gates.length} must-pass</span>
          </Link>
        );
      })}
    </div>
  );
}

export default async function VersionsPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const collection = loadCollection(id);
  if (!collection) notFound();
  const runs = collectionRuns(collection);
  const groups = new Map<string, RunRef[]>();
  for (const r of runs) {
    const key = `${r.data.system.name}/${r.data.system.version}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const keys = [...groups.keys()];
  const a = queryValue(query.a) || keys[1] || keys[0] || "";
  const b = queryValue(query.b) || keys[0] || "";
  const ga = groups.get(a) ?? [];
  const gb = groups.get(b) ?? [];
  const onlyChanges = queryValue(query.show) === "changes";
  const report = ga.length && gb.length && a !== b ? await compareVersions(ga.map((r) => r.dir), gb.map((r) => r.dir)) : null;
  const titleOf = (entryId: string) => {
    const e = collection.entries.find((x) => x.entryId === entryId);
    return presentation(e ? path.basename(e.dir) : entryId, {}).title;
  };
  const attemptsOf = (group: RunRef[], entryId: string): Attempt[] => group.flatMap((run) => {
    const row = run.data.entries.find((r) => r.id === entryId);
    if (!row) return [];
    const found = entryResult(run, row);
    return [{ run, result: found?.result ?? null, ref: found?.ref ?? null, outcome: row.outcome }];
  });
  const name = (key: string) => key.replace("/", " ");
  const latest = (group: RunRef[]) => fmtDate(group.map((r) => r.data.date_utc ?? "").sort().at(-1));
  const href = (p: Record<string, string>) => workspaceHref({ collection: id, a, b, ...p }, "/versions");

  const problems = (report?.entries ?? []).map((e) => {
    const sa = attemptsOf(ga, e.id), sb = attemptsOf(gb, e.id);
    const single = sa.length === 1 && sb.length === 1 && sa[0].result && sb[0].result;
    const rows: Row[] | null = single ? compareRows(sa[0].result!, sb[0].result!, e.requirements.map((r) => ({ requirement: r.requirement, change: r.change }))) : null;
    const worst = e.requirements.map((r) => r.change).sort((x, y) => changeOf(x).rank - changeOf(y).rank)[0] ?? "unchanged";
    // Nothing graded on either side is not "the same": there is nothing to compare.
    const change = !e.a.evaluated && !e.b.evaluated ? "not-evaluated" : e.notes.length && worst === "unchanged" ? "not-comparable" : worst;
    const moved = rows ? rows.filter((r) => r.drift).length : 0;
    return { e, sa, sb, rows, change, moved };
  });
  const n = {
    worse: problems.filter((p) => changeOf(p.change).rank <= 1).length,
    better: problems.filter((p) => [2, 3].includes(changeOf(p.change).rank)).length,
    same: problems.filter((p) => p.change === "unchanged").length,
    moved: problems.filter((p) => p.moved).length,
    unread: problems.filter((p) => ["not-evaluated", "not-comparable"].includes(p.change)).length,
  };
  const differs = (p: (typeof problems)[number]) => p.change !== "unchanged" || p.moved > 0;
  const shown = problems.filter((p) => !onlyChanges || differs(p)).sort((x, y) => changeOf(x.change).rank - changeOf(y.change).rank || y.moved - x.moved);

  return <>
    <Link href={workspaceHref({ collection: id })} className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> {collection.name}
    </Link>
    <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Compare two runs</h1>
        <p className="mt-1 text-sm text-muted-foreground">across {collection.entries.length} problem{collection.entries.length === 1 ? "" : "s"} in {collection.name}</p>
      </div>
      {keys.length > 2 ? (
        <form className="flex flex-wrap items-center gap-2 text-xs">
          <input type="hidden" name="collection" value={id} />
          <select name="a" defaultValue={a} aria-label="First run" className={cn(fieldClass, "h-8 text-xs")}>{keys.map((k) => <option key={k} value={k}>{name(k)}</option>)}</select>
          <span className="text-muted-foreground">with</span>
          <select name="b" defaultValue={b} aria-label="Second run" className={cn(fieldClass, "h-8 text-xs")}>{keys.map((k) => <option key={k} value={k}>{name(k)}</option>)}</select>
          <button className="rounded-md border px-2.5 py-1.5 hover:bg-muted">Compare</button>
        </form>
      ) : null}
      <Link href={workspaceHref({ collection: id, a: b, b: a }, "/versions")} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">
        <ArrowLeftRight className="size-3.5" aria-hidden="true" /> Swap sides
      </Link>
    </div>

    {a === b ? <p className="mt-6 text-sm text-muted-foreground">Choose two different runs.</p> : !report ? <div className="mt-6"><Callout>The comparison could not be computed for these runs.</Callout></div> : <>
      <p className="mt-6 text-sm">
        Going from the first run to the second:{" "}
        <span className={cn("font-medium", n.worse && "text-fail")}>{n.worse} problem{n.worse === 1 ? "" : "s"} worse</span>{" · "}
        <span className={cn("font-medium", n.better && "text-pass")}>{n.better} better</span>{" · "}
        <span className="font-medium">{n.same} the same</span>
        {n.moved ? <span className="text-muted-foreground">, of which {n.moved} moved noticeably against a limit</span> : null}
        {n.unread ? <span className="text-muted-foreground"> · {n.unread} not compared (nothing graded on one side or both)</span> : null}
      </p>
      {report.differing_conditions.length ? <p className="mt-1 text-xs text-muted-foreground">The two runs were declared with different <span className="font-mono">{report.differing_conditions.join(", ")}</span>; that describes them and does not prevent the comparison.</p> : null}

      <div className="mt-4"><RowFilter all={href({})} changes={href({ show: "changes" })} onlyChanges={onlyChanges} count={problems.filter(differs).length} label="problems" /></div>

      <div className="mt-3 rounded-lg border">
        <div className={cn(GRID, "sticky top-0 z-20 rounded-t-lg border-b bg-background/95 px-4 py-3 backdrop-blur")}>
          <span className="self-end text-xs text-muted-foreground">Problem</span>
          {[["First", a, ga], ["Second", b, gb]].map(([side, key, group]) => (
            <div key={side as string} className="min-w-0">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{side as string}</span>
              <span className="block truncate text-sm font-semibold">{name(key as string)}</span>
              <p className="truncate text-xs text-muted-foreground">{(group as RunRef[]).length > 1 ? `${(group as RunRef[]).length} attempts · ` : ""}{latest(group as RunRef[])}</p>
            </div>
          ))}
          <span className="self-end text-right text-xs text-muted-foreground">Change</span>
        </div>
        {shown.length ? <ul className="divide-y">
          {shown.map((p) => (
            <li key={p.e.id}>
              <details className="group/problem open:bg-muted/30" open={shown.length === 1}>
                <summary className={cn(GRID, "relative cursor-pointer list-none px-4 py-3 marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden")}>
                  <span className="flex min-w-0 items-start gap-1.5">
                    <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open/problem:rotate-90" aria-hidden="true" />
                    <span className="min-w-0 text-sm font-semibold">{titleOf(p.e.id)}</span>
                  </span>
                  <AttemptMarks attempts={p.sa} collection={id} label={name(a)} />
                  <AttemptMarks attempts={p.sb} collection={id} label={name(b)} />
                  <span className="grid justify-items-end gap-1 text-right">
                    <ChangeChip change={p.change} />
                    {p.moved ? <span className="text-[11px] leading-tight text-muted-foreground">{p.moved} check{p.moved === 1 ? "" : "s"} moved</span> : null}
                  </span>
                </summary>
                <div className="border-t bg-background px-3 py-3">
                  {p.e.notes.length ? <div className="mb-3"><Callout tone="info">Not like for like: {p.e.notes.join("; ")}.</Callout></div> : null}
                  {p.rows ? <CheckRows rows={p.rows} onlyChanges={onlyChanges} />
                    : <AttemptCounts requirements={p.e.requirements} />}
                </div>
              </details>
            </li>
          ))}
        </ul> : <p className="px-4 py-6 text-sm text-muted-foreground">No differences between these runs.</p>}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">With several attempts per run, a change seen in every attempt is marked as such; otherwise it is “in some” or “varies”. No statistical significance is claimed.</p>
    </>}
  </>;
}

/** Several attempts on a side: pass counts per check, with the foundation's change, in the same row layout. */
function AttemptCounts({ requirements }: { requirements: { requirement: string; kind: string; statement?: string; change: string; a: { attempts: number; passed: number }; b: { attempts: number; passed: number } }[] }) {
  const sorted = [...requirements].sort((x, y) => (CHANGE[x.change]?.rank ?? 8) - (CHANGE[y.change]?.rank ?? 8));
  const count = (s: { attempts: number; passed: number }) => s.attempts ? `${s.passed} of ${s.attempts} attempts pass` : "—";
  return (
    <ul className="divide-y rounded-lg border">
      {sorted.map((r) => (
        <li key={r.requirement} className={cn(GRID, "px-4 py-3")}>
          <span className="min-w-0 text-sm font-medium">{r.requirement.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())}
            <span className="block text-xs font-normal text-muted-foreground">{r.statement}</span></span>
          <span className="text-xs tabular-nums">{count(r.a)}</span>
          <span className="text-xs tabular-nums">{count(r.b)}</span>
          <span className="text-right"><ChangeChip change={r.change} /></span>
        </li>
      ))}
    </ul>
  );
}
