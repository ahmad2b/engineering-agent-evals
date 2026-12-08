import Link from "next/link";
import { SectionTitle } from "@/components/evidence";
import { ExampleTag, JobLink, ReadOnlyNote } from "@/components/workspace-actions";
import { EvidenceTable, headline, reviewLink } from "@/components/workspace-evidence";
import { activeJob, catalogue, listEvaluations, problemKey } from "@/lib/project";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";
import { resultFromRef } from "@/lib/workspace";

export const metadata = { title: "Evaluate" };

function outcome(e: ReturnType<typeof listEvaluations>[number]) {
  const result = e.resultRef ? resultFromRef(e.resultRef) : null;
  if (result) {
    const status = (result.evaluation as { qualification?: { status?: string } } | undefined)?.qualification?.status;
    return <>{headline(result)}{status ? <div className="text-xs text-muted-foreground">{status}</div> : null}</>;
  }
  if (e.error) return <>Refused: {e.error.kind ?? "error"}</>;
  if (e.job?.status === "running") return <span className="text-muted-foreground">Running</span>;
  return <span className="text-muted-foreground">No result: the job {e.job?.status ?? "is missing"}</span>;
}

export default function EvaluatePage() {
  const enabled = actionsEnabled();
  const evaluations = listEvaluations();
  const running = activeJob();
  return <>
    <h1 className="text-xl font-semibold tracking-tight">Evaluate</h1>
    <p className="mt-2 max-w-[75ch] text-sm text-muted-foreground">
      Evaluate engineering work against a problem: example work shipped with the problem, or work produced by your AI system, a person or another application.
      Each evaluation writes a new record in your project and never changes an earlier one.
    </p>
    {!enabled ? <div className="mt-4"><ReadOnlyNote /></div> : null}
    {running ? <p className="mt-4 text-sm">Running now: <JobLink job={running} /></p> : null}
    <SectionTitle id="problems">Choose a Problem</SectionTitle>
    <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {catalogue().map((p) => <li key={problemKey(p)} className="min-w-0">
        <Link className={reviewLink} href={`/evaluate/new?problem=${encodeURIComponent(problemKey(p))}`}><span className="font-mono text-[13px]">{p.name}</span></Link>
        {p.origin === "project" ? <span className="ml-2 text-xs text-muted-foreground">yours</span> : null}
        <p className="line-clamp-1 text-xs text-muted-foreground">{p.description}</p>
      </li>)}
    </ul>
    <SectionTitle id="evaluations" count={evaluations.length}>Your Evaluations</SectionTitle>
    {evaluations.length ? <EvidenceTable headers={["Recorded", "Problem", "Work", "Outcome"]}>
      {evaluations.map((e) => <tr key={e.id}>
        <td className="whitespace-nowrap text-muted-foreground"><Link className={reviewLink} href={`/evaluate/${e.id}`}>{fmtDate(e.submission.created_utc)}</Link></td>
        <td className="font-mono text-xs">{e.submission.problem}</td>
        <td>{e.submission.source === "example" ? <><ExampleTag /> <span className="font-mono text-xs">{e.submission.example_case}</span></>
          : e.submission.label || "Your work"}
          {e.inputs ? <div className="text-xs text-muted-foreground">Instance inputs · {e.submission.inputs_source}</div> : null}</td>
        <td>{outcome(e)}</td>
      </tr>)}
    </EvidenceTable> : <p className="text-sm text-muted-foreground">None yet. Choose a problem above.</p>}
    {enabled ? <p className="mt-6 text-xs text-muted-foreground">Every job and its command: <Link className={reviewLink} href="/jobs">Jobs</Link>.</p> : null}
  </>;
}
