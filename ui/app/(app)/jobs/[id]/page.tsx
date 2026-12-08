import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/action-form";
import { Callout } from "@/components/evidence";
import { CommandLine, JobLog, JobState, stageOf } from "@/components/workspace-actions";
import { reviewLink } from "@/components/workspace-evidence";
import { getJob, jobLog } from "@/lib/project";
import { fileRef } from "@/lib/sources";
import { workspaceHref } from "@/lib/workspace";

export const metadata = { title: "Job" };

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
  const outcome = o.evaluation ? <Link className={reviewLink} href={`/evaluate/${o.evaluation}`}>Open the evaluation</Link>
    : job.kind === "collection-run" && o.collection && o.run ? <Link className={reviewLink} href={workspaceHref({ collection: o.collection, run: o.run }, "/run")}>Open the run</Link>
      : job.kind === "compare" && o.collection && comparisonRef ? <Link className={reviewLink}
        href={workspaceHref({ collection: o.collection, baseline: runId(baseline), candidate: runId(candidate), artifact: comparisonRef }, "/compare")}>Open the comparison</Link>
        : job.kind === "prepare" && o.problem ? <Link className={reviewLink} href={`/evaluate/new?problem=${encodeURIComponent(o.problem)}`}>Back to the problem</Link> : null;
  return <>
    <AutoRefresh active={running} />
    <Link className={reviewLink} href="/jobs">Jobs</Link>
    <h1 className="mt-2 text-xl font-semibold tracking-tight">{job.title}</h1>
    <div className="mt-3 grid gap-2">
      <JobState job={job} stage={stageOf(job, log)} />
      <CommandLine command={job.command} />
    </div>
    {!running ? <div className="mt-4">
      {job.status === "interrupted" ? <Callout>The workspace stopped while this job ran, so it did not finish. Start it again from where you began.</Callout>
        : job.status === "failed" ? <Callout>The command could not be started. See the log.</Callout>
          : job.kind === "compare" && job.exit_code === 1 ? <p className="text-sm">The policy was violated; the comparison records why.</p>
            : job.exit_code ? <Callout>The command exited with code {job.exit_code}. See the log for the reason.</Callout> : null}
      {outcome ? <p className="mt-3">{outcome}</p> : null}
    </div> : null}
    <JobLog log={log} />
  </>;
}
