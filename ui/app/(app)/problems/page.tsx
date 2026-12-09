import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { KindTag, PageHeader, Tag } from "@/components/labels";
import { buttonVariants } from "@/components/ui/button";
import { catalogue, qualificationText, type CatalogProblem } from "@/lib/project";
import { actionsEnabled } from "@/lib/trust";
import { presentation } from "@/lib/presentation";
import { allResults } from "@/lib/results";
import { PROJECT } from "@/lib/sources";

export const metadata = { title: "Problems" };

function problemHref(p: CatalogProblem) {
  return p.origin === "library" ? `/problems/${p.name}` : `/author/${p.name}`;
}

function Row({ p, results }: { p: CatalogProblem; results: number }) {
  const view = presentation(p.name, { description: p.description, keywords: p.keywords, parameterised: !!p.inputs });
  const gates = p.requirements.filter((r) => r.kind === "gate").length;
  const q = qualificationText(p.record);
  return (
    <li className="grid gap-x-8 gap-y-3 border-t px-4 py-4 first:border-t-0 lg:grid-cols-[minmax(0,1fr)_27rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={problemHref(p)} className="font-medium hover:underline">{view.title}</Link>
          <KindTag kind={view.kind} />
        </div>
        <p className="mt-1 max-w-[80ch] text-sm text-pretty text-muted-foreground">{view.objective}</p>
        {view.variant ? <p className="mt-1 text-sm text-pretty">{view.variant}</p> : null}
      </div>
      <dl className="grid grid-cols-[7.5rem_12rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm lg:items-start">
        <div><dt className="text-xs text-muted-foreground">Checks</dt><dd className="whitespace-nowrap">{p.requirements.length} <span className="text-muted-foreground">· {gates} must pass</span></dd></div>
        <div><dt className="text-xs text-muted-foreground">Evaluator</dt><dd className="whitespace-nowrap" title={q.long}>{q.short}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Results</dt><dd className="whitespace-nowrap">{results ? `${results} recorded` : <span className="text-muted-foreground">None yet</span>}</dd></div>
      </dl>
    </li>
  );
}

export default function LibraryPage() {
  const problems = catalogue();
  const results = allResults();
  const count = (name: string) => results.filter((r) => r.problem === name).length;
  const library = problems.filter((p) => p.origin === "library");
  const mine = problems.filter((p) => p.origin === "project");
  const families = new Map<string, CatalogProblem[]>();
  for (const p of library) {
    const v = presentation(p.name, { description: p.description, keywords: p.keywords, parameterised: !!p.inputs });
    const key = `${v.family}|${v.discipline}`;
    families.set(key, [...(families.get(key) ?? []), p]);
  }
  return (
    <>
      <PageHeader title="Problems" actions={<>{actionsEnabled() ? <Link href="/problems/new" className={buttonVariants({ variant: "outline" })}>New problem</Link> : null}<Link href="/evaluate" className={buttonVariants({ variant: "outline" })}>Evaluate work</Link></>}>
        Engineering tasks with an independent evaluator. Each states what must be produced, what is checked and how far its evaluator has been tested.
        Open one to read the task, its requirements, recorded results and how its evaluator was qualified.
      </PageHeader>

      {[...families.entries()].map(([key, members]) => {
        const [family, discipline] = key.split("|");
        return (
          <section key={key} className="mt-8" aria-labelledby={`f-${family}`}>
            <div className="mb-2 flex items-baseline gap-3">
              <h2 id={`f-${family}`} className="text-base font-semibold">{family}</h2>
              <Tag>{discipline}</Tag>
              <span className="text-sm text-muted-foreground">{members.length} problem{members.length === 1 ? "" : "s"}</span>
            </div>
            <ul className="rounded-md border">{members.map((p) => <Row key={p.name} p={p} results={count(p.name)} />)}</ul>
          </section>
        );
      })}

      <section className="mt-10" aria-labelledby="mine">
        <h2 id="mine" className="mb-2 text-base font-semibold">Your problems</h2>
        {mine.length ? <ul className="rounded-md border">{mine.map((p) => <Row key={p.name} p={p} results={count(p.name)} />)}</ul> : (
          <div className="rounded-md border border-dashed px-4 py-5 text-sm">
            <p>When these problems do not cover your engineering, add your own. It is evaluated, qualified and compared exactly like these.</p>
            <Link href={actionsEnabled() ? "/problems/new" : "/extend"} className="mt-2 inline-flex items-center gap-1 font-medium hover:underline">{actionsEnabled() ? "Create a problem" : "How to add a problem"} <ArrowRight className="size-3.5" aria-hidden="true" /></Link>
            {PROJECT ? <p className="mt-2 text-xs text-muted-foreground">Problems placed in <code className="font-mono">{PROJECT}/problems/</code> appear here.</p> : null}
          </div>
        )}
      </section>

      <p className="mt-10 text-sm text-muted-foreground">
        Earlier and derived versions of these problems, kept for the research record, are under <Link href="/research" className="underline underline-offset-4 hover:text-foreground">Problem versions</Link>.
      </p>
    </>
  );
}
