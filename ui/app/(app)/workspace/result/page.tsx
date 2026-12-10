import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { GradingDetails, ResultBanner, ResultChecks } from "@/components/result-view";
import { presentation } from "@/lib/presentation";
import { gradedAs } from "@/lib/repo";
import { fileHref, fmtDate } from "@/lib/summary";
import { collectionRuns, loadCollection, queryValue, resultFromRef, retainedFiles, workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Evaluation result" };

function Files({ title, note, files, empty }: { title: string; note: string; files: { name: string; ref: string }[]; empty?: string }) {
  return (
    <section className="mt-12">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        <span className="text-xs text-muted-foreground">{files.length ? `${files.length} file${files.length === 1 ? "" : "s"} · ` : ""}{note}</span>
      </div>
      {files.length ? <ul className="grid gap-2">{files.map((f) => (
        <li key={f.ref}><Link href={fileHref(f.ref)} className="flex items-center gap-2 rounded-lg border px-4 py-2.5 hover:bg-muted/40">
          <FileText className="size-4 text-muted-foreground" aria-hidden="true" /><span className="font-mono text-xs">{f.name}</span></Link></li>
      ))}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
    </section>
  );
}

/** One problem's result inside a collection run, read exactly like an evaluation, with the way back to its collection. */
export default async function ResultPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const file = queryValue(query.file);
  const result = resultFromRef(file);
  if (!result) notFound();
  const { name } = gradedAs(result);
  const collection = loadCollection(queryValue(query.collection));
  const run = collection ? collectionRuns(collection).find((r) => r.id === queryValue(query.run)) : undefined;
  const label = typeof run?.data.conditions?.label === "string" ? run.data.conditions.label : "";
  const { work, evidence } = retainedFiles(file);
  return <>
    <Link href={collection ? workspaceHref({ collection: collection.id }) : "/workspace"} className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> {collection?.name ?? "Collections"}
    </Link>
    <header className="mt-2">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{presentation(name, {}).title}</h1>
      {run ? <p className="mt-1 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{run.data.system.name} {run.data.system.version}</span>{label ? ` · ${label}` : ""} · {fmtDate(run.data.date_utc)}
      </p> : null}
    </header>

    <ResultBanner result={result} />
    <ResultChecks result={result} />

    <Files title="Submitted work" note="Exactly what was evaluated." files={work} empty="This record does not retain the submitted work; its identity is under How this was graded." />
    {evidence.length ? <Files title="Execution evidence" note="How the system produced it. Kept apart from the work and never graded." files={evidence} /> : null}

    <GradingDetails result={result} resultRef={file}>
      <p className="mt-4 font-mono text-xs break-all text-muted-foreground">{file}</p>
    </GradingDetails>
  </>;
}
