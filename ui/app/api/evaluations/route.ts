import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { act, discard, formInputs, foundation, Refused, script, uploads, writeUpload } from "@/lib/actions";
import { activeJob, Busy, docker, evaluationsDir, evaluatorStatus, findProblem, newId, startJob, type Submission } from "@/lib/project";

// Evaluate example work (a control case) or uploaded work against one catalogue problem, with `evaluate.py run`.
export async function POST(request: NextRequest) {
  return act(request, async () => {
    const form = await request.formData();
    const problem = findProblem(String(form.get("problem") ?? ""));
    if (!problem) throw new Refused("Unknown problem.", 404);
    const running = activeJob();
    if (running) throw new Busy(`Another job is running: ${running.title}. Wait for it to finish.`);
    const engine = await docker();
    if (!engine.ok) throw new Refused("Docker is not available, so nothing can be evaluated yet. Start Docker, then try again. Browsing does not need it.", 503);

    const id = newId();
    const dir = path.join(evaluationsDir(), id);
    const source = form.get("source") === "example" ? "example" : "upload";
    const label = String(form.get("label") ?? "").trim().slice(0, 120);
    const submission: Submission = { problem: problem.name, origin: problem.origin, source, created_utc: new Date().toISOString(), job: id,
      ...(label ? { label } : {}) };
    try {
      if (source === "example") {
        const name = String(form.get("case") ?? "");
        const control = problem.controls.find((c) => c.name === name);
        if (!control) throw new Refused("Choose one of this problem's example cases.");
        await foundation([script("evals.py"), "example-work", problem.dir, name, dir]);
        Object.assign(submission, { example_case: name, example_truth: control.truth });
      } else {
        fs.mkdirSync(dir, { recursive: false });
        await writeUpload(uploads(form, "files"), path.join(dir, "work"));
      }
      const own = problem.inputs && form.get("instance") === "own" ? formInputs(form, problem.inputs) : null;
      if (own) {
        if (!Object.keys(own).length) throw new Refused("Enter the instance inputs, or use the problem's own instance.");
        fs.writeFileSync(path.join(dir, "inputs.json"), JSON.stringify(own, null, 2) + "\n");
      } else if (source === "upload" || form.get("instance") === "problem") {
        fs.rmSync(path.join(dir, "inputs.json"), { force: true });  // the example's own inputs are kept only if not overridden
      }
      const inputsSource = own ? String(form.get("inputs_source") ?? "").trim().slice(0, 200) || "entered in the workspace"
        : fs.existsSync(path.join(dir, "inputs.json")) ? `example case ${submission.example_case}` : "";
      if (inputsSource) submission.inputs_source = inputsSource;
      fs.writeFileSync(path.join(dir, "submission.json"), JSON.stringify(submission, null, 2) + "\n");
      const argv = [script("evaluate.py"), "run", problem.dir, path.join(dir, "work"), "--out", path.join(dir, "result"),
        ...(fs.existsSync(path.join(dir, "inputs.json")) ? ["--inputs", path.join(dir, "inputs.json"), "--inputs-source", inputsSource] : []),
        ...(fs.existsSync(path.join(dir, "evidence")) ? ["--evidence", path.join(dir, "evidence")] : [])];
      const prepared = (await evaluatorStatus(problem)).prepared;
      startJob({ kind: "evaluate", title: `Evaluate ${problem.name}`, argv, outcome: { evaluation: id, problem: problem.name }, prepared }, id);
    } catch (error) {
      if (!fs.existsSync(path.join(dir, "result"))) discard(dir);
      throw error;
    }
    return `/evaluate/${id}`;
  });
}
