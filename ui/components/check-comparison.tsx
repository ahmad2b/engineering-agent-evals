import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GateMarks, Measure, Readings, VerdictIcon } from "@/components/evaluation-report";
import { checksOf, type Check } from "@/lib/checks";
import type { GraderRecord } from "@/lib/repo";
import { cn } from "@/lib/utils";

/**
 * Two results of one problem side by side: a column each, one row per check. Used for two evaluations and for one
 * problem inside a collection comparison, so both read the same. Whether a verdict changed comes from the foundation;
 * the drift against the limit is computed here from the two records.
 */

export const KINDS: { kind: string; title: string }[] = [
  { kind: "gate", title: "Must pass" }, { kind: "process", title: "Process" },
  { kind: "reporting", title: "Reported" }, { kind: "objective", title: "Objectives" },
];

export const CHANGE: Record<string, { label: string; className: string; rank: number }> = {
  regression: { label: "Worse", className: "bg-fail-bg text-fail", rank: 0 },
  "consistent-regression": { label: "Worse", className: "bg-fail-bg text-fail", rank: 0 },
  "partial-regression": { label: "Worse in some", className: "bg-fail-bg text-fail", rank: 1 },
  improvement: { label: "Better", className: "bg-pass-bg text-pass", rank: 2 },
  "consistent-improvement": { label: "Better", className: "bg-pass-bg text-pass", rank: 2 },
  "partial-improvement": { label: "Better in some", className: "bg-pass-bg text-pass", rank: 3 },
  variable: { label: "Varies", className: "bg-unmeasured-bg text-unmeasured", rank: 4 },
  "not-comparable": { label: "Not comparable", className: "bg-muted text-muted-foreground", rank: 5 },
  "not-evaluated": { label: "Not evaluated", className: "bg-muted text-muted-foreground", rank: 6 },
  values: { label: "Values", className: "bg-muted text-muted-foreground", rank: 7 },
  unchanged: { label: "Same", className: "bg-muted text-muted-foreground", rank: 9 },
};
export const changeOf = (c: string) => CHANGE[c] ?? { label: c.replace(/-/g, " "), className: "bg-muted text-muted-foreground", rank: 8 };

export function ChangeChip({ change }: { change: string }) {
  const c = changeOf(change);
  return <span className={cn("rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", c.className)}>{c.label}</span>;
}

// The second column carries a thin divider, full row height, so the two sides never blur into each other.
export const GRID = "grid grid-cols-[minmax(10rem,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_7.5rem] items-start gap-x-5 "
  + "[&>*:nth-child(3)]:-my-3 [&>*:nth-child(3)]:self-stretch [&>*:nth-child(3)]:border-l [&>*:nth-child(3)]:py-3 [&>*:nth-child(3)]:pl-5";

/** Movement against the limit when the verdict did not change; only when large enough to matter. */
export function drift(a?: Check, b?: Check): { text: string; worse: boolean } | null {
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

export type Row = { id: string; a?: Check; b?: Check; kind: string; name: string; statement: string; change: string; drift: ReturnType<typeof drift> };

/** Rows in the foundation's order and words; a requirement it did not report is placed side by side as is. */
export function compareRows(ra: GraderRecord, rb: GraderRecord, changes: { requirement: string; change: string }[] | null): Row[] {
  const ca = new Map(checksOf(ra).map((c) => [c.id, c]));
  const cb = new Map(checksOf(rb).map((c) => [c.id, c]));
  const known = new Map((changes ?? []).map((r) => [r.requirement, r.change]));
  const ids = [...new Set([...(changes ?? []).map((r) => r.requirement), ...ca.keys(), ...cb.keys()])];
  return ids.map((id) => {
    const a = ca.get(id), b = cb.get(id);
    const change = known.get(id) ?? (a?.verdict === b?.verdict ? "unchanged" : "changed");
    return { id, a, b, kind: (b ?? a)?.kind ?? "other", name: (b ?? a)?.name ?? id, statement: (b ?? a)?.statement ?? "", change,
      drift: change === "unchanged" ? drift(a, b) : null };
  });
}

export const differs = (r: Row) => r.change !== "unchanged" || !!r.drift;

export function rowCounts(rows: Row[]) {
  const n = (f: (r: Row) => boolean) => rows.filter(f).length;
  return { worse: n((r) => changeOf(r.change).rank <= 1), better: n((r) => [2, 3].includes(changeOf(r.change).rank)),
    same: n((r) => r.change === "unchanged"), moved: n((r) => !!r.drift) };
}

/** The pass marks and must-pass count for one side's header. */
export function SideSummary({ result }: { result: GraderRecord }) {
  const checks = checksOf(result);
  const gates = checks.filter((c) => c.kind === "gate");
  return (
    <div className="mt-1.5 flex items-center gap-2"><GateMarks checks={checks} />
      <span className="truncate text-xs text-muted-foreground">{gates.filter((c) => c.verdict === "pass").length} of {gates.length} must-pass</span></div>
  );
}

export function SideHead({ side, name, href, sub, result }: { side: string; name: string; href?: string; sub: string; result?: GraderRecord }) {
  return (
    <div className="min-w-0">
      <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{side}</span>
      {href ? <Link href={href} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">{name}</Link>
        : <span className="block truncate text-sm font-semibold">{name}</span>}
      <p className="truncate text-xs text-muted-foreground">{sub}</p>
      {result ? <SideSummary result={result} /> : null}
    </div>
  );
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

/** Grouped, expandable rows. Pass `head` for a sticky column header; omit it when nested inside another table. */
export function CheckRows({ rows, onlyChanges, head, nested }: { rows: Row[]; onlyChanges?: boolean; head?: React.ReactNode; nested?: boolean }) {
  return (
    <div className={nested ? "" : "rounded-lg border"}>
      {head ? <div className={cn(GRID, "sticky top-0 z-10 rounded-t-lg border-b bg-background/95 px-4 py-3 backdrop-blur")}>{head}</div> : null}
      {KINDS.concat([{ kind: "other", title: "Other" }]).map((k) => {
        const group = rows.filter((r) => (k.kind === "other" ? !KINDS.some((x) => x.kind === r.kind) : r.kind === k.kind))
          .filter((r) => !onlyChanges || differs(r))
          .sort((x, y) => changeOf(x.change).rank - changeOf(y.change).rank || (y.drift ? 1 : 0) - (x.drift ? 1 : 0));
        if (!group.length) return null;
        return (
          <section key={k.kind} aria-label={k.title}>
            <h3 className="border-b bg-muted/30 px-4 py-1.5 text-xs font-semibold">{k.title}</h3>
            <ul className="divide-y border-b last:border-b-0">
              {group.map((r) => (
                <li key={r.id}>
                  <details className="group/row open:bg-muted/50 open:shadow-[inset_3px_0_0_var(--color-foreground)]">
                    <summary className={cn(GRID, "relative cursor-pointer list-none px-4 py-3 marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden")}>
                      <span className="flex min-w-0 items-start gap-1.5">
                        <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-open/row:rotate-90" aria-hidden="true" />
                        <span className="min-w-0 text-sm font-medium">{r.name}</span>
                      </span>
                      <Cell c={r.a} />
                      <Cell c={r.b} />
                      <span className="grid justify-items-end gap-1 text-right">
                        <ChangeChip change={r.change} />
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
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** "Only differences" or all: a two-way switch carried in the URL. */
export function RowFilter({ all, changes, onlyChanges, count, label = "checks" }: { all: string; changes: string; onlyChanges: boolean; count: number; label?: string }) {
  return (
    <div className="flex items-center gap-1 text-xs" role="group" aria-label="Rows shown">
      <Link href={all} className={cn("rounded-md px-2.5 py-1", !onlyChanges ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>All {label}</Link>
      <Link href={changes} className={cn("rounded-md px-2.5 py-1", onlyChanges ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>Only differences ({count})</Link>
    </div>
  );
}
