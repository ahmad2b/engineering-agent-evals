import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProblemDetail } from "@/components/problem-detail";
import { InputViews } from "@/components/rendered-views";
import { inputViews } from "@/lib/views";
import { collectionBack } from "@/lib/collection-link";
import { ownProblem, readProblemFile } from "@/lib/authoring";
import { problemResults } from "@/lib/results";
import { type WorkspaceParams } from "@/lib/workspace";

type Props = { params: Promise<{ name: string }>; searchParams: WorkspaceParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).name };
}

/** A problem from your project: the shared problem view, with authoring status, edits and prompts. */
export default async function AuthorPage({ params, searchParams }: Props) {
  const { name } = await params;
  const p = ownProblem(name);
  if (!p) notFound();
  const statement = readProblemFile(p, "instruction.md") ?? "";
  const title = statement.split("\n").find((l) => l.startsWith("# "))?.slice(2).trim() || name;
  const from = collectionBack(await searchParams, p.dir);
  const views = inputViews(p.dir, p.name);
  return <ProblemDetail p={p} title={title} back={from?.back ?? { href: "/problems", label: "Problems" }} note={from?.note}
    figure={views ? <InputViews views={views} /> : undefined} runs={problemResults(p.name)} />;
}
