import type { NextRequest } from "next/server";
import { act, foundation, Refused, script } from "@/lib/actions";
import { findProblem } from "@/lib/project";
import { PROJECT } from "@/lib/sources";
import { workspaceHref } from "@/lib/workspace";

// Create a collection in the project from catalogue problems, with `evals new-collection`.
export async function POST(request: NextRequest) {
  return act(request, async () => {
    const form = await request.formData();
    const name = String(form.get("name") ?? "").trim();
    if (!name || name.length > 80) throw new Refused("Name the collection (up to 80 characters).");
    const problems = form.getAll("problem").map(String);
    if (!problems.length) throw new Refused("Choose at least one problem.");
    const dirs = problems.map((key) => {
      const p = findProblem(key);
      if (!p) throw new Refused(`Unknown problem: ${key}`, 404);
      return p.name;
    });
    const out = await foundation([script("evals.py"), "new-collection", name, ...dirs.flatMap((d) => ["--problem", d]),
      "--project", PROJECT!, "--json"]);
    const { collection } = JSON.parse(out) as { collection: string };
    return workspaceHref({ collection });
  });
}
