import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import { ArrowLeft, CheckCircle2, CircleAlert, CircleDashed, Loader2, XCircle } from "lucide-react";
import { AutoRefresh } from "@/components/action-form";
import { Command } from "@/components/command";
import { Tag } from "@/components/labels";
import { ProblemFiles, type ProblemFile } from "@/components/problem-files";
import { PromptDialog } from "@/components/prompt-dialog";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton } from "@/components/ui/code-block";
import { GRADER, authoringStatus, editable, lint, ownProblem, readProblemFile } from "@/lib/authoring";
import { actionsEnabled } from "@/lib/trust";
import { problemPrompts } from "@/lib/connect";
import { activeJob, qualificationText } from "@/lib/project";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).name };
}

const STATE_STYLE = {
  draft: "border-dashed border-unmeasured text-unmeasured",
  stale: "border-unmeasured text-unmeasured",
  qualified: "border-pass/50 text-pass",
} as const;

/** What each file is for, in plain words. Inputs and solution files are added from the folder itself. */
const FILES: { file: string; label: string; purpose: string; change?: boolean }[] = [
  { file: "instruction.md", label: "Statement", purpose: "What the solving agent sees: the outcome, the inputs, the deliverables and how the work is judged.", change: true },
  { file: "tests/requirements.json", label: "Checks", purpose: "Each requirement, must pass or reporting, with its limit and where it comes from.", change: true },
  { file: GRADER, label: "Grader", purpose: "The code that measures the submitted work: one verdict per check.", change: true },
  { file: "tests/parameters.json", label: "Reference values", purpose: "Trusted values the grader compares against.", change: true },
  { file: "tests/Dockerfile", label: "Grader toolbox", purpose: "The pinned software the grader measures with.", change: true },
  { file: "task.toml", label: "Settings", purpose: "Description, deliverables, time limits and resources.", change: true },
  { file: "environment/Dockerfile", label: "Solver environment", purpose: "Optional default environment for sandboxed runs. Connected agents use their own." },
  { file: "solution/solve.sh", label: "Reference solution", purpose: "A known-good answer, proving the task can be solved." },
];

type Requirement = { id: string; kind: string; statement: string };
type CaseResult = { case: string; ok: boolean; current?: boolean };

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

const KIND: Record<string, string> = { gate: "must pass", reporting: "reporting", process: "process", objective: "objective" };

export default async function AuthorPage({ params }: Props) {
  const { name } = await params;
  const p = ownProblem(name);
  if (!p) notFound();
  const key = `project/${name}`;
  const writable = actionsEnabled();
  const status = authoringStatus(p);
  const checks = await lint(p);
  const job = activeJob();
  const qualifying = job?.kind === "qualify" && job.outcome.problem === key ? job : null;
  const prompts = problemPrompts(key);
  const statement = readProblemFile(p, "instruction.md") ?? "";
  const title = statement.split("\n").find((l) => l.startsWith("# "))?.slice(2).trim() || name;
  const body = statement.replace(/^# .*\n/, "");

  let requirements: Requirement[] = [];
  try { requirements = JSON.parse(readProblemFile(p, "tests/requirements.json") ?? "{}").requirements ?? []; } catch { /* lint reports it */ }
  let results: CaseResult[] = [];
  try { results = JSON.parse(readProblemFile(p, "controls/results.json") ?? "{}").cases ?? []; } catch { /* not qualified yet */ }
  const resultOf = new Map(results.map((r) => [r.case, r]));

  const extra = (dir: string, label: (n: string) => string, purpose: string) => {
    try {
      return fs.readdirSync(path.join(p.dir, dir)).filter((n) => n !== "Dockerfile" && n !== "solve.sh" && !n.startsWith("."))
        .map((n) => ({ file: `${dir}/${n}`, label: label(n), purpose }));
    } catch { return []; }
  };
  const files: ProblemFile[] = [
    ...FILES.slice(0, 6),
    ...extra("environment", (n) => `Input: ${n}`, "Given to the solving agent with the statement."),
    ...FILES.slice(6),
    ...extra("solution", (n) => `Solution: ${n}`, "Part of the reference solution."),
  ].map((f) => ({ file: f.file, label: f.label, purpose: f.purpose, content: readProblemFile(p, f.file),
    change: "change" in f && f.change ? prompts.change(f.file) : undefined, editable: writable && !!editable(f.file) }));

  const qText = status.state === "draft" ? null : qualificationText(p.record);

  return (
    <>
      <AutoRefresh active={!!qualifying} />
      <Link href="/problems" className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Problems
      </Link>

      <header className="mt-2 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-[80ch]">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
            <Tag className={cn(STATE_STYLE[status.state])}>{qualifying ? "Qualifying…" : status.label}</Tag>
            <Tag className="border-foreground/30 text-foreground">Yours</Tag>
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{name}</p>
          {p.description ? <p className="mt-2 text-sm text-pretty text-muted-foreground">{p.description}</p> : null}
        </div>
        <PromptDialog trigger="Evaluate your agent" title={`Evaluate your agent on ${title}`}
          description="Paste these into your agent, one after another: it solves the problem and submits the work, which is graded independently and appears under Evaluations."
          prompts={[prompts.solve, prompts.result, prompts.compare]} />
      </header>

      {qualifying ? (
        <p className="mt-6 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm">
          <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
          Qualifying now: running the grader on every grader test. This page updates by itself when it finishes.
        </p>
      ) : null}

      {!checks.ok ? (
        <div className="mt-6 rounded-lg border border-fail/40 px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-medium"><CircleAlert className="size-4 text-fail" aria-hidden="true" />The problem's files have mistakes to fix before it can be qualified</p>
          <CodeBlock size="sm" className="mt-2"><CodeBlockActions><CodeBlockCopyButton value={checks.lines.join("\n")} /></CodeBlockActions>
            <CodeBlockContent wrap className="max-h-64 pr-10 text-muted-foreground">{checks.lines.join("\n")}</CodeBlockContent></CodeBlock>
          <p className="mt-2 text-xs text-muted-foreground">Ask your agent to fix them; it can read this list with <code className="font-mono">validate_problem</code>.</p>
        </div>
      ) : null}

      <Section title="Task">
        <div className="prose-eval rounded-lg border px-5 py-4" dangerouslySetInnerHTML={{ __html: marked.parse(body || "_No statement yet._", { async: false }) as string }} />
      </Section>

      <Section title="Checks" aside={<span className="text-xs text-muted-foreground">{requirements.filter((r) => r.kind === "gate").length} must pass · {requirements.length} in all</span>}>
        {requirements.length ? (
          <ul className="divide-y rounded-lg border">
            {requirements.map((r) => (
              <li key={r.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                <div><span className="block font-mono text-xs">{r.id}</span><span className="text-xs text-muted-foreground">{KIND[r.kind] ?? r.kind}</span></div>
                <p className="text-sm text-pretty">{r.statement}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No checks yet.</p>}
      </Section>

      <Section title="Grader tests" aside={<span className="text-xs text-muted-foreground">Known-good and deliberately wrong answers that show the grader can be trusted</span>}>
        <div className="mb-3 rounded-lg border px-4 py-3 text-sm">
          <p className="font-medium">{qText ? qText.short : "Not qualified yet"}</p>
          <p className="mt-0.5 text-muted-foreground">{qText ? qText.long : "The grader has not been run on its tests yet."}</p>
          {status.state === "stale" ? (
            <p className="mt-2 text-unmeasured">Changed since it was qualified: <span className="font-mono text-xs">{status.changed.slice(0, 8).join(", ")}{status.changed.length > 8 ? ` and ${status.changed.length - 8} more` : ""}</span>.</p>
          ) : null}
          {status.state !== "qualified" && !qualifying ? (
            <div className="mt-3"><p className="mb-1.5 text-xs text-muted-foreground">To qualify it, ask your agent:</p><Command value={prompts.qualify} wrap /></div>
          ) : null}
        </div>
        {p.controls.length ? (
          <ul className="divide-y rounded-lg border">
            {p.controls.map((c) => {
              const fails = Object.entries(c.expect).filter(([, v]) => v === "fail").map(([k]) => k);
              const r = resultOf.get(c.name);
              const state = !r ? "not run" : r.current === false ? "outdated" : r.ok ? "as expected" : "unexpected";
              return (
                <li key={c.name} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_8rem] sm:items-start sm:gap-6">
                  <div className="min-w-0">
                    <span className="block truncate font-mono text-sm">{c.name}</span>
                    <span className={cn("text-xs", fails.length ? "text-fail" : "text-pass")}>{fails.length ? `should fail: ${fails.join(", ")}` : "should pass"}</span>
                  </div>
                  <p className="text-sm text-pretty text-muted-foreground">{c.truth ?? c.intent}</p>
                  <span className={cn("inline-flex items-center gap-1.5 text-xs sm:justify-end",
                    state === "as expected" ? "text-pass" : state === "unexpected" ? "text-fail" : "text-muted-foreground")}>
                    {state === "as expected" ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : state === "unexpected" ? <XCircle className="size-3.5" aria-hidden="true" /> : <CircleDashed className="size-3.5" aria-hidden="true" />}
                    {state}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No grader tests yet. Add at least one known-good answer and one deliberately wrong answer for each must-pass check.</p>}
      </Section>

      <Section title="Files" aside={<span className="font-mono text-xs text-muted-foreground">{p.dir}</span>}>
        <ProblemFiles files={files} problem={name} />
      </Section>
    </>
  );
}
