import Link from "next/link";
import { PageHeader } from "@/components/labels";
import { Verdict } from "@/components/evidence";

export const metadata = { title: "Guide" };

const TERMS: [string, React.ReactNode][] = [
  ["Problem", "An engineering task: what to produce, from which inputs, and the requirements the work must meet. Its evaluator is built for it."],
  ["Instance", "One set of inputs for a problem (loads, dimensions, materials, limits). Most problems have one fixed instance; a problem type accepts yours."],
  ["Deliverables", "The files the work must contain, such as a solver deck and a summary, or a netlist, response data and tolerance analysis."],
  ["Evaluator", "An isolated container, with no network, that receives the work and checks each requirement with its own instruments, such as an independent solver run."],
  ["Requirement", <>A single stated condition. Its kind says how it counts: a <b>gate</b> must pass for the work to be acceptable; <b>reporting</b> and <b>process</b> requirements check what was stated and how; an <b>objective</b> is measured but not pass or fail.</>],
  ["Verdict", <>The outcome of one requirement: <Verdict v="pass" />, <Verdict v="fail" />, or <Verdict v="unmeasured" /> when it could not be measured. Unmeasured is never a pass.</>],
  ["Measurement", "A value an instrument produced, with its unit. Different instruments measuring the same quantity stay separate, so their disagreement remains visible."],
  ["Qualification", "How far the evaluator itself was tested: control cases built to pass or to trip specific requirements, run per instance. A result states whether its instance was qualified exactly, lies within the tested range, or outside it."],
  ["Result", "The evaluator’s record for one piece of work: every verdict, the measurements behind it, the identities of the problem, evaluator and work, and the qualification status. Evidence, not certification."],
  ["Collection", "A set of problems you evaluate each version of a system against."],
  ["Run", "One version of a system evaluated over a collection, with the conditions it ran under (model, toolchain, settings)."],
  ["Comparison", "Two runs, or two results, compared requirement by requirement. Changes are only reported like for like: a different evaluator, problem version, instance or conditions makes them not comparable."],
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

export default function GuidePage() {
  return (
    <>
      <PageHeader title="Guide">The few terms the workspace uses, how the pieces relate, and common questions.</PageHeader>
      <dl className="mt-8 max-w-[90ch] divide-y rounded-md border">
        {TERMS.map(([term, text]) => (
          <div key={term} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
            <dt className="text-sm font-medium">{term}</dt>
            <dd className="text-sm text-pretty text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-10 text-base font-semibold">Where things are</h2>
      <ul className="mt-3 grid max-w-[90ch] gap-2 text-sm">
        <li><Link className="font-medium hover:underline" href="/problems">Problems</Link>: each problem’s task, definition, evaluation, results and evaluator trust.</li>
        <li><Link className="font-medium hover:underline" href="/evaluate">Evaluations</Link>: single pieces of work you evaluated, from any source.</li>
        <li><Link className="font-medium hover:underline" href="/workspace">Collections</Link>: system versions over sets of problems, and their comparisons.</li>
        <li><Link className="font-medium hover:underline" href="/extend">Extend and integrate</Link>: your own problems, and calling evaluators from CI or a product.</li>
        <li><span className="font-medium">Research</span>: earlier problem versions and the original agent trials, kept as recorded.</li>
      </ul>

      <section aria-labelledby="questions" className="mt-12 max-w-[90ch] scroll-mt-20">
        <h2 id="questions" className="text-base font-semibold">Common questions</h2>
        {FAQ.map(({ group, intro, items }) => (
          <div key={group} className="mt-6">
            <h3 className="text-sm font-semibold">{group}</h3>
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
