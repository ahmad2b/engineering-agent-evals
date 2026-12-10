import type { Metadata } from "next";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import { ArrowLeft, ArrowRight, GitBranchPlus, GitCompareArrows } from "lucide-react";
import { ActionForm, AutoSubmitSelect } from "@/components/action-form";
import { actionsEnabled } from "@/lib/trust";
import { qualificationWords } from "@/lib/words";
import { Callout, Code, FileList, SectionTitle, Verdict } from "@/components/evidence";
import { KindTag, OriginTag, Tag } from "@/components/labels";
import { QuantityGauge, formatValue } from "@/components/quantity";
import { RequirementStrip } from "@/components/requirement-strip";
import { ResultComparisonView, ResultLabel } from "@/components/result-comparison";
import { Schematic } from "@/components/schematic";
import StlViewer from "@/components/stl-viewer";
import { buttonVariants } from "@/components/ui/button";
import { QualificationRecord, ResultEvidence, headline } from "@/components/workspace-evidence";
import { problemView, quantitiesFor, type Param, type ProblemView } from "@/lib/engineering";
import { findProblem, qualificationText } from "@/lib/project";
import { KIND_HELP, presentation } from "@/lib/presentation";
import { allProblems, getProblem, instruction, isContract, type Problem, type Requirement } from "@/lib/repo";
import { ORIGIN_LABEL, compareResults, gateCounts, problemResults, qualificationOf, type Origin, type ResultItem } from "@/lib/results";
import { ROOT, readJson } from "@/lib/sources";
import { contractLimitText, controlsSummary, duration, fileHref, fmtDate, rawHref } from "@/lib/summary";
import { controlRecord, queryValue, type WorkspaceParams } from "@/lib/workspace";
import { ProblemDetail } from "@/components/problem-detail";
import { collectionBack } from "@/lib/collection-link";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ name: string }>; searchParams: WorkspaceParams };

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "definition", label: "Definition" },
  { id: "evaluation", label: "Requirements" },
  { id: "results", label: "Results" },
  { id: "trust", label: "Evaluator trust" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await params;
  return { title: presentation(name, {}).title };
}

export default async function ProblemPage({ params, searchParams }: Props) {
  const { name } = await params;
  const query = await searchParams;
  const p = getProblem(name);
  if (!p) notFound();
  const tab = (TABS.find((t) => t.id === queryValue(query.tab))?.id ?? "overview") as Tab;
  const view = problemView(p);
  const pres = presentation(p.name, { description: p.description, keywords: p.keywords });
  const catalogued = findProblem(p.name);
  const results = problemResults(p.name);
  const record = controlRecord(path.join(ROOT, "problems", p.name));
  const href = (t: Tab, extra: Record<string, string> = {}) => `/problems/${p.name}?${new URLSearchParams({ tab: t, ...extra })}`;

  // The shared problem view is the default for every problem in the library; the tabs below stay for the full
  // definition, research results and trust record, and for research versions kept outside the library.
  if (catalogued && !queryValue(query.tab)) {
    const from = collectionBack(query, catalogued.dir);
    return <ProblemDetail p={catalogued} title={pres.title} back={from?.back ?? { href: "/problems", label: "Problems" }} note={from?.note}
      figure={view?.schematic ? <ProblemFigure view={view} /> : undefined}
      tryIt={<TryIt p={p} bare />} runs={results}
      more={<>
        <span>More on this problem:</span>
        <Link href={href("definition")} className="underline-offset-4 hover:text-foreground hover:underline">Full definition and inputs</Link>
        <Link href={href("results")} className="underline-offset-4 hover:text-foreground hover:underline">All results, including research runs</Link>
        <Link href={href("trust")} className="underline-offset-4 hover:text-foreground hover:underline">Qualification record and lineage</Link>
      </>} />;
  }

  return (
    <>
      <Link href={catalogued ? "/problems" : "/research/versions"} className="group -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
        {catalogued ? "Problems" : "Problem versions"}
      </Link>
      <header className="mt-2 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-[85ch]">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{pres.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Tag>{pres.discipline}</Tag><KindTag kind={pres.kind} />
            {!catalogued ? <Tag title="Kept for the research record; not in the adopter library">Research version</Tag> : null}
            {p.parent && !catalogued ? <Tag className="border-lineage/40 text-lineage" title={`Derived from ${p.parent}`}>{p.version} of {p.parent}</Tag> : null}
            <span className="font-mono text-xs text-muted-foreground" title="Problem identifier">{p.name}</span>
          </div>
          <p className="mt-3 text-[15px] text-pretty text-muted-foreground">{pres.objective}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {catalogued ? <Link href={`/evaluate/new?problem=${encodeURIComponent(p.name)}`} className={buttonVariants({ variant: "default" })}>Evaluate work</Link> : null}
          {results.length > 1 ? <Link href={href("results", { a: results[0].id, b: results[1].id })} className={buttonVariants({ variant: "outline" })}><GitCompareArrows aria-hidden="true" /> Compare results</Link> : null}
        </div>
      </header>

      <nav aria-label="Problem sections" className="sticky top-12 z-30 -mx-4 mt-6 border-b bg-background/95 px-4 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <ul className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
          {TABS.map((t) => (
            <li key={t.id}>
              <Link href={href(t.id)} aria-current={tab === t.id ? "page" : undefined}
                className={cn("-mb-px flex h-10 items-center gap-1.5 border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
                  tab === t.id ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
                {t.label}{t.id === "results" ? <span className="font-mono text-xs text-muted-foreground">{results.length}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6">
        {tab === "overview" ? <Overview p={p} view={view} results={results} record={record} href={href} /> : null}
        {tab === "definition" ? <Definition p={p} view={view} /> : null}
        {tab === "evaluation" ? <Evaluation p={p} results={results} /> : null}
        {tab === "results" ? <Results p={p} view={view} results={results} a={queryValue(query.a)} b={queryValue(query.b)} queryHasOrder={queryValue(query.order) === "as-given"} /> : null}
        {tab === "trust" ? <Trust p={p} record={record} /> : null}
      </div>
    </>
  );
}

// ---------- Overview: the task, what is checked, trust and results at a glance ----------

function lead(md: string) {
  const paragraphs = md.split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith("#"));
  return marked.parse(paragraphs.slice(0, 2).join("\n\n"), { async: false });
}

function Overview({ p, view, results, record, href }: {
  p: Problem; view: ProblemView | null; results: ResultItem[]; record: ReturnType<typeof controlRecord>; href: (t: Tab, extra?: Record<string, string>) => string;
}) {
  const reqs = p.requirements ?? [];
  const gates = reqs.filter((r) => r.kind === "gate");
  const q = qualificationText(record);
  const latest = results[0];
  const byOrigin = (o: Origin) => results.filter((r) => r.origin === o).length;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <section aria-labelledby="task">
          <h2 id="task" className="text-base font-semibold">The task</h2>
          <div className="prose-eval mt-2" dangerouslySetInnerHTML={{ __html: lead(instruction(p.name)) }} />
          <Link href={href("definition")} className="mt-2 inline-flex items-center gap-1 text-sm font-medium hover:underline">Full definition and inputs <ArrowRight className="size-3.5" aria-hidden="true" /></Link>
        </section>
        {view?.schematic ? <ProblemFigure view={view} /> : null}
        <Deliverables p={p} />
      </div>
      <aside className="min-w-0 space-y-4">
        <TryIt p={p} />
        <section aria-labelledby="checked" className="rounded-md border p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="checked" className="text-sm font-semibold">What is checked</h2>
            <Link href={href("evaluation")} className="text-xs text-muted-foreground hover:text-foreground hover:underline">All {reqs.length} requirements</Link>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{gates.length} must pass; {reqs.length - gates.length} more are reported{p.notMeasured.length ? `; ${p.notMeasured.length} aspects are explicitly not measured` : ""}.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {gates.slice(0, 5).map((r) => <li key={r.id} className="flex gap-2"><span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" /><span className="text-pretty">{r.statement}</span></li>)}
          </ul>
          {gates.length > 5 ? <p className="mt-2 text-xs text-muted-foreground">and {gates.length - 5} more that must pass</p> : null}
        </section>
        <section aria-labelledby="trust-sum" className="rounded-md border p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="trust-sum" className="text-sm font-semibold">Evaluator trust</h2>
            <Link href={href("trust")} className="text-xs text-muted-foreground hover:text-foreground hover:underline">Controls and record</Link>
          </div>
          <p className="mt-1 text-sm font-medium">{q.short}</p>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">{q.long}</p>
        </section>
        <section aria-labelledby="res-sum" className="rounded-md border p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="res-sum" className="text-sm font-semibold">Results</h2>
            {results.length ? <Link href={href("results")} className="text-xs text-muted-foreground hover:text-foreground hover:underline">All {results.length}</Link> : null}
          </div>
          {results.length ? <>
            <p className="mt-1 text-sm text-muted-foreground">{(["own", "example", "historical"] as Origin[]).filter(byOrigin).map((o) => `${ORIGIN_LABEL[o]}: ${byOrigin(o)}`).join(" · ")}</p>
            <Link href={href("results", { a: latest.id })} className="mt-3 block rounded-md border p-3 hover:bg-muted/40">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><OriginTag origin={latest.origin} /><span>{latest.system}{latest.version ? ` ${latest.version}` : ""}</span><span>· {fmtDate(latest.date)}</span></div>
              <p className="mt-2 text-sm">{isContract(latest.record) ? headline(latest.record) : <OutcomeText g={latest.record} />}</p>
              <div className="mt-2"><RequirementStrip g={latest.record} /></div>
            </Link>
          </> : <p className="mt-1 text-sm text-muted-foreground">No results yet. Evaluate a prepared example or your own work to see each requirement checked.</p>}
        </section>
      </aside>
    </div>
  );
}

/** The problem drawn from its own inputs, for the families that have a drawing. */
function ProblemFigure({ view }: { view: ProblemView }) {
  if (!view.schematic) return null;
  return (
          <figure className="rounded-md border p-4">
            <Schematic s={view.schematic} />
            {view.params.some((x) => x.group === "Limits") ? (
              <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                {view.params.filter((x) => x.group === "Limits").map((x) => (
                  <div key={x.label} className="rounded-md border px-3 py-2"><dt className="text-xs text-muted-foreground">{x.label}</dt>
                    <dd className="mt-0.5 font-mono text-base tabular-nums">{formatValue(x.value)}{x.unit ? <span className="text-sm text-muted-foreground"> {x.unit}</span> : null}</dd></div>
                ))}
              </dl>
            ) : null}
            <figcaption className="mt-2 text-xs text-muted-foreground">Values from {[...new Set(view.params.map((x) => x.source.split("/").slice(2).join("/")))].join(", ")}. Only stated dimensions are drawn.</figcaption>
          </figure>
  );
}

/** One click to first value: evaluate the problem's own valid design, or one built to fail a must-pass check. */
function TryIt({ p, bare }: { p: Problem; bare?: boolean }) {
  if (!actionsEnabled() || !findProblem(p.name)) return null;
  const gates = new Set((p.requirements ?? []).filter((r) => r.kind === "gate").map((r) => r.id));
  const valid = p.controls.find((c) => c.others === "pass" && Object.values(c.expect).every((v) => v === "pass"));
  const flawed = p.controls
    .map((c) => ({ c, fails: Object.entries(c.expect).filter(([k, v]) => v === "fail" && gates.has(k)).map(([k]) => k) }))
    .filter((x) => x.fails.length === 1)[0];
  if (!valid && !flawed) return null;
  const statement = (id: string) => p.requirements?.find((r) => r.id === id)?.statement ?? id;
  return (
    <section aria-labelledby="try" className={bare ? "" : "rounded-md border p-4"}>
      <h2 id="try" className="text-sm font-semibold">Try it</h2>
      <p className="mt-1 text-sm text-muted-foreground">Run the evaluator on a prepared design and see every requirement checked. Results are labelled Example.</p>
      <div className="mt-3 grid gap-2">
        {valid ? <ActionForm action="/api/evaluations" submit="Evaluate a valid design" compact>
          <input type="hidden" name="problem" value={p.name} /><input type="hidden" name="source" value="example" /><input type="hidden" name="case" value={valid.case} />
        </ActionForm> : null}
        {flawed ? <ActionForm action="/api/evaluations" submit="Evaluate a flawed design" compact note={`Built to fail: ${statement(flawed.fails[0])}`}>
          <input type="hidden" name="problem" value={p.name} /><input type="hidden" name="source" value="example" /><input type="hidden" name="case" value={flawed.c.case} />
        </ActionForm> : null}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Needs Docker. The first evaluation of a problem prepares its evaluator, which can take a few minutes.</p>
    </section>
  );
}

/** The file layout of a valid submission, read from the control case built to pass everything; else the declared paths. */
function Deliverables({ p }: { p: Problem }) {
  const valid = p.controls.find((c) => c.others === "pass" && Object.values(c.expect).every((v) => v === "pass"));
  const files = valid?.files.map((f) => f.name).filter((n) => n !== "inputs.json" && !n.startsWith("_evidence")) ?? [];
  return (
    <section aria-labelledby="deliver">
      <h2 id="deliver" className="text-base font-semibold">What the system must deliver</h2>
      {files.length ? <>
        <ul className="mt-2 flex flex-wrap gap-2">{files.map((d) => <li key={d}><code className="rounded-sm border px-1.5 py-0.5 font-mono text-xs">{d}</code></li>)}</ul>
        <p className="mt-2 text-xs text-muted-foreground">The file layout of a valid example submission (control case {valid!.case}). Formats are stated in the definition.</p>
      </> : p.deliverables.length ? <ul className="mt-2 flex flex-wrap gap-2">{p.deliverables.map((d) => <li key={d}><code className="rounded-sm border px-1.5 py-0.5 font-mono text-xs">{d}</code></li>)}</ul>
        : <p className="mt-2 text-sm text-muted-foreground">Named in the task text.</p>}
    </section>
  );
}

function OutcomeText({ g }: { g: ResultItem["record"] }) {
  const c = gateCounts(g);
  return <>{c.fail ? "At least one requirement that must pass failed." : c.unmeasured ? "No gate failed, but at least one could not be measured." : "Every gate this evaluator checks passed."} <span className="text-muted-foreground">(recorded before the evaluation contract)</span></>;
}

// ---------- Definition: the stable engineering problem ----------

type Instance = { inputs?: Record<string, { unit?: string; description?: string }>; fixed?: Record<string, unknown> };

function Definition({ p, view }: { p: Problem; view: ProblemView | null }) {
  const instance = readJson<Instance>(path.join(ROOT, "problems", p.name, "tests", "instance.json"));
  const record = controlRecord(path.join(ROOT, "problems", p.name));
  const base = record?.instances?.find((i) => !i.supplied)?.inputs;
  const stl = p.files.environment.find((f) => f.name.toLowerCase().endsWith(".stl"));
  const html = marked.parse(instruction(p.name), { async: false });
  const provided = p.files.environment.filter((f) => f.name !== "Dockerfile");
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <section aria-labelledby="statement" className="min-w-0">
        <h2 id="statement" className="text-base font-semibold">Problem statement</h2>
        <p className="mt-1 text-xs text-muted-foreground">Exactly as given to the system. It states the inputs, the variables the system chooses, the limits and the deliverable formats.</p>
        <div className="prose-eval mt-3 rounded-md border px-5 py-4" dangerouslySetInnerHTML={{ __html: html }} />
      </section>
      <aside className="min-w-0 space-y-6">
        {view?.schematic ? <figure className="rounded-md border p-4"><Schematic s={view.schematic} /><figcaption className="mt-2 text-xs text-muted-foreground">Drawn from the problem’s own parameters.</figcaption></figure>
          : stl ? <StlViewer url={rawHref(stl.rel)} label={stl.name} /> : null}
        {instance?.inputs ? (
          <section aria-labelledby="inputs">
            <h2 id="inputs" className="text-sm font-semibold">Inputs you can supply</h2>
            <p className="mt-1 text-xs text-muted-foreground">{KIND_HELP.parameterised} The problem’s own instance is shown.</p>
            <dl className="mt-2 divide-y rounded-md border text-sm">
              {Object.entries(instance.inputs).map(([k, spec]) => (
                <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-3 py-2">
                  <dt className="min-w-0"><div className="font-mono text-xs">{k}</div><div className="text-xs text-muted-foreground">{spec.description}</div></dt>
                  <dd className="font-mono tabular-nums">{base?.[k] !== undefined ? formatValue(Number(base[k])) : "—"}{spec.unit && spec.unit !== "1" ? <span className="text-muted-foreground"> {spec.unit}</span> : null}</dd>
                </div>
              ))}
            </dl>
            {instance.fixed ? <>
              <h3 className="mt-4 text-sm font-semibold">Fixed by the problem type</h3>
              <dl className="mt-2 divide-y rounded-md border text-sm">
                {Object.entries(instance.fixed).map(([k, v]) => <div key={k} className="flex justify-between gap-3 px-3 py-2"><dt className="font-mono text-xs">{k}</dt><dd className="font-mono text-xs">{Array.isArray(v) ? v.join(" – ") : String(v)}</dd></div>)}
              </dl>
            </> : null}
          </section>
        ) : view?.params.length ? (
          <section aria-labelledby="params"><h2 id="params" className="mb-2 text-sm font-semibold">Given parameters</h2><Parameters params={view.params} /></section>
        ) : null}
        <section aria-labelledby="env">
          <h2 id="env" className="text-sm font-semibold">Provided to the system</h2>
          {provided.length ? <div className="mt-2"><FileList files={provided} /></div> : <p className="mt-1 text-sm text-muted-foreground">No input files: everything is in the statement.</p>}
          <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Deliverables</dt><dd className="font-mono text-xs">{p.deliverables.join(", ") || "named in the statement"}</dd>
            <dt className="text-muted-foreground">Time limit</dt><dd>{p.agentTimeoutSec ? duration(p.agentTimeoutSec) : "—"}</dd>
            <dt className="text-muted-foreground">Network</dt><dd>{p.network?.mode ?? "—"}</dd>
          </dl>
        </section>
      </aside>
    </div>
  );
}

// ---------- Evaluation: what is independently measured ----------

const KIND_TITLE: Record<string, [string, string]> = {
  gate: ["Must pass", "The work is not acceptable unless each of these passes."],
  reporting: ["Reported values", "Whether what the work states agrees with what the evaluator measured."],
  process: ["Process", "How the work was produced, where the problem requires it."],
  objective: ["Objectives", "Measured and reported, but not pass or fail."],
};

function Evaluation({ p, results }: { p: Problem; results: ResultItem[] }) {
  const reqs = p.requirements ?? [];
  const kinds = [...new Set(reqs.map((r) => r.kind))].sort((a, b) => Object.keys(KIND_TITLE).indexOf(a) - Object.keys(KIND_TITLE).indexOf(b));
  const sample = results.find((r) => isContract(r.record))?.record;
  const instruments = sample ? [...new Map(sample.measurements.filter((m) => m.instrument).map((m) => [`${m.instrument}|${m.quantity ?? m.id}`, m])).values()] : [];
  if (!reqs.length) return <Callout>This problem has no readable requirement definitions. Its grader files are listed under Evaluator trust.</Callout>;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-8">
        {kinds.map((k) => (
          <section key={k} aria-labelledby={`k-${k}`}>
            <h2 id={`k-${k}`} className="text-base font-semibold">{KIND_TITLE[k]?.[0] ?? k} <span className="font-mono text-xs font-normal text-muted-foreground">{reqs.filter((r) => r.kind === k).length}</span></h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{KIND_TITLE[k]?.[1]}</p>
            <RequirementTable p={p} reqs={reqs.filter((r) => r.kind === k)} />
          </section>
        ))}
      </div>
      <aside className="min-w-0 space-y-6">
        {p.notMeasured.length ? (
          <section aria-labelledby="nm" className="rounded-md border p-4">
            <h2 id="nm" className="flex items-center gap-2 text-sm font-semibold"><Verdict v="unmeasured" /> Not measured</h2>
            <p className="mt-1 text-xs text-muted-foreground">Outside this evaluation. A result says nothing about these.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{p.notMeasured.map((s) => <li key={s}>{s}</li>)}</ul>
          </section>
        ) : null}
        <section aria-labelledby="inst" className="rounded-md border p-4">
          <h2 id="inst" className="text-sm font-semibold">Instruments</h2>
          {instruments.length ? <>
            <p className="mt-1 text-xs text-muted-foreground">As recorded in a result for this problem. Readings from different instruments are kept separate.</p>
            <ul className="mt-2 space-y-1.5 text-sm">{instruments.map((m) => <li key={`${m.instrument}${m.id}`}><span>{m.instrument}</span> <span className="text-muted-foreground">· {m.quantity ?? m.id}{m.unit ? ` (${m.unit})` : ""}</span></li>)}</ul>
          </> : <p className="mt-1 text-sm text-muted-foreground">Listed in a result once this problem has been evaluated.</p>}
        </section>
        <p className="text-xs text-muted-foreground">Definitions: <Link className="underline underline-offset-4" href={fileHref(`problems/${p.name}/tests/requirements.json`)}>tests/requirements.json</Link></p>
      </aside>
    </div>
  );
}

function RequirementTable({ p, reqs }: { p: Problem; reqs: Requirement[] }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-3 py-2 font-medium">Requirement</th><th className="px-3 py-2 font-medium">Limit</th><th className="px-3 py-2 font-medium whitespace-nowrap">Failing controls</th></tr></thead>
        <tbody>
          {reqs.map((r) => {
            const targeted = p.controls.filter((c) => r.id in c.expect && c.expect[r.id] === "fail");
            return (
              <tr key={r.id} id={`req-${r.id}`} className="border-t align-top">
                <td className="px-3 py-2.5"><div className="text-pretty">{r.statement}</div>
                  <div className="mt-0.5 font-mono text-xs text-muted-foreground">{r.id}{r.origin && r.origin !== "original" ? <span className="text-lineage"> · {r.origin}</span> : null}</div>
                  {r.depends_on?.length ? <div className="mt-0.5 text-xs text-muted-foreground">Unmeasured unless {r.depends_on.join(", ")} pass{r.depends_on.length === 1 ? "es" : ""}</div> : null}</td>
                <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{contractLimitText(r.limit) ?? <span className="font-sans text-muted-foreground">judged by statement</span>}</td>
                <td className="px-3 py-2.5 text-xs">{targeted.length ? <span>{targeted.length} control{targeted.length === 1 ? "" : "s"}</span> : r.kind === "objective" ? <span className="text-muted-foreground">not applicable</span> : <span className="text-unmeasured">no failing control</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Results: one result, or two side by side ----------

async function Results({ p, view, results, a, b, queryHasOrder }: { p: Problem; view: ProblemView | null; results: ResultItem[]; a: string; b: string; queryHasOrder: boolean }) {
  if (!results.length) return (
    <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm">
      <p className="font-medium">No results for this problem yet</p>
      <p className="mt-1 text-muted-foreground">Evaluate a prepared example or your own work; the result appears here.</p>
      {findProblem(p.name) ? <Link href={`/evaluate/new?problem=${encodeURIComponent(p.name)}`} className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Evaluate work</Link> : null}
    </div>
  );
  let first = results.find((r) => r.id === a) ?? results[0];
  let second = b ? results.find((r) => r.id === b && r.id !== first.id) : undefined;
  // A is the baseline: unless the user swapped them, the earlier result comes first.
  if (second && !queryHasOrder && (first.date ?? "") > (second.date ?? "")) [first, second] = [second, first];
  const comparison = second ? await compareResults(first.id, second.id) : null;
  const option = (r: ResultItem) => `${ORIGIN_LABEL[r.origin]} · ${r.system}${r.version ? ` ${r.version}` : ""} · ${fmtDate(r.date)}`;
  const groups = (["own", "example", "historical"] as Origin[]).filter((o) => results.some((r) => r.origin === o));
  const select = (name: string, value: string, none?: string) => (
    <AutoSubmitSelect name={name} defaultValue={value} className="h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm">
      {none ? <option value="">{none}</option> : null}
      {groups.map((o) => <optgroup key={o} label={ORIGIN_LABEL[o]}>{results.filter((r) => r.origin === o).map((r) => <option key={r.id} value={r.id}>{option(r)}</option>)}</optgroup>)}
    </AutoSubmitSelect>
  );
  return (
    <div className="grid gap-6">
      <form method="get" className="grid gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <input type="hidden" name="tab" value="results" />
        <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">Result A{select("a", first.id)}</label>
        <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">Compare with B (optional){select("b", second?.id ?? "", "No comparison")}</label>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>Show</button>
      </form>
      {second ? <>
        <ResultComparisonView a={first} b={second} comparison={comparison} />
        <Link className="-mt-2 text-xs underline underline-offset-4" href={`/problems/${p.name}?${new URLSearchParams({ tab: "results", a: second.id, b: first.id, order: "as-given" })}`}>Swap A and B</Link>
      </> : <SingleResult item={first} view={view} />}
      <section aria-labelledby="all">
        <h2 id="all" className="text-base font-semibold">All results <span className="font-mono text-xs font-normal text-muted-foreground">{results.length}</span></h2>
        <div className="mt-2 overflow-x-auto rounded-md border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-3 py-2 font-medium">Produced by</th><th className="px-3 py-2 font-medium">Recorded</th><th className="px-3 py-2 font-medium">Must-pass checks</th><th className="px-3 py-2 font-medium">Qualification</th><th className="px-3 py-2" /></tr></thead>
            <tbody>
              {results.map((r) => {
                const c = gateCounts(r.record);
                const selected = r.id === first.id || r.id === second?.id;
                return (
                  <tr key={r.id} className={cn("border-t align-top", selected && "bg-muted/40")}>
                    <td className="px-3 py-2.5"><div className="flex flex-wrap items-center gap-2"><OriginTag origin={r.origin} /><span>{r.system}</span>{r.version ? <span className="font-mono text-xs text-muted-foreground">{r.version}</span> : null}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{r.source}{r.note ? ` · ${r.note}` : ""}</div></td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{fmtDate(r.date)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{c.pass} pass{c.fail ? <span className="text-fail"> · {c.fail} fail</span> : null}{c.unmeasured ? <span className="text-unmeasured"> · {c.unmeasured} unmeasured</span> : null}<span className="text-muted-foreground"> of {c.total}</span></td>
                    <td className="px-3 py-2.5 text-xs" title={qualificationOf(r.record)}>{qualificationOf(r.record) ? qualificationWords(qualificationOf(r.record)) : <span className="text-muted-foreground">Not recorded</span>}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <Link className="text-xs underline underline-offset-4" href={`/problems/${p.name}?${new URLSearchParams({ tab: "results", a: r.id })}`}>View</Link>
                      {r.id !== first.id ? <Link className="ml-3 text-xs underline underline-offset-4" href={`/problems/${p.name}?${new URLSearchParams({ tab: "results", a: first.id, b: r.id })}`}>Compare with A</Link> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SingleResult({ item, view }: { item: ResultItem; view: ProblemView | null }) {
  const g = item.record;
  const legacy = !isContract(g);
  const qs = legacy ? quantitiesFor(view, g) : [];
  return (
    <section aria-label="Selected result" className="grid gap-4">
      <div className="rounded-md border p-4"><ResultLabel item={item} letter="A" /></div>
      {legacy ? <>
        <p className="text-sm"><OutcomeText g={g} /></p>
        <RequirementStrip g={g} />
        {qs.length ? <div className="space-y-5 rounded-md border p-4">{qs.map((q) => <QuantityGauge key={q.id} q={q} />)}</div> : null}
      </> : <ResultEvidence result={g} file={item.id} />}
    </section>
  );
}

// ---------- Evaluator trust: how the evaluator itself was tested ----------

function Trust({ p, record }: { p: Problem; record: ReturnType<typeof controlRecord> }) {
  const q = qualificationText(record);
  const derived = allProblems().filter((x) => x.parent === p.name);
  return (
    <div className="grid gap-8">
      <section aria-labelledby="qual" className="max-w-[90ch]">
        <h2 id="qual" className="text-base font-semibold">{q.short}</h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{q.long} Qualification is evidence over the tested cases, not proof: a result for another instance states whether it falls within or outside the tested range.</p>
      </section>
      {record?.instances?.length ? <QualificationRecord record={record} /> : null}
      <Controls p={p} />
      {p.metadata.known_limits ? <Callout tone="info"><span className="font-medium">Known limits.</span> {p.metadata.known_limits}</Callout> : null}
      {p.parent ? <Lineage p={p} /> : null}
      {derived.length ? <p className="text-sm text-muted-foreground">Later versions: {derived.map((d, i) => <span key={d.name}>{i ? ", " : ""}<Link href={`/problems/${d.name}`} className="text-foreground hover:underline">{presentation(d.name, {}).title}</Link></span>)}</p> : null}
      <section aria-labelledby="prov">
        <h2 id="prov" className="text-base font-semibold">Files and provenance</h2>
        <div className="mt-3 grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
          <div><h3 className="mb-2 text-sm font-medium">Inputs <span className="font-normal text-muted-foreground">environment/</span></h3><FileList files={p.files.environment} /></div>
          <div><h3 className="mb-2 text-sm font-medium">Evaluator <span className="font-normal text-muted-foreground">tests/</span></h3><FileList files={p.files.tests} /></div>
          <div><h3 className="mb-2 text-sm font-medium">Reference solution <span className="font-normal text-muted-foreground">never given to systems</span></h3><FileList files={p.files.solution} /></div>
        </div>
        <dl className="mt-5 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
          {Object.entries(p.metadata).filter(([k]) => !["changes", "known_limits"].includes(k)).map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-muted-foreground">{k.replace(/_/g, " ")}</dt>
              <dd className="min-w-0 break-words">{/^https?:\/\//.test(v) ? <a href={v} className="underline-offset-2 hover:underline">{v}</a> : v}</dd></div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="research" className="border-t pt-6">
        <h2 id="research" className="text-sm font-semibold text-muted-foreground">Research tools</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href={`/compare?family=${p.family}`} className={buttonVariants({ variant: "outline", size: "sm" })}><GitCompareArrows aria-hidden="true" /> Compare trials in this family</Link>
          <Link href={`/problems/${p.name}/derive`} className={buttonVariants({ variant: "outline", size: "sm" })}><GitBranchPlus aria-hidden="true" /> Derive a version</Link>
        </div>
      </section>
    </div>
  );
}

function Parameters({ params }: { params: Param[] }) {
  const groups = [...new Set(params.map((x) => x.group ?? "Parameters"))];
  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {groups.map((g) => (
        <div key={g}>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">{g}</h3>
          <dl className="divide-y">
            {params.filter((x) => (x.group ?? "Parameters") === g).map((x) => (
              <div key={x.label} className="flex items-baseline justify-between gap-3 py-1 text-sm" title={`From ${x.source}`}>
                <dt className="min-w-0 truncate">{x.label}</dt>
                <dd className="shrink-0 font-mono tabular-nums">
                  {formatValue(x.value)}
                  {x.unit ? <span className="text-muted-foreground"> {x.unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Read from{" "}
        {[...new Set(params.map((x) => x.source))].map((s, i) => (
          <span key={s}>
            {i ? ", " : ""}
            <Link href={fileHref(s)} className="font-mono hover:text-foreground hover:underline">{s.split("/").slice(2).join("/")}</Link>
          </span>
        ))}
      </p>
    </div>
  );
}

function Lineage({ p }: { p: Problem }) {
  return (
    <section aria-label="Changes from parent" className="mt-6 rounded-md border border-l-2 border-l-lineage px-4 py-3 text-sm">
      <div>
        <span className="text-muted-foreground">Changes from </span>
        <Link href={`/problems/${p.parent}`} className="font-mono font-medium hover:underline">{p.parent}</Link>
      </div>
      <ol className="mt-1.5 grid gap-x-6 gap-y-1 md:grid-cols-2">
        {p.changes.map((c, i) => (
          <li key={i} className="flex gap-2">
            <span className="font-mono text-xs leading-5 text-lineage">{i + 1}</span>
            <span className="text-pretty">{c}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Controls({ p }: { p: Problem }) {
  const ctl = controlsSummary(p);
  const reqIds = p.requirements?.map((r) => r.id) ?? [...new Set(p.controls.flatMap((c) => Object.keys(c.result?.verdicts ?? {})))];
  return (
    <>
      <SectionTitle
        id="controls"
        count={ctl.total}
        aside={p.controlsRun ? <>Run {fmtDate(p.controlsRun.date_utc)} · <span className="font-mono" title={p.controlsRun.verifier_image_id}>{p.controlsRun.verifier_image_id?.slice(7, 19)}</span></> : undefined}
      >
        Grader Controls
      </SectionTitle>
      <p className="mb-3 max-w-[90ch] text-sm text-muted-foreground">
        Known-good and deliberately broken deliverables run through this grader. A ringed cell is the verdict the case is built to trigger.
      </p>
      {!p.controlsRun && ctl.total ? (
        <div className="mb-3"><Callout>Controls have not been run, so this grader is unvalidated. Run <Code>python3 scripts/check_controls.py problems/{p.name}</Code>.</Callout></div>
      ) : null}
      {ctl.total ? (
        /* Its own scroll area, so the requirement names stay pinned on top and the case names on the left. */
        <div className="max-h-[70vh] overflow-auto rounded-md border" tabIndex={0} aria-label="Controls by requirement">
          <table className="border-separate border-spacing-0 text-sm [&_td]:border-t">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="sticky top-0 left-0 z-30 border-b bg-background px-3 py-2 text-left align-bottom font-medium">Case</th>
                {reqIds.map((id) => (
                  <th key={id} className="sticky top-0 z-20 border-b bg-background px-1 py-2 align-bottom font-mono font-normal">
                    <span className="block max-h-40 rotate-180 whitespace-nowrap [writing-mode:vertical-rl]">{id}</span>
                  </th>
                ))}
                <th className="sticky top-0 z-20 border-b bg-background px-3 py-2 text-left align-bottom font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {p.controls.map((c) => (
                <tr key={c.case} className="group">
                  <td className="sticky left-0 z-10 max-w-[300px] bg-background px-3 py-1.5 group-hover:bg-muted">
                    {c.files.length ? (
                      <Link href={fileHref(c.files[0].rel)} className="font-mono text-[13px] hover:underline">{c.case}</Link>
                    ) : (
                      <span className="font-mono text-[13px]" title="This case has no deliverable files">{c.case}</span>
                    )}
                    <div className="truncate text-xs text-muted-foreground" title={c.truth}>{c.truth}</div>
                  </td>
                  {reqIds.map((id) => {
                    const expected = id in c.expect;
                    const got = c.result?.verdicts[id];
                    const mismatch = c.result?.mismatches.some((m) => m.startsWith(id + ":"));
                    return (
                      <td key={id} className="px-1 py-1.5 text-center" title={`${id}: ${got ?? "not run"}${expected ? ` (built to be ${c.expect[id]})` : ""}`}>
                        {c.result ? (
                          <span className="inline-flex flex-col items-center gap-0.5">
                            <Verdict v={got} compact className={expected ? "ring-2 ring-foreground/70 ring-offset-1 ring-offset-background" : got === "pass" ? "opacity-50" : undefined} />
                            {c.result.conflicts.includes(id) ? <span className="text-[10px] font-medium text-fail">conflict</span> : null}
                            {mismatch ? <span className="text-[10px] font-medium text-fail">unexpected</span> : null}
                          </span>
                        ) : expected ? (
                          <span className="font-mono text-xs text-muted-foreground">{c.expect[id]}?</span>
                        ) : null}
                      </td>
                    );
                  })}
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    {c.result ? (
                      c.result.ok ? <span className="text-pass">as designed</span> : <span className="text-fail">{c.result.mismatches.length} mismatch{c.result.mismatches.length === 1 ? "" : "es"}</span>
                    ) : (
                      <span className="text-unmeasured">not run</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No controls. Without them there is no evidence this grader accepts valid work or rejects invalid work.</p>
      )}
    </>
  );
}

