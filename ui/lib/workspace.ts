import "server-only";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { GraderRecord, Requirement } from "./repo";
import { fileRef, fileStat, listDirectory, readJson, readRef, safePath, sources } from "./sources";

type Fields = Record<string, unknown>;
type Identity = { sha256?: string; files?: number; bytes?: number };
export type Qualification = {
  status: string;
  basis?: string;
  record?: {
    tested_ranges?: Record<string, [number, number]>;
    record_sha256?: string;
    record_date_utc?: string;
    verifier_image_id?: string;
    qualified_instances?: number;
    instances_in_record?: number;
    cases?: number;
  };
};

export type Evaluation = {
  contract: "engineering-evals/evaluation@1";
  statement?: string;
  foundation_version?: string;
  entry_sha256?: string;
  evaluator_sha256?: string;
  instance?: {
    source?: string;
    inputs_source?: string;
    effective_inputs?: Fields;
    supplied_inputs?: Fields;
    parameters_sha256?: string;
  };
  qualification?: Qualification;
  work?: Identity;
  evidence?: Identity;
  problem?: { verifier_image_id?: string; metadata?: Fields; identity?: Fields };
};

export function evaluationOf(g: GraderRecord): Evaluation | null {
  const evaluation = g.evaluation as Evaluation | undefined;
  return evaluation?.contract === "engineering-evals/evaluation@1" ? evaluation : null;
}

export type Verification = {
  source: "foundation-evaluator" | "declared" | "not-recorded";
  by?: string;
  environment?: string | null;
  independent_of_system?: boolean | null;
  independence_basis?: string | null;
  qualification?: string | null;
};

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** Who verified a result, where, how independently and on what qualification, as recorded (scripts/interop.py
 *  verification_of). The foundation's evaluator and a declared external verifier are shown side by side, never ranked. */
export function verificationOf(g: GraderRecord): Verification {
  const evaluation = evaluationOf(g);
  if (evaluation) return { source: "foundation-evaluator", by: "engineering-evals evaluator",
    environment: "evaluator image (verifier plus foundation entry); no network, no capabilities", independent_of_system: true,
    independence_basis: "receives only the submitted work and evidence; never runs the system",
    qualification: evaluation.qualification?.status ?? null };
  const declared = (g as { verification?: Record<string, unknown> }).verification;
  const by = text(declared?.by);
  if (!declared || !by) return { source: "not-recorded" };
  const independent = declared.independent_of_system;
  const qualification = declared.qualification;
  return { source: "declared", by, environment: text(declared.environment),
    independent_of_system: typeof independent === "boolean" ? independent : null,
    independence_basis: text(declared.independence_basis),
    qualification: typeof qualification === "string" ? qualification : qualification && typeof qualification === "object" ? JSON.stringify(qualification) : null };
}

function graderRecord(g: GraderRecord | null): GraderRecord | null {
  if (!g || (g.contract !== undefined && g.contract !== "engineering-evals/result@1")
    || !(typeof g.problem === "string" || typeof g.problem?.name === "string")
    || !Array.isArray(g.requirements) || !Array.isArray(g.verdicts)) return null;
  return { ...g, measurements: Array.isArray(g.measurements) ? g.measurements : [] };
}

export function resultFromRef(ref: string) {
  return graderRecord(readRef<GraderRecord>(ref));
}

export type QualificationInstance = {
  evaluator_sha256?: string;
  parameters_sha256: string;
  inputs?: Fields;
  supplied?: boolean;
  cases?: number;
  all_ok?: boolean;
  unverified_requirements?: string[];
  case_names?: string[];
};

export type ControlRecord = {
  date_utc?: string;
  evaluator_sha256?: string;
  instances?: QualificationInstance[];
  unverified_requirements?: string[];
  uncovered_requirements?: string[];
  missing_current_cases?: string[];
};

export function controlRecord(dir: string) {
  return readJson<ControlRecord>(path.join(dir, "controls", "results.json"));
}

type ManifestEntry = { id?: string; problem: string; tags?: string[]; inputs?: Fields | string; inputs_source?: string };
type Manifest = { contract: string; name: string; records?: string; entries: ManifestEntry[] };
export type Collection = {
  id: string;
  name: string;
  manifest: string;
  records: string;
  entries: (ManifestEntry & { entryId: string; dir: string; inputsValue: Fields | null })[];
};
export type SystemRun = {
  contract: string;
  system: { name: string; version: string };
  run_id: string;
  collection: { name: string; manifest_sha256?: string };
  conditions: Fields;
  date_utc?: string;
  entries: RunEntry[];
  /** Adopter-defined attempt identity (run-meta@1), when recorded. */
  attempt?: string;
  /** Present when this run re-evaluated another run's retained work. */
  reevaluates?: { run_id: string; source?: string };
};

export type RunImport = { contract: string; source: string; imported_utc?: string;
  entries: Record<string, { problem_identity?: string; evaluator?: string; result_valid?: boolean; outcome?: string }> };

/** How a run came to be here: evaluated here, imported from elsewhere (with identity checks), or re-evaluated here. */
export function runProvenance(run: RunRef) {
  const imported = readJson<RunImport>(path.join(run.dir, "import.json"));
  const record = imported?.contract === "engineering-evals/run-import@1" ? imported : null;
  const mismatched = record ? Object.values(record.entries).filter((e) => e.problem_identity === "differs" || e.evaluator === "differs" || e.result_valid === false).length : 0;
  return { imported: record, mismatched, reevaluates: run.data.reevaluates ?? null };
}

type RunEntry = { id: string; problem: string; outcome: string; qualification?: string; error?: { message?: string }; identity_errors?: string[] };
export type RunRef = { id: string; dir: string; ref: string; data: SystemRun };
type Report = { contract: string; by_tag: Record<string, Record<string, number>>; totals: Record<string, number>;
  entries: { id: string; outcome: string; qualification?: string }[] };
type ComparisonSide = Pick<SystemRun, "system" | "run_id" | "conditions">;
export type Comparison = {
  contract: string;
  baseline: ComparisonSide;
  candidate: ComparisonSide;
  differing_conditions: string[];
  entries: { id: string; status: string; notes?: string[];
    requirements?: { requirement: string; kind: string; baseline: string | null; candidate: string | null; change: string }[] }[];
  violations: string[];
  verdict: string;
};

export function loadCollection(id: string): Collection | null {
  const configured = sources().collections;
  const manifest = Object.hasOwn(configured, id) ? configured[id] : null;
  if (!manifest) return null;
  const data = readJson<Manifest>(manifest);
  if (data?.contract !== "engineering-evals/collection@1" || !Array.isArray(data.entries)
    || typeof data.name !== "string" || (data.records !== undefined && typeof data.records !== "string")) return null;
  const parent = path.dirname(manifest);
  return {
    id, manifest, name: data.name, records: path.resolve(parent, data.records ?? "records"),
    entries: data.entries.filter((e) => typeof e?.problem === "string").map((e) => ({
      ...e, entryId: e.id ?? path.basename(e.problem), dir: path.resolve(parent, e.problem),
      inputsValue: typeof e.inputs === "string" ? readJson<Fields>(path.resolve(parent, e.inputs)) : e.inputs ?? null,
    })),
  };
}

const folders = (dir: string) => listDirectory(dir).filter((d) => d.isDirectory()).map((d) => d.name);

export function collectionRuns(collection: Collection): RunRef[] {
  const runs: RunRef[] = [];
  for (const system of folders(collection.records)) {
    const systemDir = path.join(collection.records, system);
    for (const version of folders(systemDir)) {
      const versionDir = path.join(systemDir, version);
      for (const run of folders(versionDir)) {
        const dir = path.join(versionDir, run);
        const file = path.join(dir, "run.json");
        const data = readJson<SystemRun>(file);
        const ref = fileRef(file);
        if (!ref || data?.contract !== "engineering-evals/run@1" || data.collection?.name !== collection.name
            || !Array.isArray(data.entries) || data.system?.name !== system || data.system?.version !== version
            || data.run_id !== run) continue;
        runs.push({ id: [system, version, run].join("/"), dir, ref, data });
      }
    }
  }
  return runs.sort((a, b) => (b.data.date_utc ?? "").localeCompare(a.data.date_utc ?? "") || a.id.localeCompare(b.id));
}

export function entryResult(run: RunRef, row: RunEntry) {
  if (row.outcome !== "evaluated" || row.identity_errors?.length || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(row.id)) return null;
  const file = path.join(run.dir, row.id, "result.json");
  const ref = fileRef(file);
  const result = graderRecord(readJson<GraderRecord>(file));
  return ref && result ? { ref, result } : null;
}

export function runReport(run: RunRef) {
  const report = readJson<Report>(path.join(run.dir, "report.json"));
  return report?.contract === "engineering-evals/run-report@1" && Array.isArray(report.entries) ? report : null;
}

const matches = (side: ComparisonSide | undefined, run: RunRef) => !!side
  && side.run_id === run.data.run_id && isDeepStrictEqual(side.system, run.data.system)
  && isDeepStrictEqual(side.conditions, run.data.conditions);

export function savedComparisons(collection: Collection, runs: RunRef[]) {
  const files = new Set([
    path.join(path.dirname(collection.manifest), "comparison.json"),
    ...runs.map((run) => run.dir + ".compare.json"),
    ...listDirectory(path.join(path.dirname(collection.manifest), "comparisons"))
      .filter((e) => e.isFile() && e.name.endsWith(".json")).map((e) => path.join(path.dirname(collection.manifest), "comparisons", e.name)),
    ...(Object.hasOwn(sources().comparisons, collection.id) ? sources().comparisons[collection.id] : []),
  ]);
  return Array.from(files).flatMap((file) => {
    const ref = fileRef(file);
    const data = readJson<Comparison>(file);
    if (!ref || data?.contract !== "engineering-evals/comparison@1" || !Array.isArray(data.entries)) return [];
    const baseline = runs.find((run) => matches(data.baseline, run));
    const candidate = runs.find((run) => matches(data.candidate, run));
    return baseline && candidate ? [{ ref, data, baseline, candidate }] : [];
  });
}

export function standaloneResults(dir: string) {
  const found: { ref: string; name: string; problem: string }[] = [];
  const walk = (parent: string) => {
    for (const e of listDirectory(parent)) {
      const location = path.join(parent, e.name);
      if (e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules") walk(location);
      if (!e.isFile() || !e.name.endsWith(".json")) continue;
      const info = fileStat(location);
      if (!info || info.size > 16 * 1024 * 1024) continue;
      const g = graderRecord(readJson<GraderRecord>(location));
      const ref = g ? fileRef(location) : null;
      if (g && ref) found.push({ ref, name: path.relative(dir, location), problem: typeof g.problem === "string" ? g.problem : g.problem.name });
    }
  };
  walk(dir);
  return found;
}

export function problemFiles(dir: string) {
  const file = path.join(dir, "tests", "requirements.json");
  return {
    requirements: readJson<{ requirements?: Requirement[]; not_measured?: string[] }>(file),
    links: ["instruction.md", "task.toml", "tests/requirements.json", "controls/results.json"].flatMap((name) => {
      const ref = fileRef(path.join(dir, name));
      return ref ? [{ name, ref }] : [];
    }),
  };
}

export function workspaceHref(params: Record<string, string>, section = "") {
  const query = new URLSearchParams(params).toString();
  return "/workspace" + section + (query ? "?" + query : "");
}

export type WorkspaceParams = Promise<Record<string, string | string[] | undefined>>;
export const queryValue = (value: string | string[] | undefined) => typeof value === "string" ? value : "";

/** The submitted work and execution evidence kept with a result, wherever the record retains them. Read-only links. */
export function retainedFiles(resultRef: string) {
  const file = safePath(resultRef);
  if (!file) return { work: [], evidence: [] };
  const dir = path.dirname(file);
  const roots = { work: [path.join(dir, "submission", "work"), path.join(dir, "..", "work")],
    evidence: [path.join(dir, "submission", "evidence"), path.join(dir, "..", "evidence")] };
  const list = (base: string) => {
    const out: { name: string; ref: string }[] = [];
    const walk = (d: string) => {
      for (const e of listDirectory(d)) {
        if (out.length >= 80) return;
        const loc = path.join(d, e.name);
        if (e.isDirectory()) walk(loc);
        else { const ref = fileRef(loc); if (ref) out.push({ name: path.relative(base, loc), ref }); }
      }
    };
    walk(base);
    return out;
  };
  const first = (candidates: string[]) => { for (const c of candidates) { const l = list(c); if (l.length) return l; } return []; };
  return { work: first(roots.work), evidence: first(roots.evidence) };
}
