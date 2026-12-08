// Two results side by side, aligned per requirement. Every change label comes from the foundation's comparison
// (collection.compare_entry via ./evals compare-results); this component only lays it out.
import Link from "next/link";
import { Callout, Kind, Verdict } from "@/components/evidence";
import { OriginTag } from "@/components/labels";
import { contractQuantities, type Quantity } from "@/lib/engineering";
import { isContract, type GraderRecord, type VerdictRecord } from "@/lib/repo";
import { gateCounts, type ResultComparison, type ResultItem } from "@/lib/results";
import { contractLimitText, fmt, fmtDate } from "@/lib/summary";
import { cn } from "@/lib/utils";

const CHANGE: Record<string, { label: string; className: string; help: string }> = {
  regression: { label: "regression", className: "bg-fail-bg text-fail", help: "Passed in A, does not pass in B" },
  improvement: { label: "improvement", className: "bg-pass-bg text-pass", help: "Did not pass in A, passes in B" },
  unchanged: { label: "unchanged", className: "text-muted-foreground", help: "Same verdict in both" },
  changed: { label: "changed", className: "border text-foreground", help: "A different verdict, neither of them a pass" },
  "not-comparable": { label: "not comparable", className: "hatch border border-dashed border-unmeasured text-unmeasured", help: "Not like for like: see the reasons above" },
  "consistent-improvement": { label: "improved in every attempt", className: "bg-pass-bg text-pass", help: "A never passed; B passed in every attempt" },
  "consistent-regression": { label: "regressed in every attempt", className: "bg-fail-bg text-fail", help: "A passed in every attempt; B never passed" },
  "partial-improvement": { label: "partly improved", className: "border border-pass/50 text-pass", help: "B passed more often than A, but not in every attempt" },
  "partial-regression": { label: "partly regressed", className: "border border-fail/50 text-fail", help: "B passed in fewer attempts than A, but still passed in some" },
  variable: { label: "variable", className: "border border-dashed text-foreground", help: "Equal pass counts with mixed outcomes: the attempts disagree" },
  values: { label: "measured", className: "bg-measured-bg text-measured", help: "An objective: compare the values; no verdict is claimed" },
  "not-evaluated": { label: "not evaluated", className: "text-muted-foreground", help: "One side has no evaluated attempt" },
};

export function ChangeLabel({ change }: { change: string }) {
  const c = CHANGE[change] ?? { label: change, className: "border", help: "" };
  return <span title={c.help} className={cn("inline-flex h-5 items-center rounded-sm px-1.5 text-xs font-medium whitespace-nowrap", c.className)}>{c.label}</span>;
}

function cited(g: GraderRecord, v?: VerdictRecord) {
  if (!v) return [];
  const ids = Array.isArray(v.measurements) ? v.measurements : [];
  const rows = ids.flatMap((id) => {
    const m = g.measurements.find((x) => x.id === id);
    return m && m.value !== null && m.value !== undefined ? [{ value: `${fmt(m.value)}${m.unit ? ` ${m.unit}` : ""}`, instrument: m.instrument }] : [];
  });
  if (!rows.length && typeof v.value === "number") rows.push({ value: `${fmt(v.value)}${v.unit ? ` ${v.unit}` : ""}`, instrument: undefined });
  return rows;
}

function Side({ g, requirement }: { g: GraderRecord; requirement: string }) {
  const v = g.verdicts.find((x) => x.requirement === requirement);
  const m = cited(g, v);
  return (
    <div className="grid justify-items-start gap-1">
      <Verdict v={v?.verdict ?? null} />
      {m.map((x, i) => <div key={i} className="font-mono text-xs tabular-nums">{x.value}{x.instrument ? <span className="font-sans text-muted-foreground"> · {x.instrument}</span> : null}</div>)}
    </div>
  );
}

const PHYSICAL = new Set(["<=", ">=", "<", ">", "between"]);

/** The must-pass requirements with physical limits: the engineering quantities a reviewer reads first. */
function KeyMeasurements({ a, b }: { a: ResultItem; b: ResultItem }) {
  if (!isContract(a.record) || !isContract(b.record)) return null;
  const pick = (g: GraderRecord) => new Map(contractQuantities(g).filter((q) => {
    const r = g.requirements.find((x) => x.id === q.id.split("|")[0]);
    return r?.kind === "gate" && PHYSICAL.has(r.limit?.op ?? "");
  }).map((q) => [q.id, q]));
  const qa = pick(a.record);
  const qb = pick(b.record);
  const ids = [...new Set([...qa.keys(), ...qb.keys()])];
  if (!ids.length) return null;
  const limitOf = (id: string) => contractLimitText([...a.record.requirements, ...b.record.requirements].find((r) => r.id === id.split("|")[0])?.limit);
  const cell = (q?: Quantity) => {
    const r = q?.readings.find((x) => x.requirement) ?? q?.readings[0];
    if (!q || !r) return <span className="text-muted-foreground">not required</span>;
    return <div>
      <div className="font-mono text-base tabular-nums">{r.value !== undefined ? `${fmt(r.value)} ${q.unit}` : "unmeasured"}</div>
      <div className="mt-0.5 flex items-center gap-2"><Verdict v={r.verdict ?? null} /><span className="truncate text-xs text-muted-foreground">{r.instrument}</span></div>
    </div>;
  };
  const ca = gateCounts(a.record);
  const cb = gateCounts(b.record);
  return (
    <section aria-labelledby="key" className="rounded-md border">
      <h3 id="key" className="border-b px-4 py-2.5 text-sm font-semibold">Key measurements</h3>
      <div className="divide-y">
        {ids.map((id) => {
          const q = qa.get(id) ?? qb.get(id)!;
          return (
            <div key={id} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 px-4 py-3">
              <div className="min-w-0"><div className="text-sm font-medium">{q.label}</div><div className="font-mono text-xs text-muted-foreground">{limitOf(id) ?? ""}</div></div>
              {cell(qa.get(id))}{cell(qb.get(id))}
            </div>
          );
        })}
        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 px-4 py-3 text-sm">
          <div><div className="font-medium">Must-pass checks</div><div className="text-xs text-muted-foreground">{Math.max(ca.total, cb.total)} gates</div></div>
          {[ca, cb].map((c, i) => <div key={i}>{c.pass} of {c.total} pass{c.fail ? <span className="text-fail"> · {c.fail} fail</span> : null}{c.unmeasured ? <span className="text-unmeasured"> · {c.unmeasured} unmeasured</span> : null}</div>)}
        </div>
      </div>
    </section>
  );
}

export function ResultLabel({ item, letter }: { item: ResultItem; letter: string }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{letter}</span><OriginTag origin={item.origin} /></div>
      <div className="mt-1 truncate text-sm font-medium">{item.system}{item.version ? <span className="font-mono text-xs text-muted-foreground"> {item.version}</span> : null}</div>
      <div className="text-xs text-muted-foreground">{item.source} · {fmtDate(item.date)}</div>
      <Link href={item.href} className="text-xs underline underline-offset-4">Open full record</Link>
    </div>
  );
}

export function ResultComparisonView({ a, b, comparison }: { a: ResultItem; b: ResultItem; comparison: ResultComparison | null }) {
  if (!comparison) return <Callout>The comparison could not be computed for these two records.</Callout>;
  const statements = new Map([...b.record.requirements, ...a.record.requirements].map((r) => [r.id, r]));
  const order: Record<string, number> = { gate: 0, reporting: 1, process: 2, objective: 3 };
  // Changes first (regressions before improvements), then by requirement kind, so nothing that moved is buried.
  const rank: Record<string, number> = { regression: 0, improvement: 1, changed: 2, "not-comparable": 3, unchanged: 4 };
  const rows = [...comparison.requirements].sort((x, y) => (rank[x.change] ?? 5) - (rank[y.change] ?? 5)
    || (order[x.kind ?? ""] ?? 9) - (order[y.kind ?? ""] ?? 9));
  const counts = rows.reduce<Record<string, number>>((n, r) => ({ ...n, [r.change]: (n[r.change] ?? 0) + 1 }), {});
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 rounded-md border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <ResultLabel item={a} letter="A" />
        <ResultLabel item={b} letter="B" />
        <div className="text-sm sm:text-right">
          <div className="text-xs text-muted-foreground">Changes from A (baseline) to B</div>
          <div className="mt-1 flex flex-wrap gap-1.5 sm:justify-end">
            {["regression", "improvement", "changed", "unchanged", "not-comparable"].filter((c) => counts[c]).map((c) => (
              <span key={c} className="inline-flex items-center gap-1"><ChangeLabel change={c} /><span className="font-mono text-xs">{counts[c]}</span></span>
            ))}
          </div>
        </div>
      </div>
      {comparison.notes.length ? (
        <Callout><span className="font-medium">Not like for like.</span> {comparison.notes.join("; ")}. Values and verdicts are shown side by side, but no change is claimed.</Callout>
      ) : null}
      <KeyMeasurements a={a} b={b} />
      <h3 className="-mb-2 text-sm font-semibold">Every requirement</h3>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b"><th className="px-3 py-2 font-medium">Requirement</th><th className="px-3 py-2 font-medium">Limit</th>
              <th className="px-3 py-2 font-medium">A</th><th className="px-3 py-2 font-medium">B</th><th className="px-3 py-2 font-medium">Change</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const req = statements.get(r.requirement);
              const notable = r.change === "regression" || r.change === "improvement" || r.change === "changed";
              return (
                <tr key={r.requirement} className={cn("border-t align-top", notable && "bg-muted/40")}>
                  <td className="max-w-[44ch] px-3 py-2.5"><div className="text-pretty">{req?.statement ?? r.requirement}</div>
                    <div className="mt-0.5 flex gap-2 text-xs text-muted-foreground"><span className="font-mono">{r.requirement}</span><Kind k={r.kind ?? req?.kind ?? ""} /></div></td>
                  <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{contractLimitText(req?.limit) ?? <span className="font-sans text-muted-foreground">by statement</span>}</td>
                  <td className="px-3 py-2.5"><Side g={a.record} requirement={r.requirement} /></td>
                  <td className="px-3 py-2.5"><Side g={b.record} requirement={r.requirement} /></td>
                  <td className="px-3 py-2.5"><ChangeLabel change={r.change} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Changes are decided by the foundation’s like-for-like comparison, the same one collection runs use. A numerical difference alone is never called an improvement.</p>
    </div>
  );
}
