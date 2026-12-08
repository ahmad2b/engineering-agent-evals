// Configuration is operator input. Evidence roots are resolved at runtime, outside the build trace.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { cache } from "react";

export const ROOT = path.resolve(process.env.EVALS_ROOT ?? path.join(process.cwd(), ".."));
/** The adopter's project, set by `./evals start`. Everything the workspace creates is written here, and only here. */
export const PROJECT = process.env.EVALS_PROJECT ? path.resolve(process.env.EVALS_PROJECT) : null;
export const PROJECT_NAMESPACE = "@project";

type Root = { namespace: string; dir: string; real: string };
type Settings = {
  roots: Root[];
  collections: Record<string, string>;
  results: Record<string, string>;
  comparisons: Record<string, readonly string[]>;
  error?: string;
};

const inside = (root: string, file: string) => {
  const rel = path.relative(root, file);
  return !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep);
};

function realDirectory(dir: string) {
  try {
    const real = fs.realpathSync(dir);
    return fs.statSync(real).isDirectory() ? real : null;
  } catch {
    return null;
  }
}

function namedPaths(value: unknown, from: string): Record<string, string> {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a named path map");
  return Object.fromEntries(Object.entries(value).map(([name, file]) => {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name) || typeof file !== "string" || !file.trim()) {
      throw new Error("Invalid source name or path");
    }
    return [name, path.resolve(from, file)];
  }));
}

function listCollections(project: string) {
  try {
    return fs.readdirSync(path.join(project, "collections"), { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^[a-z0-9][a-z0-9-]{0,62}$/.test(e.name) && e.name !== "starter")
      .map((e) => e.name).sort();
  } catch {
    return [];
  }
}

/** Per-render only. Records and operator configuration are read from disk again on the next request. */
export const sources = cache((): Settings => {
  const project = realDirectory(ROOT);
  const roots: Root[] = [];
  for (const namespace of ["problems", "runs", "collections"]) {
    const dir = path.join(/* turbopackIgnore: true */ ROOT, namespace);
    const real = realDirectory(dir);
    if (project && real === path.join(/* turbopackIgnore: true */ project, namespace)) roots.push({ namespace, dir, real });
  }
  const starter = path.join(ROOT, "collections", "starter", "collection.json");
  const collections: Record<string, string> = { starter };
  // Other collections shipped with the foundation (for example the demo set); a project collection of the same name wins.
  for (const slug of listCollections(ROOT)) collections[slug] = path.join(/* turbopackIgnore: true */ ROOT, "collections", slug, "collection.json");
  const projectReal = PROJECT ? realDirectory(PROJECT) : null;
  if (PROJECT && projectReal) {
    roots.push({ namespace: PROJECT_NAMESPACE, dir: PROJECT, real: projectReal });
    for (const slug of listCollections(projectReal)) collections[slug] = path.join(PROJECT, "collections", slug, "collection.json");
  }
  const base: Settings = { roots, collections, results: {}, comparisons: {} };
  if (!process.env.EVALS_CONFIG) return base;
  try {
    const file = path.resolve(process.env.EVALS_CONFIG);
    const from = path.dirname(file);
    const config = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("Invalid configuration");
    const extra = Object.entries(namedPaths(config.roots, from)).filter(([name]) => "@" + name !== PROJECT_NAMESPACE).map(([name, dir]) => {
      const real = realDirectory(dir);
      if (!real) throw new Error("A configured root is not a readable directory");
      return { namespace: "@" + name, dir, real };
    });
    const comparisons = Object.fromEntries(Object.entries(config.comparisons ?? {}).map(([id, items]) => {
      if (!Array.isArray(items) || !items.every((p) => typeof p === "string" && p.trim())) {
        throw new Error("Comparison paths must be lists of files");
      }
      return [id, items.map((p: string) => path.resolve(from, p))];
    }));
    return { roots: [...roots, ...extra], collections: { ...base.collections, ...namedPaths(config.collections, from) },
      results: namedPaths(config.results, from), comparisons };
  } catch {
    return { ...base, error: "Could not read EVALS_CONFIG. Check the JSON and configured root directories." };
  }
});

function allowed(location: string, directory: boolean, root?: Root) {
  const full = path.resolve(location);
  const match = root ?? sources().roots.find((r) => inside(r.dir, full));
  if (!match || !inside(match.dir, full)) return null;
  try {
    const real = fs.realpathSync(full);
    if (!inside(match.real, real)) return null;
    const info = fs.statSync(real);
    return (directory ? info.isDirectory() : info.isFile()) ? real : null;
  } catch {
    return null;
  }
}

export function readFile(location: string) {
  const real = allowed(location, false);
  if (!real) return null;
  try {
    return fs.readFileSync(/* turbopackIgnore: true */ real, "utf8");
  } catch {
    return null;
  }
}

export function readJson<T>(location: string): T | null {
  const text = readFile(location);
  try {
    return text === null ? null : JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function listDirectory(location: string): fs.Dirent[] {
  const real = allowed(location, true);
  if (!real) return [];
  try {
    return fs.readdirSync(/* turbopackIgnore: true */ real, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export function fileStat(location: string) {
  const real = allowed(location, false);
  return real ? fs.statSync(/* turbopackIgnore: true */ real, { throwIfNoEntry: false }) : undefined;
}

export function fileRef(location: string): string | null {
  const full = path.resolve(location);
  const root = sources().roots.find((r) => inside(r.dir, full));
  if (!root || !allowed(full, false, root)) return null;
  return root.namespace + "/" + path.relative(root.dir, full).split(path.sep).join("/");
}

/** URL paths are logical, never absolute. Serve the validated real location, not the original symlink. */
export function safePath(ref: string) {
  if (!ref || /[\\\u0000]/.test(ref)) return null;
  const [namespace, ...parts] = ref.split("/");
  if (!parts.length || parts.some((p) => !p || p === "." || p === "..")) return null;
  const root = sources().roots.find((r) => r.namespace === namespace);
  return root ? allowed(path.join(root.dir, ...parts), false, root) : null;
}

export function readRef<T>(ref: string): T | null {
  const real = safePath(ref);
  try {
    return real ? JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ real, "utf8")) as T : null;
  } catch {
    return null;
  }
}

export function sameFile(a: string, b: string) {
  const first = allowed(a, false);
  const second = allowed(b, false);
  try {
    return !!first && !!second && fs.readFileSync(/* turbopackIgnore: true */ first)
      .equals(fs.readFileSync(/* turbopackIgnore: true */ second));
  } catch {
    return false;
  }
}
