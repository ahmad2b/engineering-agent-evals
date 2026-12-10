import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowLeftRight } from "lucide-react";
import { CheckRows, RowFilter, SideHead, compareRows, differs, rowCounts } from "@/components/check-comparison";
import { Callout } from "@/components/evidence";
import { getEvaluation, systemOf } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { compareResults } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { queryValue, resultFromRef, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare evaluations" };

/**
 * Two runs of one problem side by side, a column each, one row per check. Whether a verdict changed is decided by the
 * foundation (`./evals compare-results`); the shared rows add where each value sits against its limit, so a change in
 * margin shows even when both runs pass.
 */

type Run = NonNullable<ReturnType<typeof getEvaluation>>;

function runName(e: Run) {
  const w = systemOf(e.submission);
  return w.kind === "example" ? `Example ${e.submission.example_case}` : w.kind === "agent" ? `${w.name}${w.version ? ` ${w.version}` : ""}` : e.submission.label || "Uploaded work";
}

export default async function CompareEvaluations({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const ea = getEvaluation(queryValue(query.a) ?? "");
  const eb = getEvaluation(queryValue(query.b) ?? "");
  if (!ea || !eb || !ea.resultRef || !eb.resultRef) notFound();
  const from = queryValue(query.from);
  const back = from === ea.id || from === eb.id ? from : eb.id;
  const onlyChanges = queryValue(query.show) === "changes";
  const ra = resultFromRef(ea.resultRef);
  const rb = resultFromRef(eb.resultRef);
  if (!ra || !rb) notFound();
  const comparison = await compareResults(ea.resultRef, eb.resultRef);
  const rows = compareRows(ra, rb, comparison?.requirements ?? null);
  const n = rowCounts(rows);
  const href = (p: Record<string, string>) => `/evaluate/compare?${new URLSearchParams({ a: ea.id, b: eb.id, ...(from ? { from } : {}), ...p })}`;
  const sub = (e: Run) => { const w = systemOf(e.submission); return `${w.model ? `${w.model} · ` : ""}${fmtDate(e.submission.created_utc)}`; };

  return <>
    <Link href={`/evaluate/${back}`} className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Back to {runName(back === ea.id ? ea : eb)}
    </Link>
    <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Compare two runs</h1>
        <p className="mt-1 text-sm text-muted-foreground">on {presentation(ea.submission.problem, {}).title}</p>
      </div>
      <Link href={`/evaluate/compare?${new URLSearchParams({ a: eb.id, b: ea.id, ...(from ? { from } : {}) })}`} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">
        <ArrowLeftRight className="size-3.5" aria-hidden="true" /> Swap sides
      </Link>
    </div>

    <p className="mt-6 text-sm">
      Going from the first run to the second:{" "}
      <span className={cn("font-medium", n.worse && "text-fail")}>{n.worse} worse</span>{" · "}
      <span className={cn("font-medium", n.better && "text-pass")}>{n.better} better</span>{" · "}
      <span className="font-medium">{n.same} the same</span>
      {n.moved ? <span className="text-muted-foreground">, of which {n.moved} moved noticeably against the limit</span> : null}
    </p>
    {comparison?.notes.length ? <div className="mt-3"><Callout tone="info">{comparison.notes.map((x) => <p key={x}>{x}</p>)}</Callout></div> : null}
    {!comparison ? <div className="mt-3"><Callout tone="info">The foundation could not compare these records, so verdicts are only placed side by side.</Callout></div> : null}

    <div className="mt-4"><RowFilter all={href({})} changes={href({ show: "changes" })} onlyChanges={onlyChanges} count={rows.filter(differs).length} /></div>
    <div className="mt-3">
      <CheckRows rows={rows} onlyChanges={onlyChanges} head={<>
        <span className="self-end text-xs text-muted-foreground">Check</span>
        <SideHead side="First" name={runName(ea)} href={`/evaluate/${ea.id}`} sub={sub(ea)} result={ra} />
        <SideHead side="Second" name={runName(eb)} href={`/evaluate/${eb.id}`} sub={sub(eb)} result={rb} />
        <span className="self-end text-right text-xs text-muted-foreground">Change</span>
      </>} />
    </div>
  </>;
}
