import Link from "next/link";
import { SectionTitle } from "@/components/evidence";
import { CommandLine } from "@/components/workspace-actions";
import { reviewLink } from "@/components/workspace-evidence";
import { PROJECT } from "@/lib/sources";

export const metadata = { title: "Extend" };

export default function ExtendPage() {
  const project = PROJECT ?? "~/engineering-evals";
  return <>
    <h1 className="text-2xl font-semibold tracking-tight">Extend and integrate</h1>
    <p className="mt-2 max-w-[75ch] text-sm text-muted-foreground">
      When the library does not cover your engineering, add your own problem: a statement, its requirements, an evaluator that checks them,
      and controls that show the evaluator catches what it should. Authoring is code you review like any other; the workspace then
      lists, evaluates and compares your problems exactly like the starter ones.
    </p>

    <SectionTitle id="start">1. Start from the working template</SectionTitle>
    <p className="mb-2 text-sm">Run in the foundation checkout. The template is a complete, qualified problem you then change.</p>
    <CommandLine command={`./evals new-problem ${project}/problems/my-problem`} />

    <SectionTitle id="check">2. Check it while you edit</SectionTitle>
    <p className="mb-2 text-sm">Lint reads the files without running anything; it names what is missing or inconsistent.</p>
    <CommandLine command={`./evals lint ${project}/problems/my-problem`} />

    <SectionTitle id="qualify">3. Qualify its evaluator</SectionTitle>
    <p className="mb-2 text-sm">Runs every control through the evaluator (Docker) and records which requirements each control trips. The record travels with the evaluator.</p>
    <CommandLine command={`./evals qualify ${project}/problems/my-problem`} />
    <p className="mt-2 text-sm text-muted-foreground">Your problem then appears under <Link className={reviewLink} href="/">Library → Your Problems</Link>, with its qualification record and example work from its controls.</p>

    <SectionTitle id="integrate">Integrate into CI or a product</SectionTitle>
    <p className="mb-2 max-w-[75ch] text-sm">Every evaluator is a container image with one request and one result format, so a pipeline or an application calls it directly, without this workspace. Export an evaluator for another machine:</p>
    <CommandLine command="./evals export <problem> evaluator.tar" />
    <p className="mt-2 max-w-[75ch] text-sm text-muted-foreground">To gate a CI job on a collection, evaluate the baseline and candidate outputs in the same job and compare them (<code className="font-mono text-xs">examples/ci/</code>). A product example that holds or releases designs from the result is in <code className="font-mono text-xs">examples/product-integration/</code>.</p>
    <SectionTitle id="more">Going further</SectionTitle>
    <p className="mb-2 text-sm text-muted-foreground">These guides are in the foundation checkout.</p>
    <ul className="grid gap-2 text-sm">
      <li>Authoring guide (<code className="font-mono text-xs">docs/adopter/authoring.md</code>): what each file does, and lint’s limits.</li>
      <li>Evaluation contract (<code className="font-mono text-xs">docs/evaluate-contract.md</code>): call any evaluator from your product or pipeline without this workspace.</li>
      <li>Development and CI (<code className="font-mono text-xs">docs/adopter/development.md</code>): gate versions in CI with the same collections and comparisons.</li>
      <li>Caller instances in a collection: add <code className="font-mono text-xs">&quot;inputs&quot;</code> and <code className="font-mono text-xs">&quot;inputs_source&quot;</code> to an entry in its <code className="font-mono text-xs">collection.json</code>.</li>
    </ul>
    <p className="mt-6 text-xs text-muted-foreground">Coding agents use the same commands: <code className="font-mono">./evals --help</code>.</p>
  </>;
}
