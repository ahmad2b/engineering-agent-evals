// The two views of the Evaluations page. By agent: each agent that submitted work, with the latest attempt on each
// problem and the history behind it. All: every evaluation, newest first, grouped by day. Both draw a verdict the
// same way: one cell per must-pass requirement.
import Link from "next/link";
import { Bot, FlaskConical, Upload } from "lucide-react";
import { listEvaluations, systemOf } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { gateCounts, qualificationOf } from "@/lib/results";
import { cn } from "@/lib/utils";
import { errorWords, qualificationWords } from "@/lib/words";
import { resultFromRef } from "@/lib/workspace";

export type Evaluation = ReturnType<typeof listEvaluations>[number];
type State = "pass" | "fail" | "unmeasured" | "refused" | "running" | "none";

/** What one evaluation came to: overall state, the must-pass verdicts in requirement order, and words for both. */
export function summarize(e: Evaluation) {
  const result = e.resultRef ? resultFromRef(e.resultRef) : null;
  if (result) {
    const kinds = new Map(result.requirements.map((r) => [r.id, r.kind]));
    const byId = new Map(result.verdicts.map((v) => [v.requirement, v.verdict]));
    const gates = result.requirements.filter((r) => kinds.get(r.id) === "gate").map((r) => ({ id: r.id, verdict: byId.get(r.id) ?? "unmeasured" }));
    const c = gateCounts(result);
    const state: State = c.fail ? "fail" : c.unmeasured ? "unmeasured" : "pass";
    const text = c.fail ? `${c.fail} of ${c.total} must-pass failed` : c.unmeasured ? `${c.unmeasured} of ${c.total} not measured` : `All ${c.total} must-pass pass`;
    return { state, gates, text, sub: qualificationWords(qualificationOf(result)) };
  }
  if (e.error) return { state: "refused" as State, gates: [], text: errorWords(e.error.kind), sub: "" };
  if (e.job?.status === "running") return { state: "running" as State, gates: [], text: "Evaluating…", sub: "" };
  return { state: "none" as State, gates: [], text: "No result", sub: e.job?.status ?? "" };
}

const TONE: Record<State, string> = {
  pass: "text-pass", fail: "text-fail", unmeasured: "text-unmeasured", refused: "text-muted-foreground", running: "text-muted-foreground", none: "text-muted-foreground",
};
const DOT: Record<State, string> = {
  pass: "bg-pass", fail: "bg-fail", unmeasured: "border border-dashed border-unmeasured bg-transparent",
  refused: "bg-muted-foreground/40", running: "animate-pulse bg-muted-foreground/60", none: "bg-muted-foreground/25",
};

/** One cell per must-pass requirement, in order: which ones held, not only how many. */
export function GateStrip({ gates, className }: { gates: { id: string; verdict: string }[]; className?: string }) {
  if (!gates.length) return null;
  return (
    <span className={cn("inline-flex items-center gap-[3px]", className)} role="img"
      aria-label={gates.map((g) => `${g.id}: ${g.verdict}`).join(", ")}>
      {gates.map((g) => (
        <span key={g.id} title={`${g.id}: ${g.verdict}`}
          className={cn("h-3.5 w-1.5 rounded-[2px]", g.verdict === "pass" ? "bg-pass" : g.verdict === "fail" ? "bg-fail" : "hatch border border-dashed border-unmeasured")} />
      ))}
    </span>
  );
}

export function Outcome({ e, compact }: { e: Evaluation; compact?: boolean }) {
  const s = summarize(e);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <GateStrip gates={s.gates} />
      <div className="min-w-0">
        <div className={cn("text-sm font-medium", TONE[s.state])}>{s.text}</div>
        {!compact && s.sub ? <div className="truncate text-xs text-muted-foreground">{s.sub}</div> : null}
      </div>
    </div>
  );
}

const time = (iso: string) => new Date(iso).toISOString().slice(11, 16) + " UTC";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const short = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function Monogram({ name }: { name: string }) {
  const letters = name.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border bg-muted font-mono text-xs font-semibold">{letters}</span>;
}

// ---------------- By agent ----------------

export function ByAgent({ evaluations }: { evaluations: Evaluation[] }) {
  const groups = new Map<string, { who: ReturnType<typeof systemOf>; items: Evaluation[] }>();
  for (const e of evaluations) {
    const who = systemOf(e.submission);
    if (who.kind === "example") continue;
    const g = groups.get(who.key) ?? { who, items: [] };
    g.items.push(e);
    groups.set(who.key, g);
  }
  if (!groups.size) return null;
  return (
    <div className="mt-6 grid gap-6">
      {[...groups.values()].map(({ who, items }) => {
        // items are newest first; per problem keep the full history
        const byProblem = new Map<string, Evaluation[]>();
        for (const e of items) byProblem.set(e.submission.problem, [...(byProblem.get(e.submission.problem) ?? []), e]);
        const latest = [...byProblem.values()].map((h) => summarize(h[0]!).state);
        const passing = latest.filter((s) => s === "pass").length;
        return (
          <section key={who.key} aria-label={who.name} className="overflow-hidden rounded-lg border">
            <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b bg-muted/30 px-5 py-4">
              <Monogram name={who.name} />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold" title={who.kind === "agent" ? "Name as the agent reported it" : undefined}>{who.name}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{plural(byProblem.size, "problem")} · {plural(items.length, "run")}</p>
              </div>
              <div className="w-full sm:w-56">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-muted-foreground">Latest on each problem</span>
                  <span className="font-medium tabular-nums">{passing}/{byProblem.size} pass</span>
                </div>
                <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  {latest.map((s, i) => <span key={i} className={cn("h-full flex-1 border-r border-background last:border-r-0", s === "pass" ? "bg-pass" : s === "fail" ? "bg-fail" : s === "unmeasured" ? "bg-unmeasured" : "bg-muted-foreground/30")} />)}
                </div>
              </div>
            </header>
            <ul className="divide-y">
              {[...byProblem.entries()].map(([problem, history]) => {
                const last = history[0]!;
                const previous = history[1];
                const oldestFirst = [...history].reverse().slice(-10);
                return (
                  <li key={problem} className="relative grid gap-x-6 gap-y-2 px-5 py-4 hover:bg-muted/30 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_auto_5.5rem] md:items-center">
                    <div className="min-w-0">
                      <Link href={`/evaluate/${last.id}`} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                        {presentation(problem, {}).title}
                      </Link>
                      <div className="truncate font-mono text-xs text-muted-foreground">{problem}</div>
                    </div>
                    <Outcome e={last} />
                    <div className="relative z-10 flex items-center gap-3">
                      <span className="flex items-center gap-1" aria-label={`${plural(history.length, "attempt")}, oldest first`}>
                        {oldestFirst.map((e) => {
                          const s = summarize(e).state;
                          return (
                            <Link key={e.id} href={`/evaluate/${e.id}`} title={`${day(e.submission.created_utc)} ${time(e.submission.created_utc)}: ${summarize(e).text}`}
                              className={cn("rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", e === last ? "size-3 ring-2 ring-foreground/15 ring-offset-1 ring-offset-background" : "size-2", DOT[s])} />
                          );
                        })}
                      </span>
                      {previous ? (
                        <Link href={`/evaluate/compare?a=${previous.id}&b=${last.id}`} className="text-xs whitespace-nowrap text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                          Compare with previous
                        </Link>
                      ) : null}
                    </div>
                    <span className="text-sm whitespace-nowrap text-muted-foreground md:text-right">{short(last.submission.created_utc)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ---------------- All ----------------

export type Source = "all" | "agent" | "upload" | "example";
const SOURCE_ICON = { agent: Bot, upload: Upload, example: FlaskConical } as const;
const SOURCE_LABEL: Record<Source, string> = { all: "All", agent: "Agents", upload: "Uploads", example: "Examples" };

export function sourceOf(e: Evaluation): Exclude<Source, "all"> {
  const k = systemOf(e.submission).kind;
  return k === "agent" ? "agent" : k === "example" ? "example" : "upload";
}

export function SourceFilter({ evaluations, active }: { evaluations: Evaluation[]; active: Source }) {
  const counts = { all: evaluations.length, agent: 0, upload: 0, example: 0 } as Record<Source, number>;
  for (const e of evaluations) counts[sourceOf(e)]++;
  return (
    <nav aria-label="Filter by source" className="mt-6 flex flex-wrap gap-2">
      {(Object.keys(SOURCE_LABEL) as Source[]).filter((s) => s === "all" || counts[s]).map((s) => (
        <Link key={s} href={s === "all" ? "/evaluate?view=all" : `/evaluate?view=all&source=${s}`} aria-current={active === s ? "page" : undefined}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
            active === s ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
          {SOURCE_LABEL[s]} <span className={cn("tabular-nums", active === s ? "opacity-70" : "opacity-60")}>{counts[s]}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AllEvaluations({ evaluations }: { evaluations: Evaluation[] }) {
  const days = new Map<string, Evaluation[]>();
  for (const e of evaluations) {
    const d = day(e.submission.created_utc);
    days.set(d, [...(days.get(d) ?? []), e]);
  }
  return (
    <div className="mt-4 grid gap-6">
      {[...days.entries()].map(([d, list]) => (
        <section key={d} aria-label={d}>
          <h2 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{d}</h2>
          <ul className="divide-y overflow-hidden rounded-lg border">
            {list.map((e) => {
              const src = sourceOf(e);
              const Icon = SOURCE_ICON[src];
              const who = systemOf(e.submission);
              const label = src === "example" ? `Prepared design${e.submission.example_case ? ` · ${e.submission.example_case}` : ""}`
                : src === "agent" ? `${who.name}${who.version ? ` ${who.version}` : ""}` : e.submission.label || "Uploaded work";
              return (
                <li key={e.id} className="relative grid gap-x-6 gap-y-2 px-4 py-3.5 hover:bg-muted/30 md:grid-cols-[2rem_minmax(0,1.3fr)_minmax(0,1.3fr)_5.5rem] md:items-center">
                  <span className="hidden size-8 place-items-center rounded-full border text-muted-foreground md:grid" title={SOURCE_LABEL[src]}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <Link href={`/evaluate/${e.id}`} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                      {presentation(e.submission.problem, {}).title}
                    </Link>
                    <div className="truncate text-xs text-muted-foreground">
                      {label}{e.inputs ? ` · own inputs (${e.submission.inputs_source})` : ""}
                    </div>
                  </div>
                  <Outcome e={e} />
                  <span className="text-sm whitespace-nowrap text-muted-foreground md:text-right">{time(e.submission.created_utc)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
