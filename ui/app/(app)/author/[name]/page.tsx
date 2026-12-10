import type { Metadata } from "next";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, CircleAlert, FileCode2, Pencil, Plus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Callout } from "@/components/evidence";
import { PageHeader, Tag } from "@/components/labels";
import { buttonVariants } from "@/components/ui/button";
import { EDITABLE, GRADER, authoringStatus, lint, ownProblem, readProblemFile } from "@/lib/authoring";
import { qualificationText } from "@/lib/project";
import { fileRef } from "@/lib/sources";
import { fileHref } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";
import { cn } from "@/lib/utils";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton } from "@/components/ui/code-block";

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Author ${(await params).name}` };
}

const STATE_STYLE = {
  draft: "border-dashed border-unmeasured text-unmeasured",
  stale: "border-unmeasured text-unmeasured",
  qualified: "border-pass/50 text-pass",
} as const;

function Step({ n, title, children, aside }: { n: number; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mt-10" aria-labelledby={`step-${n}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
        <h2 id={`step-${n}`} className="text-base font-semibold tracking-tight">{n}. {title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export default async function AuthorPage({ params }: Props) {
  const { name } = await params;
  const p = ownProblem(name);
  if (!p) notFound();
  const status = authoringStatus(p);
  const checks = await lint(p);
  const writable = actionsEnabled();
  const graderRef = fileRef(path.join(p.dir, GRADER));
  const brief = (readProblemFile(p, "instruction.md") ?? "").split("\n").find((l) => l.startsWith("# "))?.slice(2).trim();

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/problems" className="hover:text-foreground hover:underline">Problems</Link><span className="px-1.5">/</span><span>Your problems</span>
      </nav>
      <div className="mt-2">
        <PageHeader
          title={brief || name}
          eyebrow={<><Tag className={cn(STATE_STYLE[status.state])}>{status.label}</Tag><span className="font-mono text-xs">{name}</span></>}
          actions={<Link href={`/evaluate/new?problem=${encodeURIComponent(`project/${name}`)}`} className={buttonVariants({ variant: "outline" })}>Evaluate work</Link>}>
          {p.description || "No description yet: set it in Settings."}
        </PageHeader>
      </div>
      <p className="mt-3 max-w-[85ch] text-sm text-muted-foreground">
        A problem is a folder of files in <code className="font-mono">{p.dir}</code>. Editing here and in your code editor change the same files.
      </p>

      <Step n={1} title="Describe the task and its checks">
        <ul className="divide-y rounded-md border">
          {EDITABLE.filter((e) => !e.advanced).map((e) => {
            const exists = readProblemFile(p, e.file) !== null;
            return (
              <li key={e.file} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">{e.label}</span><span className="font-mono text-xs text-muted-foreground">{e.file}</span></div>
                  <p className="text-sm text-muted-foreground">{e.purpose}</p>
                </div>
                <Link href={`/author/${name}/edit?file=${encodeURIComponent(e.file)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  {exists ? <><Pencil aria-hidden="true" /> Edit</> : <><Plus aria-hidden="true" /> Create</>}
                </Link>
              </li>
            );
          })}
          <li className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-muted/30 px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">Grader</span><span className="font-mono text-xs text-muted-foreground">{GRADER}</span></div>
              <p className="text-sm text-muted-foreground">The code that measures the work, one verdict per requirement. Edit it in your code editor: <code className="font-mono text-xs">{path.join(p.dir, GRADER)}</code></p>
            </div>
            {graderRef ? <Link href={fileHref(graderRef)} className={buttonVariants({ variant: "ghost", size: "sm" })}><FileCode2 aria-hidden="true" /> View</Link> : null}
          </li>
        </ul>
        <details className="mt-2 rounded-md border">
          <summary className="cursor-pointer px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground">Advanced: reference environment and reference solution (optional)</summary>
          <ul className="divide-y border-t">
          {EDITABLE.filter((e) => e.advanced).map((e) => {
            const exists = readProblemFile(p, e.file) !== null;
            return (
              <li key={e.file} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">{e.label}</span><span className="font-mono text-xs text-muted-foreground">{e.file}</span></div>
                  <p className="text-sm text-muted-foreground">{e.purpose}</p>
                </div>
                <Link href={`/author/${name}/edit?file=${encodeURIComponent(e.file)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  {exists ? <><Pencil aria-hidden="true" /> Edit</> : <><Plus aria-hidden="true" /> Create</>}
                </Link>
              </li>
            );
          })}
          </ul>
        </details>
      </Step>

      <Step n={2} title="Check for mistakes" aside={<span className="text-xs text-muted-foreground">Runs on every visit. Reads the files; runs nothing.</span>}>
        <div className={cn("rounded-md border px-4 py-3", !checks.ok && "border-fail/40")}>
          <p className="flex items-center gap-2 text-sm font-medium">
            {checks.ok ? <CheckCircle2 className="size-4 text-pass" aria-hidden="true" /> : <CircleAlert className="size-4 text-fail" aria-hidden="true" />}
            {checks.ok ? "No errors found" : "Fix these before qualifying"}
          </p>
          {checks.lines.length ? <CodeBlock size="sm" className="mt-2"><CodeBlockActions><CodeBlockCopyButton value={checks.lines.join("\n")} /></CodeBlockActions>
            <CodeBlockContent wrap className="pr-10 text-muted-foreground">{checks.lines.join("\n")}</CodeBlockContent></CodeBlock> : null}
        </div>
      </Step>

      <Step n={3} title="Add sample answers"
        aside={writable ? <Link href={`/author/${name}/samples/new`} className={buttonVariants({ variant: "outline", size: "sm" })}><Plus aria-hidden="true" /> Add a sample answer</Link> : null}>
        <p id="samples" className="mb-3 max-w-[85ch] text-sm text-muted-foreground">
          Answers you already know are right or wrong. Qualifying runs the grader on each one, to prove it accepts good work and catches every kind of
          mistake. Add at least one correct answer, and one wrong answer for each requirement that must pass.
        </p>
        {p.controls.length ? (
          <ul className="divide-y rounded-md border">
            {p.controls.map((c) => {
              const correct = !Object.values(c.expect).includes("fail");
              return (
                <li key={c.name} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-4">
                  <div className="flex items-center gap-2"><span className="font-mono text-sm">{c.name}</span><Tag className={correct ? "border-pass/50 text-pass" : "border-fail/40 text-fail"}>{correct ? "Correct" : "Wrong"}</Tag></div>
                  <div className="text-sm"><p>{c.truth}</p><p className="text-xs text-muted-foreground">{c.intent}</p></div>
                </li>
              );
            })}
          </ul>
        ) : <Callout>No sample answers yet.</Callout>}
      </Step>

      <Step n={4} title="Qualify">
        <p className="max-w-[85ch] text-sm text-muted-foreground">
          Builds the evaluator and runs it on every sample answer. When each one comes out as expected, the problem is qualified and ready to evaluate
          real work. Needs Docker; the first run builds the evaluator and can take a few minutes.
        </p>
        <div className="mt-3 rounded-md border px-4 py-3 text-sm">
          <p className="font-medium">{status.state === "draft" ? "Not qualified yet" : qualificationText(p.record).short}</p>
          <p className="mt-0.5 text-muted-foreground">{status.state === "draft" ? "There is no qualification record yet." : qualificationText(p.record).long}</p>
          {status.state === "stale" ? (
            <p className="mt-2 text-unmeasured">Changed since: <span className="font-mono text-xs">{status.changed.slice(0, 8).join(", ")}{status.changed.length > 8 ? ` and ${status.changed.length - 8} more` : ""}</span>. Qualify again.</p>
          ) : null}
        </div>
        {writable ? (
          <ActionForm action={`/api/problems/${name}/qualify`} submit={status.state === "draft" ? "Qualify" : "Qualify again"}
            note={checks.ok ? undefined : "The checks above found errors; qualifying will likely fail."} />
        ) : null}
      </Step>
    </>
  );
}
