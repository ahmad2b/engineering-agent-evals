import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, ChevronRight } from "lucide-react";
import { Callout } from "@/components/evidence";
import { GateMarks, Measure, Readings, VerdictIcon } from "@/components/evaluation-report";
import { checksOf, type Check } from "@/lib/checks";
import { getEvaluation, systemOf } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { compareResults } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { queryValue, resultFromRef, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Compare evaluations" };

/**
 * Two runs of one problem side by side, a column each, one row per check. Whether a verdict changed is decided by the
 * foundation (`./evals compare-results`); this page adds where each value sits against its limit, so a change in margin
 * shows even when both runs pass. Rows open in place for the detail.
 */

const KINDS: { kind: string; title: string }[] = [
  { kind: "gate", title: "Must pass" }, { kind: "process", title: "Process" },
  { kind: "reporting", title: "Reported" }, { kind: "objective", title: "Objectives" },
];
const CHANGE: Record<string, { label: string; className: string; rank: number }> = {
  regression: { label: "Worse", className: "bg-fail-bg text-fail", rank: 0 },
  improvement: { label: "Better", className: "bg-pass-bg text-pass", rank: 1 },
  unchanged: { label: "Same", className: "bg-muted text-muted-foreground", rank: 3 },
};
// The second run's column carries a thin divider, full row height, so the two runs never blur into each other.
const GRID = "grid grid-cols-[minmax(10rem,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_7.5rem] items-start gap-x-5 "
  + "[&>*:nth-child(3)]:-my-3 [&>*:nth-child(3)]:self-stretch [&>*:nth-child(3)]:border-l [&>*:nth-child(3)]:py-3 [&>*:nth-child(3)]:pl-5";

type Run = NonNullable<ReturnType<typeof getEvaluation>>;

function runName(e: Run) {
  const w = systemOf(e.submission);
  return w.kind === "example" ? `Example ${e.submission.example_case}` : w.kind === "agent" ? `${w.name}${w.version ? ` ${w.version}` : ""}` : e.submission.label || "Uploaded work";
}

/** Movement against the limit when the verdict did not change: only shown when it is large enough to matter. */
function drift(a?: Check, b?: Check): { text: string; worse: boolean } | null {
  if (!a || !b) return null;
  if (a.used !== undefined && b.used !== undefined) {
    const d = (b.used - a.used) * 100;
    if (Math.abs(d) < 5) return null;
    return { text: `${d > 0 ? "+" : "−"}${Math.round(Math.abs(d))} pts of allowance`, worse: d > 0 };
  }
  if (a.headroom !== undefined && b.headroom !== undefined && a.unit === b.unit) {
    const span = Math.max(Math.abs(a.headroom), Math.abs(b.headroom));
    if (!span || Math.abs(b.headroom - a.headroom) / span < 0.05) return null;
    return { text: b.headroom < a.headroom ? "closer to the limit" : "further from the limit", worse: b.headroom < a.headroom };
  }
  return null;
}

function Cell({ c }: { c?: Check }) {
  if (!c) return <p className="text-xs text-muted-foreground">Not in this run</p>;
  return (
    <div className="flex min-w-0 gap-2">
      <VerdictIcon v={c.verdict} className="mt-px" />
      <div className="min-w-0 flex-1"><Measure c={c} /></div>
    </div>
  );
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
  const ca = new Map(checksOf(ra).map((c) => [c.id, c]));
  const cb = new Map(checksOf(rb).map((c) => [c.id, c]));
  const ids = comparison?.requirements.map((r) => r.requirement) ?? [...new Set([...ca.keys(), ...cb.keys()])];
  const changeOf = new Map(comparison?.requirements.map((r) => [r.requirement, r.change]) ?? []);
  const rows = ids.map((id) => {
    const a = ca.get(id), b = cb.get(id);
    const change = changeOf.get(id) ?? (a?.verdict === b?.verdict ? "unchanged" : "changed");
    const d = change === "unchanged" ? drift(a, b) : null;
    return { id, a, b, kind: (b ?? a)?.kind ?? "other", name: (b ?? a)?.name ?? id, statement: (b ?? a)?.statement ?? "", change, drift: d };
  });
  const count = (c: string) => rows.filter((r) => r.change === c).length;
  const moved = rows.filter((r) => r.drift).length;
  const differs = (r: (typeof rows)[number]) => r.change !== "unchanged" || !!r.drift;
  const title = presentation(ea.submission.problem, {}).title;
  const href = (p: Record<string, string>) => `/evaluate/compare?${new URLSearchParams({ a: ea.id, b: eb.id, ...(from ? { from } : {}), ...p })}`;

  const Head = ({ e, r, side }: { e: Run; r: NonNullable<typeof ra>; side: string }) => {
    const w = systemOf(e.submission);
    return (
      <div className="min-w-0">
        <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{side}</span>
        <Link href={`/evaluate/${e.id}`} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">{runName(e)}</Link>
        <p className="truncate text-xs text-muted-foreground">{w.model ? `${w.model} · ` : ""}{fmtDate(e.submission.created_utc)}</p>
        <div className="mt-1.5 flex items-center gap-2"><GateMarks checks={checksOf(r)} />
          <span className="truncate text-xs text-muted-foreground">{(() => { const g = checksOf(r).filter((c) => c.kind === "gate"); const p = g.filter((c) => c.verdict === "pass").length; return `${p} of ${g.length} must-pass`; })()}</span></div>
      </div>
    );
  };

  return <>
    <Link href={`/evaluate/${back}`} className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Back to {runName(back === ea.id ? ea : eb)}
    </Link>
    <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Compare two runs</h1>
        <p className="mt-1 text-sm text-muted-foreground">on {title}</p>
      </div>
      <Link href={`/evaluate/compare?${new URLSearchParams({ a: eb.id, b: ea.id, ...(from ? { from } : {}) })}`} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">
        <ArrowLeftRight className="size-3.5" aria-hidden="true" /> Swap sides
      </Link>
    </div>

    <p className="mt-6 text-sm">
      Going from the first run to the second:{" "}
      <span className={cn("font-medium", count("regression") && "text-fail")}>{count("regression")} worse</span>{" · "}
      <span className={cn("font-medium", count("improvement") && "text-pass")}>{count("improvement")} better</span>{" · "}
      <span className="font-medium">{count("unchanged")} the same</span>
      {moved ? <span className="text-muted-foreground">, of which {moved} moved noticeably against the limit</span> : null}
    </p>
    {comparison?.notes.length ? <div className="mt-3"><Callout tone="info">{comparison.notes.map((n) => <p key={n}>{n}</p>)}</Callout></div> : null}
    {!comparison ? <div className="mt-3"><Callout tone="info">The foundation could not compare these records, so verdicts are only placed side by side.</Callout></div> : null}

    <div className="mt-4 flex items-center gap-1 text-xs" role="group" aria-label="Rows shown">
      <Link href={href({})} className={cn("rounded-md px-2.5 py-1", !onlyChanges ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>All checks</Link>
      <Link href={href({ show: "changes" })} className={cn("rounded-md px-2.5 py-1", onlyChanges ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>Only differences ({rows.filter(differs).length})</Link>
    </div>

    <div className="mt-3 rounded-lg border">
      <div className={cn(GRID, "sticky top-0 z-10 rounded-t-lg border-b bg-background/95 px-4 py-3 backdrop-blur")}>
        <span className="self-end text-xs text-muted-foreground">Check</span>
        <Head e={ea} r={ra} side="First" />
        <Head e={eb} r={rb} side="Second" />
        <span className="self-end text-right text-xs text-muted-foreground">Change</span>
      </div>
      {KINDS.concat([{ kind: "other", title: "Other" }]).map((k) => {
        const group = rows.filter((r) => (k.kind === "other" ? !KINDS.some((x) => x.kind === r.kind) : r.kind === k.kind))
          .filter((r) => !onlyChanges || differs(r))
          .sort((x, y) => (CHANGE[x.change]?.rank ?? 2) - (CHANGE[y.change]?.rank ?? 2) || (y.drift ? 1 : 0) - (x.drift ? 1 : 0));
        if (!group.length) return null;
        return (
          <section key={k.kind} aria-label={k.title}>
            <h2 className="border-b bg-muted/30 px-4 py-1.5 text-xs font-semibold">{k.title}</h2>
            <ul className="divide-y">
              {group.map((r) => {
                const c = CHANGE[r.change] ?? { label: r.change, className: "text-muted-foreground", rank: 2 };
                return (
                  <li key={r.id}>
                    <details className="group open:bg-muted/50 open:shadow-[inset_3px_0_0_var(--color-foreground)]">
                      <summary className={cn(GRID, "relative cursor-pointer list-none px-4 py-3 marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden")}>
                        <span className="flex min-w-0 items-start gap-1.5">
                          <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
                          <span className="min-w-0 text-sm font-medium">{r.name}</span>
                        </span>
                        <Cell c={r.a} />
                        <Cell c={r.b} />
                        <span className="grid justify-items-end gap-1 text-right">
                          <span className={cn("rounded-sm px-1.5 py-0.5 text-xs font-medium", c.className)}>{c.label}</span>
                          {r.drift ? <span className={cn("text-[11px] leading-tight", r.drift.worse ? "text-unmeasured" : "text-pass")}>{r.drift.text}</span> : null}
                        </span>
                      </summary>
                      <div className={cn(GRID, "border-t border-dashed border-foreground/15 px-4 py-3")}>
                        <div className="pl-5 text-xs text-pretty text-muted-foreground">{r.statement}<p className="mt-1 font-mono text-[11px]">{r.id}</p></div>
                        <div className="grid gap-2 text-xs">{r.a?.basis ? <p className="text-muted-foreground">{r.a.basis}</p> : null}{r.a ? <Readings measurements={r.a.measurements} references={r.a.references} /> : null}</div>
                        <div className="grid gap-2 text-xs">{r.b?.basis ? <p className="text-muted-foreground">{r.b.basis}</p> : null}{r.b ? <Readings measurements={r.b.measurements} references={r.b.references} /> : null}</div>
                        <span />
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  </>;
}
