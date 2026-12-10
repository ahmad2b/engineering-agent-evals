import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight, FileText } from "lucide-react";
import { AutoRefresh } from "@/components/action-form";
import { Callout, SectionTitle } from "@/components/evidence";
import { CheckGroups, GateMarks, OtherReadings } from "@/components/evaluation-report";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from "@/components/ui/code-block";
import { CommandLine, ExampleTag, JobLog, JobStages, JobState } from "@/components/workspace-actions";
import { EvaluationTrust, EvidenceFields, VerificationFacts, headline, reviewLink } from "@/components/workspace-evidence";
import { checksOf, uncited } from "@/lib/checks";
import { evaluatorStatus, findProblem, getEvaluation, jobLog, listEvaluations, problemKey, systemOf } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { fileHref, fmtDate } from "@/lib/summary";
import { fileRef, listDirectory } from "@/lib/sources";
import { evaluationOf, resultFromRef, verificationOf } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { summarize } from "../views";

export const metadata = { title: "Evaluation" };

const NEXT: Record<string, string> = {
  "invalid-request": "The evaluator could not accept this request, so nothing was graded. Check the deliverables and inputs against the problem, then evaluate again.",
  "evaluator-failure": "The evaluator failed before producing a result. The log below shows why; evaluate again once the cause is fixed.",
};

const PREVIEW_BYTES = 24_000;
const TEXT = /\.(json|csv|tsv|txt|md|toml|ya?ml|inp|py|sh|cir|net|sp|xml|dat|log)$/i;

function workFiles(dir: string, limit = 60) {
  const out: { name: string; ref: string; text: string | null }[] = [];
  const walk = (current: string) => {
    for (const e of listDirectory(current)) {
      if (out.length >= limit) return;
      const location = path.join(current, e.name);
      if (e.isDirectory()) walk(location);
      else {
        const ref = fileRef(location);
        if (!ref) continue;
        let text: string | null = null;
        try { if (TEXT.test(e.name) && fs.statSync(location).size <= PREVIEW_BYTES) text = fs.readFileSync(location, "utf8"); } catch { /* shown as a link */ }
        out.push({ name: path.relative(dir, location), ref, text });
      }
    }
  };
  walk(dir);
  return out;
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const MARK = (v: string) => cn("h-3 w-1.5 rounded-[1px]", v === "pass" ? "bg-pass" : v === "fail" ? "bg-fail" : "bg-unmeasured/60");

export default async function EvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = getEvaluation(id);
  if (!e) notFound();
  const s = e.submission;
  const result = e.resultRef ? resultFromRef(e.resultRef) : null;
  const running = e.job?.status === "running";
  const log = e.job ? jobLog(e.job.id) : "";
  const problem = findProblem(s.origin === "project" ? `project/${s.problem}` : s.problem);
  const problemHref = s.origin === "project" ? `/author/${s.problem}` : `/problems/${s.problem}`;
  const files = workFiles(path.join(e.dir, "work"));
  const who = systemOf(s);
  const checks = result ? checksOf(result) : [];
  const extra = result ? uncited(result) : { measurements: [], references: [] };
  const evaluation = result ? evaluationOf(result) : null;
  const runs = listEvaluations().filter((x) => x.submission.problem === s.problem && x.submission.origin === s.origin);
  const identityFailed = !!result && e.job?.status === "finished" && e.job.exit_code === 1;
  const gates = checks.filter((c) => c.kind === "gate");
  const failed = gates.filter((c) => c.verdict === "fail").length;
  const unmeasured = gates.filter((c) => c.verdict !== "pass" && c.verdict !== "fail").length;
  const tone = failed ? "border-l-fail" : unmeasured ? "border-l-unmeasured" : "border-l-pass";
  const runName = (x: (typeof runs)[number]) => {
    const w = systemOf(x.submission);
    return w.kind === "example" ? `Example ${x.submission.example_case}` : w.kind === "agent" ? `${w.name}${w.version ? ` ${w.version}` : ""}` : x.submission.label || "Uploaded work";
  };
  const title = presentation(s.problem, {}).title;

  return <>
    <AutoRefresh active={running} />
    <Link href="/evaluate" className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Evaluations
    </Link>

    <header className="mt-2">
      <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-balance">
        {problem ? <Link href={problemHref} className="underline-offset-4 hover:underline">{title}</Link> : title}
        {s.source === "example" ? <ExampleTag /> : null}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {who.kind === "agent" ? <>
          <span className="font-medium text-foreground" title="Reported by the agent, not verified">{who.name}</span>{who.version ? ` ${who.version}` : ""}
          {who.model ? ` · ${who.model}` : ""}{who.client && s.reported?.system ? ` · via ${who.client}` : ""}
        </> : s.source === "example" ? <>Example work: grader test <span className="font-mono text-xs">{s.example_case}</span>{s.example_truth ? `, ${s.example_truth}` : ""}</>
          : <span className="text-foreground">{s.label || "Uploaded work"}</span>}
        {" "}· {fmtDate(s.created_utc)}
      </p>
    </header>

    {/* While it runs, the job is the news. */}
    {e.job && running ? <div className="mt-6 grid gap-4 rounded-lg border p-4">
      <JobStages job={e.job} preparedNow={e.job.prepared || (problem ? (await evaluatorStatus(problem)).prepared : false)} />
      <p className="text-xs text-muted-foreground"><JobState job={e.job} /> · this page updates by itself</p>
    </div> : e.job && !result && !e.error ? <div className="mt-4 grid gap-2">
      <JobState job={e.job} />
      <CommandLine command={e.job.command} />
    </div> : null}

    {result ? <>
      {identityFailed ? <div className="mt-4"><Callout>The client’s identity check failed: the evaluator’s reported identities did not match the problem, work or inputs that were sent. Do not rely on this result; see the log.</Callout></div> : null}

      <section aria-label="Result" className={cn("mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-l-4 px-5 py-4", tone)}>
        <div>
          <p className="text-base font-semibold">{headline(result)}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {gates.length - failed - unmeasured} of {gates.length} must-pass checks pass{failed ? ` · ${failed} failed` : ""}{unmeasured ? ` · ${unmeasured} not measured` : ""}
          </p>
        </div>
        <GateMarks checks={checks} />
      </section>

      <Section title="Checks" aside={<span className="text-xs text-muted-foreground">Bars show how much of each tolerance or limit the work used (the line is the limit); ranges show where the value sits.</span>}>
        <CheckGroups checks={checks} />
        {result.not_measured?.length ? (
          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Not covered by this evaluation:</span>
            {result.not_measured.map((n) => <span key={n} className="rounded-md border border-dashed px-2 py-0.5 text-xs">{n}</span>)}
          </div>
        ) : null}
        <div className="mt-6"><OtherReadings measurements={extra.measurements} references={extra.references} /></div>
      </Section>
    </> : e.error ? <>
      <SectionTitle id="refused">Refused</SectionTitle>
      <Callout><span className="font-mono text-xs">{e.error.kind}</span>: {e.error.message}</Callout>
      <p className="mt-3 max-w-[75ch] text-sm">{NEXT[e.error.kind ?? ""] ?? "Nothing was graded. See the log below."}</p>
    </> : !running ? <div className="mt-4"><Callout>No result was recorded: the job {e.job?.status ?? "record is missing"}. {e.job?.status === "interrupted" ? "The workspace stopped while it ran. " : ""}See the log, then evaluate again.</Callout></div> : null}

    {!running && (!result || e.error) && problem ? <p className="mt-4"><Link className={reviewLink} href={`/evaluate/new?problem=${encodeURIComponent(problemKey(problem))}`}>Evaluate again</Link></p> : null}

    {runs.length > 1 ? (
      <Section title="Runs on this problem" aside={<span className="text-xs text-muted-foreground">{runs.length} in all · newest first</span>}>
        <ul className="divide-y rounded-lg border">
          {runs.slice(0, 12).map((o) => {
            const sum = summarize(o);
            const current = o.id === id;
            const earlier = o.id < id;
            return (
              <li key={o.id} className={cn("grid items-center gap-x-6 gap-y-1 px-4 py-2.5 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_10rem_6rem]", current && "bg-muted/40")}>
                <span className="min-w-0 truncate">
                  {current ? <span className="font-medium">{runName(o)}</span> : <Link href={`/evaluate/${o.id}`} className="underline-offset-4 hover:underline">{runName(o)}</Link>}
                  {current ? <span className="ml-2 text-xs text-muted-foreground">this run</span> : null}
                </span>
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span className="inline-flex gap-0.5">{sum.gates.map((g) => <span key={g.id} className={MARK(g.verdict)} />)}</span>
                  <span className="truncate text-xs text-muted-foreground">{sum.text}</span>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">{fmtDate(o.submission.created_utc)}</span>
                <span className="text-right text-xs">{!current && o.resultRef && result ? (
                  <Link className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground" href={`/evaluate/compare?a=${earlier ? o.id : id}&b=${earlier ? id : o.id}&from=${id}`}>Compare <ArrowRight className="size-3" aria-hidden="true" /></Link>
                ) : null}</span>
              </li>
            );
          })}
        </ul>
      </Section>
    ) : null}

    {e.inputs ? (
      <Section title="Inputs sent">
        <p className="mb-2 text-sm text-muted-foreground">{s.inputs_source}</p>
        <EvidenceFields values={e.inputs} />
      </Section>
    ) : null}

    <Section title="Submitted work" aside={<span className="text-xs text-muted-foreground">{files.length} file{files.length === 1 ? "" : "s"}{fs.existsSync(path.join(e.dir, "evidence")) ? " · execution evidence sent separately" : ""}</span>}>
      {files.length ? (
        <ul className="grid gap-2">
          {files.map((f) => f.text !== null ? (
            <li key={f.ref}>
              <details className="group rounded-lg border">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
                  <FileText className="size-4 text-muted-foreground" aria-hidden="true" /><span className="font-mono text-xs">{f.name}</span>
                </summary>
                <div className="border-t p-3">
                  <CodeBlock size="sm">
                    <CodeBlockHeader className="border-b pb-2"><CodeBlockTitle className="font-mono text-xs">{f.name}</CodeBlockTitle>
                      <CodeBlockActions><Link href={fileHref(f.ref)} className="px-2 text-xs text-muted-foreground hover:text-foreground">Open</Link><CodeBlockCopyButton value={f.text} /></CodeBlockActions>
                    </CodeBlockHeader>
                    <CodeBlockContent lineNumbers className="max-h-96 text-[12.5px]">{f.text}</CodeBlockContent>
                  </CodeBlock>
                </div>
              </details>
            </li>
          ) : (
            <li key={f.ref} className="flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm">
              <FileText className="ml-6 size-4 text-muted-foreground" aria-hidden="true" />
              <Link className={reviewLink} href={fileHref(f.ref)}><span className="font-mono text-xs">{f.name}</span></Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">No files.</p>}
    </Section>

    {result || e.job ? (
      <details className="group mt-12 rounded-lg border">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
          <span className="font-medium">How this was graded</span>
          <span className="text-muted-foreground">· who checked it, qualification and identities{e.job ? ", command" : ""}</span>
        </summary>
        <div className="border-t px-4 pb-5">
          {result ? <>
            {evaluation?.statement ? <p className="mt-4 max-w-[90ch] text-sm text-muted-foreground">{evaluation.statement}</p> : null}
            <VerificationFacts v={verificationOf(result)} />
            {evaluation ? <EvaluationTrust evaluation={evaluation} result={result} /> : null}
            <p className="mt-4"><Link href={fileHref(e.resultRef!)} className={reviewLink}>Open the result record (JSON)</Link></p>
          </> : null}
          {e.job && !running ? <div className="mt-6 grid gap-2"><h3 className="text-sm font-medium">Command</h3><CommandLine command={e.job.command} />
            <p className="text-xs text-muted-foreground">Repeat it from a terminal in the foundation checkout.</p></div> : null}
          <p className="mt-4 font-mono text-xs break-all text-muted-foreground">{e.dir}</p>
        </div>
      </details>
    ) : null}
    {e.job && (running || (!result && !e.error) || log.trim()) ? <JobLog log={log} open={running || (!result && !e.error)} /> : null}
  </>;
}
