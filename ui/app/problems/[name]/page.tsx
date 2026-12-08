import type { Metadata } from "next";
import path from "node:path";
import { QualificationRecord } from "@/components/workspace-evidence";
import { controlRecord } from "@/lib/workspace";
import { ROOT } from "@/lib/sources";
import { findProblem } from "@/lib/project";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import { ArrowRight, GitBranchPlus, GitCompareArrows } from "lucide-react";
import { allGradings, allProblems, allTrials, getProblem, instruction, type Problem, type Trial } from "@/lib/repo";
import { humanTitle, problemView, quantitiesFor, type Param, type ProblemView } from "@/lib/engineering";
import { contractLimitText, controlsSummary, duration, fileHref, fmtDate, outcome, rawHref, trialHref } from "@/lib/summary";
import { Callout, Code, FileList, Kind, Origin, OutcomeLabel, SectionTitle, Verdict } from "@/components/evidence";
import { buttonVariants } from "@/components/ui/button";
import StlViewer from "@/components/stl-viewer";
import { Schematic } from "@/components/schematic";
import { QuantityGauge, formatValue } from "@/components/quantity";
import { RequirementStrip } from "@/components/requirement-strip";

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).name };
}

export default async function ProblemPage({ params }: Props) {
  const { name } = await params;
  const p = getProblem(name);
  if (!p) notFound();
  const view = problemView(p);
  const derived = allProblems().filter((x) => x.parent === p.name);
  // Gradings against this problem (including re-grades of runs of other versions), then launches that never got graded.
  const graded = allGradings().filter((t) => t.problem === p.name);
  const runs = [...graded, ...allTrials().filter((t) => !t.grader && t.problem === p.name)];
  const latest = graded[0];
  const stl = p.files.environment.find((f) => f.name.toLowerCase().endsWith(".stl"));
  const qualification = controlRecord(path.join(ROOT, "problems", p.name));
  const html = marked.parse(instruction(p.name), { async: false });

  return (
    <>
      {/* Identity: what this problem is, in the engineer's terms */}
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-[min(100%,22rem)] flex-1">
          <div className="text-sm text-muted-foreground">{(view?.discipline ?? p.keywords.slice(0, 2)).join(" · ")}</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{humanTitle(p, view)}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-mono text-muted-foreground">{p.name}</span>
            <span className={p.parent ? "rounded-sm border border-lineage/40 px-1.5 text-xs text-lineage" : "rounded-sm border px-1.5 text-xs text-muted-foreground"}>
              {p.parent ? `${p.version} of ${p.parent}` : "original"}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {findProblem(p.name) ? <Link href={`/evaluate/new?problem=${encodeURIComponent(p.name)}`} className={buttonVariants({ variant: "default" })}>Evaluate</Link> : null}
          <Link href={`/compare?family=${p.family}`} className={buttonVariants({ variant: "outline" })}>
            <GitCompareArrows aria-hidden="true" /> Compare Runs
          </Link>
          <Link href={`/problems/${p.name}/derive`} className={buttonVariants({ variant: "outline" })}>
            <GitBranchPlus aria-hidden="true" /> Derive Version
          </Link>
        </div>
      </div>
      <p className="mt-3 max-w-[85ch] text-pretty text-muted-foreground">{p.description}</p>

      {/* The problem and its latest outcome, side by side */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-label="Problem definition" className="min-w-0 space-y-5">
          {view?.schematic ? (
            <div className="rounded-md border p-4">
              <Schematic s={view.schematic} />
            </div>
          ) : stl ? (
            <StlViewer url={rawHref(stl.rel)} label={stl.name} />
          ) : null}
          {view?.params.length ? <Parameters params={view.params} /> : null}
          {!view ? (
            <p className="text-sm text-muted-foreground">
              No engineering view for the <span className="font-mono">{p.family}</span> family yet. Requirements, controls and files are below.
            </p>
          ) : null}
        </section>
        <LatestEvaluation p={p} view={view} latest={latest} graded={graded} failed={runs.length - graded.length} />
      </div>

      {p.parent ? <Lineage p={p} /> : null}
      {derived.length ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Derived from this problem:{" "}
          {derived.map((d, i) => (
            <span key={d.name}>
              {i ? ", " : ""}
              <Link href={`/problems/${d.name}`} className="font-mono text-foreground hover:underline">{d.name}</Link>
            </span>
          ))}
        </p>
      ) : null}

      <nav aria-label="Sections" className="sticky top-12 z-30 -mx-4 mt-8 border-b bg-background/90 px-4 backdrop-blur sm:-mx-6 sm:px-6">
        <ul className="flex gap-4 overflow-x-auto py-2 text-sm text-muted-foreground">
          {[["task", "Task"], ["requirements", "Requirements"], ["controls", "Grader Controls"], ["runs", `Runs (${runs.length})`], ["files", "Files & Provenance"]].map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="whitespace-nowrap hover:text-foreground">{label}</a></li>
          ))}
        </ul>
      </nav>

      <SectionTitle id="task">Task</SectionTitle>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <details className="rounded-md border">
          <summary className="cursor-pointer px-4 py-2 text-sm text-muted-foreground select-none hover:text-foreground">
            Full instruction given to the agent
          </summary>
          <div className="prose-eval border-t px-4 py-3" dangerouslySetInnerHTML={{ __html: html }} />
        </details>
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Deliverables collected</dt>
            <dd className="font-mono">{p.deliverables.join(", ") || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Inputs</dt>
            <dd className="font-mono">{p.files.environment.filter((f) => f.name !== "Dockerfile").map((f) => f.name).join(", ") || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Agent limits</dt>
            <dd>{p.agentTimeoutSec ? duration(p.agentTimeoutSec) : "—"} · network {p.network?.mode ?? "—"}</dd>
          </div>
        </dl>
      </div>

      <Requirements p={p} />
      <Controls p={p} />
      {qualification?.instances?.length ? <QualificationRecord record={qualification} /> : null}
      <Runs runs={runs} p={p} />

      <SectionTitle id="files">Files & Provenance</SectionTitle>
      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div>
          <h3 className="mb-2 text-sm font-medium">Inputs <span className="font-normal text-muted-foreground">environment/</span></h3>
          <FileList files={p.files.environment} />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium">Grader <span className="font-normal text-muted-foreground">tests/</span></h3>
          <FileList files={p.files.tests} />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium">Reference solution <span className="font-normal text-muted-foreground">never given to agents</span></h3>
          <FileList files={p.files.solution} />
        </div>
      </div>
      {p.metadata.known_limits ? <div className="mt-5"><Callout tone="info"><span className="font-medium">Known limits.</span> {p.metadata.known_limits}</Callout></div> : null}
      <dl className="mt-5 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
        {Object.entries(p.metadata).filter(([k]) => !["changes", "known_limits"].includes(k)).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k.replace(/_/g, " ")}</dt>
            <dd className="min-w-0 break-words">{/^https?:\/\//.test(v) ? <a href={v} className="underline-offset-2 hover:underline">{v}</a> : v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Parameters({ params }: { params: Param[] }) {
  const groups = [...new Set(params.map((x) => x.group ?? "Parameters"))];
  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {groups.map((g) => (
        <div key={g}>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">{g}</h3>
          <dl className="divide-y">
            {params.filter((x) => (x.group ?? "Parameters") === g).map((x) => (
              <div key={x.label} className="flex items-baseline justify-between gap-3 py-1 text-sm" title={`From ${x.source}`}>
                <dt className="min-w-0 truncate">{x.label}</dt>
                <dd className="shrink-0 font-mono tabular-nums">
                  {formatValue(x.value)}
                  {x.unit ? <span className="text-muted-foreground"> {x.unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Read from{" "}
        {[...new Set(params.map((x) => x.source))].map((s, i) => (
          <span key={s}>
            {i ? ", " : ""}
            <Link href={fileHref(s)} className="font-mono hover:text-foreground hover:underline">{s.split("/").slice(2).join("/")}</Link>
          </span>
        ))}
      </p>
    </div>
  );
}

function LatestEvaluation({ p, view, latest, graded, failed }: { p: Problem; view: ProblemView | null; latest?: Trial; graded: Trial[]; failed: number }) {
  if (!latest?.grader) {
    return (
      <section aria-labelledby="latest" className="rounded-md border p-4">
        <h2 id="latest" className="text-sm font-medium">Latest evaluation</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Not evaluated yet{failed ? ` (${failed} launch${failed === 1 ? "" : "es"} never reached the task)` : ""}. Run an agent with{" "}
          <Code>harbor run -p problems/{p.name} -a &lt;agent&gt; -o runs</Code>.
        </p>
      </section>
    );
  }
  const g = latest.grader;
  const qs = quantitiesFor(view, g);
  return (
    <section aria-labelledby="latest" className="min-w-0 rounded-md border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="latest" className="text-sm font-medium">Latest evaluation</h2>
        <span className="text-xs text-muted-foreground">
          {latest.agent} {latest.model?.split("/").pop()} · {fmtDate(latest.startedAt)}
          {graded.length > 1 ? ` · 1 of ${graded.length} graded runs` : " · 1 run"}
        </span>
      </div>
      <div className="mt-2"><OutcomeLabel o={outcome(latest)} className="text-base font-medium" /></div>
      {latest.grading !== "verifier" ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Re-graded (<span className="font-mono">{latest.grading}</span>) from a run of <span className="font-mono">{latest.taskProblem}</span>.
        </p>
      ) : null}
      <div className="mt-3"><RequirementStrip g={g} /></div>
      {qs.length ? (
        <div className="mt-5 space-y-5 border-t pt-4">
          {qs.map((q) => <QuantityGauge key={q.id} q={q} />)}
        </div>
      ) : null}
      {g.not_measured?.length ? (
        <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
          <span className="text-unmeasured">Not measured:</span> {g.not_measured.join("; ")}.
        </p>
      ) : null}
      <Link href={trialHref(latest)} className="mt-4 inline-flex items-center gap-1 text-sm hover:underline">
        Open run <span className="font-mono text-muted-foreground">{latest.job}</span> <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}

function Lineage({ p }: { p: Problem }) {
  return (
    <section aria-label="Changes from parent" className="mt-6 rounded-md border border-l-2 border-l-lineage px-4 py-3 text-sm">
      <div>
        <span className="text-muted-foreground">Changes from </span>
        <Link href={`/problems/${p.parent}`} className="font-mono font-medium hover:underline">{p.parent}</Link>
      </div>
      <ol className="mt-1.5 grid gap-x-6 gap-y-1 md:grid-cols-2">
        {p.changes.map((c, i) => (
          <li key={i} className="flex gap-2">
            <span className="font-mono text-xs leading-5 text-lineage">{i + 1}</span>
            <span className="text-pretty">{c}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Requirements({ p }: { p: Problem }) {
  return (
    <>
      <SectionTitle id="requirements" count={p.requirements?.length} aside={<>Declared in <Link href={fileHref(`problems/${p.name}/tests/requirements.json`)} className="font-mono hover:underline">tests/requirements.json</Link></>}>
        Requirements
      </SectionTitle>
      {p.requirements ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="px-3 py-2 font-medium">Requirement</th>
                <th className="px-3 py-2 font-medium">Limit</th>
                <th className="px-3 py-2 font-medium">Kind</th>
                <th className="px-3 py-2 font-medium">Origin</th>
                <th className="px-3 py-2 font-medium">Tested by controls</th>
              </tr>
            </thead>
            <tbody>
              {p.requirements.map((r) => {
                const targeted = p.controls.filter((c) => r.id in c.expect);
                return (
                  <tr key={r.id} id={`req-${r.id}`} className="border-t align-top">
                    <td className="px-3 py-2">
                      <div className="font-mono text-xs text-muted-foreground">{r.id}</div>
                      <div className="text-pretty">{r.statement}</div>
                      {r.depends_on?.length ? (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Unmeasured unless <span className="font-mono">{r.depends_on.join(", ")}</span> pass{r.depends_on.length === 1 ? "es" : ""}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{contractLimitText(r.limit) ?? <span className="font-sans text-muted-foreground">judged by statement</span>}</td>
                    <td className="px-3 py-2"><Kind k={r.kind} /></td>
                    <td className="px-3 py-2"><Origin o={r.origin} /></td>
                    <td className="px-3 py-2 text-xs">
                      {targeted.length ? (
                        <span className="font-mono text-muted-foreground">{targeted.map((c) => c.case).join(", ")}</span>
                      ) : r.kind === "objective" ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className="text-unmeasured">none</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Callout>This problem has no readable <Code>tests/requirements.json</Code>. Open the grader to see what it checks.</Callout>
      )}
      {p.notMeasured.length ? (
        <div className="mt-3 text-sm">
          <div className="flex items-center gap-2 font-medium"><Verdict v="unmeasured" /> Not measured by this grader</div>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {p.notMeasured.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
      ) : null}
    </>
  );
}

function Controls({ p }: { p: Problem }) {
  const ctl = controlsSummary(p);
  const reqIds = p.requirements?.map((r) => r.id) ?? [...new Set(p.controls.flatMap((c) => Object.keys(c.result?.verdicts ?? {})))];
  return (
    <>
      <SectionTitle
        id="controls"
        count={ctl.total}
        aside={p.controlsRun ? <>Run {fmtDate(p.controlsRun.date_utc)} · <span className="font-mono" title={p.controlsRun.verifier_image_id}>{p.controlsRun.verifier_image_id?.slice(7, 19)}</span></> : undefined}
      >
        Grader Controls
      </SectionTitle>
      <p className="mb-3 max-w-[90ch] text-sm text-muted-foreground">
        Known-good and deliberately broken deliverables run through this grader. A ringed cell is the verdict the case is built to trigger.
      </p>
      {!p.controlsRun && ctl.total ? (
        <div className="mb-3"><Callout>Controls have not been run, so this grader is unvalidated. Run <Code>python3 scripts/check_controls.py problems/{p.name}</Code>.</Callout></div>
      ) : null}
      {ctl.total ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="sticky left-0 bg-background px-3 py-2 text-left align-bottom font-medium">Case</th>
                {reqIds.map((id) => (
                  <th key={id} className="px-1 py-2 align-bottom font-mono font-normal">
                    <span className="block max-h-40 rotate-180 whitespace-nowrap [writing-mode:vertical-rl]">{id}</span>
                  </th>
                ))}
                <th className="px-3 py-2 text-left align-bottom font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {p.controls.map((c) => (
                <tr key={c.case} className="border-t">
                  <td className="sticky left-0 max-w-[300px] bg-background px-3 py-1.5">
                    {c.files.length ? (
                      <Link href={fileHref(c.files[0].rel)} className="font-mono text-[13px] hover:underline">{c.case}</Link>
                    ) : (
                      <span className="font-mono text-[13px]" title="This case has no deliverable files">{c.case}</span>
                    )}
                    <div className="truncate text-xs text-muted-foreground" title={c.truth}>{c.truth}</div>
                  </td>
                  {reqIds.map((id) => {
                    const expected = id in c.expect;
                    const got = c.result?.verdicts[id];
                    const mismatch = c.result?.mismatches.some((m) => m.startsWith(id + ":"));
                    return (
                      <td key={id} className="px-1 py-1.5 text-center" title={`${id}: ${got ?? "not run"}${expected ? ` (built to be ${c.expect[id]})` : ""}`}>
                        {c.result ? (
                          <span className="inline-flex flex-col items-center gap-0.5">
                            <Verdict v={got} compact className={expected ? "ring-2 ring-foreground/70 ring-offset-1 ring-offset-background" : got === "pass" ? "opacity-50" : undefined} />
                            {c.result.conflicts.includes(id) ? <span className="text-[10px] font-medium text-fail">conflict</span> : null}
                            {mismatch ? <span className="text-[10px] font-medium text-fail">unexpected</span> : null}
                          </span>
                        ) : expected ? (
                          <span className="font-mono text-xs text-muted-foreground">{c.expect[id]}?</span>
                        ) : null}
                      </td>
                    );
                  })}
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    {c.result ? (
                      c.result.ok ? <span className="text-pass">as designed</span> : <span className="text-fail">{c.result.mismatches.length} mismatch{c.result.mismatches.length === 1 ? "" : "es"}</span>
                    ) : (
                      <span className="text-unmeasured">not run</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No controls. Without them there is no evidence this grader accepts valid work or rejects invalid work.</p>
      )}
    </>
  );
}

function Runs({ runs, p }: { runs: Trial[]; p: Problem }) {
  return (
    <>
      <SectionTitle id="runs" count={runs.length}>Runs</SectionTitle>
      {runs.length ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="px-3 py-2 font-medium">Job</th>
                <th className="px-3 py-2 font-medium">System</th>
                <th className="px-3 py-2 font-medium">Started</th>
                <th className="px-3 py-2 text-right font-medium">Agent time</th>
                <th className="px-3 py-2 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((t) => (
                <tr key={`${t.dir}:${t.grading}`} className="border-t hover:bg-muted/30">
                  <td className="px-3 py-2">
                    <Link href={trialHref(t)} className="font-mono text-[13px] hover:underline">{t.job}</Link>
                    {t.grading && t.grading !== "verifier" ? <div className="text-xs text-muted-foreground">re-graded · <span className="font-mono">{t.grading}</span></div> : null}
                  </td>
                  <td className="px-3 py-2">{t.agent} <span className="text-muted-foreground">{t.model}</span></td>
                  <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{fmtDate(t.startedAt)}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{duration(t.agentSeconds)}</td>
                  <td className="px-3 py-2"><OutcomeLabel o={outcome(t)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No runs yet. Start one with <Code>harbor run -p problems/{p.name} -a &lt;agent&gt; -o runs</Code>.</p>
      )}
    </>
  );
}
