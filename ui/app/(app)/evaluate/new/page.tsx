import Link from "next/link";
import { notFound } from "next/navigation";
import { Kind, SectionTitle } from "@/components/evidence";
import { ActionForm, WorkPicker } from "@/components/action-form";
import { ReadOnlyNote } from "@/components/workspace-actions";
import { EvidenceTable, QualificationRecord, fieldClass, reviewLink } from "@/components/workspace-evidence";
import { activeJob, catalogue, docker, evaluatorStatus, findProblem, problemKey, type CatalogProblem } from "@/lib/project";
import { KindTag, Tag } from "@/components/labels";
import { fileHref, fmt, fmtDate } from "@/lib/summary";
import { presentation } from "@/lib/presentation";
import { actionsEnabled } from "@/lib/trust";
import { queryValue, type WorkspaceParams } from "@/lib/workspace";

export const metadata = { title: "New evaluation" };

/** Step one, when no problem is chosen yet: which problem should the work be checked against? */
function ProblemPicker() {
  const problems = catalogue();
  return <>
    <Link className="text-sm text-muted-foreground hover:text-foreground hover:underline" href="/evaluate">Evaluations</Link>
    <h1 className="mt-2 text-2xl font-semibold tracking-tight">New evaluation</h1>
    <p className="mt-2 max-w-[75ch] text-[15px] text-muted-foreground">Choose the problem the work answers. Next you can evaluate a prepared design, or upload work from your system, a person or another application.</p>
    <ul className="mt-8 grid gap-3 lg:grid-cols-2">
      {problems.map((x) => {
        const v = presentation(x.name, { description: x.description, keywords: x.keywords, parameterised: !!x.inputs });
        return (
          <li key={problemKey(x)}>
            <Link href={`/evaluate/new?problem=${encodeURIComponent(problemKey(x))}`}
              className="flex h-full flex-col rounded-md border p-4 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span className="flex flex-wrap items-center gap-2"><span className="font-medium">{v.title}</span><KindTag kind={v.kind} /><Tag>{v.discipline}</Tag>{x.origin === "project" ? <Tag>Yours</Tag> : null}</span>
              <span className="mt-1.5 text-sm text-pretty text-muted-foreground">{v.objective}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  </>;
}

function tested(p: CatalogProblem, name: string) {
  const values = Array.from(new Set((p.record?.instances ?? []).map((i) => i.inputs?.[name]).filter((v) => v !== undefined).map((v) => fmt(v))));
  return values.length ? `tested: ${values.join(", ")}` : "no tested instances recorded";
}

function InstanceFields({ p }: { p: CatalogProblem }) {
  if (!p.inputs) return null;
  return <fieldset className="mt-4 grid gap-3">
    <legend className="mb-2 text-sm font-medium">Instance</legend>
    <label className="flex items-center gap-2 text-sm"><input type="radio" name="instance" value="problem" defaultChecked /> The problem’s own instance</label>
    <label className="flex items-center gap-2 text-sm"><input type="radio" name="instance" value="own" /> My inputs (below)</label>
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(p.inputs).map(([name, spec]) => <label key={name} className="grid gap-1 text-sm">
        <span><span className="font-mono text-xs">{name}</span>{spec.unit && spec.unit !== "1" ? <span className="text-muted-foreground"> ({spec.unit})</span> : null}</span>
        <input className={fieldClass} name={`input:${name}`} inputMode="decimal" defaultValue={p.baseInputs?.[name] !== undefined ? String(p.baseInputs[name]) : ""} />
        <span className="text-xs text-muted-foreground">{spec.description}{spec.description ? " · " : ""}{tested(p, name)}</span>
      </label>)}
    </div>
    <label className="grid gap-1 text-sm sm:max-w-md">Where these inputs came from (recorded with the result)
      <input className={fieldClass} name="inputs_source" placeholder="Customer load schedule, rev B" />
    </label>
    <p className="text-xs text-muted-foreground">The evaluator checks the inputs and refuses invalid ones. Its result says whether this instance was qualified exactly, falls within the tested range, or lies outside it.</p>
  </fieldset>;
}

export default async function NewEvaluation({ searchParams }: { searchParams: WorkspaceParams }) {
  const key = queryValue((await searchParams).problem);
  if (!key) return <ProblemPicker />;
  const p = findProblem(key);
  if (!p) notFound();
  const enabled = actionsEnabled();
  const [engine, image] = enabled ? await Promise.all([docker(), evaluatorStatus(p)]) : [null, null];
  const running = enabled ? activeJob() : null;
  const instruction = p.links.find((l) => l.name === "instruction.md");
  return <>
    <Link className="text-sm text-muted-foreground hover:text-foreground hover:underline" href="/evaluate">Evaluations</Link>
    <h1 className="mt-2 text-2xl font-semibold tracking-tight text-balance">Evaluate: {presentation(p.name, { description: p.description, keywords: p.keywords }).title}</h1>
    <p className="mt-2 max-w-[80ch] text-[15px] text-muted-foreground">{presentation(p.name, { description: p.description, keywords: p.keywords }).objective}</p>
    <p className="mt-1 font-mono text-xs text-muted-foreground">{p.name}</p>
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      {p.origin === "library" ? <li><Link className={reviewLink} href={`/problems/${p.name}`}>Problem, requirements and results</Link></li>
        : <li><Link className={reviewLink} href={`/author/${p.name}`}>Edit this problem</Link></li>}
      {p.links.map((l) => <li key={l.ref}><Link className={reviewLink} href={fileHref(l.ref)}>{l.name}</Link></li>)}
    </ul>

    <SectionTitle id="deliverables">What it evaluates</SectionTitle>
    <p className="text-sm">Deliverables: {p.deliverables.length ? p.deliverables.map((d) => <code key={d} className="mr-2 font-mono text-xs">{d}</code>) : "as named in the instruction"}
      {instruction ? <> · <Link className={reviewLink} href={fileHref(instruction.ref)}>read the instruction</Link></> : null}</p>
    <details className="mt-3">
      <summary className="cursor-pointer text-sm text-muted-foreground">{p.requirements.length} requirements</summary>
      <div className="mt-2"><EvidenceTable headers={["Requirement", "Kind"]}>
        {p.requirements.map((r) => <tr key={r.id}><td><span className="font-mono text-xs">{r.id}</span><br />{r.statement}</td><td><Kind k={r.kind} /></td></tr>)}
      </EvidenceTable></div>
      {p.notMeasured.length ? <p className="mt-2 text-xs text-muted-foreground">Outside this evaluation: {p.notMeasured.join("; ")}</p> : null}
    </details>

    {!enabled ? <div className="mt-8"><ReadOnlyNote /></div> : <>
      <SectionTitle id="evaluator">Evaluator</SectionTitle>
      {!engine?.ok ? <p className="rounded-md border px-3 py-2 text-sm">Docker is not available ({engine?.detail || "not running"}). Start Docker, then reload this page. Browsing does not need it.</p>
        : image?.prepared ? <p className="text-sm">Prepared <span className="text-muted-foreground">· image built {fmtDate(image.created ?? undefined)} · <span className="font-mono text-xs">{image.image}</span></span></p>
          : <ActionForm action="/api/prepare" submit="Prepare evaluator" note="Builds the evaluator image now (first time can take several minutes). Evaluating also does this when needed.">
            <input type="hidden" name="problem" value={problemKey(p)} />
            <p className="text-sm">Not prepared yet.</p>
          </ActionForm>}
      {running ? <p className="mt-3 text-sm">A job is running: <Link className={reviewLink} href={`/jobs/${running.id}`}>{running.title}</Link>. New evaluations start once it finishes.</p> : null}

      {p.controls.length ? <>
        <SectionTitle id="example">Try a prepared design</SectionTitle>
        <p className="mb-3 max-w-[75ch] text-sm text-muted-foreground">Example work comes from this problem’s qualification controls: each case is built to pass, or to trip specific requirements. Its result is labelled Example.</p>
        <ActionForm action="/api/evaluations" submit="Evaluate example" note="Writes a new record in your project">
          <input type="hidden" name="problem" value={problemKey(p)} />
          <input type="hidden" name="source" value="example" />
          <label className="grid gap-1 text-sm sm:max-w-2xl">Example case
            <select name="case" className={fieldClass} defaultValue={p.controls.find((c) => /oracle|valid/.test(c.name))?.name}>
              {p.controls.map((c) => <option key={c.name} value={c.name}>{c.name} · {c.intent}{c.truth ? ` · ${c.truth}` : ""}</option>)}
            </select>
          </label>
        </ActionForm>
      </> : null}

      <SectionTitle id="own">Evaluate your work</SectionTitle>
      <p className="mb-3 max-w-[75ch] text-sm text-muted-foreground">Upload the deliverables named above, as files or as a folder (its structure is kept). Work from any source is evaluated the same way.</p>
      <ActionForm action="/api/evaluations" submit="Evaluate" note="Writes a new record in your project">
        <input type="hidden" name="problem" value={problemKey(p)} />
        <input type="hidden" name="source" value="upload" />
        <WorkPicker name="files" required />
        <label className="mt-4 grid gap-1 text-sm sm:max-w-md">Label (optional)
          <input className={fieldClass} name="label" placeholder="designer 1.5, order SO-1042" />
        </label>
        <InstanceFields p={p} />
      </ActionForm>
    </>}

    <QualificationRecord record={p.record} />
  </>;
}
