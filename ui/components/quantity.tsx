// A measured quantity against its limit, one row per instrument. Instruments that disagree sit on the same scale,
// so a proxy that passes while the physical model fails is visible at a glance. Unmeasured is drawn as an empty,
// hatched track with the word "unmeasured", never as a zero-length bar.
import type { Limit, Quantity, Reading } from "@/lib/engineering";
import { cn } from "@/lib/utils";
import { Conflict, Verdict } from "./evidence";

const nf = (v: number, unit?: string) => {
  const a = Math.abs(v);
  const s =
    a !== 0 && (a < 1e-3 || a >= 1e7)
      ? v.toExponential(3)
      : new Intl.NumberFormat("en-US", { maximumSignificantDigits: a >= 1000 ? 6 : 4 }).format(v);
  return unit ? `${s} ${unit}` : s;
};

export function limitText(l: Limit | undefined, unit: string) {
  if (!l) return null;
  if (l.kind === "max") return `${l.strict ? "<" : "≤"} ${nf(l.value, unit)}`;
  if (l.kind === "min") return `${l.strict ? ">" : "≥"} ${nf(l.value, unit)}`;
  if (l.kind === "range") return `${nf(l.low)}–${nf(l.high, unit)}`;
  return `${nf(l.target, unit)} ± ${l.absolute ? nf(l.tolerance, unit) : `${nf(l.tolerance * 100)}%`}`;
}

/** Half-width of a target's tolerance band, in the quantity's unit. */
const halfBand = (l: Extract<Limit, { kind: "target" }>) => (l.absolute ? l.tolerance : Math.abs(l.target) * l.tolerance);

/** Limits recorded with a run are shown plainly; limits read from the problem's current files say so. */
export function LimitLabel({ l, unit }: { l: Limit; unit: string }) {
  const recorded = l.source === "recorded with the run";
  return (
    <span className="font-mono text-xs text-muted-foreground" title={recorded ? `Limit as recorded with the run${l.kind === "target" && l.reference ? ` (reference ${l.reference})` : ""}` : `Limit read from the current ${l.source}; not recorded with the run`}>
      {limitText(l, unit)}
      {recorded ? null : <span className="font-sans"> · from current files</span>}
    </span>
  );
}

export type Domain = [number, number];

/** The scale a quantity is drawn on. Pass the same domain to several gauges to align them. */
export function domainOf(qs: Quantity[]): Domain {
  const q = qs[0];
  const values = qs.flatMap((x) => x.readings.map((r) => r.value)).filter((v): v is number => v !== undefined);
  const l = q.limit;
  if (l?.kind === "target") {
    const tol = halfBand(l);
    const dev = Math.max(0, ...values.map((v) => Math.abs(v - l.target)));
    const w = Math.max(tol * 3, dev * 1.25, Math.abs(l.target) * 1e-6);
    return [l.target - w, l.target + w];
  }
  if (l?.kind === "range") {
    // A band is read against its own width: zero-based, a 970–1030 Hz band would be a sliver at the edge.
    const span = l.high - l.low || Math.abs(l.high) * 0.1 || 1;
    const low = Math.min(l.low - span, ...values);
    const high = Math.max(l.high + span, ...values);
    return [low, high];
  }
  // Zero-based, in whichever direction the values and limit lie (gains in dB are negative).
  const anchors = [...values, l?.kind === "max" || l?.kind === "min" ? l.value : 0, q.reference?.value ?? 0, 0];
  const min = Math.min(...anchors);
  const max = Math.max(...anchors);
  const pad = (max - min) * 0.18 || 1;
  return [min < 0 ? min - pad : 0, max > 0 ? max + pad : 0];
}

/** Where the bar starts: zero when it is on the scale, else the scale's near edge. */
const origin = (lo: number, hi: number) => Math.min(Math.max(0, lo), hi);

export function QuantityGauge({ q, domain, showHeader = true, axis = true, rowLabel }: { q: Quantity; domain?: Domain; showHeader?: boolean; axis?: boolean; rowLabel?: (r: Reading) => React.ReactNode }) {
  const [lo, hi] = domain ?? domainOf([q]);
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));
  const l = q.limit;

  return (
    <div className="min-w-0">
      {showHeader ? (
        <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3">
          <span className="text-sm font-medium">{q.label}</span>
          {l ? <LimitLabel l={l} unit={q.unit} /> : null}
          {q.role === "objective" ? <span className="text-xs text-muted-foreground">objective · {q.direction === "minimize" ? "lower" : "higher"} is better</span> : null}
          {q.note ? <span className="text-xs text-unmeasured">{q.note}</span> : null}
          {q.reference ? <span className="text-xs text-muted-foreground">· {q.reference.label} {nf(q.reference.value)} ({q.reference.instrument.toLowerCase()} only)</span> : null}
        </div>
      ) : null}
      <div className="space-y-1">
        {q.readings.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,5rem)_minmax(0,1fr)_9.5rem] sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_13rem] items-center gap-x-3">
            <span className="truncate text-xs text-muted-foreground" title={r.label ? `${r.label} · ${r.instrument}` : r.instrument}>
              {rowLabel ? rowLabel(r) : (r.label ?? r.instrument)}
            </span>
            <Track q={q} r={r} pct={pct} zero={pct(origin(lo, hi))} />
            <span className="flex min-w-0 items-center justify-end gap-2">
              {r.value !== undefined ? (
                <span className={cn("font-mono text-xs whitespace-nowrap tabular-nums", r.requirement ? "text-foreground" : "text-muted-foreground")}>
                  {nf(r.value)}
                  {l?.kind === "target" && !l.absolute && l.target !== 0 ? <span className="hidden text-muted-foreground sm:inline"> ({signedPct(r.value / l.target - 1)})</span> : null}
                  {q.role === "objective" && q.reference?.instrument === r.instrument ? <span className="hidden text-muted-foreground sm:inline"> ({nf(r.value / q.reference.value)}×)</span> : null}
                </span>
              ) : null}
              {r.requirement ? <Verdict v={r.verdict} compact /> : <span className="text-[11px] text-muted-foreground">{r.value === undefined ? "" : "diagnostic"}</span>}
              {r.conflict ? <Conflict /> : null}
            </span>
          </div>
        ))}
        {axis ? <Axis q={q} lo={lo} hi={hi} pct={pct} /> : null}
      </div>
    </div>
  );
}

function Track({ q, r, pct, zero }: { q: Quantity; r: Reading; pct: (v: number) => number; zero: number }) {
  const l = q.limit;
  if (r.value === undefined) {
    return (
      <div className="hatch relative flex h-5 items-center rounded-sm border border-dashed border-unmeasured/60 px-2" title={r.note}>
        <span className="truncate text-[11px] text-unmeasured">unmeasured{r.note ? ` · ${r.note}` : ""}</span>
      </div>
    );
  }
  const tone = !r.requirement
    ? "bg-muted-foreground/45"
    : r.verdict === "pass"
      ? "bg-pass"
      : r.verdict === "fail"
        ? "bg-fail"
        : r.verdict === "measured"
          ? "bg-measured"
          : "bg-muted-foreground/45";
  return (
    <div className="relative h-5 rounded-sm bg-muted/70">
      {l?.kind === "range" ? <div className="absolute inset-y-0 bg-pass/10" style={{ left: `${pct(l.low)}%`, width: `${pct(l.high) - pct(l.low)}%` }} /> : null}
      {l?.kind === "target" ? (
        <div className="absolute inset-y-0 bg-pass/10" style={{ left: `${pct(l.target - halfBand(l))}%`, width: `${pct(l.target + halfBand(l)) - pct(l.target - halfBand(l))}%` }} />
      ) : null}
      {l?.kind === "target" || l?.kind === "range" ? (
        <div className={cn("absolute top-0.5 bottom-0.5 w-1 -translate-x-1/2 rounded-full", tone)} style={{ left: `${pct(r.value)}%` }} />
      ) : (
        <div className={cn("absolute inset-y-1 rounded-sm", tone)}
          style={{ left: `${Math.min(zero, pct(r.value))}%`, width: `${Math.abs(pct(r.value) - zero)}%` }} />
      )}
      <Lines q={q} pct={pct} showRef={q.reference?.instrument === r.instrument} />
    </div>
  );
}

function Lines({ q, pct, showRef }: { q: Quantity; pct: (v: number) => number; showRef?: boolean }) {
  const l = q.limit;
  const at: number[] = [];
  if (l?.kind === "max" || l?.kind === "min") at.push(l.value);
  if (l?.kind === "range") at.push(l.low, l.high);
  if (l?.kind === "target") at.push(l.target);
  const ref = showRef ? q.reference?.value : undefined;
  return (
    <>
      {at.map((v, i) => (
        <div key={i} aria-hidden="true" className={cn("absolute -inset-y-0.5 border-l border-dashed", l?.kind === "target" ? "border-foreground/40" : "border-foreground")} style={{ left: `${pct(v)}%` }} />
      ))}
      {ref !== undefined ? <div aria-hidden="true" className="absolute -inset-y-0.5 border-l border-dotted border-foreground/70" style={{ left: `${pct(ref)}%` }} /> : null}
    </>
  );
}

function Axis({ q, lo, hi, pct }: { q: Quantity; lo: number; hi: number; pct: (v: number) => number }) {
  const l = q.limit;
  const marks: { v: number; label: string; strong?: boolean }[] = [];
  if (l?.kind !== "target" && l?.kind !== "range" && lo <= 0 && hi >= 0) marks.push({ v: 0, label: "0" });
  if (l?.kind === "max" || l?.kind === "min") marks.push({ v: l.value, label: `${l.kind === "max" ? "limit" : "minimum"} ${nf(l.value)}`, strong: true });
  if (l?.kind === "range") marks.push({ v: l.low, label: nf(l.low), strong: true }, { v: l.high, label: nf(l.high), strong: true });
  if (l?.kind === "target") marks.push({ v: l.target, label: `ref ${nf(l.target)}`, strong: true });
  if (q.reference) marks.push({ v: q.reference.value, label: `ref ${nf(q.reference.value)}` });
  // Labels that would collide drop to a second line instead of overlapping (about 7 characters per 10% of the track).
  const placed = marks.map((m) => ({ ...m, at: pct(m.v), row: 0 })).sort((a, b) => a.at - b.at);
  const ends: number[] = [];
  for (const m of placed) {
    const half = Math.max(3, m.label.length * 0.75);
    const row = ends.findIndex((end) => end <= m.at - half);
    m.row = row === -1 ? ends.length : row;
    ends[m.row] = m.at + half;
  }
  const rows = Math.max(1, ends.length);
  return (
    <div className="grid grid-cols-[minmax(0,5rem)_minmax(0,1fr)_9.5rem] sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_13rem] gap-x-3" aria-hidden="true">
      <span />
      <div className="relative font-mono text-[10.5px] text-muted-foreground" style={{ height: `${rows}rem` }}>
        {placed.map((m, i) => (
          <span key={i} className={cn("absolute whitespace-nowrap", m.at < 4 ? "" : m.at > 96 ? "-translate-x-full" : "-translate-x-1/2", m.strong && "text-foreground")}
            style={{ left: `${m.at}%`, top: `${m.row}rem` }}>
            {m.label}
          </span>
        ))}
      </div>
      <span />
    </div>
  );
}

function signedPct(x: number) {
  const s = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(x);
  return s.replace("-", "−");
}

export { nf as formatValue };
