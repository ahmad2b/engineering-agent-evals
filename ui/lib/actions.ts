// Shared by the action route handlers: the trust check (again, after proxy.ts), uploads, and staging helpers.
import "server-only";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { Busy, PYTHON } from "./project";
import { PROJECT, ROOT } from "./sources";
import { COOKIE, actionsEnabled, refusal } from "./trust";

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
export const MAX_FILES = 2000;

export class Refused extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export function reply(body: { location?: string; error?: string }, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/** Run an action, turning expected refusals into a clear message for the form. */
export async function act(request: NextRequest, body: () => Promise<string>) {
  if (!actionsEnabled() || !PROJECT) return reply({ error: "This workspace is read-only. Start it with ./evals start to evaluate." }, 403);
  const reason = refusal(request.method, request.headers, request.cookies.get(COOKIE)?.value);
  if (reason) return reply({ error: reason }, 403);
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_UPLOAD_BYTES) return reply({ error: `Upload too large: the limit is ${MAX_UPLOAD_BYTES / 1024 / 1024} MiB.` }, 413);
  try {
    return reply({ location: await body() }, 200);
  } catch (error) {
    if (error instanceof Busy) return reply({ error: error.message }, 409);
    if (error instanceof Refused) return reply({ error: error.message }, error.status);
    console.error(error);
    return reply({ error: "The action failed unexpectedly. Check the terminal running ./evals start." }, 500);
  }
}

/** A relative path from the browser. Only plain segments: no absolute paths, parent references, backslashes or controls. */
export function safeRelative(name: string) {
  if (!name || name.length > 1024 || /[\\\u0000-\u001f]/.test(name) || name.startsWith("/")) return null;
  const parts = name.split("/");
  if (parts.length > 32 || parts.some((p) => !p || p === "." || p === ".." || p.length > 255)) return null;
  return parts;
}

/** Write uploaded files as regular files under `target` (which must not exist yet). A common top folder is dropped. */
export async function writeUpload(files: File[], target: string) {
  if (!files.length) throw new Refused("Choose the files or folder to evaluate.");
  if (files.length > MAX_FILES) throw new Refused(`Too many files: the limit is ${MAX_FILES}.`);
  const paths = files.map((f) => {
    const parts = safeRelative(f.name);
    if (!parts) throw new Refused(`Refused file path: ${JSON.stringify(f.name)}. Use plain file and folder names.`);
    return parts;
  });
  const top = paths[0][0];
  const strip = paths.every((p) => p.length > 1 && p[0] === top) ? 1 : 0;
  const seen = new Set<string>();
  fs.mkdirSync(target, { recursive: false });
  for (const [i, file] of files.entries()) {
    const rel = paths[i].slice(strip).join("/");
    if (seen.has(rel)) throw new Refused(`Duplicate file: ${rel}`);
    seen.add(rel);
    const dest = path.join(target, ...paths[i].slice(strip));
    if (!dest.startsWith(target + path.sep)) throw new Refused("Refused file path.");
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(await file.arrayBuffer()), { flag: "wx" });
  }
}

export const uploads = (form: FormData, field: string) =>
  form.getAll(field).filter((v): v is File => typeof v === "object" && v !== null && "arrayBuffer" in v && v.size >= 0);

/** One of the foundation's own commands, synchronously (for quick staging steps). Returns stdout. */
export function foundation(argv: string[]): Promise<string> {
  return new Promise((resolve, reject) => execFile(/* turbopackIgnore: true */ PYTHON, argv, { cwd: /* turbopackIgnore: true */ ROOT, timeout: 60000 }, (error, stdout, stderr) => {
    if (error) reject(new Refused((stderr || stdout || error.message).trim().split("\n").pop() ?? "Command failed"));
    else resolve(stdout);
  }));
}

export const script = (name: string) => path.join(ROOT, "scripts", name);

/** Instance inputs from the form: `input:<name>` fields, numbers where the declaration says number. */
export function formInputs(form: FormData, declared: Record<string, { type?: string }>) {
  const inputs: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(declared)) {
    const raw = form.get(`input:${name}`);
    if (typeof raw !== "string" || !raw.trim()) continue;
    const value = raw.trim();
    inputs[name] = spec.type === "number" && /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(value) ? Number(value) : value;
  }
  return inputs;
}

/** Remove a directory this request created, if staging failed before any job started. Never used on existing records. */
export function discard(created: string) {
  if (PROJECT && created.startsWith(PROJECT + path.sep)) fs.rmSync(created, { recursive: true, force: true });
}
