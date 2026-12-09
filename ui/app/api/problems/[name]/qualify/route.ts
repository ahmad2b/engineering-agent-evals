import type { NextRequest } from "next/server";
import { act, Refused, script } from "@/lib/actions";
import { ownProblem } from "@/lib/authoring";
import { docker, startJob } from "@/lib/project";

// Qualify your own problem: run its evaluator on every sample answer with `check_controls.py`, which writes controls/results.json.
export async function POST(request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  return act(request, async () => {
    const { name } = await params;
    const problem = ownProblem(name);
    if (!problem) throw new Refused("Unknown problem.", 404);
    if (!problem.controls.length) throw new Refused("Add at least one sample answer first.");
    if (!(await docker()).ok) throw new Refused("Docker is not available. Start Docker, then try again.", 503);
    const job = startJob({ kind: "qualify", title: `Qualify ${name}`, argv: [script("check_controls.py"), problem.dir],
      outcome: { problem: `project/${name}` } });
    return `/jobs/${job.id}`;
  });
}
