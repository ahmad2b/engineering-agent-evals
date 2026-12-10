import Link from "next/link";
import { PageHeader } from "@/components/labels";
import { Verdict } from "@/components/evidence";

export const metadata = { title: "Terms" };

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

export default function GuidePage() {
  return (
    <>
      <PageHeader title="Terms">The few terms the workspace uses, and where things are.</PageHeader>
      <p className="mt-3 text-sm text-muted-foreground">
        Also in the guide: <Link href="/guide/questions" className="underline underline-offset-4 hover:text-foreground">common questions</Link> and the{" "}
        <Link href="/guide/command-line" className="underline underline-offset-4 hover:text-foreground">command line</Link>.
      </p>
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
        <li><Link className="font-medium hover:underline" href="/guide/command-line">Command line</Link>: starting the workspace, CI release gates, and calling evaluators from your product.</li>
        <li><span className="font-medium">Research</span>: earlier problem versions and the original agent trials, kept as recorded.</li>
      </ul>

    </>
  );
}
