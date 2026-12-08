import Link from "next/link";
import { SectionTitle } from "@/components/evidence";
import { EvidenceTable, reviewLink } from "@/components/workspace-evidence";
import { catalogue, problemKey, qualificationSummary, type CatalogProblem } from "@/lib/project";
import { fmtDate } from "@/lib/summary";
import { PROJECT } from "@/lib/sources";
import { workspaceHref } from "@/lib/workspace";

export const metadata = { title: "Library" };

function Row({ p }: { p: CatalogProblem }) {
  const q = qualificationSummary(p.record);
  const gates = p.requirements.filter((r) => r.kind === "gate").length;
  const key = problemKey(p);
  return <tr>
    <td>
      <Link className="font-mono text-[13px] font-medium hover:underline" href={p.origin === "library" ? `/problems/${p.name}` : `/evaluate/new?problem=${encodeURIComponent(key)}`}>{p.name}</Link>
      <p className="mt-0.5 line-clamp-2 max-w-[60ch] text-muted-foreground">{p.description}</p>
    </td>
    <td className="whitespace-nowrap"><span className="tabular-nums">{p.requirements.length}</span>
      <span className="text-muted-foreground"> · {gates} gate{gates === 1 ? "" : "s"}</span></td>
    <td className="whitespace-nowrap">{p.inputs ? "Your inputs or its own" : "Fixed"}</td>
    <td className="whitespace-nowrap">{q ? <>{q.qualified} of {q.instances} tested instance{q.instances === 1 ? "" : "s"} qualified
      <div className="text-xs text-muted-foreground">{q.cases} control cases · {fmtDate(q.date)}</div></>
      : <span className="text-muted-foreground">No qualification record</span>}</td>
    <td className="whitespace-nowrap"><Link className={reviewLink} href={`/evaluate/new?problem=${encodeURIComponent(key)}`}>Evaluate</Link></td>
  </tr>;
}

export default function LibraryPage() {
  const problems = catalogue();
  const library = problems.filter((p) => p.origin === "library");
  const mine = problems.filter((p) => p.origin === "project");
  const headers = ["Problem", "Requirements", "Instance", "Qualification", ""];
  return <>
    <h1 className="text-xl font-semibold tracking-tight">Library</h1>
    <p className="mt-2 max-w-[75ch] text-sm text-muted-foreground">
      Engineering problems with independent evaluators. Each states its requirements, the deliverables it evaluates and how far its evaluator has been qualified.
      Start anywhere: <Link className={reviewLink} href="/evaluate">evaluate work</Link>, review <Link className={reviewLink} href={workspaceHref({ collection: "starter" })}>example runs</Link>,
      {" "}or <Link className={reviewLink} href="/extend">add your own problem</Link>.
    </p>
    <SectionTitle id="library" count={library.length}>Starter Problems</SectionTitle>
    <EvidenceTable headers={headers}>{library.map((p) => <Row key={p.name} p={p} />)}</EvidenceTable>
    <SectionTitle id="mine" count={mine.length}>Your Problems</SectionTitle>
    {mine.length ? <EvidenceTable headers={headers}>{mine.map((p) => <Row key={p.name} p={p} />)}</EvidenceTable>
      : <p className="text-sm text-muted-foreground">
        {PROJECT ? <>None yet. Problems you place in <code className="font-mono">{PROJECT}/problems/</code> appear here. See <Link className={reviewLink} href="/extend">Extend</Link>.</>
          : <>Start the workspace with <code className="font-mono">./evals start</code> to use your own problems.</>}
      </p>}
    <p className="mt-8 text-xs text-muted-foreground">Historical and derived research problems, with Harbor agent trials, are under <Link className={reviewLink} href="/research">Research</Link>.</p>
  </>;
}
