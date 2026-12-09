import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Callout } from "@/components/evidence";
import { PageHeader } from "@/components/labels";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { actionsEnabled } from "@/lib/trust";
import { PROJECT } from "@/lib/sources";

export const metadata = { title: "New problem" };

export default function NewProblemPage() {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/problems" className="hover:text-foreground hover:underline">Problems</Link>
      </nav>
      <div className="mt-2">
        <PageHeader title="New problem">
          Starts from a small working example (sizing an aluminium sheet under a mass limit), so every part already works. You then replace the
          brief, the requirements and the sample answers with your own. Faster: ask your agent to author it with the{" "}
          <Link href="/connect#author" className="underline underline-offset-4 hover:text-foreground">authoring skill</Link>, which writes and qualifies the evaluator and reports its assumptions.
        </PageHeader>
      </div>
      {actionsEnabled() && PROJECT ? (
        <ActionForm action="/api/problems" submit="Create problem" className="mt-8 max-w-md">
          <div className="grid gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="boat-hull" autoComplete="off" spellCheck={false} className="font-mono" />
            <p className="text-xs text-muted-foreground">Lowercase words joined by hyphens. Created in <code className="font-mono">{PROJECT}/problems/</code>.</p>
          </div>
        </ActionForm>
      ) : (
        <div className="mt-8"><Callout>This workspace is read-only. Start it with <code className="font-mono">./evals start</code> to create problems.</Callout></div>
      )}
    </>
  );
}
