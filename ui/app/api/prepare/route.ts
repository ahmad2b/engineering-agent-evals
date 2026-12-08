import type { NextRequest } from "next/server";
import { act, Refused, script } from "@/lib/actions";
import { docker, findProblem, startJob } from "@/lib/project";

// Build a problem's evaluator image in advance with `evaluate.py build`, so the first evaluation does not wait for it.
export async function POST(request: NextRequest) {
  return act(request, async () => {
    const form = await request.formData();
    const problem = findProblem(String(form.get("problem") ?? ""));
    if (!problem) throw new Refused("Unknown problem.", 404);
    if (!(await docker()).ok) throw new Refused("Docker is not available. Start Docker, then try again.", 503);
    const job = startJob({ kind: "prepare", title: `Prepare evaluator for ${problem.name}`,
      argv: [script("evaluate.py"), "build", problem.dir], outcome: { problem: problem.name } });
    return `/jobs/${job.id}`;
  });
}
