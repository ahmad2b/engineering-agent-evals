import Link from "next/link";
import { PlugZap } from "lucide-react";
import { PageHeader, Tag } from "@/components/labels";
import { JobLink } from "@/components/workspace-actions";
import { buttonVariants } from "@/components/ui/button";
import { activeJob, listEvaluations, systemOf } from "@/lib/project";
import { presentation } from "@/lib/presentation";
import { gateCounts } from "@/lib/results";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";
import { resultFromRef } from "@/lib/workspace";

export const metadata = { title: "Systems" };

type Evaluation = ReturnType<typeof listEvaluations>[number];

function Verdict({ e }: { e: Evaluation }) {
  const result = e.resultRef ? resultFromRef(e.resultRef) : null;
  if (!result) return <span className="text-muted-foreground">{e.job?.status === "running" ? "Running…" : e.error ? "Refused" : "No result"}</span>;
  const c = gateCounts(result);
  return c.fail ? <span className="text-fail">{c.fail} of {c.total} must-pass failed</span>
    : c.unmeasured ? <span className="text-unmeasured">{c.unmeasured} not measured</span>
      : <span className="text-pass">All {c.total} must-pass pass</span>;
}

/** The working home: each system that submitted work, what it was evaluated on and how its latest attempt on each problem went. */
export default function SystemsPage() {
  const enabled = actionsEnabled();
  const evaluations = listEvaluations();  // newest first
  const groups = new Map<string, { who: ReturnType<typeof systemOf>; items: Evaluation[] }>();
  for (const e of evaluations) {
    const who = systemOf(e.submission);
    if (who.kind === "example") continue;
    const g = groups.get(who.key) ?? { who, items: [] };
    g.items.push(e);
    groups.set(who.key, g);
  }
  const running = enabled ? activeJob() : null;
  return <>
    <PageHeader title="Systems" actions={<Link href="/connect" className={buttonVariants({ variant: groups.size ? "outline" : "default" })}><PlugZap aria-hidden="true" /> Connect an agent</Link>}>
      Each AI system that submitted work, with every evaluation it received. Names and versions are as the agent reported them.
    </PageHeader>
    {running ? <p className="mt-6 rounded-md border px-4 py-3 text-sm">Running now: <JobLink job={running} /></p> : null}

    {!groups.size ? (
      <div className="mt-8 rounded-md border border-dashed px-6 py-10 text-center">
        <p className="text-base font-medium">No system has submitted work yet</p>
        <p className="mx-auto mt-1 max-w-[62ch] text-sm text-muted-foreground">
          Connect your agent through MCP, then ask it to solve a problem and submit its work. Its evaluations appear here.
          You can also upload work by hand from a problem’s Evaluate page.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/connect" className={buttonVariants({ variant: "default" })}><PlugZap aria-hidden="true" /> Connect an agent</Link>
          <Link href="/problems" className={buttonVariants({ variant: "outline" })}>Browse problems</Link>
        </div>
      </div>
    ) : [...groups.values()].map(({ who, items }) => {
      const latest = new Map<string, Evaluation>();
      for (const e of items) if (!latest.has(e.submission.problem)) latest.set(e.submission.problem, e);
      const versions = [...new Set(items.map((e) => systemOf(e.submission).version).filter(Boolean))];
      return (
        <section key={who.key} className="mt-8" aria-label={who.name}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-base font-semibold">{who.name}</h2>
            {who.kind === "agent" ? <Tag title="Reported by the agent; not verified">as reported</Tag> : null}
            <span className="text-sm text-muted-foreground">
              {items.length} evaluation{items.length === 1 ? "" : "s"} · {latest.size} problem{latest.size === 1 ? "" : "s"}
              {versions.length ? ` · version${versions.length === 1 ? "" : "s"} ${versions.join(", ")}` : ""}
              {who.client && who.key.startsWith("system:") ? ` · via ${who.client}` : ""}
            </span>
          </div>
          <div className="mt-2 overflow-x-auto rounded-md border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr className="border-b">
                <th className="px-4 py-2.5 font-medium">Problem</th><th className="px-4 py-2.5 font-medium">Latest outcome</th>
                <th className="px-4 py-2.5 font-medium">Evaluations</th><th className="px-4 py-2.5 font-medium">Latest</th></tr></thead>
              <tbody>
                {[...latest.entries()].map(([problem, e]) => {
                  const count = items.filter((x) => x.submission.problem === problem).length;
                  return (
                    <tr key={problem} className="relative border-t align-top hover:bg-muted/40">
                      <td className="px-4 py-3"><Link href={`/evaluate/${e.id}`} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">{presentation(problem, {}).title}</Link></td>
                      <td className="px-4 py-3"><Verdict e={e} /></td>
                      <td className="px-4 py-3 text-muted-foreground">{count}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(e.submission.created_utc)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      );
    })}
    <p className="mt-8 text-sm text-muted-foreground">Every evaluation, including prepared examples, is listed under <Link href="/evaluate" className="underline underline-offset-4 hover:text-foreground">Evaluations</Link>.</p>
  </>;
}
