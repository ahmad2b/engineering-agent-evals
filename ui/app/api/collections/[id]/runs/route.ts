import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { act, discard, foundation, Refused, script, uploads, writeUpload } from "@/lib/actions";
import { activeJob, Busy, COMPONENT, docker, newId, SLUG, startJob } from "@/lib/project";
import { PROJECT } from "@/lib/sources";
import { loadCollection } from "@/lib/workspace";

// Evaluate one system version over a project collection with `collection.py evaluate`.
// Outputs per entry come from an upload, from one of the problem's example cases, or are recorded as not delivered.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return act(request, async () => {
    const { id } = await params;
    const collection = SLUG.test(id) ? loadCollection(id) : null;
    const home = path.join(PROJECT!, "collections", id);
    if (!collection || path.dirname(collection.manifest) !== home) throw new Refused("Only collections in your project can be evaluated here.", 404);
    const form = await request.formData();
    const system = String(form.get("system") ?? "").trim();
    const version = String(form.get("version") ?? "").trim();
    if (!COMPONENT.test(system) || !COMPONENT.test(version)) {
      throw new Refused("System and version use letters, digits, '.', '_' or '-' (for example designer and 1.5).");
    }
    const conditions: Record<string, string> = {};
    for (const line of String(form.get("conditions") ?? "").split("\n").map((l) => l.trim()).filter(Boolean)) {
      const match = /^([A-Za-z0-9_.-]{1,64})\s*=\s*(.{0,200})$/.exec(line);
      if (!match) throw new Refused(`Conditions are key = value lines: ${line.slice(0, 60)}`);
      conditions[match[1]] = match[2];
    }
    const running = activeJob();
    if (running) throw new Busy(`Another job is running: ${running.title}. Wait for it to finish.`);
    if (!(await docker()).ok) throw new Refused("Docker is not available, so nothing can be evaluated yet. Start Docker, then try again.", 503);

    const runId = newId();
    const outputs = path.join(home, "outputs", system, version, runId);
    const conditionsFile = path.join(home, "conditions", `${runId}.json`);
    try {
      fs.mkdirSync(outputs, { recursive: true });
      let delivered = 0;
      for (const entry of collection.entries) {
        if (!COMPONENT.test(entry.entryId)) continue;
        const choice = String(form.get(`source:${entry.entryId}`) ?? "none");
        const target = path.join(outputs, entry.entryId);
        if (choice === "upload") {
          fs.mkdirSync(target);
          await writeUpload(uploads(form, `files:${entry.entryId}`), path.join(target, "work"));
          delivered++;
        } else if (choice.startsWith("example:")) {
          await foundation([script("evals.py"), "example-work", entry.dir, choice.slice(8), target]);
          fs.rmSync(path.join(target, "inputs.json"), { force: true });  // instance inputs come from the collection entry
          delivered++;
        }
      }
      if (!delivered) throw new Refused("Supply output for at least one entry.");
      fs.mkdirSync(path.dirname(conditionsFile), { recursive: true });
      fs.writeFileSync(conditionsFile, JSON.stringify(conditions, null, 2) + "\n", { flag: "wx" });
      startJob({ kind: "collection-run", title: `Evaluate ${system} ${version} on ${collection.name}`,
        argv: [script("collection.py"), "evaluate", collection.manifest, "--system", system, "--version", version,
          "--outputs", outputs, "--conditions", conditionsFile, "--run-id", runId],
        outcome: { collection: id, run: `${system}/${version}/${runId}` } }, runId);
    } catch (error) {
      discard(outputs);
      fs.rmSync(conditionsFile, { force: true });
      throw error;
    }
    return `/jobs/${runId}`;
  });
}
