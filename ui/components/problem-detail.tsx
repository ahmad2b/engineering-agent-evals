import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { marked } from "marked";
import { ArrowLeft, CheckCircle2, CircleAlert, CircleDashed, Loader2, XCircle } from "lucide-react";
import { AutoRefresh } from "@/components/action-form";
import { Command } from "@/components/command";
import { GateMarks } from "@/components/evaluation-report";
import { Tag } from "@/components/labels";
import { ProblemFiles, type ProblemFile } from "@/components/problem-files";
import { PromptDialog } from "@/components/prompt-dialog";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton } from "@/components/ui/code-block";
import { GRADER, authoringStatus, editable, lint, readProblemFile } from "@/lib/authoring";
import { checksOf } from "@/lib/checks";
import { problemPrompts } from "@/lib/connect";
import { activeJob, qualificationText, type CatalogProblem } from "@/lib/project";
import { isContract } from "@/lib/repo";
import { ORIGIN_LABEL, type ResultItem } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";
import { cn } from "@/lib/utils";

/**
 * One problem, read the same wherever it comes from (the built-in library or your project) and wherever you arrive
 * from (Problems, a collection, an evaluation): the task as the solver sees it, the checks, the grader tests with their
 * last results, and the files. Your own problems add what authoring needs (status, mistakes, edit and prompts).
 */

const STATE_STYLE = {
  draft: "border-dashed border-unmeasured text-unmeasured",
  stale: "border-unmeasured text-unmeasured",
  qualified: "border-pass/50 text-pass",
} as const;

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

const KIND: Record<string, string> = { gate: "must pass", reporting: "reporting", process: "process", objective: "objective" };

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

export async function ProblemDetail({ p, title, back, note, figure, tryIt, runs, more }: {
  p: CatalogProblem; title: string;
  back: { href: string; label: string };
  /** A line about how you arrived, e.g. the inputs a collection runs this problem with. */
  note?: React.ReactNode;
  /** A drawing of the problem, when one exists. */
  figure?: React.ReactNode;
  /** Built-in answers to run through the grader, when the workspace allows it. */
  tryIt?: React.ReactNode;
  runs: ResultItem[];
  /** Links to deeper records, e.g. the full definition and research history of a library problem. */
  more?: React.ReactNode;
}) {
  const own = p.origin === "project";
  const key = own ? `project/${p.name}` : p.name;
  const writable = own && actionsEnabled();
  const status = own ? authoringStatus(p) : null;
  const checks = own ? await lint(p) : { ok: true, lines: [] };
  const job = own ? activeJob() : null;
  const qualifying = job?.kind === "qualify" && job.outcome.problem === key ? job : null;
  const prompts = problemPrompts(key);
  const statement = readProblemFile(p, "instruction.md") ?? "";
  const body = statement.replace(/^# .*\n/, "");

  let requirements: Requirement[] = [];
  try { requirements = JSON.parse(readProblemFile(p, "tests/requirements.json") ?? "{}").requirements ?? []; } catch { /* the file check reports it */ }
  let results: CaseResult[] = [];
  try { results = JSON.parse(readProblemFile(p, "controls/results.json") ?? "{}").cases ?? []; } catch { /* not qualified yet */ }
  const resultOf = new Map(results.map((r) => [r.case, r]));

  const extra = (dir: string, label: (n: string) => string, purpose: string) => {
    try {
      return fs.readdirSync(path.join(p.dir, dir)).filter((n) => n !== "Dockerfile" && n !== "solve.sh" && !n.startsWith("."))
        .filter((n) => fs.statSync(path.join(p.dir, dir, n)).isFile())
        .map((n) => ({ file: `${dir}/${n}`, label: label(n), purpose }));
    } catch { return []; }
  };
  const files: ProblemFile[] = [
    ...FILES.slice(0, 6),
    ...extra("environment", (n) => `Input: ${n}`, "Given to the solving agent with the statement."),
    ...FILES.slice(6),
    ...extra("solution", (n) => `Solution: ${n}`, "Part of the reference solution."),
  ].map((f) => ({ ...f, content: readProblemFile(p, f.file) }))
    .filter((f) => f.content !== null)
    .map((f) => ({ file: f.file, label: f.label, purpose: f.purpose, content: f.content,
      change: own && "change" in f && f.change ? prompts.change(f.file) : undefined, editable: writable && !!editable(f.file) }));

  const qText = status?.state === "draft" ? null : qualificationText(p.record);
  const badge = status
    ? { label: qualifying ? "Qualifying…" : status.label, className: STATE_STYLE[status.state] }
    : { label: qText?.short ?? "Not qualified", className: p.record ? "border-pass/50 text-pass" : "border-dashed border-unmeasured text-unmeasured" };

  return (
    <>
      <AutoRefresh active={!!qualifying} />
      <Link href={back.href} className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> {back.label}
      </Link>

      <header className="mt-2 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-[80ch]">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
            <Tag className={cn(badge.className)}>{badge.label}</Tag>
            {own ? <Tag className="border-foreground/30 text-foreground">Yours</Tag> : <Tag>Library</Tag>}
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{p.name}</p>
          {p.description ? <p className="mt-2 text-sm text-pretty text-muted-foreground">{p.description}</p> : null}
          {note ? <div className="mt-3 text-sm">{note}</div> : null}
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
          <p className="flex items-center gap-2 text-sm font-medium"><CircleAlert className="size-4 text-fail" aria-hidden="true" />The problem&apos;s files have mistakes to fix before it can be qualified</p>
          <CodeBlock size="sm" className="mt-2"><CodeBlockActions><CodeBlockCopyButton value={checks.lines.join("\n")} /></CodeBlockActions>
            <CodeBlockContent wrap className="max-h-64 pr-10 text-muted-foreground">{checks.lines.join("\n")}</CodeBlockContent></CodeBlock>
          <p className="mt-2 text-xs text-muted-foreground">Ask your agent to fix them; it can read this list with <code className="font-mono">validate_problem</code>.</p>
        </div>
      ) : null}

      <Section title="Task">
        {figure ? <div className="mb-4">{figure}</div> : null}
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
        {p.notMeasured.length ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Not covered:</span>
            {p.notMeasured.map((n) => <span key={n} className="rounded-md border border-dashed px-2 py-0.5 text-xs">{n}</span>)}
          </div>
        ) : null}
      </Section>

      <Section title="Grader tests" aside={<span className="text-xs text-muted-foreground">Known-good and deliberately wrong answers that show the grader can be trusted</span>}>
        <div className="mb-3 rounded-lg border px-4 py-3 text-sm">
          <p className="font-medium">{qText ? qText.short : "Not qualified yet"}</p>
          <p className="mt-0.5 text-muted-foreground">{qText ? qText.long : "The grader has not been run on its tests yet."}</p>
          {status?.state === "stale" ? (
            <p className="mt-2 text-unmeasured">Changed since it was qualified: <span className="font-mono text-xs">{status.changed.slice(0, 8).join(", ")}{status.changed.length > 8 ? ` and ${status.changed.length - 8} more` : ""}</span>.</p>
          ) : null}
          {own && status?.state !== "qualified" && !qualifying ? (
            <div className="mt-3"><p className="mb-1.5 text-xs text-muted-foreground">To qualify it, ask your agent:</p><Command value={prompts.qualify} wrap /></div>
          ) : null}
          {tryIt ? <div className="mt-3 border-t pt-3">{tryIt}</div> : null}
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

      {runs.length ? (
        <Section title="Runs on this problem" aside={<span className="text-xs text-muted-foreground">{runs.length} in all · newest first</span>}>
          <ul className="divide-y rounded-lg border">
            {[...runs].sort((x, y) => (y.date ?? "").localeCompare(x.date ?? "")).slice(0, 12).map((r) => {
              const cs = isContract(r.record) ? checksOf(r.record) : [];
              const gates = cs.filter((c) => c.kind === "gate");
              return (
                <li key={r.id}>
                  <Link href={r.href} className="grid items-center gap-x-6 gap-y-1 px-4 py-2.5 text-sm hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_minmax(0,12rem)_10rem]">
                    <span className="min-w-0 truncate">{r.system}{r.version ? ` ${r.version}` : ""}</span>
                    <span className="inline-flex min-w-0 items-center gap-2">{gates.length ? <><GateMarks checks={cs} />
                      <span className="truncate text-xs text-muted-foreground">{gates.filter((c) => c.verdict === "pass").length} of {gates.length} must-pass</span></> : null}</span>
                    <span className="truncate text-xs text-muted-foreground" title={ORIGIN_LABEL[r.origin]}>{r.source}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{fmtDate(r.date)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}

      <Section title="Files" aside={<span className="font-mono text-xs text-muted-foreground">{p.dir}</span>}>
        <ProblemFiles files={files} problem={p.name} />
      </Section>

      {more ? <div className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t pt-4 text-sm text-muted-foreground">{more}</div> : null}
    </>
  );
}
