import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import { GitBranchPlus, GitCompareArrows } from "lucide-react";
import { allProblems, allTrials, getProblem, instruction } from "@/lib/repo";
import { controlsSummary, duration, fileHref, fmtDate, outcome, rawHref, trialHref } from "@/lib/summary";
import { Callout, Code, FileList, Kind, Origin, OutcomeLabel, SectionTitle, Verdict } from "@/components/evidence";
import { buttonVariants } from "@/components/ui/button";
import StlViewer from "@/components/stl-viewer";

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).name };
}

export default async function ProblemPage({ params }: Props) {
  const { name } = await params;
  const p = getProblem(name);
  if (!p) notFound();
  const derived = allProblems().filter((x) => x.parent === p.name);
  const runs = allTrials().filter((t) => t.problem === p.name);
  const reqIds = p.requirements?.map((r) => r.id) ?? [
    ...new Set(p.controls.flatMap((c) => Object.keys(c.result?.verdicts ?? {}))),
  ];
  const stl = p.files.environment.find((f) => f.name.toLowerCase().endsWith(".stl"));
  const ctl = controlsSummary(p);
  const md = p.metadata;
  const html = marked.parse(instruction(p.name), { async: false });

  return (
    <>
      <div className="text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground hover:underline">Problems</Link>
        <span aria-hidden="true"> / </span>
        {p.family}
      </div>
      <div className="mt-1 flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-mono text-xl font-semibold tracking-tight break-words">{p.name}</h1>
          <p className="mt-1 max-w-[80ch] text-pretty text-muted-foreground">{p.description}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href={`/compare?family=${p.family}`} className={buttonVariants({ variant: "outline" })}>
            <GitCompareArrows aria-hidden="true" /> Compare Runs
          </Link>
          <Link href={`/problems/${p.name}/derive`} className={buttonVariants({ variant: "outline" })}>
            <GitBranchPlus aria-hidden="true" /> Derive Version
          </Link>
        </div>
      </div>

      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <Meta k="Version"><span className="font-mono">{p.version}</span></Meta>
        <Meta k="Split">{md.split ?? <span className="text-unmeasured">unrecorded</span>}</Meta>
        <Meta k="Licence">{md.source_license ?? <span className="text-unmeasured">unrecorded</span>}</Meta>
        <Meta k="Discipline">{p.keywords.join(", ") || "—"}</Meta>
        <Meta k="Agent time limit">{p.agentTimeoutSec ? duration(p.agentTimeoutSec) : "—"}</Meta>
        <Meta k="Network">{p.network?.mode ?? "—"}</Meta>
      </dl>

      {p.parent ? (
        <div className="mt-5 rounded-md border border-l-2 border-l-lineage px-4 py-3 text-sm">
          <div>
            Derived from{" "}
            <Link href={`/problems/${p.parent}`} className="font-mono font-medium hover:underline">{p.parent}</Link>
            {" "}with {p.changes.length} change{p.changes.length === 1 ? "" : "s"}:
          </div>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-muted-foreground marker:text-lineage">
            {p.changes.map((c, i) => <li key={i}>{c}</li>)}
          </ol>
        </div>
      ) : null}
      {derived.length ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Derived versions:{" "}
          {derived.map((d, i) => (
            <span key={d.name}>
              {i ? ", " : ""}
              <Link href={`/problems/${d.name}`} className="font-mono text-foreground hover:underline">{d.name}</Link>
            </span>
          ))}
        </p>
      ) : null}
      {md.known_limits ? (
        <div className="mt-3"><Callout tone="info"><span className="font-medium">Known limits.</span> {md.known_limits}</Callout></div>
      ) : null}

      <nav aria-label="Sections" className="sticky top-12 z-30 -mx-4 mt-6 border-b bg-background/90 px-4 backdrop-blur sm:-mx-6 sm:px-6">
        <ul className="flex gap-4 overflow-x-auto py-2 text-sm text-muted-foreground">
          {[["instruction", "Instruction"], ["requirements", "Requirements"], ["controls", "Controls"], ["inputs", "Inputs"], ["method", "Grader & Reference"], ["runs", `Runs (${runs.length})`], ["provenance", "Provenance"]].map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="whitespace-nowrap hover:text-foreground">{label}</a></li>
          ))}
        </ul>
      </nav>

      <SectionTitle id="instruction">Instruction</SectionTitle>
      <details className="group rounded-md border">
        <summary className="cursor-pointer px-4 py-2 text-sm text-muted-foreground select-none hover:text-foreground">
          What the agent is told · <span className="font-mono">instruction.md</span>
        </summary>
        <div className="prose-eval border-t px-4 py-3" dangerouslySetInnerHTML={{ __html: html }} />
      </details>

      <SectionTitle id="requirements" count={p.requirements?.length} aside={<>Declared in <Link href={fileHref(`problems/${p.name}/tests/grade.py`)} className="font-mono hover:underline">tests/grade.py</Link></>}>
        Requirements
      </SectionTitle>
      {p.requirements ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="px-3 py-2 font-medium">Requirement</th>
                <th className="px-3 py-2 font-medium">Kind</th>
                <th className="px-3 py-2 font-medium">Origin</th>
                <th className="px-3 py-2 font-medium">Exercised by controls</th>
              </tr>
            </thead>
            <tbody>
              {p.requirements.map((r) => {
                const targeted = p.controls.filter((c) => r.id in c.expect);
                return (
                  <tr key={r.id} className="border-t align-top">
                    <td className="px-3 py-2">
                      <div className="font-mono text-xs text-muted-foreground">{r.id}</div>
                      <div className="text-pretty">{r.statement}</div>
                    </td>
                    <td className="px-3 py-2"><Kind k={r.kind} /></td>
                    <td className="px-3 py-2"><Origin o={r.origin} /></td>
                    <td className="px-3 py-2 text-xs">
                      {targeted.length ? (
                        <span className="font-mono text-muted-foreground">{targeted.map((c) => c.case).join(", ")}</span>
                      ) : r.kind === "objective" ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className="text-unmeasured">no control targets this</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Callout>Could not read <Code>REQUIREMENTS</Code> from <Code>tests/grade.py</Code>. Open the grader to see what it checks.</Callout>
      )}
      {p.notMeasured.length ? (
        <div className="mt-3 text-sm">
          <div className="flex items-center gap-2 font-medium"><Verdict v="unmeasured" /> Not measured by this grader</div>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {p.notMeasured.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
      ) : null}

      <SectionTitle
        id="controls"
        count={ctl.total}
        aside={p.controlsRun ? <>Run {fmtDate(p.controlsRun.date_utc)} · <span className="font-mono" title={p.controlsRun.verifier_image_id}>{p.controlsRun.verifier_image_id?.slice(7, 19)}</span></> : undefined}
      >
        Grader Controls
      </SectionTitle>
      <p className="mb-3 max-w-[90ch] text-sm text-muted-foreground">
        Known-good and deliberately broken deliverables run through this grader. A ringed verdict is the one the case is designed to trigger.
      </p>
      {!p.controlsRun && ctl.total ? (
        <div className="mb-3"><Callout>Controls have not been run. Run <Code>python3 scripts/check_controls.py problems/{p.name}</Code>.</Callout></div>
      ) : null}
      {ctl.total ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="sticky left-0 bg-background px-3 py-2 text-left align-bottom font-medium">Case</th>
                {reqIds.map((id) => (
                  <th key={id} className="px-1 py-2 align-bottom font-mono font-normal">
                    <span className="block max-h-40 [writing-mode:vertical-rl] rotate-180 whitespace-nowrap">{id}</span>
                  </th>
                ))}
                <th className="px-3 py-2 text-left align-bottom font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {p.controls.map((c) => (
                <tr key={c.case} className="border-t">
                  <td className="sticky left-0 max-w-[300px] bg-background px-3 py-1.5">
                    <Link href={fileHref(c.files[0]?.rel ?? "")} className="font-mono text-[13px] hover:underline">{c.case}</Link>
                    <div className="truncate text-xs text-muted-foreground" title={c.truth}>{c.truth}</div>
                  </td>
                  {reqIds.map((id) => {
                    const expected = id in c.expect;
                    const got = c.result?.verdicts[id];
                    const mismatch = c.result?.mismatches.some((m) => m.startsWith(id + ":"));
                    return (
                      <td key={id} className="px-1 py-1.5 text-center" title={`${id}: ${got ?? "not run"}${expected ? ` (designed to be ${c.expect[id]})` : ""}`}>
                        {c.result ? (
                          <span className="inline-flex flex-col items-center gap-0.5">
                            <Verdict v={got} compact className={expected ? "ring-2 ring-foreground/70 ring-offset-1 ring-offset-background" : got === "pass" ? "opacity-60" : undefined} />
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
        <p className="text-sm text-muted-foreground">No controls. Without them there is no evidence the grader accepts valid work or rejects invalid work.</p>
      )}

      <SectionTitle id="inputs" count={p.files.environment.length}>Inputs</SectionTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <FileList files={p.files.environment} />
          <div className="text-sm">
            <span className="text-muted-foreground">Deliverables collected: </span>
            <span className="font-mono">{p.deliverables.join(", ") || "—"}</span>
          </div>
        </div>
        {stl ? <StlViewer url={rawHref(stl.rel)} label={stl.name} /> : null}
      </div>

      <SectionTitle id="method">Grader & Reference Solution</SectionTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-medium">Grader <span className="font-normal text-muted-foreground">tests/</span></h3>
          <FileList files={p.files.tests} />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium">Reference solution <span className="font-normal text-muted-foreground">solution/ · never given to agents</span></h3>
          <FileList files={p.files.solution} />
        </div>
      </div>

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
                <tr key={t.dir} className="border-t hover:bg-muted/30">
                  <td className="px-3 py-2"><Link href={trialHref(t)} className="font-mono text-[13px] hover:underline">{t.job}</Link></td>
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

      <SectionTitle id="provenance">Provenance</SectionTitle>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
        {Object.entries(md).filter(([k]) => !["changes", "known_limits"].includes(k)).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 break-words">{/^https?:\/\//.test(v) ? <a href={v} className="underline-offset-2 hover:underline">{v}</a> : v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Meta({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

