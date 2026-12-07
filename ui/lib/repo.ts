// Read-only access to the repository's plain files: problems/ (Harbor task folders) and runs/ (Harbor jobs).
// This is the only module that touches the filesystem. It never writes, and it never interprets verdicts:
// pass / fail / unmeasured / measured are shown exactly as the graders recorded them.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { parse as parseToml } from "smol-toml";

export const ROOT = path.resolve(process.env.EVALS_ROOT ?? path.join(process.cwd(), ".."));
const PROBLEMS = path.join(ROOT, "problems");
const RUNS = path.join(ROOT, "runs");

// ---------- types ----------

export type Verdict = "pass" | "fail" | "unmeasured" | "measured" | string;

export type Requirement = { id: string; kind: string; statement: string; origin?: string };

export type Measurement = {
  id: string;
  value?: unknown;
  unit?: string;
  instrument?: string;
  note?: string;
  status?: string;
  [k: string]: unknown;
};

export type VerdictRecord = {
  requirement: string;
  verdict: Verdict;
  value?: number;
  unit?: string;
  basis?: string;
  evidence?: string[];
  conflict?: boolean;
  [k: string]: unknown;
};

export type GraderRecord = {
  problem: string;
  version?: string;
  grader?: string;
  requirements: Requirement[];
  measurements: Measurement[];
  verdicts: VerdictRecord[];
  not_measured?: string[];
  [k: string]: unknown;
};

export type ControlCase = {
  case: string;
  truth?: string;
  expect: Record<string, string>;
  others?: string;
  files: FileEntry[];
  result?: { ok: boolean; mismatches: string[]; verdicts: Record<string, string>; conflicts: string[] };
};

export type ControlsRun = { date_utc?: string; verifier_image_id?: string; all_ok?: boolean } | null;

export type FileEntry = { rel: string; name: string; size: number };

export type Problem = {
  name: string;
  description: string;
  keywords: string[];
  metadata: Record<string, string>;
  family: string;
  version: string;
  parent?: string;
  changes: string[];
  requirements: Requirement[] | null; // declared in tests/grade.py; null if it could not be read
  notMeasured: string[];
  controlsRun: ControlsRun;
  controls: ControlCase[];
  deliverables: string[]; // paths Harbor collects (task.toml artifacts)
  files: { environment: FileEntry[]; solution: FileEntry[]; tests: FileEntry[] };
  agentTimeoutSec?: number;
  network?: { mode?: string; hosts?: string[] };
};

export type Trial = {
  job: string;
  trial: string;
  dir: string; // relative to ROOT
  problem: string;
  agent: string;
  agentVersion?: string;
  model?: string;
  agentKwargs: Record<string, unknown>;
  startedAt?: string;
  finishedAt?: string;
  agentSeconds?: number;
  tokens?: { input?: number; cached?: number; output?: number; costUsd?: number };
  exception?: { type: string; message: string };
  grader: GraderRecord | null;
  deliverables: (FileEntry & { origin: "produced" | "input-unchanged" | "input-modified" })[];
  agentLogs: FileEntry[];
  note?: string; // curator's outcome note from runs/README.md
  launchFailedNote?: string;
};

// ---------- helpers ----------

function readJson<T = any>(p: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8")) as T;
  } catch {
    return null;
  }
}

function listFiles(dir: string, skip: (rel: string) => boolean = () => false): FileEntry[] {
  const out: FileEntry[] = [];
  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(d, e.name);
      const rel = path.relative(ROOT, abs);
      if (e.name === "__pycache__" || skip(rel)) continue;
      if (e.isDirectory()) walk(abs);
      else if (e.isFile()) out.push({ rel, name: path.relative(dir, abs), size: fs.statSync(abs).size });
    }
  };
  walk(dir);
  return out;
}

function sha(p: string) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}

/** "1) a; 2) b; 3) c" -> ["a", "b", "c"]; anything else -> [text]. */
export function splitChanges(text?: string): string[] {
  if (!text) return [];
  const parts = text.split(/(?:^|;\s*)\d+\)\s*/).map((s) => s.trim().replace(/;$/, "")).filter(Boolean);
  return parts.length ? parts : [text];
}

/** Requirements and NOT_MEASURED as declared in tests/grade.py (plain tuples / strings). Best effort. */
function parseGrader(src: string): { requirements: Requirement[] | null; notMeasured: string[] } {
  const block = (name: string) => {
    // One-line list first ("X = [...]"), else a multi-line list closed by "]" at the start of a line.
    const one = src.match(new RegExp(`^${name}\\s*=\\s*\\[(.*)\\]\\s*$`, "m"));
    if (one) return one[1];
    const m = src.match(new RegExp(`^${name}\\s*=\\s*\\[\\s*$([\\s\\S]*?)^\\]`, "m"));
    return m ? m[1] : null;
  };
  const str = String.raw`"((?:[^"\\]|\\.)*)"`;
  const reqBlock = block("REQUIREMENTS");
  let requirements: Requirement[] | null = null;
  if (reqBlock) {
    const tuple = new RegExp(String.raw`\(\s*${str}\s*,\s*${str}\s*,\s*${str}(?:\s*,\s*${str})?`, "g");
    // Graders record origin "original" unless a requirement is introduced by a named change.
    requirements = [...reqBlock.matchAll(tuple)].map((m) => ({ id: m[1], kind: m[2], statement: m[3], origin: m[4] ?? "original" }));
    const origins = src.match(/^ORIGIN\s*=\s*\{([^}]*)\}/m);
    if (origins) {
      for (const m of origins[1].matchAll(new RegExp(`${str}\\s*:\\s*${str}`, "g"))) {
        const r = requirements.find((x) => x.id === m[1]);
        if (r) r.origin = m[2];
      }
    }
    if (!requirements.length) requirements = null;
  }
  const nmBlock = block("NOT_MEASURED");
  const notMeasured = nmBlock ? [...nmBlock.matchAll(new RegExp(str, "g"))].map((m) => m[1]) : [];
  return { requirements, notMeasured };
}

// ---------- problems ----------

export function problemNames(): string[] {
  if (!fs.existsSync(PROBLEMS)) return [];
  return fs
    .readdirSync(PROBLEMS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(PROBLEMS, e.name, "task.toml")))
    .map((e) => e.name)
    .sort();
}

export function getProblem(name: string): Problem | null {
  if (!problemNames().includes(name)) return null;
  const dir = path.join(PROBLEMS, name);
  let toml: any = {};
  try {
    toml = parseToml(fs.readFileSync(path.join(dir, "task.toml"), "utf8"));
  } catch {
    /* an unparsable task.toml still lists its files */
  }
  const md: Record<string, string> = Object.fromEntries(
    Object.entries(toml.metadata ?? {}).map(([k, v]) => [k, String(v)]),
  );
  const graderPath = path.join(dir, "tests", "grade.py");
  const grader = fs.existsSync(graderPath)
    ? parseGrader(fs.readFileSync(graderPath, "utf8"))
    : { requirements: null, notMeasured: [] };

  const controlsDir = path.join(dir, "controls");
  const results = readJson<any>(path.join(controlsDir, "results.json"));
  const byCase = new Map<string, any>((results?.cases ?? []).map((c: any) => [c.case, c]));
  const controls: ControlCase[] = fs.existsSync(controlsDir)
    ? fs
        .readdirSync(controlsDir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && fs.existsSync(path.join(controlsDir, e.name, "expected.json")))
        .map((e) => {
          const exp = readJson<any>(path.join(controlsDir, e.name, "expected.json")) ?? {};
          const r = byCase.get(e.name);
          return {
            case: e.name,
            truth: exp.truth,
            expect: exp.expect ?? {},
            others: exp.others,
            files: listFiles(path.join(controlsDir, e.name), (rel) => rel.endsWith("expected.json")),
            result: r
              ? { ok: !!r.ok, mismatches: r.mismatches ?? [], verdicts: r.verdicts ?? {}, conflicts: r.conflicts ?? [] }
              : undefined,
          };
        })
        .sort((a, b) => a.case.localeCompare(b.case))
    : [];

  const artifacts: any[] = toml.artifacts ?? [];
  return {
    name,
    description: toml.task?.description ?? "",
    keywords: toml.task?.keywords ?? [],
    metadata: md,
    family: md.family ?? name,
    version: md.version ?? "unversioned",
    parent: md.parent,
    changes: splitChanges(md.changes),
    requirements: grader.requirements,
    notMeasured: grader.notMeasured,
    controlsRun: results
      ? { date_utc: results.date_utc, verifier_image_id: results.verifier_image_id, all_ok: results.all_ok }
      : null,
    controls,
    // Named files, or "<folder>/" when the task collects a whole folder.
    deliverables: artifacts.length
      ? artifacts.filter((a) => typeof a === "string").map((a: string) => path.basename(a)).concat(
          artifacts.every((a) => typeof a !== "string") ? artifacts.map((a: { source?: string }) => `everything in ${a.source ?? "?"}/`) : [],
        )
      : [],
    files: {
      environment: listFiles(path.join(dir, "environment")),
      solution: listFiles(path.join(dir, "solution")),
      tests: listFiles(path.join(dir, "tests")),
    },
    agentTimeoutSec: toml.agent?.timeout_sec,
    network: { mode: toml.environment?.network_mode, hosts: toml.environment?.allowed_hosts },
  };
}

export function allProblems(): Problem[] {
  return problemNames()
    .map(getProblem)
    .filter((p): p is Problem => !!p);
}

export function instruction(name: string): string {
  try {
    return fs.readFileSync(path.join(PROBLEMS, name, "instruction.md"), "utf8");
  } catch {
    return "";
  }
}

/** Families: an original plus its versions. Ordered parent-first. */
export function families(problems: Problem[]): { family: string; members: Problem[] }[] {
  const map = new Map<string, Problem[]>();
  for (const p of problems) map.set(p.family, [...(map.get(p.family) ?? []), p]);
  return [...map.entries()].map(([family, members]) => ({
    family,
    members: members.sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || a.name.localeCompare(b.name)),
  }));
}

// ---------- runs ----------

/** Curator notes: first-column job names in runs/README.md tables -> last column text. */
function runNotes(): { outcome: Map<string, string>; failed: Map<string, string> } {
  const outcome = new Map<string, string>();
  const failed = new Map<string, string>();
  let src = "";
  try {
    src = fs.readFileSync(path.join(RUNS, "README.md"), "utf8");
  } catch {
    return { outcome, failed };
  }
  let section = "";
  for (const line of src.split("\n")) {
    if (line.startsWith("## ")) section = line.toLowerCase();
    const m = line.match(/^\|\s*`([^`]+)`\s*\|(.*)\|\s*$/);
    if (!m) continue;
    const cells = m[2].split("|").map((c) => c.trim());
    if (section.includes("failed")) failed.set(m[1], cells.join(" → "));
    else outcome.set(m[1], cells[cells.length - 1]);
  }
  return { outcome, failed };
}

function seconds(a?: string, b?: string) {
  if (!a || !b) return undefined;
  return (Date.parse(b) - Date.parse(a)) / 1000;
}

function readTrial(job: string, trial: string, notes: ReturnType<typeof runNotes>): Trial | null {
  const dir = path.join(RUNS, job, trial);
  const r = readJson<any>(path.join(dir, "result.json"));
  if (!r) return null;
  const problem = path.basename(r.task_id?.path ?? r.task_name ?? "unknown");
  const g = readJson<GraderRecord>(path.join(dir, "verifier", "result.json"));
  const grader = g && Array.isArray(g.verdicts) ? g : null;

  const envDir = path.join(PROBLEMS, problem, "environment");
  const ws = path.join(dir, "artifacts", "workspace");
  const deliverables = listFiles(ws).map((f) => {
    const input = path.join(envDir, f.name);
    const origin: Trial["deliverables"][number]["origin"] = !fs.existsSync(input)
      ? "produced"
      : sha(input) === sha(path.join(ROOT, f.rel))
        ? "input-unchanged"
        : "input-modified";
    return { ...f, origin };
  });

  // Failed-launch notes are keyed by a pattern such as codex-bridge-*-01.
  let launchFailedNote: string | undefined;
  for (const [pat, note] of notes.failed) {
    const re = new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
    if (re.test(job)) launchFailedNote = note;
  }

  const ex = r.exception_info;
  return {
    job,
    trial,
    dir: path.relative(ROOT, dir),
    problem,
    agent: r.agent_info?.name ?? r.config?.agent?.name ?? "unknown",
    agentVersion: r.agent_info?.version,
    model: r.config?.agent?.model_name ?? undefined,
    agentKwargs: r.config?.agent?.kwargs ?? {},
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    agentSeconds: seconds(r.agent_execution?.started_at, r.agent_execution?.finished_at),
    tokens: r.agent_result
      ? {
          input: r.agent_result.n_input_tokens ?? undefined,
          cached: r.agent_result.n_cache_tokens ?? undefined,
          output: r.agent_result.n_output_tokens ?? undefined,
          costUsd: r.agent_result.cost_usd ?? undefined,
        }
      : undefined,
    exception: ex ? { type: ex.exception_type, message: ex.exception_message } : undefined,
    grader,
    deliverables,
    agentLogs: listFiles(path.join(dir, "agent"), (rel) => rel.includes(`${path.sep}sessions${path.sep}`)).concat(
      listFiles(dir).filter((f) => f.name === "trial.log" || f.name === "exception.txt"),
    ),
    note: notes.outcome.get(job),
    launchFailedNote,
  };
}

export function allTrials(): Trial[] {
  if (!fs.existsSync(RUNS)) return [];
  const notes = runNotes();
  const out: Trial[] = [];
  for (const job of fs.readdirSync(RUNS, { withFileTypes: true })) {
    if (!job.isDirectory()) continue;
    for (const t of fs.readdirSync(path.join(RUNS, job.name), { withFileTypes: true })) {
      if (t.isDirectory() && fs.existsSync(path.join(RUNS, job.name, t.name, "result.json"))) {
        const tr = readTrial(job.name, t.name, notes);
        if (tr) out.push(tr);
      }
    }
  }
  return out.sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""));
}

export function getTrial(job: string, trial: string): Trial | null {
  return allTrials().find((t) => t.job === job && t.trial === trial) ?? null;
}

// ---------- files ----------

/** Resolve a repo-relative path for reading, only inside problems/ or runs/. */
export function safePath(rel: string): string | null {
  const abs = path.resolve(ROOT, rel);
  const ok = [PROBLEMS, RUNS].some((base) => abs === base || abs.startsWith(base + path.sep));
  if (!ok || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
  // Refuse symlinks that leave the allowed folders.
  const real = fs.realpathSync(abs);
  if (![PROBLEMS, RUNS].some((base) => real.startsWith(fs.realpathSync(base) + path.sep))) return null;
  return abs;
}

export function taskToml(name: string): string {
  return fs.readFileSync(path.join(PROBLEMS, name, "task.toml"), "utf8");
}
