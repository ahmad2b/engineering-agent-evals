import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AutoRefresh } from "@/components/action-form";
import { Callout } from "@/components/evidence";
import { CommandLine, JobLog, JobStages, JobState, stageOf } from "@/components/workspace-actions";
import { buttonVariants } from "@/components/ui/button";
import { evaluatorStatus, findProblem, getJob, jobLog } from "@/lib/project";
import { fileRef } from "@/lib/sources";
import { workspaceHref } from "@/lib/workspace";

export const metadata = { title: "Job" };

const KIND: Record<string, string> = { evaluate: "Evaluation", prepare: "Evaluator preparation", "collection-run": "Version evaluation", compare: "Version comparison", qualify: "Problem qualification" };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = getJob(id);
  if (!job) notFound();
  const log = jobLog(job.id);
  const running = job.status === "running";
  const o = job.outcome;
  const comparisonRef = o.comparison ? fileRef(o.comparison) : null;
  const [baseline, candidate] = (() => {
    const i = job.argv.indexOf("compare");
    return i >= 0 ? [job.argv[i + 1], job.argv[i + 2]] : [];
  })();
  const runId = (dir?: string) => dir?.split("/").slice(-3).join("/") ?? "";
  const next = o.evaluation ? { href: `/evaluate/${o.evaluation}`, label: "Open the evaluation" }
    : job.kind === "collection-run" && o.collection && o.run ? { href: workspaceHref({ collection: o.collection, run: o.run }, "/run"), label: "Open the version’s results" }
      : job.kind === "compare" && o.collection && comparisonRef ? { href: workspaceHref({ collection: o.collection, baseline: runId(baseline), candidate: runId(candidate), artifact: comparisonRef }, "/compare"), label: "Open the comparison" }
        : job.kind === "prepare" && o.problem ? { href: `/evaluate/new?problem=${encodeURIComponent(o.problem)}`, label: "Evaluate work for this problem" }
          : job.kind === "qualify" && o.problem ? { href: `/author/${o.problem.replace(/^project\//, "")}`, label: "Back to the problem" } : null;
  const problem = job.kind === "prepare" && o.problem ? findProblem(o.problem) : null;
  const preparedNow = running && problem ? (await evaluatorStatus(problem)).prepared : undefined;
  return <>
    <AutoRefresh active={running} />
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <Link href="/evaluate" className="hover:text-foreground hover:underline">Evaluations</Link><span className="px-1.5">/</span>
      <Link href="/jobs" className="hover:text-foreground hover:underline">Jobs</Link>
    </nav>
    <p className="mt-2 text-sm text-muted-foreground">{KIND[job.kind] ?? job.kind}</p>
    <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>

    <div className="mt-6 grid gap-4 rounded-md border p-4">
      {job.kind === "evaluate" || job.kind === "prepare" ? <JobStages job={job} preparedNow={preparedNow} />
        : <p className="text-sm font-medium">{running ? stageOf(job, log) : "Finished"}</p>}
      <p className="text-xs text-muted-foreground"><JobState job={job} />{running ? " · this page updates by itself" : ""}</p>
    </div>

    {!running ? <div className="mt-4 grid gap-3">
      {job.status === "interrupted" ? <Callout>The workspace stopped while this ran, so it did not finish. Start it again from where you began.</Callout>
        : job.status === "failed" ? <Callout>The command could not be started. The log below says why.</Callout>
          : job.kind === "compare" && job.exit_code === 1 ? <p className="text-sm">The comparison policy was violated. The comparison records which checks and problems caused it.</p>
            : job.exit_code ? <Callout>The command ended with code {job.exit_code}. The log below says why.</Callout> : null}
      {next ? <Link href={next.href} className={buttonVariants({ variant: "default" }) + " w-fit"}>{next.label} <ArrowRight aria-hidden="true" /></Link> : null}
    </div> : null}

    <details className="mt-8 rounded-md border">
      <summary className="cursor-pointer px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground">Command</summary>
      <div className="grid gap-2 border-t p-4"><CommandLine command={job.command} /><p className="text-xs text-muted-foreground">Repeat it from a terminal in the foundation checkout.</p></div>
    </details>
    <JobLog log={log} open={running || job.status !== "finished" || !!job.exit_code} />
  </>;
}
