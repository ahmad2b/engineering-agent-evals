// One evaluation of staged work against one problem: shared by the workspace form (/api/evaluations) and the MCP tool.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { script } from "./actions";
import { evaluatorStatus, startJob, type CatalogProblem, type Submission } from "./project";

/** Record the submission and start `evaluate.py run` on `<dir>/work` as a job. `dir` already holds work/ (and inputs.json, evidence/). */
export async function launchEvaluation(problem: CatalogProblem, id: string, dir: string, submission: Submission) {
  fs.writeFileSync(path.join(dir, "submission.json"), JSON.stringify(submission, null, 2) + "\n");
  const inputs = path.join(dir, "inputs.json");
  const argv = [script("evaluate.py"), "run", problem.dir, path.join(dir, "work"), "--out", path.join(dir, "result"),
    ...(fs.existsSync(inputs) ? ["--inputs", inputs, "--inputs-source", submission.inputs_source ?? ""] : []),
    ...(fs.existsSync(path.join(dir, "evidence")) ? ["--evidence", path.join(dir, "evidence")] : [])];
  const prepared = (await evaluatorStatus(problem)).prepared;
  return startJob({ kind: "evaluate", title: `Evaluate ${problem.name}`, argv, outcome: { evaluation: id, problem: problem.name }, prepared }, id);
}
