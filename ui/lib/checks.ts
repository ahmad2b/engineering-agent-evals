import type { ContractLimit, GraderRecord, Measurement, Reference, Requirement, VerdictRecord } from "@/lib/repo";
import { contractLimitText, fmt } from "@/lib/summary";

/**
 * One row per requirement, built from the result record alone, so it reads the same for any problem: the verdict, the
 * value that decided it, its limit, and how much of the allowance that value used. Nothing is inferred from names.
 *
 * "Allowance used" puts every limit on one scale (0 = ideal, 100% = at the limit, above 100% = beyond it), but only
 * where the limit itself defines a scale: a tolerance around a reference, or a one-sided limit measured from zero. A range
 * has no ideal point, so the value's place in it is drawn instead. A one-sided
 * limit on a signed quantity (≤ −45 dB) has no such scale, so only its distance to the limit is shown.
 */
export type Check = {
  id: string;
  name: string;
  statement: string;
  kind: string;
  verdict: string;
  conflict: boolean;
  basis?: string;
  evidence?: string;
  blockedBy?: string[];
  limitText: string | null;
  /** The deciding reading: the worst one when several measure the limited quantity. */
  value?: { value: number; unit: string; instrument?: string };
  reference?: { value: number; label: string };
  /** Share of the allowance used, 0..∞. Undefined when the limit defines no scale. */
  used?: number;
  /** For a range limit: its ends, so the value's position in it can be drawn. */
  range?: { low: number; high: number };
  /** Distance to the limit in the limit's own unit: positive inside it, negative beyond. */
  headroom?: number;
  unit: string;
  /** Why no value or scale is shown, said plainly (e.g. a reference the record does not hold). */
  note?: string;
  measurements: Measurement[];
  references: Reference[];
};

/** "lcb_accuracy" → "LCB accuracy": words split on _ and :, short vowel-less words read as acronyms. */
export const humanize = (id: string) => id.split(/[_:\s]+/).filter(Boolean)
  .map((w, i) => (/^[b-df-hj-np-tv-z]{2,4}$/i.test(w) ? w.toUpperCase() : i === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");

/** Units that carry no meaning on screen. */
export const shownUnit = (u?: string) => (!u || u === "1" || u === "dimensionless" || u === "ratio" ? "" : u);

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

function judge(l: ContractLimit, v: number, ref?: number): { used?: number; headroom?: number } {
  switch (l.op) {
    case "<=": case "<":
      return { used: l.value > 0 && v >= 0 ? v / l.value : undefined, headroom: l.value - v };
    case ">=": case ">":
      return { used: l.value > 0 && v > 0 ? l.value / v : undefined, headroom: v - l.value };
    case "between": // a range has no ideal point, so no share is claimed: where the value sits is drawn instead
      return { headroom: Math.min(v - l.low, l.high - v) };
    case "within": {
      if (ref === undefined) return {};
      const tol = l.tolerance * (l.tolerance_kind === "relative" ? Math.abs(ref) : 1);
      return { used: tol > 0 ? Math.abs(v - ref) / tol : undefined, headroom: tol - Math.abs(v - ref) };
    }
    default:
      return {};
  }
}

/** A limit in the reader's terms: "≤ 1 mm", "970–1030 Hz", "0.98 mm ± 2%", "0 ± 0.005". */
function limitText(l?: ContractLimit, ref?: number): string | null {
  if (!l) return null;
  if (l.op === "within") {
    const u = shownUnit(l.unit);
    const tol = l.tolerance_kind === "relative" ? `${+(l.tolerance * 100).toPrecision(6)}%` : `${fmt(l.tolerance)}${u ? ` ${u}` : ""}`;
    return ref === undefined ? `± ${tol} of a reference` : `${fmt(ref)}${u && l.tolerance_kind === "relative" ? ` ${u}` : ""} ± ${tol}`;
  }
  return contractLimitText(l.unit ? { ...l, unit: shownUnit(l.unit) || undefined } as ContractLimit : l);
}

export function checksOf(g: GraderRecord): Check[] {
  const measurements = new Map(g.measurements.map((m) => [m.id, m]));
  const references = new Map((g.references ?? []).map((r) => [r.id, r]));
  const verdicts = new Map<string, VerdictRecord>(g.verdicts.map((v) => [v.requirement, v]));
  return g.requirements.map((r: Requirement) => {
    const v = verdicts.get(r.id);
    const cited = (v?.measurements ?? []).map((id) => measurements.get(id)).filter((m): m is Measurement => !!m);
    const refs = (v?.references ?? []).map((id) => references.get(id)).filter((x): x is Reference => !!x);
    const l = r.limit;
    const check: Check = {
      id: r.id, name: humanize(r.id), statement: r.statement, kind: r.kind, verdict: v?.verdict ?? "no verdict",
      conflict: !!v?.conflict, basis: v?.basis,
      evidence: v?.evidence === undefined || v?.evidence === null ? undefined : typeof v.evidence === "string" ? v.evidence : JSON.stringify(v.evidence),
      blockedBy: v?.basis?.startsWith("prerequisite not passed") ? r.depends_on : undefined,
      limitText: limitText(l), unit: shownUnit(l?.unit ?? cited[0]?.unit), measurements: cited, references: refs,
    };
    if (!l || l.op === undefined) {
      const m = cited.find((x) => num(x.value) !== undefined);
      if (m) check.value = { value: num(m.value)!, unit: shownUnit(m.unit), instrument: m.instrument };
      return check;
    }
    // The limited quantity: named by the limit, otherwise the first reading the verdict cites.
    const deciding = (l.quantity ? cited.filter((m) => m.quantity === l.quantity) : cited.slice(0, 1)).filter((m) => num(m.value) !== undefined);
    let ref: number | undefined;
    if (l.op === "within") {
      const named = (l as { reference: unknown }).reference;
      if (typeof named === "number") { ref = named; check.reference = { value: named, label: "the stated value" }; check.limitText = limitText(l, ref); }
      else {
        // A reference may be a recorded reference or a measurement the grader recalculated.
        const found = references.get(String(named)) ?? measurements.get(String(named));
        if (found && num(found.value) !== undefined) { ref = found.value as number; check.reference = { value: ref, label: humanize(found.id) }; check.limitText = limitText(l, ref); }
        else check.note = `The limit compares against “${String(named)}”, which this record does not hold.`;
      }
    }
    let worst: { m: Measurement; used?: number; headroom?: number } | undefined;
    for (const m of deciding) {
      const j = judge(l, m.value as number, ref);
      if (!worst || (j.headroom ?? Infinity) < (worst.headroom ?? Infinity)) worst = { m, ...j };
    }
    if (worst) {
      check.value = { value: worst.m.value as number, unit: shownUnit(worst.m.unit ?? l.unit), instrument: worst.m.instrument };
      check.used = worst.used;
      check.headroom = worst.headroom;
      if (l.op === "between") check.range = { low: l.low, high: l.high };
    }
    return check;
  });
}

/** Readings the record holds that no verdict cites: shown once, apart from the checks. */
export function uncited(g: GraderRecord) {
  const m = new Set(g.verdicts.flatMap((v) => v.measurements ?? []));
  const r = new Set(g.verdicts.flatMap((v) => v.references ?? []));
  return {
    measurements: g.measurements.filter((x) => !m.has(x.id)),
    references: (g.references ?? []).filter((x) => !r.has(x.id)),
  };
}

export const ORDER: Record<string, number> = { fail: 0, unmeasured: 1, "no verdict": 1, pass: 2 };

/** "0.0369778 m3", or "1.9e-16" shown as "≈ 0". */
export function valueText(value: number, unit = "") {
  const text = value !== 0 && Math.abs(value) < 1e-9 ? "≈ 0" : fmt(value);
  return `${text}${unit ? ` ${unit}` : ""}`;
}

export function usedText(used: number) {
  const p = used * 100;
  if (p === 0) return "0%";
  if (p < 0.1) return "< 0.1%";
  return `${p < 10 ? p.toFixed(1) : Math.round(p)}%`;
}
