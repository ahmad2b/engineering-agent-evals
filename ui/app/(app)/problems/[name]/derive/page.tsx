import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProblem, problemNames, taskToml } from "@/lib/repo";
import { humanTitle, problemView, traceValue } from "@/lib/engineering";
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
  const view = problemView(p);
  const traced = (view?.params ?? []).map((x) => ({ ...x, mentions: traceValue(p, x.value) }));
  return (
    <>
      <div className="text-sm text-muted-foreground">
        <Link href={`/problems/${p.name}`} className="hover:text-foreground hover:underline">{humanTitle(p, view)}</Link>
        <span aria-hidden="true"> / </span>derive
      </div>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Derive a New Version</h1>
      <p className="mt-1 max-w-[95ch] text-pretty text-muted-foreground">
        A correction or variant is a new problem that names <span className="font-mono text-foreground">{p.name}</span> as its parent. The parent stays
        byte-for-byte unchanged. Recording the version is automated. Changing the engineering is not: values are stated in several files, and the
        reference solution and controls have to be redone.
      </p>
      <DeriveForm
        parent={p.name}
        parentMeta={p.metadata}
        parentToml={taskToml(p.name)}
        existing={problemNames()}
        controls={controlsSummary(p).total}
        params={traced}
      />
    </>
  );
}
