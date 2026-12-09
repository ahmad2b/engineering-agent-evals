import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/action-form";
import { Callout, SectionTitle } from "@/components/evidence";
import { CommandLine, ExampleTag, JobLog, JobStages, JobState } from "@/components/workspace-actions";
import { EvidenceFields, ResultEvidence, reviewLink } from "@/components/workspace-evidence";
import { evaluatorStatus, findProblem, getEvaluation, jobLog, listEvaluations, problemKey, systemOf } from "@/lib/project";
import { fileHref, fmtDate } from "@/lib/summary";
import { fileRef, listDirectory } from "@/lib/sources";
import { resultFromRef } from "@/lib/workspace";
import { presentation } from "@/lib/presentation";

export const metadata = { title: "Evaluation" };

const NEXT: Record<string, string> = {
  "invalid-request": "The evaluator could not accept this request, so nothing was graded. Check the deliverables and inputs against the problem, then evaluate again.",
  "evaluator-failure": "The evaluator failed before producing a result. The log below shows why; evaluate again once the cause is fixed.",
};

function workFiles(dir: string, limit = 60) {
  const out: { name: string; ref: string }[] = [];
  const walk = (current: string) => {
    for (const e of listDirectory(current)) {
      if (out.length >= limit) return;
      const location = path.join(current, e.name);
      if (e.isDirectory()) walk(location);
      else {
        const ref = fileRef(location);
        if (ref) out.push({ name: path.relative(dir, location), ref });
      }
    }
  };
  walk(dir);
  return out;
}

export default async function EvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = getEvaluation(id);
  if (!e) notFound();
  const s = e.submission;
  const result = e.resultRef ? resultFromRef(e.resultRef) : null;
  const running = e.job?.status === "running";
  const log = e.job ? jobLog(e.job.id) : "";
  const problem = findProblem(s.origin === "project" ? `project/${s.problem}` : s.problem);
  const files = workFiles(path.join(e.dir, "work"));
  const who = systemOf(s);
  const others = result ? listEvaluations().filter((x) => x.id !== id && x.submission.problem === s.problem && x.submission.origin === s.origin && x.resultRef) : [];
  const identityFailed = !!result && e.job?.status === "finished" && e.job.exit_code === 1;
  return <>
    <AutoRefresh active={running} />
    <Link className="text-sm text-muted-foreground hover:text-foreground hover:underline" href="/evaluate">Evaluations</Link>
    <h1 className="mt-2 flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-balance">
      <span>{presentation(s.problem, {}).title}</span>{s.source === "example" ? <ExampleTag /> : null}
    </h1>
    {s.origin === "library" ? <Link className="text-sm text-muted-foreground hover:text-foreground hover:underline" href={`/problems/${s.problem}?tab=results&a=${encodeURIComponent(e.resultRef ?? "")}`}>See it among this problem’s results</Link> : null}
    {who.kind === "agent" ? <p className="mt-1 text-sm">
      Submitted by <span className="font-medium">{who.name}</span>{who.version ? ` ${who.version}` : ""}{who.model ? ` · model ${who.model}` : ""}
      {who.client && s.reported?.system ? <span className="text-muted-foreground"> · via {who.client}</span> : null}
      <span className="text-muted-foreground" title="Identity is metadata reported by the agent, not verified"> · as reported</span>
    </p> : null}
    <p className="mt-1 text-sm text-muted-foreground">
      {s.source === "example" ? <>Example work: control case <span className="font-mono text-xs">{s.example_case}</span>{s.example_truth ? `, ${s.example_truth}` : ""}</> : s.label || "Your work"}
      {" "}· {fmtDate(s.created_utc)}
    </p>

    {/* While it runs, the job is the news; once finished, the result is, and how it was run moves below. */}
    {e.job && running ? <div className="mt-6 grid gap-4 rounded-md border p-4">
      <JobStages job={e.job} preparedNow={e.job.prepared || (problem ? (await evaluatorStatus(problem)).prepared : false)} />
      <p className="text-xs text-muted-foreground"><JobState job={e.job} /> · this page updates by itself</p>
    </div> : e.job && !result && !e.error ? <div className="mt-4 grid gap-2">
      <JobState job={e.job} />
      <CommandLine command={e.job.command} />
    </div> : null}

    {result ? <>
      {identityFailed ? <div className="mt-4"><Callout>The client’s identity check failed: the evaluator’s reported identities did not match the problem, work or inputs that were sent. Do not rely on this result; see the log.</Callout></div> : null}
      <ResultEvidence result={result} file={e.resultRef!} />
    </> : e.error ? <>
      <SectionTitle id="refused">Refused</SectionTitle>
      <Callout><span className="font-mono text-xs">{e.error.kind}</span>: {e.error.message}</Callout>
      <p className="mt-3 max-w-[75ch] text-sm">{NEXT[e.error.kind ?? ""] ?? "Nothing was graded. See the log below."}</p>
    </> : !running ? <div className="mt-4"><Callout>No result was recorded: the job {e.job?.status ?? "record is missing"}. {e.job?.status === "interrupted" ? "The workspace stopped while it ran. " : ""}See the log, then evaluate again.</Callout></div> : null}

    {others.length ? <>
      <SectionTitle id="compare" count={others.length}>Compare with another evaluation</SectionTitle>
      <ul className="grid gap-1 text-sm">
        {others.slice(0, 12).map((o) => {
          const w = systemOf(o.submission);
          const earlier = o.id < id;
          return <li key={o.id}><Link className={reviewLink} href={`/evaluate/compare?a=${earlier ? o.id : id}&b=${earlier ? id : o.id}`}>
            {w.kind === "example" ? `Example ${o.submission.example_case}` : w.kind === "agent" ? `${w.name}${w.version ? ` ${w.version}` : ""}` : o.submission.label || "Uploaded work"}
          </Link> <span className="text-muted-foreground">· {fmtDate(o.submission.created_utc)}</span></li>;
        })}
      </ul>
    </> : null}

    {!running && (!result || e.error) && problem ? <p className="mt-4"><Link className={reviewLink} href={`/evaluate/new?problem=${encodeURIComponent(problemKey(problem))}`}>Evaluate again</Link></p> : null}

    {e.inputs ? <>
      <SectionTitle id="inputs">Instance inputs sent</SectionTitle>
      <p className="mb-2 text-sm text-muted-foreground">{s.inputs_source}</p>
      <EvidenceFields values={e.inputs} />
    </> : null}
    <SectionTitle id="work" count={files.length}>Submitted work</SectionTitle>
    {files.length ? <ul className="grid gap-1 text-sm">{files.map((f) => <li key={f.ref}><Link className={reviewLink} href={fileHref(f.ref)}><span className="font-mono text-xs">{f.name}</span></Link></li>)}</ul>
      : <p className="text-sm text-muted-foreground">No files.</p>}
    {fs.existsSync(path.join(e.dir, "evidence")) ? <p className="mt-2 text-xs text-muted-foreground">Execution evidence was sent separately from the work.</p> : null}
    <p className="mt-2 font-mono text-xs break-all text-muted-foreground">{e.dir}</p>
    {e.job && !(running || (!result && !e.error)) ? <details className="mt-8 rounded-md border">
      <summary className="cursor-pointer px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground">How this was run · <JobState job={e.job} /></summary>
      <div className="grid gap-2 border-t p-4"><CommandLine command={e.job.command} /><p className="text-xs text-muted-foreground">Repeat it from a terminal in the foundation checkout.</p></div>
    </details> : null}
    {e.job ? <JobLog log={log} open={running || (!result && !e.error)} /> : null}
  </>;
}
