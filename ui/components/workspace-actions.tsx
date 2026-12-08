// Presentation for actions and jobs (DESIGN.md: Actions and Jobs; Example and Own Data). Neutral tones only:
// job states and the Example tag never use verdict colours.
import Link from "next/link";
import type { Job } from "@/lib/project";
import { reviewLink } from "@/components/workspace-evidence";

export function ExampleTag({ title = "Shipped with the foundation as a demonstration; not your data" }: { title?: string }) {
  return <span title={title} className="inline-flex h-5 items-center rounded-sm border px-1.5 text-xs font-medium text-muted-foreground">Example</span>;
}

export function CommandLine({ command }: { command: string }) {
  return <pre className="overflow-x-auto rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs whitespace-pre-wrap break-all">{command}</pre>;
}

const STATE: Record<Job["status"], string> = {
  running: "running",
  finished: "finished",
  failed: "failed to start",
  interrupted: "interrupted",
};

function elapsed(job: Job) {
  const end = job.ended_utc ? Date.parse(job.ended_utc) : Date.now();
  const s = Math.max(0, Math.round((end - Date.parse(job.started_utc)) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export function JobState({ job, stage }: { job: Job; stage?: string }) {
  return <span className="text-sm">
    <span className="font-medium">{job.status === "running" && stage ? stage : STATE[job.status]}</span>
    <span className="text-muted-foreground"> · {elapsed(job)}{job.exit_code !== undefined && job.exit_code !== null ? ` · exit ${job.exit_code}` : ""}</span>
  </span>;
}

/** What the log says the job is doing. Image builds print nothing until done, so "preparing evaluator" covers that wait. */
export function stageOf(job: Job, log: string) {
  if (job.status !== "running") return undefined;
  if (job.kind === "prepare") return "preparing evaluator (first time can take several minutes)";
  if (job.kind === "collection-run") return /\n {2}\S/.test(log) ? "evaluating entries" : "preparing evaluators and evaluating";
  if (job.kind === "evaluate") return "preparing evaluator, then evaluating (first time can take several minutes)";
  return "running";
}

export function JobLog({ log, open = true }: { log: string; open?: boolean }) {
  return <details className="mt-3 rounded-md border" open={open}>
    <summary className="cursor-pointer px-3 py-2 text-sm text-muted-foreground">Log</summary>
    <pre className="max-h-96 overflow-auto border-t px-3 py-2 font-mono text-xs whitespace-pre-wrap break-all">{log || "No output yet."}</pre>
  </details>;
}

export function ReadOnlyNote() {
  return <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">
    This workspace is read-only. To evaluate and create collections, start it with <code className="font-mono">./evals start</code> in the foundation checkout.
  </p>;
}

export function JobLink({ job }: { job: Job }) {
  return <Link className={reviewLink} href={`/jobs/${job.id}`}>{job.title}</Link>;
}
