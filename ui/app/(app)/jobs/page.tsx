import Link from "next/link";
import { PageHeader } from "@/components/labels";
import { JobState, ReadOnlyNote } from "@/components/workspace-actions";
import { listJobs } from "@/lib/project";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";

export const metadata = { title: "Jobs" };

const KIND: Record<string, string> = { evaluate: "Evaluation", prepare: "Evaluator preparation", "collection-run": "Version evaluation", compare: "Version comparison", qualify: "Problem qualification" };

export default function JobsPage() {
  const jobs = listJobs();
  return <>
    <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted-foreground"><Link href="/evaluate" className="hover:text-foreground hover:underline">Evaluations</Link></nav>
    <PageHeader title="Jobs">Everything the workspace ran for you, newest first. Each job shows the command, so it can be repeated from a terminal.</PageHeader>
    <div className="mt-6">
      {!actionsEnabled() ? <ReadOnlyNote /> : jobs.length ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-4 py-2.5 font-medium">Job</th><th className="px-4 py-2.5 font-medium">State</th><th className="px-4 py-2.5 font-medium">Started</th></tr></thead>
            <tbody>{jobs.map((j) => (
              <tr key={j.id} className="relative border-t hover:bg-muted/40">
                <td className="px-4 py-3"><Link href={`/jobs/${j.id}`} className="font-medium after:absolute after:inset-0">{j.title}</Link>
                  <div className="text-xs text-muted-foreground">{KIND[j.kind] ?? j.kind}</div></td>
                <td className="px-4 py-3"><JobState job={j} /></td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(j.started_utc)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted-foreground">No jobs yet.</p>}
    </div>
  </>;
}
