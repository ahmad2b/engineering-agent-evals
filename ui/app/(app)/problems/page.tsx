import Link from "next/link";
import { ArrowRight, ChevronRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { PageHeader, Tag } from "@/components/labels";
import { buttonVariants } from "@/components/ui/button";
import { catalogue, qualificationSummary, qualificationText, type CatalogProblem } from "@/lib/project";
import { actionsEnabled } from "@/lib/trust";
import { presentation } from "@/lib/presentation";
import { allResults } from "@/lib/results";
import { PROJECT } from "@/lib/sources";
import { cn } from "@/lib/utils";
import { queryValue, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Problems" };

type Filter = "all" | "structural" | "mechanical" | "electrical" | "yours";
const FILTER_LABEL: Record<Filter, string> = { all: "All", structural: "Structural", mechanical: "Mechanical", electrical: "Electrical", yours: "Yours" };

function problemHref(p: CatalogProblem) {
  return p.origin === "library" ? `/problems/${p.name}` : `/author/${p.name}`;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function Row({ p, results }: { p: CatalogProblem; results: number }) {
  const view = presentation(p.name, { description: p.description, keywords: p.keywords, parameterised: !!p.inputs });
  const q = qualificationSummary(p.record);
  const qualified = !!q && q.qualified === q.instances;
  const qText = qualificationText(p.record);
  return (
    <li className="group relative grid gap-x-8 gap-y-2 px-5 py-4 hover:bg-muted/30 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={problemHref(p)} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {view.title}
          </Link>
          {p.origin === "project" ? <Tag className="border-foreground/30 text-foreground">Yours</Tag> : null}
          {p.inputs ? <Tag title="Takes your own values: loads, dimensions, limits">Parametric</Tag> : null}
        </div>
        <p className="mt-1 truncate text-sm text-muted-foreground" title={view.objective}>
          {p.origin === "library" ? <>{view.discipline}<span className="mx-2 text-muted-foreground/50">·</span></> : null}
          <span className="font-mono text-xs text-foreground/70">{p.name}</span>
          <span className="mx-2 text-muted-foreground/50">·</span>
          {view.objective}
        </p>
      </div>
      <div className="flex items-center gap-5 text-sm text-muted-foreground">
        <span className="whitespace-nowrap tabular-nums">{plural(p.requirements.length, "requirement")}</span>
        <span className={cn("w-20 whitespace-nowrap tabular-nums", results ? "" : "text-muted-foreground/60")}>{results ? plural(results, "result") : "No results"}</span>
        <span title={qText.long} className={cn("inline-flex w-28 items-center gap-1.5 whitespace-nowrap", qualified ? "" : "text-unmeasured")}>
          {qualified ? <ShieldCheck className="size-4" aria-hidden="true" /> : <ShieldAlert className="size-4" aria-hidden="true" />}
          {qualified ? "Qualified" : q ? `Qualified ${q.qualified}/${q.instances}` : "Unqualified"}
        </span>
        <ChevronRight className="hidden size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 lg:block" aria-hidden="true" />
      </div>
    </li>
  );
}

export default async function LibraryPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const problems = catalogue();
  const results = allResults();
  const count = (name: string) => results.filter((r) => r.problem === name).length;
  const disciplineOf = (p: CatalogProblem) =>
    presentation(p.name, { description: p.description, keywords: p.keywords, parameterised: !!p.inputs }).discipline.toLowerCase() as Filter;
  const matches = (p: CatalogProblem, f: Filter) => f === "all" || (f === "yours" ? p.origin === "project" : p.origin === "library" && disciplineOf(p) === f);

  // yours first, then the library
  const ordered = [...problems.filter((p) => p.origin === "project"), ...problems.filter((p) => p.origin === "library")];
  const filters = (Object.keys(FILTER_LABEL) as Filter[]).filter((f) => f === "all" || f === "yours" || ordered.some((p) => matches(p, f)));
  const asked = queryValue(query.show) as Filter;
  const active: Filter = filters.includes(asked) ? asked : "all";
  const shown = ordered.filter((p) => matches(p, active));
  const enabled = actionsEnabled();

  return (
    <>
      <PageHeader title="Problems" actions={enabled ? <Link href="/problems/new" className={buttonVariants({ variant: "outline" })}>New problem</Link> : null}>
        Engineering tasks for your agent. Each says what to deliver and is graded requirement by requirement.
      </PageHeader>

      <nav aria-label="Filter problems" className="mt-8 flex flex-wrap gap-2">
        {filters.map((f) => {
          const n = ordered.filter((p) => matches(p, f)).length;
          return (
            <Link key={f} href={f === "all" ? "/problems" : `/problems?show=${f}`} aria-current={active === f ? "page" : undefined}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                active === f ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              {FILTER_LABEL[f]} <span className="tabular-nums opacity-60">{n}</span>
            </Link>
          );
        })}
      </nav>

      {shown.length ? (
        <ul className="mt-4 divide-y overflow-hidden rounded-lg border">
          {shown.map((p) => <Row key={`${p.origin}/${p.name}`} p={p} results={count(p.name)} />)}
        </ul>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed px-6 py-12 text-center">
          <p className="text-base font-medium">No problems of your own yet</p>
          <p className="mx-auto mt-1 max-w-[58ch] text-sm text-muted-foreground">
            Turn a brief or a past job into a problem. It is graded, qualified and compared exactly like the library.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href={enabled ? "/problems/new" : "/guide/command-line#author"} className={buttonVariants({ variant: "default" })}>{enabled ? "New problem" : "How to add a problem"}</Link>
            <Link href="/connect" className={buttonVariants({ variant: "outline" })}>Let your agent write one</Link>
          </div>
          {PROJECT ? <p className="mt-4 text-xs text-muted-foreground">Problems in <code className="font-mono">{PROJECT}/problems/</code> appear here.</p> : null}
        </div>
      )}

      <p className="mt-6 text-sm text-muted-foreground">
        Earlier versions are kept under{" "}
        <Link href="/research/versions" className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline">Problem versions <ArrowRight className="size-3" aria-hidden="true" /></Link>
      </p>
    </>
  );
}
