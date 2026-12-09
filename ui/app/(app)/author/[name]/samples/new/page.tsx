import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, WorkPicker } from "@/components/action-form";
import { Callout } from "@/components/evidence";
import { PageHeader } from "@/components/labels";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ownProblem } from "@/lib/authoring";
import { actionsEnabled } from "@/lib/trust";
import { SampleFields } from "./sample-fields";

type Props = { params: Promise<{ name: string }> };

export const metadata = { title: "Add a sample answer" };

export default async function NewSamplePage({ params }: Props) {
  const { name } = await params;
  const p = ownProblem(name);
  if (!p) notFound();
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/problems" className="hover:text-foreground hover:underline">Problems</Link><span className="px-1.5">/</span>
        <Link href={`/author/${name}`} className="hover:text-foreground hover:underline">{name}</Link>
      </nav>
      <div className="mt-2">
        <PageHeader title="Add a sample answer">
          An answer you already know is right or wrong, laid out exactly as the system would deliver it
          {p.deliverables.filter((d) => !d.startsWith("everything")).length ? <> ({p.deliverables.filter((d) => !d.startsWith("everything")).map((d, i) => <span key={d}>{i ? ", " : ""}<code className="font-mono text-sm">{d}</code></span>)})</> : null}.
          Qualifying checks that the grader reaches the outcome you state here.
        </PageHeader>
      </div>
      {actionsEnabled() ? (
        <ActionForm action={`/api/problems/${name}/samples`} submit="Add sample answer" busyLabel="Adding…" className="mt-8 grid max-w-3xl gap-6">
          <div className="grid gap-1.5">
            <Label htmlFor="sample">Name</Label>
            <Input id="sample" name="sample" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="too-heavy" autoComplete="off" spellCheck={false} className="max-w-sm font-mono" />
            <p className="text-xs text-muted-foreground">Lowercase words joined by hyphens. Saved as <code className="font-mono">controls/&lt;name&gt;/</code>.</p>
          </div>
          <SampleFields requirements={p.requirements.map((r) => ({ id: r.id, kind: r.kind, statement: r.statement }))} />
          <div className="grid gap-1.5">
            <Label htmlFor="truth">Why</Label>
            <Textarea id="truth" name="truth" required rows={2} placeholder="2 mm gives 54 g: over the 27 g limit." />
            <p className="text-xs text-muted-foreground">The fact that makes it right or wrong. Reviewers read this next to the result.</p>
          </div>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">The answer&apos;s files</span>
            <WorkPicker name="files" required />
          </div>
        </ActionForm>
      ) : (
        <div className="mt-8"><Callout>This workspace is read-only. Start it with <code className="font-mono">./evals start</code> to add sample answers.</Callout></div>
      )}
    </>
  );
}
