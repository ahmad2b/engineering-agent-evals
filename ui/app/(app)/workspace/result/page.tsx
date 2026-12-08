import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultEvidence, reviewLink } from "@/components/workspace-evidence";
import { gradedAs } from "@/lib/repo";
import { queryValue, resultFromRef, retainedFiles, workspaceHref, type WorkspaceParams } from "@/lib/workspace";
import { fileHref } from "@/lib/summary";

export const metadata = { title: "Evaluation result" };

export default async function ResultPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const file = queryValue(query.file);
  const result = resultFromRef(file);
  if (!result) notFound();
  const { name, version } = gradedAs(result);
  const collection = queryValue(query.collection);
  const run = queryValue(query.run);
  return <>
    <Link href={collection && run ? workspaceHref({ collection, run }, "/run") : "/workspace"} className={reviewLink}>
      {collection && run ? "System Run" : "Collections"}
    </Link>
    <h1 className="mt-2 text-xl font-semibold tracking-tight break-words">{name}{version ? <span className="ml-2 font-mono text-xs text-muted-foreground">{version}</span> : null}</h1>
    <p className="mt-1 font-mono text-xs break-all text-muted-foreground">{file}</p>
    <ResultEvidence result={result} file={file} />
    <Retained file={file} />
  </>;
}

/** What the system submitted and how it ran, as retained with the record. */
function Retained({ file }: { file: string }) {
  const { work, evidence } = retainedFiles(file);
  if (!work.length && !evidence.length) return <p className="mt-8 text-sm text-muted-foreground">This record does not retain the submitted work or execution evidence; its work identity is shown above.</p>;
  const block = (title: string, note: string, files: { name: string; ref: string }[]) => (
    <section className="min-w-0">
      <h2 className="text-base font-semibold">{title} <span className="font-mono text-xs font-normal text-muted-foreground">{files.length}</span></h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
      {files.length ? <ul className="mt-2 divide-y rounded-md border text-sm">{files.map((f) => <li key={f.ref}><Link href={fileHref(f.ref)} className="block truncate px-3 py-1.5 font-mono text-xs hover:bg-muted/50">{f.name}</Link></li>)}</ul>
        : <p className="mt-2 text-sm text-muted-foreground">None retained.</p>}
    </section>
  );
  return <div className="mt-10 grid gap-8 lg:grid-cols-2">
    {block("Submitted work", "Exactly what was evaluated.", work)}
    {block("Execution evidence", "How the system produced it: trajectory, logs, exceptions. Kept apart from the work and never graded.", evidence)}
  </div>;
}
