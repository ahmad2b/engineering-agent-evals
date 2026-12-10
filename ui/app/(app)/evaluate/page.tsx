import Link from "next/link";
import { FlaskConical, LibraryBig, PlugZap } from "lucide-react";
import { PageHeader } from "@/components/labels";
import { JobLink, ReadOnlyNote } from "@/components/workspace-actions";
import { buttonVariants } from "@/components/ui/button";
import { activeJob, listEvaluations, systemOf } from "@/lib/project";
import { actionsEnabled } from "@/lib/trust";
import { cn } from "@/lib/utils";
import { queryValue, type WorkspaceParams } from "@/lib/workspace";
import { AllEvaluations, ByAgent, SourceFilter, sourceOf, type Source } from "./views";

export const metadata = { title: "Evaluations" };

type View = "agents" | "all";

/** Two views of the same records: by agent (the feedback loop) and every evaluation (the complete record). */
function ViewSwitch({ view, counts }: { view: View; counts: Record<View, number> }) {
  const items: { key: View; label: string }[] = [{ key: "agents", label: "By agent" }, { key: "all", label: "All" }];
  return (
    <nav aria-label="View" className="inline-flex rounded-lg bg-muted p-1">
      {items.map((v) => (
        <Link key={v.key} href={`/evaluate?view=${v.key}`} aria-current={view === v.key ? "page" : undefined}
          className={cn("inline-flex h-8 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            view === v.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {v.label}
          <span className={cn("rounded-full px-1.5 text-xs tabular-nums", view === v.key ? "bg-muted" : "bg-background/60")}>{counts[v.key]}</span>
        </Link>
      ))}
    </nav>
  );
}

export default async function EvaluatePage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const enabled = actionsEnabled();
  const evaluations = listEvaluations(); // newest first
  const running = enabled ? activeJob() : null;

  const agentKeys = new Set(evaluations.filter((e) => systemOf(e.submission).kind !== "example").map((e) => systemOf(e.submission).key));
  const asked = queryValue(query.view);
  const view: View = asked === "all" || asked === "agents" ? asked : agentKeys.size ? "agents" : "all";
  const askedSource = queryValue(query.source) as Source;
  const source: Source = ["agent", "upload", "example"].includes(askedSource) ? askedSource : "all";
  const shown = source === "all" ? evaluations : evaluations.filter((e) => sourceOf(e) === source);

  return <>
    <PageHeader title="Evaluations" actions={enabled ? <>
      <Link href="/connect" className={buttonVariants({ variant: "outline" })}><PlugZap aria-hidden="true" /> Connect an agent</Link>
      <Link href="/evaluate/new" className={buttonVariants({ variant: "default" })}>New evaluation</Link>
    </> : null}>
      How your agent performs: what it delivered, graded requirement by requirement, with the evidence. Run it again
      after a change and compare.
    </PageHeader>
    {!enabled ? <div className="mt-6"><ReadOnlyNote /></div> : null}
    {running ? <p className="mt-6 rounded-md border px-4 py-3 text-sm">Running now: <JobLink job={running} /></p> : null}

    {evaluations.length ? <div className="mt-8"><ViewSwitch view={view} counts={{ agents: agentKeys.size, all: evaluations.length }} /></div> : null}

    {view === "agents" ? (
      agentKeys.size ? <ByAgent evaluations={evaluations} /> : (
        <div className="mt-6 rounded-lg border border-dashed px-6 py-12 text-center">
          <p className="text-base font-medium">No agent has submitted work yet</p>
          <p className="mx-auto mt-1 max-w-[58ch] text-sm text-muted-foreground">
            Connect your agent, ask it to solve a problem and submit its work. Its evaluations appear here, grouped by agent.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/connect" className={buttonVariants({ variant: "default" })}><PlugZap aria-hidden="true" /> Connect an agent</Link>
            {evaluations.length ? <Link href="/evaluate?view=all" className={buttonVariants({ variant: "outline" })}>See all evaluations</Link> : null}
          </div>
        </div>
      )
    ) : evaluations.length ? <>
      <SourceFilter evaluations={evaluations} active={source} />
      <AllEvaluations evaluations={shown} />
    </> : enabled ? (
      <div className="mt-8 rounded-lg border border-dashed px-6 py-12 text-center">
        <p className="text-base font-medium">No evaluations yet</p>
        <p className="mx-auto mt-1 max-w-[60ch] text-sm text-muted-foreground">Connect your agent, start with a prepared design to see how a problem is checked, or upload work by hand.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/connect" className={buttonVariants({ variant: "default" })}><PlugZap aria-hidden="true" /> Connect an agent</Link>
          <Link href="/evaluate/new" className={buttonVariants({ variant: "outline" })}><FlaskConical aria-hidden="true" /> New evaluation</Link>
          <Link href="/problems" className={buttonVariants({ variant: "outline" })}><LibraryBig aria-hidden="true" /> Explore problems</Link>
        </div>
      </div>
    ) : null}
  </>;
}
