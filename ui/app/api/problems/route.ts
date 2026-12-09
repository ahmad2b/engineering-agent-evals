import path from "node:path";
import type { NextRequest } from "next/server";
import { act, foundation, Refused, script } from "@/lib/actions";
import { RESERVED, ownProblem } from "@/lib/authoring";
import { PROJECT } from "@/lib/sources";

// Create one of your own problems from the working template, with the foundation's `new_problem.py`.
export async function POST(request: NextRequest) {
  return act(request, async () => {
    const form = await request.formData();
    const name = String(form.get("name") ?? "").trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 63) throw new Refused("Use a short lowercase name with hyphens, such as boat-hull.");
    if (RESERVED.has(name)) throw new Refused(`"${name}" is reserved. Choose another name.`);
    if (ownProblem(name)) throw new Refused("You already have a problem with this name.", 409);
    await foundation([script("new_problem.py"), path.join(PROJECT!, "problems", name)]);
    return `/author/${name}`;
  });
}
