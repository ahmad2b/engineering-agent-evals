import { ChevronRight, CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { EvidenceTable } from "@/components/workspace-evidence";
import { ORDER, humanize, shownUnit, usedText, valueText, type Check } from "@/lib/checks";
import type { Measurement, Reference } from "@/lib/repo";
import { cn } from "@/lib/utils";

/**
 * How an evaluation reads, for any problem: one row per requirement, failures first, each with the value that decided
 * it and a bar for how much of its allowance that value used. Detail opens in place; nothing is shown twice.
 */

const GROUPS: { kind: string; title: string; note: string }[] = [
  { kind: "gate", title: "Must pass", note: "Each one decides the overall result." },
  { kind: "process", title: "Process", note: "How the work was done, from the evidence sent with it." },
  { kind: "reporting", title: "Reported", note: "Checked and shown, but they do not decide the result." },
  { kind: "objective", title: "Objectives", note: "Measured and compared, never passed or failed." },
];

export function VerdictIcon({ v, className }: { v: string; className?: string }) {
  const c = cn("size-4 shrink-0", className);
  if (v === "pass") return <CircleCheck className={cn(c, "text-pass")} aria-label="pass" />;
  if (v === "fail") return <CircleX className={cn(c, "text-fail")} aria-label="fail" />;
  return <CircleDashed className={cn(c, "text-unmeasured")} aria-label={v} />;
}

/** 0 to 150% of the allowance, with the limit marked at 100%. */
function AllowanceBar({ used, verdict }: { used: number; verdict: string }) {
  const MAX = 1.5;
  const width = Math.min(used, MAX) / MAX;
  const tone = verdict === "fail" || used > 1 ? "bg-fail" : used >= 0.8 ? "bg-unmeasured" : "bg-pass";
  return (
    <div className="relative h-1.5 w-full rounded-full bg-muted" aria-hidden="true">
      <div className={cn("absolute inset-y-0 left-0 rounded-full", tone)} style={{ width: `max(${width * 100}%, 2px)` }} />
      <div className="absolute -inset-y-1 w-px bg-foreground/50" style={{ left: `${100 / MAX}%` }} />
    </div>
  );
}

/** A range drawn as a band with the value marked in it; values outside land past the ends. */
function RangeBar({ value, low, high, verdict }: { value: number; low: number; high: number; verdict: string }) {
  const span = high - low || 1;
  const pad = 0.15;
  const at = (x: number) => (pad + ((x - low) / span) * (1 - 2 * pad)) * 100;
  const pos = Math.max(0, Math.min(100, at(value)));
  const outside = value < low || value > high;
  return (
    <div className="relative h-1.5 w-full rounded-full bg-muted" aria-hidden="true">
      <div className="absolute inset-y-0 rounded-full bg-pass/25" style={{ left: `${at(low)}%`, right: `${100 - at(high)}%` }} />
      <div className={cn("absolute -top-1 size-3.5 -translate-x-1/2 rounded-full border-2 border-background", verdict === "fail" || outside ? "bg-fail" : "bg-pass")} style={{ left: `${pos}%` }} />
    </div>
  );
}

export function Measure({ c }: { c: Check }) {
  if (c.range && c.value) {
    return (
      <div className="grid gap-1.5">
        <span className={cn("text-xs font-medium tabular-nums", (c.headroom ?? 0) < 0 && "text-fail")}>
          {(c.headroom ?? 0) < 0 ? `${valueText(-(c.headroom ?? 0), c.unit)} outside the range` : "Inside the range"}
        </span>
        <RangeBar value={c.value.value} low={c.range.low} high={c.range.high} verdict={c.verdict} />
        <p className="truncate font-mono text-[11.5px] text-muted-foreground tabular-nums">{valueText(c.value.value, c.value.unit)} · range {c.limitText}</p>
      </div>
    );
  }
  if (c.kind === "objective" && c.value) {
    return <p className="font-mono text-sm tabular-nums">{valueText(c.value.value, c.value.unit)}</p>;
  }
  if (c.used !== undefined) {
    const near = c.used >= 0.8 && c.used <= 1;
    return (
      <div className="grid gap-1.5">
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className={cn("font-medium tabular-nums", c.used > 1 ? "text-fail" : "text-foreground")}>
            {usedText(c.used)} of allowance{near ? " · close to the limit" : c.used > 1 ? " · beyond the limit" : ""}
          </span>
        </div>
        <AllowanceBar used={c.used} verdict={c.verdict} />
        <p className="truncate font-mono text-[11.5px] text-muted-foreground tabular-nums">
          {c.value ? valueText(c.value.value, c.value.unit) : null} · limit {c.limitText}
        </p>
      </div>
    );
  }
  if (c.note) {
    return (
      <div className="grid gap-0.5 text-xs">
        {c.value ? <span className="font-mono tabular-nums">{valueText(c.value.value, c.value.unit)}</span> : null}
        <span className="text-unmeasured">{c.note}</span>
      </div>
    );
  }
  if (c.value && c.limitText) {
    return (
      <div className="grid gap-0.5 text-xs">
        <span className="font-mono tabular-nums">{valueText(c.value.value, c.value.unit)} · limit {c.limitText}</span>
        {c.headroom !== undefined ? <span className={cn("tabular-nums", c.headroom < 0 ? "text-fail" : "text-muted-foreground")}>
          {c.headroom < 0 ? `${valueText(-c.headroom, c.unit)} beyond the limit` : `${valueText(c.headroom, c.unit)} inside the limit`}</span> : null}
      </div>
    );
  }
  if (c.blockedBy?.length) return <p className="text-xs text-muted-foreground">Not checked: needs {c.blockedBy.map(humanize).join(", ")} to pass first</p>;
  if (c.verdict === "fail") return <p className="line-clamp-3 text-xs break-words text-fail">{c.evidence ?? c.basis ?? "Failed"}</p>;
  if (c.verdict !== "pass") return <p className="text-xs text-unmeasured">{c.basis ?? "Could not be measured"}</p>;
  return <p className="text-xs text-muted-foreground">Checked without a numeric limit</p>;
}

/** Each reading as a small stack: name, then value, then where it came from. Reads the same in a wide row or a narrow column. */
export function Readings({ measurements, references }: { measurements: Measurement[]; references: Reference[] }) {
  if (!measurements.length && !references.length) return null;
  const items = [
    ...measurements.map((m) => ({ key: `m-${m.id}`, name: humanize(m.id),
      value: m.status === "unmeasured" || typeof m.value !== "number" ? (m.reason ?? "not measured") : valueText(m.value, shownUnit(m.unit)),
      from: m.instrument ? `Measured by ${m.instrument}` : "" })),
    ...references.map((r) => ({ key: `r-${r.id}`, name: humanize(r.id), value: valueText(r.value, shownUnit(r.unit)),
      from: `Reference${r.source ? `: ${r.source}` : ""}` })),
  ];
  return (
    <dl className="grid gap-3 text-xs [grid-template-columns:repeat(auto-fill,minmax(12rem,1fr))]">
      {items.map((x) => (
        <div key={x.key} className="min-w-0">
          <dt className="text-muted-foreground">{x.name}</dt>
          <dd className="font-mono text-[13px] font-medium tabular-nums break-words">{x.value}</dd>
          {x.from ? <dd className="text-pretty text-muted-foreground">{x.from}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

function CheckRow({ c }: { c: Check }) {
  const hasDetail = c.measurements.length || c.references.length || c.evidence || (c.basis && c.basis !== c.note);
  const row = (
    <div className="grid items-start gap-x-6 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(14rem,20rem)]">
      <div className="flex min-w-0 gap-3">
        <VerdictIcon v={c.verdict} className="mt-0.5" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{c.name}{c.conflict ? <span className="ml-2 text-xs font-normal text-unmeasured">instruments disagree</span> : null}
            {c.verdict !== "pass" ? <span className={cn("ml-2 text-xs font-normal", c.verdict === "fail" ? "text-fail" : "text-unmeasured")}>{c.verdict === "fail" ? "failed" : "not measured"}</span> : null}</p>
          <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{c.statement}</p>
        </div>
      </div>
      <div className="min-w-0 pl-7 md:pl-0"><Measure c={c} /></div>
    </div>
  );
  if (!hasDetail) return <li id={`requirement-${c.id}`}>{row}</li>;
  return (
    <li id={`requirement-${c.id}`}>
      <details className="group open:bg-muted/50 open:shadow-[inset_3px_0_0_var(--color-foreground)]">
        <summary className="relative cursor-pointer list-none marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
          {row}
          <ChevronRight className="absolute top-3.5 right-2 size-3.5 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <div className="grid gap-3 border-t border-dashed border-foreground/15 px-4 py-3 pl-11">
          {c.basis ? <p className="text-xs"><span className="text-muted-foreground">How it was judged:</span> {c.basis}</p> : null}
          {c.evidence ? <p className="text-xs break-words whitespace-pre-wrap"><span className="text-muted-foreground">Evidence:</span> {c.evidence}</p> : null}
          <Readings measurements={c.measurements} references={c.references} />
          <p className="font-mono text-[11px] text-muted-foreground">{c.id}</p>
        </div>
      </details>
    </li>
  );
}

export function CheckGroups({ checks }: { checks: Check[] }) {
  return (
    <div className="grid gap-8">
      {GROUPS.map((g) => {
        const rows = checks.filter((c) => c.kind === g.kind).sort((a, b) => (ORDER[a.verdict] ?? 1) - (ORDER[b.verdict] ?? 1));
        if (!rows.length) return null;
        const passed = rows.filter((c) => c.verdict === "pass").length;
        return (
          <section key={g.kind} aria-label={g.title}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">{g.title} <span className="font-normal text-muted-foreground">· {g.kind === "objective" ? rows.length : `${passed} of ${rows.length} pass`}</span></h3>
              <span className="text-xs text-muted-foreground">{g.note}</span>
            </div>
            <ul className="divide-y rounded-lg border">{rows.map((c) => <CheckRow key={c.id} c={c} />)}</ul>
          </section>
        );
      })}
      {checks.some((c) => !GROUPS.some((g) => g.kind === c.kind)) ? (
        <section aria-label="Other">
          <h3 className="mb-2 text-sm font-semibold">Other</h3>
          <ul className="divide-y rounded-lg border">{checks.filter((c) => !GROUPS.some((g) => g.kind === c.kind)).map((c) => <CheckRow key={c.id} c={c} />)}</ul>
        </section>
      ) : null}
    </div>
  );
}

/** Readings no verdict cites, grouped by what they measure. */
export function OtherReadings({ measurements, references }: { measurements: Measurement[]; references: Reference[] }) {
  if (!measurements.length && !references.length) return null;
  const rows = [
    ...measurements.map((m) => ({ id: m.id, group: m.quantity ?? "", value: typeof m.value === "number" ? valueText(m.value, shownUnit(m.unit)) : (m.reason ?? "not measured"), from: m.instrument ?? "", kind: "measured" })),
    ...references.map((r) => ({ id: r.id, group: r.quantity ?? "", value: valueText(r.value, shownUnit(r.unit)), from: r.source ?? r.kind ?? "", kind: "reference" })),
  ].sort((a, b) => a.group.localeCompare(b.group) || a.kind.localeCompare(b.kind));
  return (
    <details className="group rounded-lg border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
        <span className="font-medium">Other readings</span>
        <span className="text-muted-foreground">· {rows.length} values the grader recorded that no check cites directly</span>
      </summary>
      <div className="border-t">
        <EvidenceTable headers={["Reading", "Value", "Measured or referenced by"]}>
          {rows.map((r) => (
            <tr key={`${r.kind}-${r.id}`}>
              <td className="text-xs">{humanize(r.id)}{r.kind === "reference" ? <span className="ml-1.5 text-muted-foreground">reference</span> : null}</td>
              <td className="font-mono text-xs tabular-nums whitespace-nowrap">{r.value}</td>
              <td className="text-xs text-muted-foreground">{r.from || "—"}</td>
            </tr>
          ))}
        </EvidenceTable>
      </div>
    </details>
  );
}

/** A run's must-pass checks as a row of marks, in declared order: the shape of a result at a glance. */
export function GateMarks({ checks }: { checks: Check[] }) {
  const gates = checks.filter((c) => c.kind === "gate");
  return (
    <span className="inline-flex gap-0.5" aria-label={`${gates.filter((c) => c.verdict === "pass").length} of ${gates.length} must-pass checks pass`}>
      {gates.map((c) => <span key={c.id} title={`${c.name}: ${c.verdict}`} className={cn("h-3 w-1.5 rounded-[1px]",
        c.verdict === "pass" ? "bg-pass" : c.verdict === "fail" ? "bg-fail" : "bg-unmeasured/60")} />)}
    </span>
  );
}

