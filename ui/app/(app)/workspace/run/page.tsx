import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GitCompareArrows } from "lucide-react";
import { Tag } from "@/components/labels";
import { buttonVariants } from "@/components/ui/button";
import { presentation } from "@/lib/presentation";
import { gateCounts } from "@/lib/results";
import { failureLines, objectiveLines } from "@/components/workspace-evidence";
import { fmt } from "@/lib/summary";
import { fileHref, fmtDate } from "@/lib/summary";
import { errorWords, qualificationWords } from "@/lib/words";
import { collectionRuns, entryResult, loadCollection, queryValue, runProvenance, runReport, workspaceHref, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "Version" };

const OUTCOME: Record<string, string> = { "no-output": "No output delivered", "not-evaluated": "Not evaluated", pending: "Pending", evaluated: "Evaluated" };

export default async function RunPage({ searchParams }: { searchParams: WorkspaceParams }) {
  const query = await searchParams;
  const id = queryValue(query.collection);
  const collection = loadCollection(id);
  if (!collection) notFound();
  const runs = collectionRuns(collection);
  const run = runs.find((r) => r.id === queryValue(query.run));
  if (!run) notFound();
  const report = runReport(run);
  const provenance = runProvenance(run);
  const tags = Object.entries(report?.by_tag ?? {});
  const outcomes = [...new Set(tags.flatMap(([, counts]) => Object.keys(counts)))];
  const rows = run.data.entries.map((row) => {
    const entry = collection.entries.find((e) => e.entryId === row.id);
    const saved = entryResult(run, row);
    return { row, entry, saved, counts: saved ? gateCounts(saved.result) : null };
  });
  const allPass = rows.filter((r) => r.counts && !r.counts.fail && !r.counts.unmeasured).length;
  const failing = rows.filter((r) => r.counts?.fail).length;
  const missing = rows.length - allPass - failing;
  const conditions = Object.entries(run.data.conditions ?? {});
  const previous = runs[runs.indexOf(run) + 1]; // runs are newest first
  const attempts = runs.filter((x) => x.data.system.name === run.data.system.name && x.data.system.version === run.data.system.version).reverse();
  const href = (ref: string) => workspaceHref({ collection: id, run: run.id, file: ref }, "/result");
  const failures = rows.flatMap(({ row, entry, saved }) => {
    if (!saved) return [];
    const title = presentation(entry ? path.basename(entry.dir) : row.problem, {}).title;
    const f = failureLines(saved.result);
    return [...f.failed, ...f.unmeasured].map((v) => ({ entry: row.id, title, requirement: v.requirement, verdict: v.verdict, href: href(saved.ref), ...f.line(v.requirement) }));
  });
  const objectives = rows.flatMap(({ row, entry, saved }) => saved ? objectiveLines(saved.result).map((o) => ({ ...o, entry: row.id,
    title: presentation(entry ? path.basename(entry.dir) : row.problem, {}).title })) : []);
  const tagRows = [...new Set(rows.flatMap((r) => (r.row as { tags?: string[] }).tags ?? []))].map((tag) => {
    const members = rows.filter((r) => ((r.row as { tags?: string[] }).tags ?? []).includes(tag));
    const pass = members.filter((r) => r.counts && !r.counts.fail && !r.counts.unmeasured).length;
    const fail = members.filter((r) => r.counts?.fail).length;
    return { tag, total: members.length, pass, fail, other: members.length - pass - fail };
  });
  const other = previous ?? runs.find((r) => r.id !== run.id);
  return <>
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <Link href="/workspace" className="hover:text-foreground hover:underline">Collections</Link><span className="px-1.5">/</span>
      <Link href={workspaceHref({ collection: id })} className="hover:text-foreground hover:underline">{collection.name}</Link>
    </nav>
    <header className="mt-2 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{run.data.system.name} <span className="font-mono text-xl">{run.data.system.version}</span></h1>
        <p className="mt-1 text-sm text-muted-foreground">Evaluated {fmtDate(run.data.date_utc)} over {rows.length} problem{rows.length === 1 ? "" : "s"}{run.data.attempt ? ` · attempt ${run.data.attempt}` : ""}</p>
        {provenance.imported ? <p className="mt-2 max-w-[80ch] rounded-md border px-3 py-2 text-sm">
          <span className="font-medium">Imported, not re-evaluated here.</span> Evaluated elsewhere ({provenance.imported.source}).{" "}
          {provenance.mismatched ? <span className="text-fail">{provenance.mismatched} result(s) differ from the local problem or evaluator, or failed validation.</span>
            : "Problem and evaluator identities match the local problems, and every result validates."}{" "}
          Re-evaluate it here with <code className="font-mono text-xs">./evals runs reevaluate</code>.</p> : null}
        {provenance.reevaluates ? <p className="mt-2 text-sm text-muted-foreground">Re-evaluated here from the retained work of run {provenance.reevaluates.run_id}.</p> : null}
        {conditions.length ? <div className="mt-2 flex flex-wrap gap-1.5">{conditions.map(([k, v]) => <Tag key={k}>{k}: {typeof v === "string" ? v : JSON.stringify(v)}</Tag>)}</div> : null}
      </div>
      {other ? <Link href={workspaceHref({ collection: id, baseline: other.id, candidate: run.id }, "/compare")}
        className={buttonVariants({ variant: "outline" })}><GitCompareArrows aria-hidden="true" /> Compare with {previous ? "the previous version" : "another version"}</Link> : null}
    </header>

    <dl className="mt-6 grid max-w-2xl grid-cols-3 divide-x rounded-md border text-sm">
      <div className="px-4 py-3"><dt className="text-xs text-muted-foreground">All must-pass checks pass</dt><dd className="mt-0.5 text-lg font-semibold text-pass">{allPass}</dd></div>
      <div className="px-4 py-3"><dt className="text-xs text-muted-foreground">With a failed check</dt><dd className={`mt-0.5 text-lg font-semibold ${failing ? "text-fail" : ""}`}>{failing}</dd></div>
      <div className="px-4 py-3"><dt className="text-xs text-muted-foreground">Unmeasured or no output</dt><dd className="mt-0.5 text-lg font-semibold">{missing}</dd></div>
    </dl>

    {attempts.length > 1 ? <p className="mt-3 text-sm text-muted-foreground">Attempt {run.data.attempt ?? run.data.run_id} of {attempts.length} recorded for this version:{" "}
      {attempts.map((x, i) => <span key={x.id}>{i ? ", " : ""}{x.id === run.id ? <span className="font-medium text-foreground">{x.data.attempt ?? x.data.run_id}</span>
        : <Link className="underline underline-offset-4" href={workspaceHref({ collection: id, run: x.id }, "/run")}>{x.data.attempt ?? x.data.run_id}</Link>}</span>)}.{" "}
      <Link className="underline underline-offset-4" href={workspaceHref({ collection: id }, "/versions")}>Compare versions</Link></p> : null}

    {!failing && !missing ? <div className="mt-4 rounded-md border border-dashed px-4 py-3 text-sm">
      <span className="font-medium">No must-pass check failed in this run.</span> This set does not separate this version from a perfect one on these problems.
      Compare it with another version or system, look at objectives below, or evaluate harder problems.</div> : null}

    {failures.length ? <section aria-labelledby="failures" className="mt-8">
      <h2 id="failures" className="text-base font-semibold">What failed</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Every must-pass check that did not pass, with what the evaluator measured. Open a problem for its full evidence and submitted work.</p>
      <ul className="mt-3 divide-y rounded-md border">
        {failures.map((f) => <li key={`${f.entry}-${f.requirement}`} className="grid gap-x-4 gap-y-1 px-4 py-3 text-sm sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <Link href={f.href} className="font-medium hover:underline">{f.title}</Link>
          <div className="min-w-0">
            <span className={f.verdict === "fail" ? "text-fail" : "text-unmeasured"}>{f.verdict === "fail" ? "fail" : "unmeasured"}</span>{" · "}
            <span className="font-medium">{f.label}</span>{f.value ? <span className="font-mono tabular-nums"> {f.value}</span> : null}
            {f.limit ? <span className="text-muted-foreground"> · limit <span className="font-mono">{f.limit}</span></span> : null}
            {f.instrument ? <span className="text-muted-foreground"> · {f.instrument}</span> : null}
          </div>
        </li>)}
      </ul>
    </section> : null}

    {objectives.length ? <section aria-labelledby="objectives" className="mt-8">
      <h2 id="objectives" className="text-base font-semibold">Objectives</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Measured quality beyond pass or fail. Values against the problem’s reference; judge them yourself.</p>
      <ul className="mt-3 divide-y rounded-md border">
        {objectives.map((o) => <li key={`${o.entry}-${o.label}`} className="grid gap-x-4 gap-y-1 px-4 py-3 text-sm sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <span className="font-medium">{o.title}</span>
          <div>{o.label} <span className="text-muted-foreground">({o.direction === "minimize" ? "lower is better" : "higher is better"})</span>:{" "}
            {o.readings.map((r, i) => <span key={i} className="font-mono tabular-nums">{i ? ", " : ""}{r.value === undefined ? "unmeasured" : fmt(r.value)}{o.unit ? ` ${o.unit}` : ""}<span className="font-sans text-muted-foreground"> {r.instrument}</span></span>)}
            {o.reference ? <span className="text-muted-foreground"> · {o.reference.label} {fmt(o.reference.value)}</span> : null}</div>
        </li>)}
      </ul>
    </section> : null}

    {tagRows.length ? <section aria-labelledby="tags" className="mt-8">
      <h2 id="tags" className="text-base font-semibold">By your tags</h2>
      <div className="mt-3 overflow-x-auto rounded-md border"><table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="px-4 py-2 font-medium">Tag</th><th className="px-4 py-2 font-medium">Problems</th><th className="px-4 py-2 font-medium">All must-pass pass</th><th className="px-4 py-2 font-medium">With a failed check</th><th className="px-4 py-2 font-medium">Unmeasured or no output</th></tr></thead>
        <tbody>{tagRows.map((t) => <tr key={t.tag} className="border-t"><td className="px-4 py-2">{t.tag}</td><td className="px-4 py-2 tabular-nums">{t.total}</td><td className="px-4 py-2 tabular-nums text-pass">{t.pass}</td><td className={`px-4 py-2 tabular-nums ${t.fail ? "text-fail" : ""}`}>{t.fail}</td><td className="px-4 py-2 tabular-nums">{t.other}</td></tr>)}</tbody>
      </table></div>
    </section> : null}

    <div className="mt-6 overflow-x-auto rounded-md border">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr className="border-b">
          <th className="px-4 py-2.5 font-medium">Problem</th><th className="px-4 py-2.5 font-medium">Outcome</th><th className="px-4 py-2.5 font-medium">Qualification</th></tr></thead>
        <tbody>
          {rows.map(({ row, entry, saved, counts }) => {
            const title = presentation(entry ? path.basename(entry.dir) : row.problem, {}).title;
            const kinds = new Map(saved?.result.requirements.map((r) => [r.id, r.kind]) ?? []);
            const failed = saved?.result.verdicts.filter((v) => v.verdict === "fail" && kinds.get(v.requirement) === "gate").map((v) => v.requirement.replace(/_/g, " ")) ?? [];
            const error = row.error as { kind?: string; message?: string } | undefined;
            return (
              <tr key={row.id} className="relative border-t align-top hover:bg-muted/40">
                <td className="px-4 py-3">
                  {saved ? <Link className="font-medium after:absolute after:inset-0" href={workspaceHref({ collection: id, run: run.id, file: saved.ref }, "/result")}>{title}</Link>
                    : <span className="font-medium">{title}</span>}
                  {entry?.inputs ? <div className="mt-0.5 text-xs text-muted-foreground">Your inputs{entry.inputs_source ? ` · ${entry.inputs_source}` : ""}</div> : null}
                </td>
                <td className="px-4 py-3">
                  {counts ? (counts.fail ? <span className="text-fail">{counts.fail} of {counts.total} must-pass fail</span>
                    : counts.unmeasured ? <span className="text-unmeasured">{counts.unmeasured} could not be measured</span>
                      : <span className="text-pass">All {counts.total} pass</span>)
                    : <span className="text-muted-foreground">{OUTCOME[row.outcome] ?? row.outcome}</span>}
                  {failed.length ? <div className="mt-0.5 text-xs text-muted-foreground">{failed.join(", ")}</div> : null}
                  {error?.message ? <div className="mt-0.5 max-w-md text-xs break-words text-muted-foreground">{errorWords(error.kind)}: {error.message}</div> : null}
                </td>
                <td className="px-4 py-3 text-xs" title={row.qualification}>{row.qualification ? qualificationWords(row.qualification) : <span className="text-muted-foreground">Not recorded</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>


    <p className="mt-6 text-xs text-muted-foreground">Run {run.data.run_id} · <Link className="underline underline-offset-4" href={fileHref(run.ref)}>run record (JSON)</Link></p>
  </>;
}
