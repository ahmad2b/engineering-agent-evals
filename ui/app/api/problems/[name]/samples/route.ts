import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { act, discard, Refused, uploads, writeUpload } from "@/lib/actions";
import { ownProblem, type Expectation } from "@/lib/authoring";

// Add a sample answer (a control case): the uploaded work plus expected.json saying what the evaluator should conclude.
export async function POST(request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  return act(request, async () => {
    const { name } = await params;
    const problem = ownProblem(name);
    if (!problem) throw new Refused("Unknown problem.", 404);
    const form = await request.formData();
    const sample = String(form.get("sample") ?? "").trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sample) || sample.length > 63) throw new Refused("Name the sample with lowercase words and hyphens, such as too-heavy.");
    const truth = String(form.get("truth") ?? "").trim().slice(0, 500);
    if (!truth) throw new Refused("Say why this sample should pass or fail: it is what a reviewer reads.");

    const correct = form.get("kind") !== "wrong";
    const expect: Record<string, Expectation> = {};
    if (!correct) {
      for (const r of problem.requirements) {
        const v = String(form.get(`expect:${r.id}`) ?? "");
        if (v === "pass" || v === "fail" || v === "unmeasured") expect[r.id] = v;
      }
      if (!Object.values(expect).includes("fail")) throw new Refused("A wrong answer must fail at least one requirement. Choose which.");
    }

    const dir = path.join(problem.dir, "controls", sample);
    if (fs.existsSync(dir)) throw new Refused("A sample with this name already exists.", 409);
    try {
      await writeUpload(uploads(form, "files"), dir);
      if (fs.existsSync(path.join(dir, "expected.json"))) throw new Refused("The upload contains expected.json, which the sample writes itself. Remove it from the folder.");
      fs.writeFileSync(path.join(dir, "expected.json"), JSON.stringify({ truth, expect, others: correct ? "pass" : "any" }) + "\n", { flag: "wx" });
    } catch (error) {
      discard(dir);
      throw error;
    }
    return `/author/${name}#samples`;
  });
}
