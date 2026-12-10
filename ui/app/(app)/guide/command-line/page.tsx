import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Command } from "@/components/command";
import { PageHeader } from "@/components/labels";
import { PROJECT } from "@/lib/sources";

export const metadata = { title: "Command line" };

function Section({ id, title, children, intro }: { id: string; title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 max-w-4xl scroll-mt-20">
      <h2 id={id} className="text-base font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">{intro}</p>
      <div className="mt-4 grid gap-3">{children}</div>
    </section>
  );
}

/** The command line, as a reference: what only it does (start, CI, products, other machines), and the rest briefly. */
export default function CommandLinePage() {
  const project = PROJECT ?? "~/engineering-evals";
  const mono = (s: string) => <code className="font-mono text-xs">{s}</code>;
  return <>
    <Link href="/guide" className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Guide
    </Link>
    <div className="mt-2">
      <PageHeader title="Command line">
        Day to day, your agent does the work over MCP. These commands are for what an agent session doesn&apos;t cover: starting the
        workspace, gating releases in CI, and calling the evaluator from your product. Run them in the foundation checkout.
      </PageHeader>
    </div>

    <Section id="start" title="Start and check" intro="Start the workspace, or check a machine's prerequisites with the fix for each.">
      <Command title="Start the workspace" value="./evals start" />
      <Command title="Check prerequisites" value="./evals doctor" />
    </Section>

    <Section id="ci" title="Gate a release in CI"
      intro={<>Evaluate one version&apos;s outputs over a collection, then compare with the previous run; the comparison fails the job on a regression. A full example is in {mono("examples/ci/")}.</>}>
      <Command title="Evaluate a version's outputs" value={"./evals evaluate-outputs <collection> <outputs folder>"} />
      <Command title="Compare two runs and fail on a regression" value={"./evals collection compare <baseline run> <candidate run> --policy <policy.json>"} />
    </Section>

    <Section id="product" title="Call the evaluator from your product"
      intro={<>Each evaluator is a container image with one request and one result format, so your product can call it directly. See {mono("docs/evaluate-contract.md")} and {mono("examples/product-integration/")}.</>}>
      <Command title="Export a problem's evaluator image" value={"./evals export problems/<problem> evaluator.tar"} />
      <Command title="Evaluate a folder of work" value={"./evals run problems/<problem> <work folder> --out <result folder>"} />
    </Section>

    <Section id="elsewhere" title="Agents on other machines"
      intro="Hand the tasks to an agent that can't connect here, then evaluate the outputs it sends back.">
      <Command title="Export a task pack" value={"./evals tasks export <collection> <folder>"} />
      <Command title="Evaluate the outputs it returns" value={"./evals evaluate-outputs <collection> <outputs folder>"} />
    </Section>

    <Section id="author" title="Write a problem by hand"
      intro={<>Usually your agent does this from the <Link href="/connect" className="underline underline-offset-4 hover:text-foreground">Connect</Link> page. By hand: copy the template, check it while you edit, then qualify its evaluator.</>}>
      <Command value={`./evals new-problem ${project}/problems/my-problem\n./evals lint ${project}/problems/my-problem\n./evals qualify ${project}/problems/my-problem`} />
    </Section>

    <Section id="all" title="Every command" intro="The full list, with arguments. Coding agents use the same commands.">
      <Command value="./evals --help" />
    </Section>
  </>;
}
