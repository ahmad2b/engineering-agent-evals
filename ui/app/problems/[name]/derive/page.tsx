import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProblem, problemNames, taskToml } from "@/lib/repo";
import { controlsSummary } from "@/lib/summary";
import DeriveForm from "./derive-form";

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Derive from ${(await params).name}` };
}

export default async function DerivePage({ params }: Props) {
  const { name } = await params;
  const p = getProblem(name);
  if (!p) notFound();
  const ctl = controlsSummary(p);
  return (
    <>
      <div className="text-sm text-muted-foreground">
        <Link href={`/problems/${p.name}`} className="font-mono hover:text-foreground hover:underline">{p.name}</Link>
        <span aria-hidden="true"> / </span>derive
      </div>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">Derive a New Version</h1>
      <p className="mt-1 max-w-[90ch] text-pretty text-muted-foreground">
        A correction or variant is a separate problem that names its parent and lists its changes.{" "}
        <span className="font-mono text-foreground">{p.name}</span> stays byte-for-byte unchanged, and the new problem&apos;s grader counts as
        unvalidated until its controls are run.
      </p>
      <DeriveForm
        parent={p.name}
        parentMeta={p.metadata}
        parentToml={taskToml(p.name)}
        existing={problemNames()}
        requirementIds={p.requirements?.map((r) => r.id) ?? []}
        controls={ctl.total}
      />
    </>
  );
}
