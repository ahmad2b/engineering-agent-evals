import Link from "next/link";
import { ArrowRight, Boxes, FlaskConical, GitCompareArrows, LibraryBig, PlugZap, ShieldCheck } from "lucide-react";
import { catalogue, listEvaluations, qualificationSummary } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { allResults } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";

export const metadata = { title: { absolute: "Engineering Evals" } };

const STEPS = [
  { title: "Engineering problem", body: "A real task with stated inputs, deliverables and requirements." },
  { title: "Your system", body: "An AI model or agent, a person, or another application produces the work." },
  { title: "Engineering work", body: "Models, decks, netlists, reports and decisions: the deliverables themselves." },
  { title: "Independent evaluator", body: "Re-runs solvers and checks against each requirement, isolated from the system." },
  { title: "Evidence", body: "A verdict per requirement, the measurements behind it and how far the evaluator was tested." },
  { title: "Decisions", body: "Release or hold a design, compare versions, and see where to improve the system." },
];

const GOALS = [
  { href: "/evaluate", icon: FlaskConical, title: "Evaluate a design", body: "Upload work from any source, or try a prepared example, and see each requirement checked." },
  { href: "/workspace", icon: GitCompareArrows, title: "Compare system versions", body: "Run versions of your system over a set of problems and see what regressed, requirement by requirement." },
  { href: "/problems", icon: LibraryBig, title: "Explore the problems", body: "Read what each problem asks, what is measured, and recorded results from real agents." },
  { href: "/problems/cantilever-beam-sizing-parametric?tab=trust", icon: ShieldCheck, title: "See why an evaluator can be trusted", body: "Every evaluator is tested with controls built to pass or to fail specific requirements." },
  { href: "/extend", icon: Boxes, title: "Add your own problem", body: "Start from a working template, check it and qualify it; it then works like the built-in ones." },
  { href: "/extend#integrate", icon: PlugZap, title: "Integrate into CI or a product", body: "Call the same evaluator from a pipeline or an application, without this workspace." },
];

const FAQ = [
  ["Does it call my model, or need API keys?", "No. You bring the work your system produced; the evaluator checks the work itself. Nothing here calls a model."],
  ["Does the work have to come from AI?", "No. Work from an AI system, an engineer or another application is evaluated the same way, which is what makes the results comparable."],
  ["Is a pass a certification?", "No. A result says which stated requirements were met, by which measurements, and how far the evaluator was tested. It is evidence for an engineering decision, not a sign-off."],
  ["What does “qualified” mean?", "The evaluator was run on control cases built to pass or to trip specific requirements, and behaved as designed. Qualification covers the instances that were tested; other inputs are reported as within or outside the tested range."],
  ["Why not one score?", "Engineering work fails on specific requirements. A single number hides whether a design is unsafe, unproven or merely different. Results stay per requirement."],
  ["Where does my data go?", "Into your project folder on this machine. The workspace only adds new records there; it never edits or deletes them, and it never writes into the foundation."],
  ["Do I need Docker?", "Only to run evaluations, because each evaluator runs in an isolated container with no network. Browsing problems and recorded results works without it."],
  ["Can a coding agent use it?", "Yes. Every action here runs a command and shows it, and ./evals --help lists the same operations for scripts, CI and coding agents."],
];

export default function Overview() {
  const problems = catalogue().filter((p) => p.origin === "library");
  const disciplines = [...new Set(problems.map((p) => presentation(p.name, { keywords: p.keywords }).discipline))];
  const qualified = problems.filter((p) => { const q = qualificationSummary(p.record); return q && q.qualified > 0; }).length;
  const results = allResults();
  const agentRuns = results.filter((r) => r.origin === "historical").length;
  const recent = actionsEnabled() ? listEvaluations().slice(0, 4) : [];
  return (
    <>
      <section className="max-w-[78ch]">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Independent evaluation of engineering work produced by AI systems</h1>
        <p className="mt-3 text-base text-pretty text-muted-foreground">
          General benchmarks ask whether a model answers correctly. Engineering needs a different question: does this design meet its requirements,
          can that be shown with the engineer’s own tools, and how far can the check be trusted? This workspace evaluates the work itself, one requirement at a time,
          so you can decide what to release and see whether a new version of your system is better or only different.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/problems" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Explore the problems</Link>
          <Link href="/evaluate" className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">Evaluate work</Link>
        </div>
      </section>

      {/* How it works: the relationship between problems, systems, work, evaluators and evidence */}
      <section aria-labelledby="how" className="mt-12">
        <h2 id="how" className="sr-only">How independent evaluation works</h2>
        <ol className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-3 xl:grid-cols-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative bg-background p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">{i + 1}</span>{i < STEPS.length - 1 ? <ArrowRight className="hidden size-3 xl:block" aria-hidden="true" /> : null}</div>
              <div className="mt-1 text-sm font-medium">{s.title}</div>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-muted-foreground">The evaluator never sees how the work was produced, so different systems, versions and people are judged by the same checks. Each new version of your system goes round the loop again.</p>
      </section>

      <section aria-labelledby="start" className="mt-10">
        <h2 id="start" className="text-base font-semibold">Start with what you want to do</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {GOALS.map(({ href, icon: Icon, title, body }) => (
            <li key={href}>
              <Link href={href} className="group flex h-full gap-3 rounded-md border p-4 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                <span><span className="block text-sm font-medium">{title}</span><span className="mt-1 block text-sm text-pretty text-muted-foreground">{body}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section aria-labelledby="today">
          <h2 id="today" className="text-base font-semibold">Available today</h2>
          <dl className="mt-3 divide-y rounded-md border text-sm">
            {[
              [`${problems.length} problems`, `${disciplines.join(" and ").toLowerCase()} engineering: design, design for your own inputs, release decisions and revisions`],
              [`${qualified} of ${problems.length} qualified`, "evaluators tested with control cases before you rely on them"],
              [`${agentRuns} recorded agent runs`, "real agent outputs you can open and compare"],
              ["Your own work", "evaluate uploads with your own loads and limits where a problem accepts them"],
              ["Collections", "evaluate system versions over a set of problems and compare them under a like-for-like policy"],
              ["Your problems", "author, check and qualify new problems with the same tools"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[10rem_minmax(0,1fr)] gap-4 px-4 py-2.5"><dt className="font-medium">{k}</dt><dd className="text-muted-foreground">{v}</dd></div>
            ))}
          </dl>
          {recent.length ? <>
            <h2 className="mt-8 text-base font-semibold">Your recent evaluations</h2>
            <ul className="mt-3 divide-y rounded-md border text-sm">
              {recent.map((e) => (
                <li key={e.id}><Link href={`/evaluate/${e.id}`} className="flex items-baseline justify-between gap-4 px-4 py-2.5 hover:bg-muted/50">
                  <span className="truncate">{presentation(e.submission.problem, {}).title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtDate(e.submission.created_utc)}</span>
                </Link></li>
              ))}
            </ul>
          </> : null}
        </section>
        <section aria-labelledby="faq">
          <h2 id="faq" className="text-base font-semibold">Common questions</h2>
          <div className="mt-3 divide-y rounded-md border">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-4 py-2.5">
                <summary className="cursor-pointer list-none text-sm font-medium marker:hidden"><span className="mr-2 inline-block text-muted-foreground transition-transform group-open:rotate-90">›</span>{q}</summary>
                <p className="mt-2 pl-4 text-sm text-pretty text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Terms such as gate, instance and qualification are explained in the <Link href="/guide" className="underline underline-offset-4 hover:text-foreground">guide</Link>.</p>
        </section>
      </div>
    </>
  );
}
