import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { act, Refused, script } from "@/lib/actions";
import { newId, SLUG, startJob } from "@/lib/project";
import { PROJECT } from "@/lib/sources";
import { collectionRuns, loadCollection } from "@/lib/workspace";

// Compare two runs of a project collection with `collection.py compare` under the default like-for-like policy.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return act(request, async () => {
    const { id } = await params;
    const collection = SLUG.test(id) ? loadCollection(id) : null;
    const home = path.join(PROJECT!, "collections", id);
    if (!collection || path.dirname(collection.manifest) !== home) throw new Refused("Only collections in your project can be compared here.", 404);
    const form = await request.formData();
    const runs = collectionRuns(collection);
    const baseline = runs.find((r) => r.id === form.get("baseline"));
    const candidate = runs.find((r) => r.id === form.get("candidate"));
    if (!baseline || !candidate) throw new Refused("Choose a baseline run and a candidate run.");
    if (baseline.id === candidate.id) throw new Refused("Choose two different runs.");
    const jobId = newId();
    const out = path.join(home, "comparisons", `${jobId}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    startJob({ kind: "compare", title: `Compare ${baseline.data.system.version} with ${candidate.data.system.version} on ${collection.name}`,
      argv: [script("collection.py"), "compare", baseline.dir, candidate.dir, "--out", out],
      outcome: { collection: id, comparison: out } }, jobId);
    return `/jobs/${jobId}`;
  });
}
