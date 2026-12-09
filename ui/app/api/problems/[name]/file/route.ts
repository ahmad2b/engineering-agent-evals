import type { NextRequest } from "next/server";
import { act, Refused } from "@/lib/actions";
import { editable, ownProblem, writeProblemFile } from "@/lib/authoring";

// Save one editable file of your own problem. JSON and TOML are parsed first; invalid content is not written.
export async function POST(request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  return act(request, async () => {
    const { name } = await params;
    const problem = ownProblem(name);
    if (!problem) throw new Refused("Unknown problem.", 404);
    const form = await request.formData();
    const file = String(form.get("file") ?? "");
    if (!editable(file)) throw new Refused("This file is not editable in the workspace.");
    writeProblemFile(problem, file, String(form.get("content") ?? ""));
    return `/author/${name}/edit?${new URLSearchParams({ file, saved: String(Date.now()) })}`;
  });
}
