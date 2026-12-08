import Link from "next/link";
import { Callout, Conflict, Kind, SectionTitle, Verdict } from "@/components/evidence";
import { QuantityGauge } from "@/components/quantity";
import { RequirementStrip } from "@/components/requirement-strip";
import { contractQuantities } from "@/lib/engineering";
import { isContract, type GraderRecord } from "@/lib/repo";
import { fileHref, fmt, fmtDate } from "@/lib/summary";
import { evaluationOf, type ControlRecord, type Evaluation } from "@/lib/workspace";

export const reviewLink = "text-sm underline decoration-border underline-offset-4 hover:decoration-current";
const table = "w-full text-left text-sm [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_tr]:border-b [&_tbody_tr:last-child]:border-0";
export const fieldClass = "min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm";
export const actionClass = "rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted";

export function EvidenceTable({ headers, children }: { headers: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="min-w-0 overflow-x-auto rounded-md border">
      <table className={table}>
        <thead className="text-xs text-muted-foreground"><tr>{headers.map((label, i) => <th key={i} scope="col">{label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Value({ value }: { value: unknown }) {
  if (value === undefined || value === null) return <span className="text-muted-foreground">Not recorded</span>;
  return <span className="font-mono text-xs break-all">{typeof value === "object" ? JSON.stringify(value) : fmt(value)}</span>;
}

export function EvidenceFields({ values }: { values: Record<string, unknown> }) {
  return <dl className="divide-y text-sm">
    {Object.entries(values).map(([key, value]) => <div key={key} className="grid gap-1 py-2 sm:grid-cols-[minmax(8rem,1fr)_minmax(0,3fr)]">
      <dt className="break-words text-muted-foreground">{key}</dt><dd className="min-w-0"><Value value={value} /></dd>
    </div>)}
  </dl>;
}

export function QualificationRecord({ record }: { record: ControlRecord | null }) {
  const instances = Array.isArray(record?.instances) ? record.instances : [];
  return <>
    <SectionTitle id="qualification" count={instances.length}>Tested Instances</SectionTitle>
    {instances.length ? <>
      <p className="mb-3 max-w-[90ch] text-sm text-muted-foreground">Each instance is one set of inputs the evaluator was qualified on · recorded {fmtDate(record?.date_utc)}. Other inputs may fall within the tested range without an exact control suite.</p>
      <EvidenceTable headers={["Instance", "Inputs", "Control cases", "Outcome"]}>
        {instances.map((i, index) => <tr key={i.parameters_sha256 ?? index}>
          <td className="whitespace-nowrap" title={i.parameters_sha256 ? `Parameters ${i.parameters_sha256}` : undefined}>{i.supplied ? "Caller inputs" : "Problem’s own"}</td>
          <td>{i.inputs ? <ul className="flex flex-wrap gap-x-3 gap-y-1">{Object.entries(i.inputs).map(([k, v]) => <li key={k} className="text-xs"><span className="text-muted-foreground">{k}</span> <span className="font-mono">{typeof v === "object" ? JSON.stringify(v) : fmt(v)}</span></li>)}</ul>
            : <span className="text-xs text-muted-foreground">The problem’s fixed instance</span>}</td>
          <td className="font-mono">{i.cases ?? "—"}</td>
          <td>{i.all_ok === true ? "As designed" : i.all_ok === false ? <span className="text-fail">Control mismatch</span> : "Outcome unavailable"}
            <div className="mt-1 text-xs text-muted-foreground">{!Array.isArray(i.unverified_requirements) ? "Coverage unavailable"
              : i.unverified_requirements.length ? "No failing control for " + i.unverified_requirements.join(", ")
                : "Every judged requirement shown to fail when it should"}</div>
          </td>
        </tr>)}
      </EvidenceTable>
    </> : <p className="text-sm text-muted-foreground">No per-instance qualification record. {record ? "See the recorded control cases for earlier coverage." : ""}</p>}
  </>;
}

function EvaluationTrust({ evaluation, result }: { evaluation: Evaluation; result: GraderRecord }) {
  const q = evaluation.qualification;
  const instance = evaluation.instance;
  const ranges = Object.entries(q?.record?.tested_ranges ?? {});
  return <>
    <SectionTitle id="trust">Inputs and Qualification</SectionTitle>
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <h3 className="text-sm font-medium">Instance Inputs</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {instance?.source === "caller" ? "Supplied by the caller. The evaluator does not verify their origin."
            : instance?.source === "problem" ? "The problem’s own inputs." : "Input source not recorded."}
          {instance?.inputs_source ? <> <span className="text-foreground">{instance.inputs_source}</span></> : null}
        </p>
        <EvidenceFields values={instance?.effective_inputs ?? instance?.supplied_inputs ?? { "Input values": null }} />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-medium">Qualification</h3>
        <p className="mt-1 font-mono text-sm">{q?.status ?? "Not recorded"}</p>
        {q?.basis ? <p className="mt-1 text-sm text-muted-foreground">{q.basis}</p> : null}
        {q?.record ? <p className="mt-2 text-xs text-muted-foreground">{q.record.qualified_instances ?? "—"} qualified instances · {q.record.cases ?? "—"} controls · {fmtDate(q.record.record_date_utc)}</p> : null}
        {ranges.length ? <div className="mt-3">
          <EvidenceTable headers={["Input", "Tested Range"]}>{ranges.map(([name, ends]) =>
            <tr key={name}><td className="font-mono text-xs">{name}</td><td className="font-mono text-xs">{ends.map(fmt).join(" to ")}</td></tr>)}</EvidenceTable>
        </div> : null}
      </div>
    </div>
    <SectionTitle id="identities">Work and Evidence Identity</SectionTitle>
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <h3 className="text-sm font-medium">Submitted Work</h3>
        <EvidenceFields values={{ "Work SHA-256": evaluation.work?.sha256, Files: evaluation.work?.files, Bytes: evaluation.work?.bytes }} />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-medium">Execution Evidence</h3>
        {evaluation.evidence ? <>
          <EvidenceFields values={{ "Evidence SHA-256": evaluation.evidence.sha256, Files: evaluation.evidence.files, Bytes: evaluation.evidence.bytes }} />
          <p className="text-sm text-muted-foreground">{result.requirements.some((r) => r.kind === "process")
            ? "See the recorded process verdicts for assessed evidence."
            : "This evaluator judges no process requirement. The evidence is recorded without assessment."}</p>
        </> : <p className="mt-2 text-sm text-muted-foreground">No execution evidence recorded.</p>}
      </div>
    </div>
    <details className="mt-4 border-t pt-3 text-sm">
      <summary className="cursor-pointer font-medium">Evaluator and Qualification Record</summary>
      <EvidenceFields values={{ "Evaluator SHA-256": evaluation.evaluator_sha256, "Entry SHA-256": evaluation.entry_sha256,
        "Parameters SHA-256": instance?.parameters_sha256, "Verifier image": evaluation.problem?.verifier_image_id,
        "Qualification record SHA-256": q?.record?.record_sha256, "Foundation version": evaluation.foundation_version }} />
    </details>
  </>;
}

/** The same overall reading as entry.summary() in shared/evaluate.py: gates only, fail before unmeasured. */
export function headline(g: GraderRecord) {
  const kinds = new Map(g.requirements.map((r) => [r.id, r.kind]));
  const gates = g.verdicts.filter((v) => kinds.get(v.requirement) === "gate");
  if (gates.some((v) => v.verdict === "fail")) return "Does not meet the stated requirements: at least one gate failed.";
  if (gates.some((v) => v.verdict === "unmeasured")) return "Not established: no gate failed, but at least one gate could not be measured.";
  return "Meets every stated gate requirement that this evaluator checks.";
}

export function ResultEvidence({ result: g, file }: { result: GraderRecord; file: string }) {
  const evaluation = evaluationOf(g);
  const quantities = isContract(g) ? contractQuantities(g) : [];
  const verdicts = new Map(g.verdicts.map((v) => [v.requirement, v]));
  return <>
    <div className="mt-4 grid gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <p className="mb-3 text-sm font-medium">{headline(g)}</p>
        <h2 className="mb-2 text-sm font-medium">Requirement Verdicts</h2>
        <RequirementStrip g={g} href={(id) => `#requirement-${id}`} />
        {evaluation?.statement ? <p className="mt-4 text-sm text-muted-foreground">{evaluation.statement}</p>
          : <p className="mt-4 text-sm text-muted-foreground">This record has no evaluation metadata. Verdicts and measurements are shown as saved.</p>}
        <Link href={fileHref(file)} className={`${reviewLink} mt-3 inline-block`}>Open Result JSON</Link>
      </div>
      {quantities.length ? <div className="min-w-0 space-y-5">{quantities.map((q) => <QuantityGauge key={q.id} q={q} />)}</div> : null}
    </div>
    <SectionTitle id="requirements">Requirements</SectionTitle>
    <EvidenceTable headers={["Requirement", "Kind", "Verdict", "Basis and Evidence"]}>
      {g.requirements.map((r) => {
        const v = verdicts.get(r.id);
        return <tr key={r.id} id={`requirement-${r.id}`}>
          <td><span className="font-mono text-xs">{r.id}</span><br />{r.statement}</td>
          <td><Kind k={r.kind} /></td>
          <td><Verdict v={v?.verdict} /> {v?.conflict ? <Conflict /> : null}</td>
          <td className="break-words text-muted-foreground">{v?.basis}
            {v?.evidence ? <div className="mt-1 whitespace-pre-wrap break-words">{typeof v.evidence === "string" ? v.evidence : JSON.stringify(v.evidence)}</div> : null}
            {v?.measurements?.length ? <div className="mt-1 font-mono text-xs">{v.measurements.join(", ")}</div> : null}
          </td>
        </tr>;
      })}
    </EvidenceTable>
    <SectionTitle id="measurements">Measurements by Instrument</SectionTitle>
    {g.measurements.length ? <EvidenceTable headers={["Reading", "Instrument", "Value", "Notes"]}>
      {g.measurements.map((m, index) => <tr key={`${m.id}-${index}`}>
        <td className="font-mono text-xs">{m.id}</td><td>{m.instrument ?? "Instrument not recorded"}</td>
        <td>{m.status === "unmeasured" || m.value === null || m.value === undefined ? <Verdict v="unmeasured" />
          : <><Value value={m.value} />{m.unit ? <> {m.unit}</> : null}</>}</td>
        <td className="text-muted-foreground">{m.reason ?? m.note ?? "—"}</td>
      </tr>)}
    </EvidenceTable> : <Callout tone="info">No measurements recorded.</Callout>}
    {g.references?.length ? <>
      <SectionTitle id="references">References</SectionTitle>
      <EvidenceTable headers={["Reference", "Value", "Source"]}>{g.references.map((r) => <tr key={r.id}>
        <td className="font-mono text-xs">{r.id}</td><td><Value value={r.value} /> {r.unit}</td><td>{r.source ?? r.kind ?? "—"}</td>
      </tr>)}</EvidenceTable>
    </> : null}
    {g.not_measured?.length ? <div className="mt-4"><Callout tone="info">
      <p className="font-medium">Outside This Evaluation</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">{g.not_measured.map((n) => <li key={n}>{n}</li>)}</ul>
    </Callout></div> : null}
    {evaluation ? <EvaluationTrust evaluation={evaluation} result={g} /> : null}
  </>;
}
