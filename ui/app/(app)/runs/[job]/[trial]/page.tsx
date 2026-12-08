import type { Metadata } from "next";
import { evaluationOf, workspaceHref } from "@/lib/workspace";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProblem, getTrial, isContract, type GraderRecord, type Measurement, type VerdictRecord } from "@/lib/repo";
import { duration, fileHref, fmt, fmtDate, outcome, rawHref, requirementIndex, tokens, trialHref } from "@/lib/summary";
import { Callout, Code, Conflict, FileList, Kind, Origin, OutcomeLabel, SectionTitle, Verdict } from "@/components/evidence";
import StlViewer from "@/components/stl-viewer";
import { humanTitle, problemView, quantitiesFor } from "@/lib/engineering";
import { Schematic } from "@/components/schematic";
import { QuantityGauge } from "@/components/quantity";
import { RequirementStrip } from "@/components/requirement-strip";

type Props = { params: Promise<{ job: string; trial: string }>; searchParams: Promise<{ grading?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).job };
}

const ORIGIN_TAG = {
  produced: <span className="text-xs text-foreground">produced</span>,
  "input-modified": <span className="text-xs text-unmeasured">input, modified</span>,
  "input-unchanged": <span className="text-xs text-muted-foreground">input, unchanged</span>,
};

export default async function TrialPage({ params, searchParams }: Props) {
  const { job, trial } = await params;
  const { grading } = await searchParams;
  const t = getTrial(job, trial, grading);
  if (!t) notFound();
  const g = t.grader;
  const problem = getProblem(t.problem);
  const o = outcome(t);
  const reqs = requirementIndex(g?.requirements);
  const stls = t.deliverables.filter((f) => f.origin !== "input-unchanged" && f.name.toLowerCase().endsWith(".stl"));
  const kw = Object.entries(t.agentKwargs).filter(([k]) => k !== "version");
  const view = problem ? problemView(problem) : null;
  const quantities = quantitiesFor(view, g);
  const shown = t.gradings.find((x) => x.id === t.grading);
  const submitted = view?.runSchematic?.(t);

  // Has the grader's declared requirement set moved on since this run was graded?
  const drift =
    g && problem?.requirements
      ? problem.requirements.some((r) => reqs.get(r.id)?.statement !== r.statement) || g.requirements.length !== problem.requirements.length
      : false;

  const byInstrument = new Map<string, Measurement[]>();
  for (const m of g?.measurements ?? []) {
    // "fe_deflection.py (TetGen C3D10 + CalculiX)" and "fe_deflection.py" are the same instrument.
    const k = (m.instrument ?? "unspecified instrument").split(" (")[0];
    byInstrument.set(k, [...(byInstrument.get(k) ?? []), m]);
  }
  const extras = g ? Object.entries(g).filter(([k]) => !["contract", "problem", "version", "grader", "requirements", "measurements", "references", "verdicts", "not_measured"].includes(k)) : [];

  return (
    <>
      <div className="text-sm text-muted-foreground">
        <Link href="/runs" className="hover:text-foreground hover:underline">Runs</Link>
        <span aria-hidden="true"> / </span>
        <span className="font-mono">{t.trial}</span>
      </div>
      <h1 className="mt-1 font-mono text-xl font-semibold tracking-tight break-words">{t.job}</h1>
      <div className="mt-1 text-sm text-muted-foreground">
        {problem ? humanTitle(problem, view) : t.problem} · {t.agent} {t.model?.split("/").pop()}
      </div>
      {g && shown && evaluationOf(g) ? <Link className="mt-2 inline-block text-sm hover:underline"
        href={workspaceHref({ file: shown.rel }, "/result")}>Review Evaluation Evidence</Link> : null}
      <div className="mt-2"><OutcomeLabel o={o} className="text-base font-medium" /></div>

      <dl className="mt-4 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
        <Meta k="Problem">
          <Link href={`/problems/${t.taskProblem}`} className="font-mono hover:underline">{t.taskProblem}</Link>
          {t.problem !== t.taskProblem ? (
            <div className="text-xs text-muted-foreground">
              graded against <Link href={`/problems/${t.problem}`} className="font-mono text-foreground hover:underline">{t.problem}</Link>
              {shown?.version ? ` · ${shown.version}` : null}
            </div>
          ) : shown?.version ? <span className="text-muted-foreground"> · {shown.version}</span> : null}
        </Meta>
        <Meta k="System">
          {t.agent} {t.agentVersion} <span className="text-muted-foreground">{t.model}</span>
          {kw.length ? <div className="font-mono text-xs text-muted-foreground">{kw.map(([k, v]) => `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`).join(" ")}</div> : null}
        </Meta>
        <Meta k="Started">{fmtDate(t.startedAt)}</Meta>
        <Meta k="Agent time"><span className="tabular-nums">{duration(t.agentSeconds)}</span></Meta>
        <Meta k="Tokens">
          {t.tokens?.input !== undefined ? (
            <span className="tabular-nums">
              {tokens(t.tokens.input)} in ({tokens(t.tokens.cached)} cached) · {tokens(t.tokens.output)} out
            </span>
          ) : <span className="text-muted-foreground">not recorded</span>}
        </Meta>
        <Meta k="Cost">
          {t.tokens?.costUsd !== undefined ? <span className="tabular-nums">{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(t.tokens.costUsd)}</span> : <span className="text-muted-foreground">not recorded</span>}
        </Meta>
      </dl>

      {t.gradings.length > 1 ? (
        <nav aria-label="Gradings of this run" className="mt-4 text-sm">
          <span className="text-xs text-muted-foreground">Gradings</span>
          <ul className="mt-1 flex flex-wrap gap-2">
            {t.gradings.map((x) => (
              <li key={x.id}>
                <Link
                  href={trialHref({ job: t.job, trial: t.trial, grading: x.id })}
                  aria-current={x.id === t.grading ? "page" : undefined}
                  className="inline-flex items-baseline gap-1.5 rounded-md border px-2 py-1 font-mono text-xs hover:bg-muted aria-[current=page]:border-foreground aria-[current=page]:bg-muted"
                >
                  {x.id === "verifier" ? "original verifier" : x.id}
                  <span className="font-sans text-muted-foreground">{x.problem}{x.version ? ` · ${x.version}` : ""} · {isContract(x.record) ? "contract v1" : "legacy record"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {g && (stls.length || submitted || quantities.length) ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section aria-label="What the system produced" className="min-w-0">
            {stls.length ? (
              <StlViewer url={rawHref(stls[0].rel)} label={`${stls[0].name} · submitted geometry`} height={400} />
            ) : submitted ? (
              <div className="rounded-md border p-4">
                <Schematic s={submitted} caption="Submitted model: nodes read from the delivered beam.inp" />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No geometry to preview in this run&apos;s deliverables.</p>
            )}
          </section>
          <section aria-label="How it performed" className="min-w-0 space-y-5">
            <RequirementStrip g={g} href={(id) => `#v-${id}`} />
            {quantities.map((q) => <QuantityGauge key={q.id} q={q} />)}
          </section>
        </div>
      ) : null}

      {t.note ? (
        <blockquote className="mt-5 max-w-[100ch] border-l-2 pl-3 text-sm text-muted-foreground">
          <span className="text-foreground">Curator note.</span> {t.note.replace(/\*\*/g, "")}
        </blockquote>
      ) : null}

      {!g ? (
        <div className="mt-6">
          <Callout>
            <p className="font-medium">
              {t.exception ? "The agent never worked on the task, so nothing was graded." : "No grader record (verifier/result.json) for this run."}
            </p>
            {t.exception ? <p className="mt-1 font-mono text-xs break-words">{t.exception.type}: {t.exception.message.slice(0, 600)}</p> : null}
            {t.launchFailedNote ? <p className="mt-1 text-muted-foreground">{t.launchFailedNote}</p> : null}
            {!t.exception ? <p className="mt-1">Re-grade it with <Code>harbor job regrade</Code>.</p> : null}
          </Callout>
        </div>
      ) : null}

      {g ? (
        <>
          <SectionTitle id="verdicts" count={g.verdicts.length} aside={<GraderLabel g={g} rel={shown?.rel} />}>
            All Verdicts
          </SectionTitle>
          {drift ? (
            <div className="mb-3">
              <Callout>The problem&apos;s requirements have changed since this run was graded. These verdicts use the requirements recorded with the run.</Callout>
            </div>
          ) : null}
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-3 py-2 font-medium">Requirement</th>
                  <th className="px-3 py-2 font-medium">Verdict</th>
                  <th className="px-3 py-2 font-medium">Evidence</th>
                </tr>
              </thead>
              <tbody>
                {orderVerdicts(g.verdicts, g.requirements.map((r) => r.id)).map((v) => {
                  const r = reqs.get(v.requirement);
                  return (
                    <tr key={v.requirement} id={`v-${v.requirement}`} className="border-t align-top target:bg-muted/60">
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-baseline gap-x-2 font-mono text-xs text-muted-foreground">
                          {v.requirement} {r ? <Kind k={r.kind} /> : null} {r?.origin ? <Origin o={r.origin} /> : null}
                        </div>
                        <div className="max-w-[60ch] text-pretty">{r?.statement ?? <span className="text-muted-foreground">Not declared in this record</span>}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col items-start gap-1">
                          <Verdict v={v.verdict} />
                          {v.conflict ? <Conflict /> : null}
                        </div>
                      </td>
                      <td className="px-3 py-2"><Evidence v={v} /></td>
                    </tr>
                  );
                })}
                {g.requirements.filter((r) => !g.verdicts.some((v) => v.requirement === r.id)).map((r) => (
                  <tr key={r.id} className="border-t align-top">
                    <td className="px-3 py-2">
                      <div className="font-mono text-xs text-muted-foreground">{r.id} <Kind k={r.kind} /></div>
                      <div>{r.statement}</div>
                    </td>
                    <td className="px-3 py-2"><Verdict v={null} /></td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">The grader recorded no verdict for this requirement.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {g.not_measured?.length ? (
            <div className="mt-3 text-sm">
              <div className="flex items-center gap-2 font-medium"><Verdict v="unmeasured" /> Not measured</div>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                {g.not_measured.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          ) : null}

          <SectionTitle id="measurements" count={g.measurements.length} aside="Grouped by instrument">Measurements</SectionTitle>
          <div className="grid gap-4 lg:grid-cols-2">
            {[...byInstrument.entries()].map(([instrument, ms]) => (
              <div key={instrument} className="min-w-0 rounded-md border">
                <div className="border-b px-3 py-1.5 text-xs">
                  <span className="font-mono font-medium">{instrument}</span>
                  {[...new Set(ms.map((m) => m.instrument?.match(/\((.*)\)$/)?.[1]).filter(Boolean))].map((d) => (
                    <span key={d} className="text-muted-foreground"> · {d}</span>
                  ))}
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {ms.map((m) => (
                      <tr key={m.id} className="border-t first:border-t-0 align-top">
                        <td className="px-3 py-1.5 font-mono text-xs break-all text-muted-foreground">
                          {m.id.split("@")[0]}
                          {m.id.includes("@") ? <span className="text-foreground"> @{m.id.split("@")[1]}</span> : null}
                          {m.note ? <div className="font-sans text-[11px]">{m.note}</div> : null}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-[13px] whitespace-nowrap tabular-nums text-measured">
                          <MeasurementValue m={m} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          {g.references?.length ? (
            <div className="mt-4 overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <caption className="border-b px-3 py-1.5 text-left text-xs font-medium">References recorded with the run</caption>
                <tbody>
                  {g.references.map((r) => (
                    <tr key={r.id} className="border-t first:border-t-0 align-top">
                      <td className="px-3 py-1.5 font-mono text-xs text-muted-foreground">{r.id}{r.kind ? <span className="font-sans"> · {r.kind}</span> : null}</td>
                      <td className="px-3 py-1.5 text-xs text-muted-foreground">{r.source}</td>
                      <td className="px-3 py-1.5 text-right font-mono text-[13px] whitespace-nowrap tabular-nums">{fmt(r.value)}<span className="ml-1 text-muted-foreground">{r.unit}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {extras.length ? (
            <dl className="mt-4 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
              {extras.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k.replace(/_/g, " ")}</dt>
                  <dd className="font-mono text-xs break-all">{fmt(v)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </>
      ) : null}

      <SectionTitle id="deliverables" count={t.deliverables.length}>Deliverables</SectionTitle>
      {t.deliverables.length ? (
        <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          <FileList files={t.deliverables} tag={(f) => ORIGIN_TAG[(f as (typeof t.deliverables)[number]).origin]} />
          <div className="space-y-4">
            {stls.slice(g ? 1 : 0).map((f) => <StlViewer key={f.rel} url={rawHref(f.rel)} label={f.name} />)}
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No deliverables were collected.</p>
      )}

      <SectionTitle id="logs" count={t.agentLogs.length}>Agent & Trial Logs</SectionTitle>
      <FileList files={t.agentLogs} />
      <p className="mt-2 text-xs text-muted-foreground">Record folder: <span className="font-mono">{t.dir}</span></p>
    </>
  );
}

function orderVerdicts(vs: VerdictRecord[], order: string[]) {
  return [...vs].sort((a, b) => (order.indexOf(a.requirement) + 1 || 999) - (order.indexOf(b.requirement) + 1 || 999));
}

function Evidence({ v }: { v: VerdictRecord }) {
  const known = new Set(["requirement", "verdict", "basis", "evidence", "conflict", "value", "unit", "measurements", "references"]);
  const rest = Object.entries(v).filter(([k]) => !known.has(k) && !(k === "conflict_with" && !v.conflict));
  const cited = [...(v.measurements ?? []), ...(v.references ?? [])];
  const hasAny = v.value !== undefined || v.basis || v.evidence || rest.length || cited.length;
  if (!hasAny) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="space-y-0.5 text-xs">
      {v.value !== undefined ? (
        <div className="font-mono text-[13px] text-measured tabular-nums">{fmt(v.value)}{v.unit ? <span className="text-muted-foreground"> {v.unit}</span> : null}</div>
      ) : null}
      {rest.map(([k, val]) => (
        <div key={k} className="font-mono">
          <span className="text-muted-foreground">{k.replace(/_/g, " ")} </span>
          <span className="text-measured tabular-nums">{fmtRel(k, val)}</span>
        </div>
      ))}
      {v.basis ? <div className="text-muted-foreground">{v.basis}</div> : null}
      {v.measurements?.length ? <div className="font-mono break-all text-muted-foreground"><span className="font-sans">measured by </span>{v.measurements.join(", ")}</div> : null}
      {v.references?.length ? <div className="font-mono break-all text-muted-foreground"><span className="font-sans">against </span>{v.references.join(", ")}</div> : null}
      {Array.isArray(v.evidence) && v.evidence.length ? (
        <div className="font-mono text-fail">{v.evidence.join(", ")}</div>
      ) : v.evidence && !Array.isArray(v.evidence) ? (
        <div className="font-mono break-all text-muted-foreground">{typeof v.evidence === "string" ? v.evidence : fmt(v.evidence)}</div>
      ) : null}
    </div>
  );
}

function fmtRel(k: string, v: unknown) {
  if (typeof v === "number" && /error|ratio/.test(k)) return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 }).format(v);
  return fmt(v);
}

function MeasurementValue({ m }: { m: Measurement }) {
  // Unmeasured first: a contract-v1 unmeasured value is null, never 0.
  if (m.status === "unmeasured")
    return (
      <div className="flex flex-col items-end gap-0.5">
        <Verdict v="unmeasured" />
        {m.reason ? <span className="font-sans text-[11px] whitespace-normal text-muted-foreground">{m.reason}</span> : null}
      </div>
    );
  if (m.value !== undefined && m.value !== null) return <>{fmt(m.value)}<span className="ml-1 text-muted-foreground">{m.unit}</span></>;
  const rest = Object.entries(m).filter(([k]) => !["id", "instrument", "note", "unit", "quantity", "status"].includes(k));
  return (
    <div className="space-y-0.5 text-right text-xs">
      {rest.map(([k, v]) => <div key={k}><span className="text-muted-foreground">{k} </span>{fmt(v)}</div>)}
    </div>
  );
}

function Meta({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function GraderLabel({ g, rel }: { g: GraderRecord; rel?: string }) {
  const id = typeof g.grader === "string" ? g.grader : g.grader?.files_sha256 ? `grader ${g.grader.files_sha256.slice(0, 12)}` : null;
  return (
    <span className="text-xs">
      {isContract(g) ? "contract v1" : "legacy record"}
      {id ? <span className="font-mono"> · {id}</span> : null}
      {rel ? <> · <Link href={fileHref(rel)} className="font-mono hover:underline">result.json</Link></> : null}
    </span>
  );
}
