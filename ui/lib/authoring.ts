// Authoring your own problems in the workspace. A problem stays a folder of files in your project: the UI reads and
// writes those same files, so editing here and in a code editor are the same thing. Library problems are never written.
import "server-only";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parse as parseToml } from "smol-toml";
import { Refused, script } from "./actions";
import { findProblem, PYTHON, type CatalogProblem } from "./project";
import { PROJECT, ROOT } from "./sources";

/** The files the workspace edits, in the order an author fills them in. The grader (tests/grade.py) is code: edit it in your editor. */
export const EDITABLE = [
  { file: "instruction.md", label: "Brief", purpose: "The required outcome, inputs, deliverables and formats. State what must be achieved, not which software to use.", advanced: false },
  { file: "tests/requirements.json", label: "Requirements", purpose: "Each check by id: gate (must pass), reporting, process or objective, with its limit and its basis.", advanced: false },
  { file: "tests/parameters.json", label: "Evaluator data", purpose: "Trusted values the grader reads, such as material data and reference values.", advanced: false },
  { file: "tests/Dockerfile", label: "Evaluator toolbox", purpose: "The software the evaluator measures with, pinned.", advanced: false },
  { file: "task.toml", label: "Settings", purpose: "Description, deliverables, optional suggested tools, time limits and resources.", advanced: false },
  { file: "environment/Dockerfile", label: "Reference environment", purpose: "Optional. A default environment for sandboxed runs; agents that connect use their own environment and tools.", advanced: true },
  { file: "solution/solve.sh", label: "Reference solution", purpose: "Optional. A script that writes a known-good answer, for sandboxed oracle runs.", advanced: true },
] as const;

export const GRADER = "tests/grade.py";
const MAX_BYTES = 1024 * 1024;
export const RESERVED = new Set(["new"]);

/** One of your own problems, by name. Library problems are not editable here. */
export function ownProblem(name: string): CatalogProblem | null {
  const p = findProblem(`project/${name}`);
  return p && p.origin === "project" ? p : null;
}

export function editable(file: string) {
  return EDITABLE.find((e) => e.file === file) ?? null;
}

export function readProblemFile(p: CatalogProblem, file: string): string | null {
  try { return fs.readFileSync(path.join(p.dir, file), "utf8"); } catch { return null; }
}

/** Refuse content that would break the problem's own parsers before anything is written. */
function validate(file: string, content: string) {
  if (Buffer.byteLength(content) > MAX_BYTES) throw new Refused("The file is larger than 1 MiB.");
  if (file.endsWith(".json")) {
    try { JSON.parse(content); } catch (e) { throw new Refused(`Not saved: the JSON is not valid (${(e as Error).message}).`); }
  }
  if (file.endsWith(".toml")) {
    try { parseToml(content); } catch (e) { throw new Refused(`Not saved: the TOML is not valid (${(e as Error).message.split("\n")[0]}).`); }
  }
}

/** Replace one editable file atomically, keeping its permissions (solve.sh stays executable). */
export function writeProblemFile(p: CatalogProblem, file: string, content: string) {
  if (!editable(file)) throw new Refused("This file is not editable in the workspace.");
  if (!PROJECT || !p.dir.startsWith(path.join(PROJECT, "problems") + path.sep)) throw new Refused("Only your own problems can be edited.", 403);
  validate(file, content);
  const target = path.join(p.dir, file);
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw new Refused("Refused: the target is not a regular file.");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content.replace(/\r\n/g, "\n"), { mode: stat ? stat.mode & 0o777 : 0o644 });
  fs.renameSync(tmp, target);
}

/** The foundation's lint: reads the files without running anything. Fast enough to run on every page load. */
export function lint(p: CatalogProblem): Promise<{ ok: boolean; lines: string[] }> {
  return new Promise((resolve) => execFile(/* turbopackIgnore: true */ PYTHON, [script("lint_problem.py"), p.dir],
    { cwd: /* turbopackIgnore: true */ ROOT, timeout: 20000 }, (error, stdout, stderr) => {
      const lines = `${stdout}\n${stderr}`.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() && !/zoxide|_ZO_|ensure that|issue/i.test(l));
      resolve({ ok: !error, lines });
    }));
}

/** Where the problem stands: draft until qualified, and out of date when files changed after the last qualification. */
export function authoringStatus(p: CatalogProblem) {
  const recordFile = path.join(p.dir, "controls", "results.json");
  const recorded = fs.statSync(recordFile, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  if (!p.record || !recorded) return { state: "draft" as const, label: "Draft · not qualified", changed: [] as string[] };
  const changed: string[] = [];
  const walk = (dir: string, rel = "") => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      // Sidecars outside the problem's identity (scripts/evidence.py problem_identity) never make it stale.
      if (r === "controls/results.json" || r === "views" || r === "lineage.md" || e.name.startsWith(".") || e.name === "__pycache__") continue;
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else if (e.isFile() && fs.statSync(path.join(dir, e.name)).mtimeMs > recorded) changed.push(r);
    }
  };
  walk(p.dir);
  if (changed.length) return { state: "stale" as const, label: "Changed since qualification", changed };
  return { state: "qualified" as const, label: "Qualified", changed };
}

export type Expectation = "pass" | "fail" | "unmeasured";
