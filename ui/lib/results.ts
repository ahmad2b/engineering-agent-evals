// Every recorded result for one problem, wherever it was recorded, labelled by where it came from.
// Results are read as recorded; comparison decisions come from the foundation (./evals compare-results).
import "server-only";
import { execFile } from "node:child_process";
import { cache } from "react";
import path from "node:path";
import { allGradings, type GraderRecord } from "./repo";
import { listEvaluations, PYTHON, systemOf } from "./project";
import { fileRef, ROOT, safePath, sources } from "./sources";
import { trialHref } from "./summary";
import { collectionRuns, entryResult, loadCollection, resultFromRef, workspaceHref } from "./workspace";

/** Historical agent executions, prepared example work, and the adopter's own work are never mixed without a label. */
export type Origin = "own" | "example" | "historical";
export const ORIGIN_LABEL: Record<Origin, string> = { own: "Your work", example: "Example work", historical: "Recorded agent run" };

export type ResultItem = {
  problem: string;
  id: string;            // the result file's logical reference
  origin: Origin;
  source: string;        // where it was recorded, in words
  system: string;        // who or what produced the work
  version?: string;
  date?: string;
  record: GraderRecord;
  href: string;          // the full record page
  note?: string;
};

const basename = (p: string) => path.basename(p);

export const problemResults = (problem: string) => allResults().filter((r) => r.problem === problem);

/** One pass over every source per request. */
export const allResults = cache((): ResultItem[] => {
  const items: ResultItem[] = [];
  for (const t of allGradings().filter((t) => t.grader)) {
    const problem = t.problem;
    const g = t.gradings.find((x) => x.id === t.grading);
    const id = g ? fileRef(path.join(ROOT, g.rel)) : null;
    if (!id) continue;
    items.push({ problem, id, origin: "historical", source: "Agent trial (research)", system: [t.agent, t.model?.split("/").pop()].filter(Boolean).join(" · "),
      date: t.startedAt, record: t.grader!, href: trialHref(t),
      note: t.grading !== "verifier" ? `re-graded against this problem (${t.grading})` : undefined });
  }
  for (const key of Object.keys(sources().collections)) {
    const collection = loadCollection(key);
    if (!collection) continue;
    const entries = collection.entries;
    const own = path.dirname(collection.manifest).startsWith(path.join(ROOT, "collections")) ? false : true;
    for (const run of collectionRuns(collection)) {
      for (const e of entries) {
        const row = run.data.entries.find((r) => r.id === e.entryId);
        const found = row ? entryResult(run, row) : null;
        if (!found) continue;
        const problem = basename(e.dir);
        items.push({ problem, id: found.ref, origin: own ? "own" : "historical",
          source: own ? `Collection “${collection.name}”` : "Starter collection (agent outputs re-evaluated)",
          system: run.data.system.name, version: run.data.system.version, date: run.data.date_utc, record: found.result,
          href: workspaceHref({ file: found.ref, collection: key, run: run.id }, "/result"),
          note: e.entryId !== problem ? `entry ${e.entryId}` : undefined });
      }
    }
  }
  for (const e of listEvaluations().filter((x) => x.resultRef)) {
    const problem = e.submission.problem;
    const record = resultFromRef(e.resultRef!);
    if (!record) continue;
    const example = e.submission.source === "example";
    const who = systemOf(e.submission);
    items.push({ problem, id: e.resultRef!, origin: example ? "example" : "own", source: example ? "Example evaluation" : who.kind === "agent" ? "Submitted by an agent" : "Your evaluation",
      system: example ? `Control case ${e.submission.example_case}` : who.kind === "agent" ? who.name : e.submission.label || "Your work",
      version: who.kind === "agent" ? who.version : undefined, date: e.submission.created_utc,
      record, href: `/evaluate/${e.id}`, ...(e.submission.label && who.kind === "agent" ? { note: e.submission.label } : {}) });
  }
  const order: Record<Origin, number> = { own: 0, example: 1, historical: 2 };
  return items.sort((a, b) => order[a.origin] - order[b.origin] || (b.date ?? "").localeCompare(a.date ?? ""));
});

export type RequirementChange = { requirement: string; kind?: string; baseline: string | null; candidate: string | null; change: string };
export type ResultComparison = { status: string; notes: string[]; requirements: RequirementChange[] };

/** The foundation decides what changed: `./evals compare-results`, i.e. collection.compare_entry. */
export function compareResults(a: string, b: string): Promise<ResultComparison | null> {
  const first = safePath(a);
  const second = safePath(b);
  if (!first || !second) return Promise.resolve(null);
  return new Promise((resolve) => execFile(/* turbopackIgnore: true */ PYTHON, [path.join(/* turbopackIgnore: true */ ROOT, "scripts", "evals.py"), "compare-results", first, second],
    { timeout: 30000 }, (error, stdout) => {
      try { resolve(error ? null : JSON.parse(stdout)); } catch { resolve(null); }
    }));
}

export type VersionSide = { attempts: number; passed: number; verdicts: (string | null)[]; values?: (number | null)[] };
export type VersionComparison = {
  contract: string;
  a: { systems: string[]; runs: string[] }; b: { systems: string[]; runs: string[] };
  differing_conditions: string[];
  entries: { id: string; status: string; notes: string[];
    a: { attempts: number; evaluated: number; no_output: number; not_evaluated: number };
    b: { attempts: number; evaluated: number; no_output: number; not_evaluated: number };
    requirements: { requirement: string; kind: string; statement?: string; change: string; direction?: string; a: VersionSide; b: VersionSide }[] }[];
};

/** Two versions' attempts compared by the foundation (collection.compare_versions): pass counts and change classes. */
export function compareVersions(a: string[], b: string[]): Promise<VersionComparison | null> {
  return new Promise((resolve) => execFile(/* turbopackIgnore: true */ PYTHON,
    [path.join(/* turbopackIgnore: true */ ROOT, "scripts", "collection.py"), "compare-versions", "--a", ...a, "--b", ...b],
    { timeout: 60000, maxBuffer: 32 * 1024 * 1024 }, (error, stdout) => {
      try { resolve(error ? null : JSON.parse(stdout)); } catch { resolve(null); }
    }));
}

/** Gate verdict counts, as words, never as a score. */
export function gateCounts(g: GraderRecord) {
  const kinds = new Map(g.requirements.map((r) => [r.id, r.kind]));
  const gates = g.verdicts.filter((v) => kinds.get(v.requirement) === "gate");
  const count = (v: string) => gates.filter((x) => x.verdict === v).length;
  return { total: gates.length, pass: count("pass"), fail: count("fail"), unmeasured: gates.length - count("pass") - count("fail") };
}

export const qualificationOf = (g: GraderRecord) =>
  (g.evaluation as { qualification?: { status?: string } } | undefined)?.qualification?.status;
