// The MCP surface for agents running on this machine: a thin layer over the workspace's existing operations.
// Files never pass through the model: the agent hands over a folder path, and inputs come back as a folder path.
// Results are returned only by get_result and compare, which the agent should call when its user asks.
import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { foundation, Refused, script } from "./actions";
import { authoringStatus, lint, ownProblem, RESERVED } from "./authoring";
import { launchEvaluation } from "./evaluation-run";
import { activeJob, Busy, catalogue, docker, evaluationsDir, findProblem, getEvaluation, newId, problemKey,
  qualificationText, startJob, type CatalogProblem, type Submission } from "./project";
import { presentation } from "./presentation";
import { compareResults } from "./results";
import { PROJECT, ROOT } from "./sources";

const MAX_FILES = 2000;
const MAX_BYTES = 100 * 1024 * 1024;
const SKIPPED = new Set([".git"]);  // version-control metadata is never part of the work

const workspace = (route: string) => `http://127.0.0.1:${process.env.EVALS_PORT}${route}`;
const json = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const failure = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });

/** Expected refusals become tool errors the agent can act on; anything else is logged and reported briefly. */
async function guarded<T>(body: () => Promise<T>) {
  try {
    return json(await body());
  } catch (error) {
    if (error instanceof Refused || error instanceof Busy) return failure(error.message);
    console.error(error);
    return failure("The operation failed unexpectedly. Check the terminal running ./evals start.");
  }
}

function problemOrRefuse(key: string): CatalogProblem {
  const p = findProblem(key);
  if (!p) throw new Refused(`Unknown problem "${key}". Call list_problems for the available names.`);
  return p;
}

const real = (p: string) => { try { return fs.realpathSync(/* turbopackIgnore: true */ p); } catch { return null; } };
const inside = (child: string, parent: string | null) => !!parent && (child === parent || child.startsWith(parent + path.sep));

/**
 * Copy an agent's work folder into a new evaluation. Restricted to folders under the user's home or the temporary
 * directory, never the foundation checkout or the evaluation project (which hold graders and results). Symbolic links
 * and special files are refused; .git is skipped; file count and size are capped.
 */
function copyWork(source: string, target: string) {
  if (!path.isAbsolute(source)) throw new Refused("Give the absolute path of the folder that holds your deliverables.");
  const src = real(source);
  if (!src || !fs.statSync(/* turbopackIgnore: true */ src).isDirectory()) throw new Refused(`Not a folder: ${source}`);
  const roots = [os.homedir(), os.tmpdir(), "/tmp"].map(real);
  if (!roots.some((r) => inside(src, r) && src !== r)) throw new Refused("The work folder must be inside your home folder or the temporary folder.");
  if (inside(src, real(ROOT)) || inside(src, real(PROJECT!))) {
    throw new Refused("Work outside the evaluation foundation and the evaluation project folder, then submit that folder.");
  }
  let files = 0;
  let bytes = 0;
  const walk = (from: string, to: string) => {
    fs.mkdirSync(/* turbopackIgnore: true */ to, { recursive: true });
    for (const entry of fs.readdirSync(/* turbopackIgnore: true */ from, { withFileTypes: true })) {
      if (SKIPPED.has(entry.name)) continue;
      const a = path.join(from, entry.name);
      const b = path.join(to, entry.name);
      const stat = fs.lstatSync(/* turbopackIgnore: true */ a);
      if (stat.isSymbolicLink()) throw new Refused(`Symbolic links are not accepted: ${path.relative(src, a)}. Copy the file itself.`);
      if (stat.isDirectory()) walk(a, b);
      else if (stat.isFile()) {
        files += 1;
        bytes += stat.size;
        if (files > MAX_FILES) throw new Refused(`Too many files: the limit is ${MAX_FILES}.`);
        if (bytes > MAX_BYTES) throw new Refused(`Too large: the limit is ${MAX_BYTES / 1024 / 1024} MiB.`);
        fs.copyFileSync(/* turbopackIgnore: true */ a, /* turbopackIgnore: true */ b, fs.constants.COPYFILE_EXCL);
      } else throw new Refused(`Not a regular file: ${path.relative(src, a)}`);
    }
  };
  walk(src, target);
  if (!files) throw new Refused("The folder is empty. Put your deliverables in it first.");
}

function summary(p: CatalogProblem) {
  const v = presentation(p.name, { description: p.description, keywords: p.keywords, parameterised: !!p.inputs });
  return { problem: problemKey(p), title: v.title, objective: v.objective, origin: p.origin === "library" ? "library" : "yours",
    deliverables: p.deliverables.filter((d) => !d.startsWith("everything")), evaluator: qualificationText(p.record).short };
}

type Result = {
  problem: { name: string; version: string };
  requirements: { id: string; kind: string; statement: string; basis?: unknown }[];
  measurements?: { id: string; quantity?: string; value?: unknown; unit?: string; instrument?: string; status?: string }[];
  verdicts: { requirement: string; verdict: string; evidence?: string; basis?: string; measurements?: string[] }[];
  not_measured?: string[];
};

function evaluationOrRefuse(id: string) {
  const e = getEvaluation(id);
  if (!e) throw new Refused(`Unknown evaluation "${id}".`);
  return e;
}

/** The authoring guide as text (the engineering-eval-problem skill and its references), so any MCP client can use it
 * without installing a skill or reading files outside its own folder. */
function authoringGuide() {
  const dir = path.join(ROOT, "skills", "engineering-eval-problem");
  const body = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
  const refs = ["grader-and-controls.md", "report.md"].map((f) =>
    `\n\n---\n\n<!-- references/${f} -->\n\n${fs.readFileSync(path.join(dir, "references", f), "utf8").trim()}`);
  return body + refs.join("");
}

/** One MCP server per session; `client` is the MCP client's self-reported name and version (metadata, not identity). */
export function createServer(client: () => { name: string; version?: string } | undefined) {
  const server = new McpServer({ name: "engineering-evals", version: "1.0.0" }, {
    instructions: "Engineering Intelligence Evals runs on this machine. Use list_problems and get_problem to read a task, solve it "
      + "in your own environment and in a folder outside the evaluation project, then submit_work with that folder's path. "
      + "An independent evaluator checks the delivered files; you get a receipt, not a verdict. Call get_result or compare only "
      + "when your user asks for results. To write one of the user's own problems, call get_authoring_guide first and follow "
      + "it; the authoring tools (create_problem, validate_problem, qualify_problem, problem_status) manage those problems.",
  });

  server.registerTool("list_problems", {
    description: "List the engineering problems available for evaluation: library problems and the user's own.",
    inputSchema: z.object({}),
  }, async () => guarded(async () => ({ problems: catalogue().map(summary) })));

  server.registerTool("get_problem", {
    description: "Get one problem's task material: the statement exactly as written, its input files (copied to a local folder), "
      + "and the deliverables to submit, relative to your work folder. Never includes the evaluator, reference solution or samples. "
      + "Tools, paths and locations named in the statement come from the problem's reference environment. Suggested tools, "
      + "when listed, are optional.",
    inputSchema: z.object({ problem: z.string().describe("A problem name from list_problems") }),
  }, async ({ problem }) => guarded(async () => {
    const p = problemOrRefuse(problem);
    const dest = path.join(PROJECT!, ".evals", "material", `${newId()}-${p.name}`);
    const material = JSON.parse(await foundation([script("evals.py"), "tasks", "material", p.dir, dest]));
    return { ...material, problem: problemKey(p),
      how_to_submit: "Create a folder outside the evaluation project, place the deliverables in it at the listed relative paths, "
        + "and call submit_work with the folder's absolute path. Input files are listed with the location the statement refers to." };
  }));

  server.registerTool("submit_work", {
    description: "Submit a folder of deliverables for independent evaluation against one problem. The folder is copied; it must be "
      + "under your home or temporary folder and outside the evaluation project. Returns an evaluation id and a workspace link, "
      + "not a verdict. One evaluation runs at a time: if another is running, wait and submit again.",
    inputSchema: z.object({
      problem: z.string().describe("A problem name from list_problems"),
      path: z.string().describe("Absolute path of the folder holding the deliverables"),
      system: z.string().max(80).optional().describe("The agent name the user gave you, if any. Shown in the workspace as reported."),
      label: z.string().max(120).optional().describe("A free-text note shown with the evaluation"),
    }),
  }, async ({ problem, path: source, system, label }) => guarded(async () => {
    const p = problemOrRefuse(problem);
    const running = activeJob();
    if (running) throw new Busy(`Another evaluation is running (${running.title}). Submit again when it finishes.`);
    if (!(await docker()).ok) throw new Refused("Docker is not available on this machine, so the evaluator cannot run. Ask the user to start Docker.");
    const id = newId();
    const dir = path.join(evaluationsDir(), id);
    fs.mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true });
    try {
      copyWork(source, path.join(dir, "work"));
      const reported: Submission["reported"] = { client: client(),
        ...(system ? { system } : {}) };
      const submission: Submission = { problem: p.name, origin: p.origin, source: "upload", channel: "mcp", reported,
        created_utc: new Date().toISOString(), job: id, ...(label ? { label } : {}) };
      await launchEvaluation(p, id, dir, submission);
    } catch (error) {
      fs.rmSync(/* turbopackIgnore: true */ dir, { recursive: true, force: true });
      throw error;
    }
    return { evaluation: id, status: "evaluating", workspace: workspace(`/evaluate/${id}`),
      note: "The result is reviewed in the workspace. Call get_result only if your user asks for it." };
  }));

  server.registerTool("get_status", {
    description: "Whether an evaluation is still running, finished or failed. Does not return the verdicts.",
    inputSchema: z.object({ evaluation: z.string() }),
  }, async ({ evaluation }) => guarded(async () => {
    const e = evaluationOrRefuse(evaluation);
    const status = e.resultRef ? "finished" : e.error ? "failed" : e.job?.status === "running" ? "running" : (e.job?.status ?? "unknown");
    return { evaluation, problem: e.submission.problem, status, ...(e.error ? { error: e.error.message } : {}), workspace: workspace(`/evaluate/${evaluation}`) };
  }));

  server.registerTool("get_result", {
    description: "Requirement-level verdicts, measurements and evidence for one evaluation. Call this only when your user explicitly "
      + "asks for the result; do not use it to retry or self-correct on your own.",
    inputSchema: z.object({ evaluation: z.string() }),
  }, async ({ evaluation }) => guarded(async () => {
    const e = evaluationOrRefuse(evaluation);
    const file = path.join(evaluationsDir(), evaluation, "result", "result.json");
    if (!fs.existsSync(/* turbopackIgnore: true */ file)) throw new Refused(e.error ? `The evaluation failed: ${e.error.message}` : "No result yet. Check get_status.");
    const r = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")) as Result;
    const reqs = new Map(r.requirements.map((x) => [x.id, x]));
    const meas = new Map((r.measurements ?? []).map((m) => [m.id, m]));
    return {
      evaluation, problem: r.problem,
      requirements: r.verdicts.map((v) => ({
        id: v.requirement, kind: reqs.get(v.requirement)?.kind, statement: reqs.get(v.requirement)?.statement, verdict: v.verdict,
        ...(v.evidence ? { evidence: v.evidence } : {}), ...(v.basis ? { method: v.basis } : {}),
        ...(v.measurements?.length ? { measurements: v.measurements.map((id) => meas.get(id)).filter(Boolean) } : {}),
      })),
      not_measured: r.not_measured ?? [],
      workspace: workspace(`/evaluate/${evaluation}`),
    };
  }));

  server.registerTool("compare", {
    description: "Compare two evaluations of the same problem requirement by requirement. Call only when your user asks.",
    inputSchema: z.object({ baseline: z.string(), candidate: z.string() }),
  }, async ({ baseline, candidate }) => guarded(async () => {
    const a = evaluationOrRefuse(baseline);
    const b = evaluationOrRefuse(candidate);
    if (!a.resultRef || !b.resultRef) throw new Refused("Both evaluations need a result first.");
    const comparison = await compareResults(a.resultRef, b.resultRef);
    if (!comparison) throw new Refused("These results cannot be compared.");
    return { baseline, candidate, ...comparison, workspace: workspace(`/evaluate/${candidate}`) };
  }));

  // ---------- authoring: the user's own problems ----------

  server.registerTool("get_authoring_guide", {
    description: "How to turn an engineering brief, specification or past job into a qualified evaluation problem: the workflow, "
      + "the grader and sample conventions, and the report to give the user. Read it before create_problem.",
    inputSchema: z.object({}),
  }, async () => guarded(async () => ({ guide: authoringGuide() })));

  server.registerTool("create_problem", {
    description: "Create one of the user's own problems from the working template. Returns its folder: edit the files there with your "
      + "own file tools (instruction.md, tests/requirements.json, tests/grade.py, tests/Dockerfile, task.toml, controls/). "
      + "Call get_authoring_guide first and follow it.",
    inputSchema: z.object({ name: z.string().describe("Lowercase words joined by hyphens, e.g. bracket-stiffness") }),
  }, async ({ name }) => guarded(async () => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 63) throw new Refused("Use a short lowercase name with hyphens, such as bracket-stiffness.");
    if (RESERVED.has(name)) throw new Refused(`"${name}" is reserved. Choose another name.`);
    if (ownProblem(name)) throw new Refused("A problem with this name already exists.");
    const dir = path.join(PROJECT!, "problems", name);
    await foundation([script("new_problem.py"), dir]);
    return { problem: `project/${name}`, folder: dir, workspace: workspace(`/author/${name}`),
      authoring_guide: path.join(ROOT, "skills", "engineering-eval-problem", "SKILL.md"),
      evaluation_helper: path.join(ROOT, "shared", "evalkit.py"),
      next: "Replace the template's example content (statement, requirements with basis, grader, references, samples), "
        + "then call validate_problem and qualify_problem. Do not solve the problem in this session." };
  }));

  server.registerTool("validate_problem", {
    description: "Check one of the user's own problems for structural mistakes without running anything (lint).",
    inputSchema: z.object({ name: z.string() }),
  }, async ({ name }) => guarded(async () => {
    const p = ownProblem(name);
    if (!p) throw new Refused(`Unknown problem "${name}" in the user's project.`);
    return await lint(p);
  }));

  server.registerTool("qualify_problem", {
    description: "Run the problem's evaluator on every grader test (known-good and deliberately wrong answers) in controls/ and record whether each reaches its expected outcome. "
      + "Runs as a job; poll problem_status. One job runs at a time.",
    inputSchema: z.object({ name: z.string() }),
  }, async ({ name }) => guarded(async () => {
    const p = ownProblem(name);
    if (!p) throw new Refused(`Unknown problem "${name}" in the user's project.`);
    if (!p.controls.length) throw new Refused("Add at least one grader test under controls/ first.");
    if (!(await docker()).ok) throw new Refused("Docker is not available. Ask the user to start Docker.");
    const job = startJob({ kind: "qualify", title: `Qualify ${name}`, argv: [script("check_controls.py"), p.dir], outcome: { problem: `project/${name}` } });
    return { job: job.id, status: "running", workspace: workspace(`/jobs/${job.id}`) };
  }));

  server.registerTool("problem_status", {
    description: "One of the user's own problems: draft, qualified or changed since qualification, the per-sample qualification "
      + "outcome, and whether a qualification job is running.",
    inputSchema: z.object({ name: z.string() }),
  }, async ({ name }) => guarded(async () => {
    const p = ownProblem(name);
    if (!p) throw new Refused(`Unknown problem "${name}" in the user's project.`);
    const running = activeJob();
    return { problem: `project/${name}`, ...authoringStatus(p), evaluator: qualificationText(p.record).long,
      samples: p.controls.map((c) => ({ name: c.name, intent: c.intent })),
      qualification_running: running?.kind === "qualify" && running.outcome.problem === `project/${name}`,
      workspace: workspace(`/author/${name}`) };
  }));

  return server;
}
