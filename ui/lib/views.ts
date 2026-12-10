import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PROJECT, fileRef } from "@/lib/sources";

/**
 * Pictures of a problem's input and of submitted work, for people to look at. Never graded.
 *
 * A problem opts in with a `views/` folder (outside its identity, so improving pictures never invalidates
 * qualification): `view.json` names the file to render and the views, and `render.py` renders it. The workspace runs it
 * itself, in the grader's own pinned base image, isolated like the grader (no network, no capabilities) and with
 * Blender's script auto-run off, because a submitted file is untrusted. Pictures therefore always come from the actual
 * file, never from images an agent made.
 */

export type ViewSpec = { file: string; args?: string[]; views: { id: string; label: string }[]; caption?: string };
export type Rendered = {
  state: "ready" | "rendering" | "failed" | "missing";
  /** One image per declared view, in order; the .glb model when the script exports one. */
  images: { id: string; label: string; ref: string }[];
  model?: string;
  error?: string;
};

const STALE_MS = 10 * 60 * 1000;
const ISOLATION = ["--network", "none", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--pids-limit", "512"];

export function viewSpec(problemDir: string): ViewSpec | null {
  try {
    const spec = JSON.parse(fs.readFileSync(path.join(problemDir, "views", "view.json"), "utf8")) as ViewSpec;
    const ok = typeof spec.file === "string" && /^[\w.-]+$/.test(spec.file) && Array.isArray(spec.views)
      && spec.views.every((v) => /^[\w-]+$/.test(v.id)) && fs.existsSync(path.join(problemDir, "views", "render.py"));
    return ok ? spec : null;
  } catch {
    return null;
  }
}

/** The grader's base image, pinned by digest in tests/Dockerfile: the same tools the grader measures with. */
function baseImage(problemDir: string): string | null {
  try {
    const from = fs.readFileSync(path.join(problemDir, "tests", "Dockerfile"), "utf8").match(/^\s*FROM\s+(\S+@sha256:[a-f0-9]{64})/m);
    return from?.[1] ?? null;
  } catch {
    return null;
  }
}

function findFile(dir: string, name: string, depth = 4): string | null {
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isFile() && e.name === name) return p;
      if (e.isDirectory() && depth > 0) {
        const found = findFile(p, name, depth - 1);
        if (found) return found;
      }
    }
  } catch { /* unreadable: nothing to render */ }
  return null;
}

/** Read what is there; start a render when nothing is. */
function ensure(problemDir: string, spec: ViewSpec, source: string | null, out: string): Rendered {
  if (!source) return { state: "missing", images: [] };
  const images = spec.views.map((v) => ({ id: v.id, label: v.label, ref: fileRef(path.join(out, `view-${v.id}.png`)) ?? "" }));
  if (fs.existsSync(path.join(out, "done")) && images.every((i) => i.ref)) {
    return { state: "ready", images, model: fileRef(path.join(out, "view.glb")) ?? undefined };
  }
  if (fs.existsSync(path.join(out, "failed"))) {
    let log = "";
    try { log = fs.readFileSync(path.join(out, "render.log"), "utf8").split("\n").filter((l) => /Error|Traceback|error/.test(l)).slice(-3).join("\n"); } catch { /* none */ }
    return { state: "failed", images: [], error: log || "The render did not finish." };
  }
  const marker = path.join(out, "rendering");
  try {
    if (Date.now() - fs.statSync(marker).mtimeMs < STALE_MS) return { state: "rendering", images: [] };
  } catch { /* not started */ }
  const image = baseImage(problemDir);
  if (!image) return { state: "failed", images: [], error: "tests/Dockerfile does not pin a base image by digest." };
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(marker, new Date().toISOString());
  const uid = process.getuid?.() ?? 1000, gid = process.getgid?.() ?? 1000;
  const docker = ["docker", "run", "--rm", ...ISOLATION, "--user", `${uid}:${gid}`, "-e", "HOME=/tmp",
    "-v", `${path.join(problemDir, "views")}:/views:ro`, "-v", `${source}:/in/${spec.file}:ro`, "-v", `${out}:/out`,
    image, "blender", "--background", "--factory-startup", "--disable-autoexec", `/in/${spec.file}`,
    "--python", "/views/render.py", "--", "/out/view", ...(spec.args ?? [])];
  const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
  // render.py writes <prefix>-<view id>.png and <prefix>.glb, so the prefix /out/view gives view-<id>.png and view.glb.
  const script = `${docker.map(quote).join(" ")} > ${quote(path.join(out, "render.log"))} 2>&1 && touch ${quote(path.join(out, "done"))} || touch ${quote(path.join(out, "failed"))}; rm -f ${quote(marker)}`;
  spawn("sh", ["-c", script], { detached: true, stdio: "ignore" }).unref();
  return { state: "rendering", images: [] };
}

const digest = (...files: string[]) => {
  const h = crypto.createHash("sha256");
  for (const f of files) { try { h.update(fs.readFileSync(f)); } catch { h.update("missing:" + f); } }
  return h.digest("hex").slice(0, 16);
};

/** The problem's own input file, rendered once per version of the file and of the render script. */
export function inputViews(problemDir: string, problemName: string): (Rendered & { spec: ViewSpec }) | null {
  const spec = viewSpec(problemDir);
  if (!spec || !PROJECT) return null;
  const source = findFile(path.join(problemDir, "environment"), spec.file);
  const key = digest(source ?? "", path.join(problemDir, "views", "render.py"), path.join(problemDir, "views", "view.json"));
  return { spec, ...ensure(problemDir, spec, source, path.join(PROJECT, ".evals", "views", problemName, key)) };
}

/** The file an evaluation's submitted work delivered, rendered with the same script and cameras. */
export function workViews(problemDir: string, evaluationDir: string): (Rendered & { spec: ViewSpec }) | null {
  const spec = viewSpec(problemDir);
  if (!spec) return null;
  const source = findFile(path.join(evaluationDir, "work"), spec.file);
  return { spec, ...ensure(problemDir, spec, source, path.join(evaluationDir, "views")) };
}
