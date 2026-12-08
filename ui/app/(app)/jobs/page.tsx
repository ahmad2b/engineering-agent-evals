import Link from "next/link";
import { JobState, ReadOnlyNote } from "@/components/workspace-actions";
import { EvidenceTable, reviewLink } from "@/components/workspace-evidence";
import { listJobs } from "@/lib/project";
import { fmtDate } from "@/lib/summary";
import { actionsEnabled } from "@/lib/trust";

export const metadata = { title: "Jobs" };

export default function JobsPage() {
  const jobs = listJobs();
  return <>
    <h1 className="text-xl font-semibold tracking-tight">Jobs</h1>
    <p className="mt-2 mb-4 max-w-[75ch] text-sm text-muted-foreground">Every command the workspace ran for you, newest first. Each can be repeated from a terminal in the foundation checkout.</p>
    {!actionsEnabled() ? <ReadOnlyNote /> : jobs.length ? <EvidenceTable headers={["Started", "Job", "State"]}>
      {jobs.map((j) => <tr key={j.id}>
        <td className="whitespace-nowrap text-muted-foreground">{fmtDate(j.started_utc)}</td>
        <td><Link className={reviewLink} href={`/jobs/${j.id}`}>{j.title}</Link></td>
        <td><JobState job={j} /></td>
      </tr>)}
    </EvidenceTable> : <p className="text-sm text-muted-foreground">No jobs yet.</p>}
  </>;
}
