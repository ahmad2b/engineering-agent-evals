// Pure helpers that summarise grader records for display. No aggregation into a single score:
// a run's outcome is described by its gates, and an unmeasured gate is never counted as a pass.
import type { ContractLimit, GraderRecord, Problem, Requirement, Trial } from "./repo";

export type Outcome =
  | { kind: "launch-failed"; label: string }
  | { kind: "no-record"; label: string }
  | { kind: "fail"; label: string }
  | { kind: "incomplete"; label: string }
  | { kind: "pass"; label: string };

/** Requirements that must hold. Objectives are measured, not passed; anything else a grader declares is required. */
export const isRequired = (kind?: string) => kind !== "objective";

export function gateCounts(g: GraderRecord) {
  const kinds = new Map(g.requirements.map((r) => [r.id, r.kind]));
  const c = { pass: 0, fail: 0, unmeasured: 0, other: 0, total: 0, conflicts: 0 };
  for (const v of g.verdicts) {
    if (v.conflict) c.conflicts++;
    if (!isRequired(kinds.get(v.requirement))) continue;
    c.total++;
    if (v.verdict === "pass") c.pass++;
    else if (v.verdict === "fail") c.fail++;
    else if (v.verdict === "unmeasured") c.unmeasured++;
    else c.other++;
  }
  // A required gate with no verdict at all is unmeasured, not passed.
  for (const r of g.requirements) {
    if (isRequired(r.kind) && !g.verdicts.some((v) => v.requirement === r.id)) {
      c.total++;
      c.unmeasured++;
    }
  }
  return c;
}

export function outcome(t: Trial): Outcome {
  if (!t.grader) {
    if (t.exception) return { kind: "launch-failed", label: `did not reach the task: ${t.exception.type}` };
    return { kind: "no-record", label: "no grader record" };
  }
  const c = gateCounts(t.grader);
  if (c.fail) return { kind: "fail", label: `${c.fail} of ${c.total} required checks fail` + (c.unmeasured ? `, ${c.unmeasured} unmeasured` : "") };
  if (c.unmeasured || c.other) return { kind: "incomplete", label: `${c.unmeasured + c.other} of ${c.total} required checks unmeasured` };
  return { kind: "pass", label: `all ${c.total} required checks pass` };
}

/** Group measurement ids like "fe_midspan_deflection_mm@maxvol6" by their base quantity. */
export function baseQuantity(id: string) {
  return id.split("@")[0];
}

export function requirementIndex(reqs: Requirement[] | null | undefined) {
  return new Map((reqs ?? []).map((r) => [r.id, r]));
}

export function fmt(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") {
    if (Number.isInteger(v)) return v.toLocaleString("en-US");
    const a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(4);
    return Number(v.toPrecision(6)).toString();
  }
  if (Array.isArray(v)) return "[" + v.map(fmt).join(", ") + "]";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function duration(s?: number) {
  if (s === undefined) return "—";
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${m} min ${r} s` : `${r} s`;
}

export function tokens(n?: number) {
  if (n === undefined) return "—";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
  return String(n);
}

/** A run page; a re-grade is addressed by its folder, e.g. ?grading=regrade-contract-v1. */
export const trialHref = (t: { job: string; trial: string; grading?: string }) =>
  `/runs/${t.job}/${t.trial}` + (t.grading && t.grading !== "verifier" ? `?grading=${encodeURIComponent(t.grading)}` : "");
export const fileHref = (rel: string) => `/file?path=${encodeURIComponent(rel)}`;
export const rawHref = (rel: string) => `/api/file?path=${encodeURIComponent(rel)}`;

export function controlsSummary(p: Problem) {
  return {
    total: p.controls.length,
    run: p.controls.filter((c) => c.result).length,
    ok: p.controls.filter((c) => c.result?.ok).length,
  };
}

export function fmtDate(iso?: string) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso)) + " UTC";
}

/** A declared limit as text: "≤ 0.03 mm", "52000–98000 mm^3", "within 2% of tip_reference", "maximize". */
export function contractLimitText(l?: ContractLimit): string | null {
  if (!l) return null;
  const u = l.unit ? ` ${l.unit}` : "";
  switch (l.op) {
    case "<=": return `≤ ${l.value}${u}`;
    case ">=": return `≥ ${l.value}${u}`;
    case "<": return `< ${l.value}${u}`;
    case ">": return `> ${l.value}${u}`;
    case "between": return `${l.low}–${l.high}${u}`;
    case "within":
      return l.tolerance_kind === "relative" ? `within ${+(l.tolerance * 100).toPrecision(6)}% of ${l.reference}` : `within ± ${l.tolerance}${u} of ${l.reference}`;
    default: return l.direction === "minimize" ? "minimize" : "maximize";
  }
}
