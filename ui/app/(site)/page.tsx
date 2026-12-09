import Link from "next/link";
import { ArrowRight, Boxes, FlaskConical, GitCompareArrows, LibraryBig, PlugZap, ShieldCheck } from "lucide-react";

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

type Faq = { q: string; a: React.ReactNode };

const FAQ: { group: string; intro: string; items: Faq[] }[] = [
  { group: "Engineering questions", intro: "What the evaluation means for the work itself.", items: [
    { q: "What is actually being evaluated: the answer or the work?",
      a: "The work. The evaluator reads the deliverables an engineer would hand over (a solver deck, a summary, a bill of materials, a netlist, a release record) and checks each stated requirement against them. A correct number in a summary does not pass if the model behind it does not reproduce it." },
    { q: "Who decides what counts as correct?",
      a: "The problem does, before any work is evaluated. Every requirement is written down with its limit or tolerance, such as tip deflection at most 1 mm or a −3 dB frequency of 1000 Hz ± 3%, and the evaluator measures against exactly those. You can read them on each problem’s Requirements tab." },
    { q: "How does it check a design: does it trust what the system reports?",
      a: "No. It measures independently: it re-runs the submitted model in the engineering tool (for example CalculiX or ngspice), recomputes from the stated inputs, and compares what was reported against what it measured. When two instruments disagree, both readings are shown rather than averaged." },
    { q: "Why should I trust the evaluator itself?",
      a: "Because it is tested before it is used. Each evaluator is run on control cases: known-good designs, and designs broken on purpose in specific ways. It is qualified only when every control behaves as designed and every requirement is shown to fail when it should. The Evaluator trust tab shows every case and its outcome." },
    { q: "Does a pass mean the design is safe to release?",
      a: "No. A pass means the stated requirements were met, by the measurements shown, for an evaluator tested as far as its qualification says. It is evidence for an engineer’s decision, not a certification. Each result also lists what it does not measure." },
    { q: "Can I use my own loads, dimensions and limits?",
      a: "Where a problem is a problem type, yes. You enter the inputs, and the result states whether that exact instance was qualified, falls within the tested range, or lies outside it, so you know how much weight the result can carry." },
    { q: "What happens when information is missing from the brief?",
      a: "That is part of what is tested. Some problems deliberately withhold a decision-critical input, such as the load. Good engineering work records the design as unresolved instead of guessing, and the evaluator checks for exactly that." },
    { q: "Can I evaluate work done by people, not just AI?",
      a: "Yes. The evaluator never sees how the work was produced, so work from an engineer, an AI system or another application is judged by the same checks, which also makes them comparable." },
    { q: "Which engineering is covered today?",
      a: <>Structural beam design, release decisions and design revisions, and an electrical active-filter design package. You can add problems for your own domain; see <Link className="underline underline-offset-4" href="/extend">Extend and integrate</Link>.</> },
  ] },
  { group: "Building AI systems and agents", intro: "For teams developing models, agents and engineering products.", items: [
    { q: "How do I evaluate my agent?",
      a: "Run your agent on a problem the way you normally would, then upload what it produced. For a regular check, put the problems you care about in a collection and evaluate each version of your agent over it." },
    { q: "How do I know whether a new version is actually better?",
      a: "Compare two runs or two results. Changes are reported per requirement (regression, improvement, unchanged) and only like for like: if the evaluator, problem version, instance or run conditions differ, the comparison says so instead of claiming a change." },
    { q: "Why is there no single score or leaderboard?",
      a: "Because engineering work fails on specific requirements. One number would hide whether a version is unsafe, unproven or merely different. Results stay per requirement, with the measurements behind them." },
    { q: "Does it call my model or need my API keys?",
      a: "No. It never runs your system. You bring the work your system produced, so any model, agent framework or tool chain works." },
    { q: "Does it judge the agent’s reasoning or only its output?",
      a: "It judges the delivered work. A trajectory or logs can be stored alongside as execution evidence, kept apart from the work, but verdicts are about the deliverables." },
    { q: "Can I block a release or a pull request on it?",
      a: <>Yes. The same comparison runs in CI with a policy that fails on a regression, a missing entry or results that are not comparable, and a product can call an evaluator directly before releasing a design. See <Link className="underline underline-offset-4" href="/extend#integrate">integration</Link>.</> },
    { q: "Can I add problems from our own domain?",
      a: "Yes. Start from a working template, write the requirements and an evaluator, add control cases, and qualify it. It is then listed, evaluated and compared like the built-in problems." },
    { q: "Can a coding agent set this up and run it?",
      a: "Yes. Every action in the workspace runs a command and shows it, and ./evals --help lists the same operations for scripts, CI and coding agents." },
  ] },
  { group: "Technical details", intro: "Running it, data and isolation.", items: [
    { q: "Where is my data stored?",
      a: "In your project folder on this machine (~/engineering-evals by default). The workspace only adds new records there; it never edits or deletes them, and never writes into the foundation." },
    { q: "Do I need Docker?",
      a: "Only to run evaluations. Browsing problems, requirements and recorded results works without it. The first evaluation of a problem builds its evaluator image, which can take a few minutes; later ones reuse it." },
    { q: "How is an evaluator isolated from the work?",
      a: "Each evaluation runs in its own container with no network, no added privileges and resource limits. The work is sent in as files and the result comes back as a record; the evaluator cannot reach your system or the internet." },
    { q: "What makes two results comparable?",
      a: "The same evaluator, the same problem version, the same instance and the same run conditions. Each result records these identities, so comparability is checked from the records, never assumed." },
    { q: "Who can open this workspace?",
      a: "Only you, on this machine. It listens on the local address only, and each start creates a private link; requests without it, from another site or another host name are refused." },
  ] },
];

export default function Overview() {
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
          <Link href="/connect" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Connect your agent</Link>
          <Link href="/problems" className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">Explore the problems</Link>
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

      <section aria-labelledby="faq" className="mx-auto mt-16 max-w-3xl">
        <h2 id="faq" className="text-center text-2xl font-semibold tracking-tight">Common questions</h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">Terms such as gate, instance and qualification are explained in the <Link href="/guide" className="underline underline-offset-4 hover:text-foreground">guide</Link>.</p>
        {FAQ.map(({ group, intro, items }) => (
          <div key={group} className="mt-10">
            <h3 className="text-base font-semibold">{group}</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">{intro}</p>
            <div className="mt-3 divide-y rounded-md border">
              {items.map(({ q, a }) => (
                <details key={q} className="group">
                  <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 text-[15px] font-medium marker:hidden hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <span aria-hidden="true" className="mt-0.5 inline-block text-muted-foreground transition-transform group-open:rotate-90">›</span>{q}
                  </summary>
                  <div className="px-4 pb-4 pl-10 text-sm leading-relaxed text-pretty text-muted-foreground">{a}</div>
                </details>
              ))}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
