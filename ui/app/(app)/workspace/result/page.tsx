import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultEvidence, reviewLink } from "@/components/workspace-evidence";
import { gradedAs } from "@/lib/repo";
import { queryValue, resultFromRef, workspaceHref, type WorkspaceParams } from "@/lib/workspace";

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
  </>;
}
