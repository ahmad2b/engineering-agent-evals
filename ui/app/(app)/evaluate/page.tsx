import Link from "next/link";
import { ArrowRight, FlaskConical, LibraryBig } from "lucide-react";
import { OriginTag, PageHeader } from "@/components/labels";
import { JobLink, ReadOnlyNote } from "@/components/workspace-actions";
import { buttonVariants } from "@/components/ui/button";
import { activeJob, listEvaluations, systemOf } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { gateCounts, qualificationOf } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";
import { errorWords, qualificationWords } from "@/lib/words";
import { resultFromRef } from "@/lib/workspace";

export const metadata = { title: "Evaluations" };

function Outcome({ e }: { e: ReturnType<typeof listEvaluations>[number] }) {
  const result = e.resultRef ? resultFromRef(e.resultRef) : null;
  if (result) {
    const c = gateCounts(result);
    return <div>
      <div>{c.fail ? <span className="text-fail">{c.fail} must-pass check{c.fail === 1 ? "" : "s"} failed</span>
        : c.unmeasured ? <span className="text-unmeasured">{c.unmeasured} could not be measured</span>
          : <span className="text-pass">All {c.total} must-pass checks pass</span>}</div>
      <div className="text-xs text-muted-foreground">{qualificationWords(qualificationOf(result))}</div>
    </div>;
  }
  if (e.error) return <span>{errorWords(e.error.kind)}</span>;
  if (e.job?.status === "running") return <span className="text-muted-foreground">Running…</span>;
  return <span className="text-muted-foreground">No result ({e.job?.status ?? "no job record"})</span>;
}

export default function EvaluatePage() {
  const enabled = actionsEnabled();
  const evaluations = listEvaluations();
  const running = enabled ? activeJob() : null;
  return <>
    <PageHeader title="Evaluations" actions={enabled ? <Link href="/evaluate/new" className={buttonVariants({ variant: "default" })}>New evaluation</Link> : null}>
      Each evaluation checks one piece of engineering work against a problem: a prepared example, or work from your AI system, a person or another application.
    </PageHeader>
    {!enabled ? <div className="mt-6"><ReadOnlyNote /></div> : null}
    {running ? <p className="mt-6 rounded-md border px-4 py-3 text-sm">Running now: <JobLink job={running} /></p> : null}

    {evaluations.length ? (
      <div className="mt-8 overflow-x-auto rounded-md border">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr className="border-b">
            <th className="px-4 py-2.5 font-medium">Problem</th><th className="px-4 py-2.5 font-medium">Work</th>
            <th className="px-4 py-2.5 font-medium">Outcome</th><th className="px-4 py-2.5 font-medium">Recorded</th></tr></thead>
          <tbody>
            {evaluations.map((e) => {
              const example = e.submission.source === "example";
              return (
                <tr key={e.id} className="relative border-t align-top hover:bg-muted/40">
                  <td className="px-4 py-3">
                    {/* The whole row opens the evaluation; the link carries the accessible name. */}
                    <Link href={`/evaluate/${e.id}`} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                      {presentation(e.submission.problem, {}).title}
                    </Link>
                  </td>
                  <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-2"><OriginTag origin={example ? "example" : "own"} />
                    <span>{example ? "Prepared design" : systemOf(e.submission).kind === "agent" ? `${systemOf(e.submission).name}${systemOf(e.submission).version ? ` ${systemOf(e.submission).version}` : ""}` : e.submission.label || "Uploaded work"}</span></div>
                    {e.inputs ? <div className="mt-0.5 text-xs text-muted-foreground">Own inputs · {e.submission.inputs_source}</div> : null}</td>
                  <td className="px-4 py-3"><Outcome e={e} /></td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(e.submission.created_utc)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    ) : enabled ? (
      <div className="mt-8 rounded-md border border-dashed px-6 py-10 text-center">
        <p className="text-base font-medium">No evaluations yet</p>
        <p className="mx-auto mt-1 max-w-[60ch] text-sm text-muted-foreground">Start with a prepared design to see how a problem is checked, or upload work your system produced.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/evaluate/new" className={buttonVariants({ variant: "default" })}><FlaskConical aria-hidden="true" /> New evaluation</Link>
          <Link href="/problems" className={buttonVariants({ variant: "outline" })}><LibraryBig aria-hidden="true" /> Explore problems</Link>
        </div>
      </div>
    ) : null}
    {evaluations.length ? <p className="mt-4 text-sm text-muted-foreground">To track a system across versions, evaluate it over a <Link href="/workspace" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-foreground">collection <ArrowRight className="size-3" aria-hidden="true" /></Link></p> : null}
  </>;
}
