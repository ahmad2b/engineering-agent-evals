// Presentation for actions and jobs (DESIGN.md: Actions and Jobs; Example and Own Data). Neutral tones only:
// job states and the Example tag never use verdict colours.
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Job } from "@/lib/project";
import { reviewLink } from "@/components/workspace-evidence";
import { Command } from "@/components/command";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton } from "@/components/ui/code-block";

export function ExampleTag({ title = "Shipped with the foundation as a demonstration; not your data" }: { title?: string }) {
  return <span title={title} className="inline-flex h-5 items-center rounded-sm border px-1.5 text-xs font-medium text-muted-foreground">Example</span>;
}

/** A command the workspace shows or ran, copyable. */
export function CommandLine({ command }: { command: string }) {
  return <Command value={command} wrap />;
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

/**
 * Where an evaluation stands, from facts only: whether the evaluator image existed at the start, whether it exists now,
 * and whether the job has ended. No percentage is shown, because image builds report no progress.
 */
export function JobStages({ job, preparedNow }: { job: Job; preparedNow?: boolean }) {
  const ended = job.status !== "running";
  const prepareDone = ended || job.prepared || preparedNow;
  const steps = job.kind === "prepare"
    ? [{ label: "Prepare the evaluator", note: "Builds its isolated image; first time usually a few minutes", state: ended ? "done" : "current" }]
    : [
      { label: "Prepare the evaluator", note: job.prepared ? "Already prepared" : "First time for this problem; usually a few minutes", state: prepareDone ? "done" : "current" },
      { label: "Evaluate the work", note: "Runs every check in an isolated container", state: ended ? "done" : prepareDone ? "current" : "waiting" },
      { label: "Result", note: "", state: ended ? "done" : "waiting" },
    ];
  return (
    <ol className="flex flex-wrap items-start gap-x-6 gap-y-3" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.label} className="flex min-w-[12rem] items-start gap-2.5" aria-current={s.state === "current" ? "step" : undefined}>
          <span aria-hidden="true" className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-medium",
            s.state === "done" && "border-foreground bg-foreground text-background",
            s.state === "current" && "border-foreground text-foreground motion-safe:animate-pulse",
            s.state === "waiting" && "text-muted-foreground")}>{s.state === "done" ? "✓" : i + 1}</span>
          <span><span className={cn("block text-sm", s.state === "waiting" ? "text-muted-foreground" : "font-medium")}>{s.label}</span>
            {s.note ? <span className="block text-xs text-muted-foreground">{s.note}</span> : null}</span>
        </li>
      ))}
    </ol>
  );
}

export function JobLog({ log, open = true }: { log: string; open?: boolean }) {
  return <details className="mt-3 rounded-md border" open={open}>
    <summary className="cursor-pointer px-3 py-2 text-sm text-muted-foreground">Log</summary>
    <div className="border-t p-2">
      <CodeBlock size="sm" className="border-0">
        {log ? <CodeBlockActions><CodeBlockCopyButton value={log} /></CodeBlockActions> : null}
        <CodeBlockContent wrap className="max-h-96 pr-10">{log || "No output yet."}</CodeBlockContent>
      </CodeBlock>
    </div>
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
