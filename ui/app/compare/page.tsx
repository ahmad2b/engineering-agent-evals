import type { Metadata } from "next";
import Link from "next/link";
import { allGradings, allProblems, families, getProblem, type Requirement, type Trial } from "@/lib/repo";
import { problemView, quantitiesFor, type Quantity } from "@/lib/engineering";
import { LimitLabel, QuantityGauge, domainOf } from "@/components/quantity";
import { duration, fmt, outcome, tokens, trialHref } from "@/lib/summary";
import { Conflict, Kind, Origin, OutcomeLabel, Verdict } from "@/components/evidence";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Compare" };

type SP = Promise<{ run?: string | string[]; family?: string; all?: string }>;

export default async function ComparePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const problems = allProblems();
  // One column per grading: a re-grade is compared under the problem version it was graded against.
  const trials = allGradings();
  const keyOf = (t: Trial) => `${t.job}/${t.trial}` + (t.grading !== "verifier" ? `@${t.grading}` : "");
  const famOf = new Map(problems.map((p) => [p.name, p.family]));
  const fams = families(problems).map((f) => f.family).filter((f) => trials.some((t) => famOf.get(t.problem) === f));

  const picked = ([] as string[]).concat(sp.run ?? []);
  const family = picked.length ? undefined : sp.family ?? fams[0];
  const versionRank = new Map(problems.map((p) => [p.name, p.parent ? 1 : 0]));
  const cols: Trial[] = (picked.length
    ? trials.filter((t) => picked.includes(keyOf(t)))
    : trials.filter((t) => famOf.get(t.problem) === family)
  ).sort((a, b) => (versionRank.get(a.problem) ?? 0) - (versionRank.get(b.problem) ?? 0) || a.problem.localeCompare(b.problem) || (a.startedAt ?? "").localeCompare(b.startedAt ?? ""));

  // Union of requirements, in first-seen order (originals before derived versions).
  const rows: Requirement[] = [];
  for (const t of cols) for (const r of t.grader!.requirements) if (!rows.some((x) => x.id === r.id)) rows.push(r);
  const mixedVersions = new Set(cols.map((t) => t.problem)).size > 1;

  // Default to the rows that need attention: any run not passing, or runs disagreeing.
  const verdictOf = (t: Trial, id: string) => t.grader!.verdicts.find((x) => x.requirement === id)?.verdict;
  const uniform = (r: Requirement) => cols.length > 1 && cols.every((t) => verdictOf(t, r.id) === "pass");
  const showAll = sp.all === "1" || cols.length < 2;
  const visible = showAll ? rows : rows.filter((r) => !uniform(r));
  const hidden = rows.length - visible.length;
  const qs = new URLSearchParams();
  for (const r of picked) qs.append("run", r);
  if (family) qs.set("family", family);
  const toggleHref = (all: boolean) => {
    const q = new URLSearchParams(qs);
    if (all) q.set("all", "1");
    return `/compare?${q}`;
  };
  const configs = cols.map((t) => `${t.problem}|${t.agent}|${t.model}|${JSON.stringify(t.agentKwargs)}`);
  const singleRuns = new Set(configs).size === configs.length;

  // Key quantities per run, from each run's own problem version, drawn on one shared scale per quantity.
  const perRun = cols.map((t) => {
    const p = getProblem(t.problem);
    const v = p ? problemView(p) : null;
    return { t, qs: quantitiesFor(v, t.grader) };
  });
  // Quantities are grouped by definition (id and label). A version that defines the quantity differently
  // (e.g. "Mises from S11" vs root bending stress) gets its own block instead of sharing a scale.
  const quantityIds = [...new Set(perRun.flatMap((r) => r.qs.map((q) => `${q.id}|${q.label}`)))];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Compare</h1>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{cols.length} runs</span>
      </div>

      <nav aria-label="Family" className="mb-5 flex flex-wrap items-center gap-1 text-sm">
        {fams.map((f) => (
          <Link
            key={f}
            href={`/compare?family=${f}`}
            aria-current={f === family ? "page" : undefined}
            className={cn("rounded-md border px-2.5 py-1 font-mono text-[13px] text-muted-foreground hover:text-foreground", f === family && "border-foreground/40 bg-muted text-foreground")}
          >
            {f}
          </Link>
        ))}
        {picked.length ? <span className="ml-2 text-muted-foreground">Showing {picked.length} selected runs · <Link href="/runs" className="hover:text-foreground hover:underline">change selection</Link></span> : null}
      </nav>

      {cols.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No graded runs to compare{family ? <> in <span className="font-mono">{family}</span></> : null}. Pick runs on the <Link href="/runs" className="underline">Runs</Link> page.
        </p>
      ) : (
        <>
          {mixedVersions ? (
            <p className="mb-3 max-w-[100ch] text-sm text-muted-foreground">
              These runs were graded against different problem versions. <span className="text-foreground">Not required</span> means the requirement does not exist in that version; it is not a pass.
            </p>
          ) : null}
          {quantityIds.length ? (
            <section aria-labelledby="h-quant" className="mb-8">
              <h2 id="h-quant" className="mb-3 text-base font-semibold tracking-tight">Measured Against Limits</h2>
              <div className="grid gap-x-10 gap-y-7 xl:grid-cols-2">
                {quantityIds.map((id) => {
                  const rows = perRun.map((r) => ({ t: r.t, q: r.qs.find((q) => `${q.id}|${q.label}` === id) })).filter((r): r is { t: Trial; q: Quantity } => !!r.q);
                  const domain = domainOf(rows.map((r) => r.q));
                  const head = rows[rows.length - 1].q;
                  // Versions of a problem can define a quantity differently; then each row carries its own limit.
                  const uniformDef = rows.every((r) => JSON.stringify(r.q.limit && { ...r.q.limit, source: "" }) === JSON.stringify(head.limit && { ...head.limit, source: "" }));
                  return (
                    <div key={id} className="min-w-0">
                      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
                        <span className="text-sm font-medium">{head.label}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {uniformDef ? (head.limit ? <LimitLabel l={head.limit} unit={head.unit} /> : head.role === "objective" ? "objective · higher is better" : "") : "reference differs by version"}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {rows.map(({ t, q }, i) => (
                          <div key={keyOf(t)}>
                            <div className="mb-1 flex flex-wrap items-baseline gap-x-2 text-xs">
                              <Link href={trialHref(t)} className="font-mono hover:underline">{t.job}</Link>
                              {t.grading !== "verifier" ? <span className="text-muted-foreground">re-graded</span> : null}
                              {!uniformDef && q.limit ? <LimitLabel l={q.limit} unit={q.unit} /> : null}
                              {q.note ? <span className="text-unmeasured">{q.note}</span> : null}
                            </div>
                            <QuantityGauge q={q} domain={domain} showHeader={false} axis={!uniformDef || i === rows.length - 1} />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <h2 className="mb-3 text-base font-semibold tracking-tight">Requirement Verdicts</h2>
          <div className="overflow-x-auto rounded-md border">
            <table className="text-sm">
              <thead>
                <tr className="border-b align-bottom">
                  <th scope="col" className="sticky left-0 z-10 min-w-[320px] bg-background px-3 py-2 text-left text-xs font-medium text-muted-foreground">Requirement</th>
                  {cols.map((t) => (
                    <th key={keyOf(t)} scope="col" className="min-w-[190px] border-l px-3 py-2 text-left font-normal">
                      <Link href={trialHref(t)} className="font-mono text-[13px] font-medium break-all hover:underline">{t.job}</Link>
                      <div className="font-mono text-xs text-muted-foreground">{t.problem}</div>
                      {t.grading !== "verifier" ? <div className="text-xs text-muted-foreground">re-graded · <span className="font-mono">{t.grading}</span></div> : null}
                      <div className="text-xs text-muted-foreground">{t.agent} {t.model?.split("/").pop()}</div>
                      <div className="mt-1"><OutcomeLabel o={outcome(t)} className="text-xs" /></div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cols.length > 1 ? (
                  <tr className="border-t bg-muted/40">
                    <td colSpan={cols.length + 1} className="sticky left-0 px-3 py-1.5 text-xs text-muted-foreground">
                      {showAll ? (
                        <>All {rows.length} requirements · <Link href={toggleHref(false)} className="text-foreground hover:underline">Show only differences</Link></>
                      ) : (
                        <>{visible.length} of {rows.length} requirements differ or are not a pass in some run{hidden ? <> · {hidden} pass everywhere · <Link href={toggleHref(true)} className="text-foreground hover:underline">Show all</Link></> : null}</>
                      )}
                    </td>
                  </tr>
                ) : null}
                {visible.map((r) => (
                  <tr key={r.id} className="border-t align-top">
                    <th scope="row" className="sticky left-0 z-10 bg-background px-3 py-2 text-left font-normal">
                      <div className="flex flex-wrap gap-x-2 font-mono text-xs text-muted-foreground">{r.id} <Kind k={r.kind} /> <Origin o={r.origin} /></div>
                      <div className="max-w-[44ch] text-pretty">{r.statement}</div>
                    </th>
                    {cols.map((t) => {
                      const own = t.grader!.requirements.find((x) => x.id === r.id);
                      const declared = !!own;
                      const v = t.grader!.verdicts.find((x) => x.requirement === r.id);
                      return (
                        <td key={keyOf(t)} className="border-l px-3 py-2">
                          {!declared ? (
                            <span className="text-xs text-muted-foreground">Not required</span>
                          ) : (
                            <div className="flex flex-col items-start gap-1">
                              <Verdict v={v?.verdict} />
                              {v?.conflict ? <Conflict /> : null}
                              {own && own.statement !== r.statement ? (
                                <span className="text-xs text-lineage" title={own.statement}>Worded differently here: {own.statement}</span>
                              ) : null}
                              {v?.value !== undefined ? (
                                <span className="font-mono text-xs text-measured tabular-nums">{fmt(v.value)}{v.unit ? <span className="text-muted-foreground"> {v.unit}</span> : null}</span>
                              ) : null}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="border-t bg-muted/40">
                  <th scope="rowgroup" colSpan={cols.length + 1} className="sticky left-0 px-3 py-1.5 text-left text-xs font-medium text-muted-foreground">Execution (not graded)</th>
                </tr>
                {[
                  ["Agent time", (t: Trial) => duration(t.agentSeconds)],
                  ["Input tokens (cached)", (t: Trial) => (t.tokens?.input !== undefined ? `${tokens(t.tokens.input)} (${tokens(t.tokens.cached)})` : "—")],
                  ["Output tokens", (t: Trial) => tokens(t.tokens?.output)],
                  ["Agent settings", (t: Trial) => Object.entries(t.agentKwargs).map(([k, v]) => `${k}=${typeof v === "string" ? v : "…"}`).join(" ") || "—"],
                ].map(([label, f]) => (
                  <tr key={label as string} className="border-t">
                    <th scope="row" className="sticky left-0 bg-background px-3 py-1.5 text-left font-normal text-muted-foreground">{label as string}</th>
                    {cols.map((t) => (
                      <td key={keyOf(t)} className="border-l px-3 py-1.5 font-mono text-xs tabular-nums break-all">{(f as (t: Trial) => string)(t)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {singleRuns ? (
            <p className="mt-3 text-xs text-muted-foreground">Each configuration has one run, so these differences say nothing about run-to-run variance.</p>
          ) : null}
        </>
      )}
    </>
  );
}
