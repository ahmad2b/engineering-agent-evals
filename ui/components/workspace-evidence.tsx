import Link from "next/link";
import { Callout, Conflict, Kind, SectionTitle, Verdict } from "@/components/evidence";
import { QuantityGauge } from "@/components/quantity";
import { RequirementStrip } from "@/components/requirement-strip";
import { contractQuantities } from "@/lib/engineering";
import { isContract, type GraderRecord } from "@/lib/repo";
import { contractLimitText, fileHref, fmt, fmtDate } from "@/lib/summary";
import { QUALIFICATION_HELP, qualificationWords } from "@/lib/words";
import { evaluationOf, verificationOf, type ControlRecord, type Evaluation, type Verification } from "@/lib/workspace";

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
    <SectionTitle id="qualification" count={instances.length}>Tested instances</SectionTitle>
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

export function EvaluationTrust({ evaluation, result }: { evaluation: Evaluation; result: GraderRecord }) {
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
        <p className="mt-1 text-sm" title={q?.status}>{qualificationWords(q?.status)}</p>
        {q?.status && QUALIFICATION_HELP[q.status] ? <p className="mt-0.5 text-xs text-muted-foreground">{QUALIFICATION_HELP[q.status]}</p> : null}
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
        <h3 className="text-sm font-medium">Submitted work</h3>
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
  if (gates.some((v) => v.verdict === "fail")) return "Does not meet its requirements: a must-pass check failed.";
  if (gates.some((v) => v.verdict === "unmeasured")) return "Not established: no must-pass check failed, but at least one could not be measured.";
  return "Meets every must-pass requirement this evaluator checks.";
}

/**
 * The overall reading, then what failed, by how much: each failed or unmeasured must-pass check with its measured value,
 * limit and instrument, all from the record. Nothing is computed beyond counting verdicts.
 */
/** Must-pass checks that did not pass, each with the value, limit and instrument the record holds. One implementation. */
export function failureLines(g: GraderRecord) {
  const kinds = new Map(g.requirements.map((r) => [r.id, r]));
  const gates = g.verdicts.filter((v) => kinds.get(v.requirement)?.kind === "gate");
  const quantities = isContract(g) ? contractQuantities(g) : [];
  const line = (requirement: string) => {
    const r = kinds.get(requirement);
    const q = quantities.find((x) => x.id.split("|")[0] === requirement);
    const reading = q?.readings.find((x) => x.requirement === requirement && x.value !== undefined);
    return { label: q?.label ?? r?.statement ?? requirement, statement: r?.statement, value: reading?.value !== undefined ? `${fmt(reading.value)} ${q?.unit ?? ""}`.trim() : null,
      limit: contractLimitText(r?.limit), instrument: reading?.instrument };
  };
  const failed = gates.filter((v) => v.verdict === "fail");
  const unmeasured = gates.filter((v) => v.verdict !== "fail" && v.verdict !== "pass");
  return { gates, failed, unmeasured, line };
}

/** Objectives: the measured value per instrument against the reference the record holds. Values, never verdicts. */
export function objectiveLines(g: GraderRecord) {
  if (!isContract(g)) return [];
  return contractQuantities(g).filter((q) => q.role === "objective").map((q) => ({
    label: q.label, unit: q.unit, direction: q.direction,
    readings: q.readings.map((r) => ({ instrument: r.instrument, value: r.value })),
    reference: q.reference ? { value: q.reference.value, label: q.reference.label } : null,
  }));
}

export function ResultSummary({ g }: { g: GraderRecord }) {
  const { gates, failed, unmeasured, line } = failureLines(g);
  const passed = gates.length - failed.length - unmeasured.length;
  const tone = failed.length ? "border-l-fail" : unmeasured.length ? "border-l-unmeasured" : "border-l-pass";
  return (
    <section aria-label="Summary" className={`rounded-md border border-l-4 ${tone} p-4`}>
      <p className="text-base font-semibold">{headline(g)}</p>
      <p className="mt-1 text-sm text-muted-foreground">{passed} of {gates.length} must-pass checks pass{failed.length ? ` · ${failed.length} fail` : ""}{unmeasured.length ? ` · ${unmeasured.length} could not be measured` : ""}.</p>
      {failed.length || unmeasured.length ? (
        <ul className="mt-3 space-y-2">
          {[...failed, ...unmeasured].map((v) => {
            const x = line(v.requirement);
            return (
              <li key={v.requirement} className="grid gap-x-3 gap-y-0.5 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
                <Verdict v={v.verdict} className="justify-self-start" />
                <div className="min-w-0">
                  <span className="font-medium">{x.label}</span>
                  {x.value ? <span className="font-mono tabular-nums"> {x.value}</span> : null}
                  {x.limit ? <span className="text-muted-foreground"> · limit <span className="font-mono">{x.limit}</span></span> : null}
                  {x.instrument ? <span className="text-muted-foreground"> · {x.instrument}</span> : null}
                  {x.statement && x.statement !== x.label ? <div className="text-xs text-muted-foreground">{x.statement}</div> : null}
                  {!x.value && v.basis ? <div className="text-xs text-muted-foreground">{v.basis}</div> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

/** Verification provenance as recorded: who, where, independence and qualification. Unknowns are said, never inferred. */
export function VerificationFacts({ v }: { v: Verification }) {
  if (v.source === "not-recorded") return <p className="mt-2 text-sm text-muted-foreground">Who verified this result is not recorded.</p>;
  const independence = v.independent_of_system === true ? "yes" : v.independent_of_system === false ? "no" : "not declared";
  return <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
    <dt className="text-muted-foreground">Verified by</dt><dd>{v.by}{v.source === "declared" ? <span className="text-muted-foreground"> (declared with the result)</span> : null}</dd>
    <dt className="text-muted-foreground">Environment</dt><dd>{v.environment ?? "not declared"}</dd>
    <dt className="text-muted-foreground">Independent of the system</dt><dd>{independence}{v.independence_basis ? <span className="text-muted-foreground">: {v.independence_basis}</span> : null}</dd>
    <dt className="text-muted-foreground">Qualification</dt><dd>{v.qualification ?? "not declared"}</dd>
  </dl>;
}

export function ResultEvidence({ result: g, file }: { result: GraderRecord; file: string }) {
  const evaluation = evaluationOf(g);
  const quantities = isContract(g) ? contractQuantities(g) : [];
  const verdicts = new Map(g.verdicts.map((v) => [v.requirement, v]));
  return <>
    <div className="mt-4"><ResultSummary g={g} /></div>
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <h2 className="mb-2 text-sm font-medium">All requirement verdicts</h2>
        <RequirementStrip g={g} href={(id) => `#requirement-${id}`} />
        {evaluation?.statement ? <p className="mt-4 text-sm text-muted-foreground">{evaluation.statement}</p>
          : <p className="mt-4 text-sm text-muted-foreground">This record has no evaluation metadata. Verdicts and measurements are shown as saved.</p>}
        <VerificationFacts v={verificationOf(g)} />
        <Link href={fileHref(file)} className={`${reviewLink} mt-3 inline-block`}>Open the result record (JSON)</Link>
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
    <SectionTitle id="measurements">Measurements by instrument</SectionTitle>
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
      <p className="font-medium">Outside this evaluation</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">{g.not_measured.map((n) => <li key={n}>{n}</li>)}</ul>
    </Callout></div> : null}
    {evaluation ? <EvaluationTrust evaluation={evaluation} result={g} /> : null}
  </>;
}
