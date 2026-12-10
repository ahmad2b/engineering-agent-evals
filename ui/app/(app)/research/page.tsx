import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/labels";

export const metadata = { title: "Research" };

/**
 * One page on the research behind the product: the question, the approach, what shaped it, where it is going, the
 * intended outcome, and how to build on it. Detail (the log, experiment records, trials) stays in the repository.
 * Wording follows docs/direction.md and FINDINGS.md; those remain the sources.
 */

const REPO = (process.env.EVALS_REPO_URL || "https://github.com/ahmad2b/engineering-agent-evals").replace(/\/$/, "");
const doc = (p: string) => `${REPO}/blob/main/${p}`;

const PRINCIPLES = [
  { title: "Start from real engineering work", body: "Problems come from workflows, artifacts and documented requirements. One trustworthy task is worth more than thousands of questionable ones." },
  { title: "Measure the outcome, independently", body: "Graders re-measure what was delivered with engineering tools, never the agent's account of it, and never how it was produced." },
  { title: "Test the graders too", body: "A grader is trusted only as far as it has been shown to pass correct work and catch each kind of wrong work." },
  { title: "Requirements, not imitation", body: "Any design that meets the requirements passes. What cannot be measured is reported as unmeasured, never as a pass." },
];

const LESSONS = [
  { what: "Published verifiers accepted 8 of 10 deliberately wrong parts.", so: "Every grader here is qualified against wrong samples first." },
  { what: "A proxy score ranked bridge designs in the opposite order to the physics.", so: "Graders re-measure physical outcomes with engineering solvers." },
  { what: "A single score per task was wrong in both directions.", so: "Results stay per requirement, with unmeasured kept apart from fail." },
];

const DIRECTIONS = [
  { title: "Engineering problem sets", body: "Representative problems and complete assignments across disciplines and real workflows." },
  { title: "Evaluation methods", body: "Reliable ways to measure correctness, engineering judgement and the quality of execution." },
  { title: "Failure diagnosis", body: "Why systems succeed or fail, and under what conditions: model, context, agent, runtime or engineering." },
  { title: "Problem generation", body: "Growing coverage with variations that are each independently verifiable, rather than writing every task by hand." },
  { title: "Learning from execution", body: "How verified, permissioned evidence could inform reusable skills and future improvements, kept apart from evaluation." },
];

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
      {children}<ArrowUpRight className="size-3.5" aria-hidden="true" />
    </a>
  );
}

function Section({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {intro ? <p className="mt-1 text-sm text-pretty text-muted-foreground">{intro}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function ResearchPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader title="Research">Advancing how engineering intelligence is evaluated.</PageHeader>

      <blockquote className="mt-8 border-l-2 border-foreground pl-5 text-xl font-medium tracking-tight text-balance">
        How well can an intelligent system do real engineering work, and how can verified evidence help us improve it?
      </blockquote>

      <Section title="The approach" intro="Start from real engineering work, define what acceptable looks like, verify the outcome independently, and use the evidence to improve both the systems and the evaluations.">
        <div className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <div key={p.title} className="bg-background p-5">
              <h3 className="text-sm font-semibold">{p.title}</h3>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="What shaped it" intro="Each rule above comes from something the early experiments showed.">
        <ul className="divide-y rounded-lg border">
          {LESSONS.map((l) => (
            <li key={l.what} className="grid gap-1 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-8">
              <span className="text-sm">{l.what}</span>
              <span className="text-sm text-muted-foreground">→ {l.so}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Where it is going" intro="Research directions, not built features. What exists today is the evaluation harness in this workspace.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {DIRECTIONS.map((d) => (
            <li key={d.title} className="rounded-lg border p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">{d.title}</h3>
                <span className="rounded-md border px-1.5 text-[11px] text-muted-foreground">direction</span>
              </div>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">{d.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="The intended outcome">
        <p className="text-base text-pretty">
          Better engineering problems, more trustworthy evaluations, and engineering AI systems that improve on evidence rather
          than anecdote.
        </p>
      </Section>

      <Section title="Build on it">
        <ul className="grid gap-3 text-sm">
          <li><span className="font-medium">Contribute a problem</span> from your discipline: ask your agent from the <Link href="/connect" className="underline underline-offset-4 hover:text-foreground">Connect</Link> page, or <Link href="/problems/new" className="underline underline-offset-4 hover:text-foreground">write one by hand</Link>.</li>
          <li><span className="font-medium">Read the reasoning:</span> <External href={doc("docs/direction.md")}>direction and principles</External></li>
          <li><span className="font-medium">Check the evidence:</span> <External href={doc("FINDINGS.md")}>findings and experiment log</External></li>
          <li><span className="font-medium">See how problems evolved:</span> <Link href="/research/versions" className="font-medium underline-offset-4 hover:underline">problem versions</Link>, each with why it was made</li>
        </ul>
      </Section>
    </div>
  );
}
