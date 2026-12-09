// The adopter's project: the problem catalogue, evaluations, and jobs that run the foundation's own commands.
// The workspace computes no verdicts, regressions or qualification. Every write is a new directory inside PROJECT.
import "server-only";
import { execFile, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parse as parseToml } from "smol-toml";
import type { Requirement } from "./repo";
import { fileRef, listDirectory, PROJECT, readFile, readJson, ROOT, sources } from "./sources";
import type { ControlRecord } from "./workspace";

export const PYTHON = process.env.EVALS_PYTHON || "python3";
export const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const COMPONENT = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

// ---------- catalogue ----------

type Fields = Record<string, unknown>;
export type InputSpec = { type?: string; unit?: string; description?: string; exclusive_min?: number; exclusive_max?: number; minimum?: number; maximum?: number };
export type CatalogProblem = {
  name: string;
  origin: "library" | "project";
  dir: string;
  description: string;
  keywords: string[];
  deliverables: string[];
  requirements: Requirement[];
  notMeasured: string[];
  inputs: Record<string, InputSpec> | null;
  baseInputs: Fields | null;
  record: ControlRecord | null;
  controls: { name: string; truth?: string; expect: Record<string, string>; intent: string }[];
  links: { name: string; ref: string }[];
};

type Expected = { truth?: string; expect?: Record<string, string>; others?: string };

/** What a control case was built to show, in words, from its own expected.json. */
export function exampleIntent(x: Expected) {
  const fails = Object.entries(x.expect ?? {}).filter(([, v]) => v === "fail").map(([k]) => k);
  if (fails.length) return `built to fail ${fails.join(", ")}`;
  if (x.others === "pass" && Object.values(x.expect ?? {}).every((v) => v === "pass")) return "built to pass every requirement";
  return "built to show the outcome its case describes";
}

export function examplesIn(problemDir: string) {
  return listDirectory(path.join(problemDir, "controls")).filter((e) => e.isDirectory()).flatMap((e) => {
    const x = readJson<Expected>(path.join(problemDir, "controls", e.name, "expected.json"));
    return x ? [{ name: e.name, label: `${e.name} · ${exampleIntent(x)}` }] : [];
  });
}

function starterNames() {
  const manifest = readJson<{ entries?: { problem?: string }[] }>(path.join(ROOT, "collections", "starter", "collection.json"));
  return Array.from(new Set((manifest?.entries ?? []).flatMap((e) => typeof e.problem === "string" ? [path.basename(e.problem)] : [])));
}

function projectNames() {
  if (!PROJECT) return [];
  const dir = path.join(PROJECT, "problems");
  return listDirectory(dir).filter((e) => e.isDirectory() && COMPONENT.test(e.name) && readFile(path.join(dir, e.name, "task.toml")) !== null)
    .map((e) => e.name);
}

function load(name: string, origin: CatalogProblem["origin"]): CatalogProblem | null {
  const dir = origin === "library" ? path.join(ROOT, "problems", name) : path.join(PROJECT ?? "/nonexistent", "problems", name);
  const text = readFile(path.join(dir, "task.toml"));
  if (text === null) return null;
  let toml: Record<string, any> = {};
  try { toml = parseToml(text); } catch { /* listed with what can be read */ }
  const reqs = readJson<{ requirements?: Requirement[]; not_measured?: string[] }>(path.join(dir, "tests", "requirements.json"));
  const instance = readJson<{ contract?: string; inputs?: Record<string, InputSpec> }>(path.join(dir, "tests", "instance.json"));
  const record = readJson<ControlRecord>(path.join(dir, "controls", "results.json"));
  const base = record?.instances?.find((i) => !i.supplied)?.inputs ?? null;
  const artifacts: unknown[] = Array.isArray(toml.artifacts) ? toml.artifacts : [];
  const controls = listDirectory(path.join(dir, "controls")).filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .flatMap((e) => {
      const expected = readJson<Expected>(path.join(dir, "controls", e.name, "expected.json"));
      return expected ? [{ name: e.name, truth: expected.truth, expect: expected.expect ?? {}, intent: exampleIntent(expected) }] : [];
    });
  return {
    name, origin, dir,
    description: toml.task?.description ?? "",
    keywords: Array.isArray(toml.task?.keywords) ? toml.task.keywords.map(String) : [],
    deliverables: artifacts.flatMap((a) => typeof a === "string" ? [path.basename(a)]
      : a && typeof a === "object" && "source" in a ? [`everything in ${String((a as { source: unknown }).source)}/`] : []),
    requirements: Array.isArray(reqs?.requirements) ? reqs.requirements : [],
    notMeasured: Array.isArray(reqs?.not_measured) ? reqs.not_measured : [],
    inputs: instance?.contract === "engineering-evals/instance@1" && instance.inputs ? instance.inputs : null,
    baseInputs: base,
    record,
    controls,
    links: ["instruction.md", "task.toml", "tests/requirements.json", "controls/results.json"].flatMap((file) => {
      const ref = fileRef(path.join(dir, file));
      return ref ? [{ name: file, ref }] : [];
    }),
  };
}

export function catalogue(): CatalogProblem[] {
  return [
    ...starterNames().map((n) => load(n, "library")),
    ...projectNames().map((n) => load(n, "project")),
  ].filter((p): p is CatalogProblem => !!p);
}

/** Problems are chosen by name from the catalogue, never by path. Your own problems take the `project/` prefix. */
export function findProblem(key: string): CatalogProblem | null {
  const [origin, name] = key.includes("/") ? key.split("/", 2) : ["library", key];
  if (!COMPONENT.test(name ?? "")) return null;
  if (origin === "library") return starterNames().includes(name) ? load(name, "library") : null;
  if (origin === "project") return projectNames().includes(name) ? load(name, "project") : null;
  return null;
}

export const problemKey = (p: Pick<CatalogProblem, "origin" | "name">) => p.origin === "library" ? p.name : `project/${p.name}`;

/** Qualification in words. Evidence over tested cases, never a certification. */
export function qualificationText(record: ControlRecord | null) {
  const q = qualificationSummary(record);
  if (!q) return { short: "Not qualified", long: "No qualification record: there is no recorded evidence yet that this evaluator accepts valid work and rejects invalid work." };
  const all = q.qualified === q.instances;
  const inst = `${q.instances} tested instance${q.instances === 1 ? "" : "s"}`;
  return {
    short: all ? `Qualified · ${inst}` : `${q.qualified} of ${inst} qualified`,
    long: all
      ? `On ${q.instances === 1 ? "its tested instance" : `each of ${q.instances} tested instances`}, all ${q.cases} control cases behaved as designed and every judged requirement was shown to fail when it should.`
      : `${q.qualified} of ${q.instances} tested instances met that bar across ${q.cases} control cases; see the record for the rest.`,
  };
}

export function qualificationSummary(record: ControlRecord | null) {
  const instances = Array.isArray(record?.instances) ? record.instances : [];
  if (!instances.length) return null;
  const qualified = instances.filter((i) => i.all_ok === true && Array.isArray(i.unverified_requirements) && !i.unverified_requirements.length);
  return { instances: instances.length, qualified: qualified.length, cases: instances.reduce((n, i) => n + (i.cases ?? 0), 0), date: record?.date_utc };
}

// ---------- jobs ----------

export type JobKind = "evaluate" | "prepare" | "collection-run" | "compare" | "qualify";
export type Job = {
  id: string;
  kind: JobKind;
  title: string;
  argv: string[];
  command: string;
  status: "running" | "finished" | "failed" | "interrupted";
  started_utc: string;
  ended_utc?: string;
  exit_code?: number | null;
  pid?: number;
  /** For evaluations: whether the evaluator image already existed when the job started (so no preparation was needed). */
  prepared?: boolean;
  /** Where the outcome is reviewed: an evaluation id, a collection slug and run, or a comparison file. */
  outcome: { evaluation?: string; collection?: string; run?: string; comparison?: string; problem?: string };
};

const jobsDir = () => path.join(PROJECT!, ".jobs");
const lockFile = () => path.join(jobsDir(), "active.lock");
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
export const newId = () => `${stamp()}-${crypto.randomBytes(3).toString("hex")}`;

function writeJson(file: string, value: unknown) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
  fs.renameSync(tmp, file);
}

function alive(pid?: number) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}

function settle(job: Job): Job {
  return job.status === "running" && !alive(job.pid) ? { ...job, status: "interrupted" } : job;
}

export function getJob(id: string): Job | null {
  if (!PROJECT || !/^[0-9TZ]+-[0-9a-f]{6}$/.test(id)) return null;
  const job = readJson<Job>(path.join(jobsDir(), id, "job.json"));
  return job ? settle(job) : null;
}

export function jobLog(id: string, limit = 12000) {
  const text = PROJECT ? readFile(path.join(jobsDir(), id, "log.txt")) : null;
  return text === null ? "" : text.slice(-limit);
}

export function listJobs(): Job[] {
  if (!PROJECT) return [];
  return listDirectory(jobsDir()).filter((e) => e.isDirectory()).map((e) => getJob(e.name))
    .filter((j): j is Job => !!j).sort((a, b) => b.id.localeCompare(a.id));
}

export function activeJob(): Job | null {
  if (!PROJECT) return null;
  let id = "";
  try { id = fs.readFileSync(lockFile(), "utf8").trim(); } catch { return null; }
  const job = getJob(id);
  if (job?.status === "running") return job;
  fs.rmSync(lockFile(), { force: true });  // the job ended or its process disappeared
  return null;
}

export class Busy extends Error {}

const quote = (a: string) => /^[A-Za-z0-9_./:=@+-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`;

/**
 * Run one of the foundation's commands as a job. One job at a time: a lock file is created exclusively.
 * `prepare` runs first, synchronously, for staging that must exist before the job (it may throw).
 */
export function startJob(spec: { kind: JobKind; title: string; argv: string[]; outcome: Job["outcome"]; prepared?: boolean }, id = newId()): Job {
  fs.mkdirSync(jobsDir(), { recursive: true });
  activeJob();  // clears a stale lock
  try {
    fs.writeFileSync(lockFile(), id, { flag: "wx" });
  } catch {
    const running = activeJob();
    throw new Busy(running ? `Another job is running: ${running.title}. Wait for it to finish.` : "Another job is starting. Try again.");
  }
  const dir = path.join(jobsDir(), id);
  fs.mkdirSync(dir);
  const display = spec.argv.map((a) => a.startsWith(ROOT + path.sep) ? path.relative(ROOT, a) : a);
  const job: Job = { id, kind: spec.kind, title: spec.title, argv: spec.argv, command: ["python3", ...display].map(quote).join(" "),
    status: "running", started_utc: new Date().toISOString(), outcome: spec.outcome, ...(spec.prepared !== undefined ? { prepared: spec.prepared } : {}) };
  const out = fs.openSync(path.join(dir, "log.txt"), "a");
  fs.writeSync(out, `$ ${job.command}\n(run from ${ROOT})\n\n`);
  const child = spawn(/* turbopackIgnore: true */ PYTHON, spec.argv, { cwd: /* turbopackIgnore: true */ ROOT, stdio: ["ignore", out, out], env: { ...process.env, PYTHONUNBUFFERED: "1" } });
  fs.closeSync(out);
  job.pid = child.pid;
  writeJson(path.join(dir, "job.json"), job);
  const finish = (code: number | null, failed: boolean, killed = false) => {
    const status: Job["status"] = failed ? "failed" : killed ? "interrupted" : "finished";
    writeJson(path.join(dir, "job.json"), { ...job, status, exit_code: code, ended_utc: new Date().toISOString() });
    try { if (fs.readFileSync(lockFile(), "utf8").trim() === id) fs.rmSync(lockFile(), { force: true }); } catch { /* already cleared */ }
  };
  child.on("error", () => finish(null, true));
  child.on("exit", (code, signal) => finish(code, false, !!signal));
  return job;
}

// ---------- prerequisites ----------

let dockerCache: { at: number; ok: boolean; detail: string } | null = null;

export function docker(): Promise<{ ok: boolean; detail: string }> {
  if (dockerCache && Date.now() - dockerCache.at < 15000) return Promise.resolve(dockerCache);
  return new Promise((resolve) => execFile(/* turbopackIgnore: true */ "docker", ["info", "--format", "{{.ServerVersion}}"], { timeout: 8000 }, (error, stdout, stderr) => {
    dockerCache = { at: Date.now(), ok: !error, detail: error ? (stderr || error.message).trim().split("\n").pop() ?? "" : stdout.trim() };
    resolve(dockerCache);
  }));
}

export type EvaluatorStatus = { prepared: boolean; docker: boolean; image?: string; created?: string | null };

export function evaluatorStatus(problem: CatalogProblem): Promise<EvaluatorStatus> {
  return new Promise((resolve) => execFile(/* turbopackIgnore: true */ PYTHON, [path.join(/* turbopackIgnore: true */ ROOT, "scripts", "evals.py"), "evaluator-status", problem.dir, "--json"],
    { timeout: 30000 }, (error, stdout) => {
      try { resolve(error ? { prepared: false, docker: false } : JSON.parse(stdout)); } catch { resolve({ prepared: false, docker: false }); }
    }));
}

// ---------- evaluations ----------

export type Submission = {
  problem: string;
  origin: CatalogProblem["origin"];
  source: "upload" | "example";
  example_case?: string;
  example_truth?: string;
  label?: string;
  inputs_source?: string;
  created_utc: string;
  job: string;
  /** How the work arrived: the workspace form (default) or an agent through MCP. */
  channel?: "workspace" | "mcp";
  /** Identity metadata as reported, never verified: the MCP client's own name and version, and any label the agent passed. */
  reported?: { client?: { name: string; version?: string }; system?: string; version?: string; model?: string };
};

/** Who produced a submission, from metadata as reported (never verified). The explicit system label wins over the MCP
 * client's self-reported name; prepared examples and plain uploads are their own groups. */
export function systemOf(s: Submission): { key: string; name: string; version?: string; model?: string; client?: string; kind: "agent" | "upload" | "example" } {
  if (s.source === "example") return { key: "example", name: "Prepared examples", kind: "example" };
  const r = s.reported;
  const client = r?.client ? `${r.client.name}${r.client.version ? ` ${r.client.version}` : ""}` : undefined;
  if (r?.system) return { key: `system:${r.system}`, name: r.system, version: r.version, model: r.model, client, kind: "agent" };
  if (r?.client) return { key: `client:${r.client.name}`, name: r.client.name, version: r.version ?? r.client.version, model: r.model, client, kind: "agent" };
  return { key: "upload", name: "Uploaded in the workspace", kind: "upload" };
}

export const evaluationsDir = () => path.join(PROJECT!, "evaluations");

export function getEvaluation(id: string) {
  if (!PROJECT || !/^[0-9TZ]+-[0-9a-f]{6}$/.test(id)) return null;
  const dir = path.join(evaluationsDir(), id);
  const submission = readJson<Submission>(path.join(dir, "submission.json"));
  if (!submission) return null;
  const resultRef = fileRef(path.join(dir, "result", "result.json"));
  const error = readJson<{ error?: { kind?: string; message?: string } }>(path.join(dir, "result", "error.json"));
  const inputs = readJson<Fields>(path.join(dir, "inputs.json"));
  return { id, dir, submission, resultRef, error: error?.error ?? null, inputs, job: getJob(submission.job) };
}

export function listEvaluations() {
  if (!PROJECT) return [];
  return listDirectory(evaluationsDir()).filter((e) => e.isDirectory()).map((e) => getEvaluation(e.name))
    .filter((e): e is NonNullable<ReturnType<typeof getEvaluation>> => !!e).sort((a, b) => b.id.localeCompare(a.id));
}

/** The example label belongs to anything the foundation ships as a demonstration. */
/** Shipped with the foundation (starter, demo), unless the project has its own collection of that name. */
export const isExampleCollection = (id: string) => sources().collections[id] === path.join(/* turbopackIgnore: true */ ROOT, "collections", id, "collection.json");
