#!/usr/bin/env node
// Derive a new problem version from an existing one, preserving provenance.
//
//   node ui/scripts/derive.mjs <parent> <new-name> --version <label> --description "<one sentence>" --change "<change>" [--change "..."] [--dry-run]
//
// Copies problems/<parent> to problems/<new-name> (the parent is never modified), records parent, version and
// changes in task.toml [metadata], and leaves the copy's controls unvalidated: controls/results.json is not copied,
// so the UI shows "not run" until check_controls.py is run against the new grader.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "smol-toml";
import { derivedTaskToml, validate } from "../lib/derive.mjs";

const root = path.resolve(process.env.EVALS_ROOT ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".."));
const problemsDir = path.join(root, "problems");

const args = process.argv.slice(2);
const positional = [];
const changes = [];
let version = "";
let description = "";
let dryRun = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--version") version = args[++i] ?? "";
  else if (a === "--change") changes.push(args[++i] ?? "");
  else if (a === "--description") description = args[++i] ?? "";
  else if (a === "--dry-run") dryRun = true;
  else if (a === "-h" || a === "--help") {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 9).join("\n").replace(/^\/\/ ?/gm, ""));
    process.exit(0);
  } else positional.push(a);
}
const [parent, name] = positional;

const existing = fs.readdirSync(problemsDir).filter((d) => fs.existsSync(path.join(problemsDir, d, "task.toml")));
const errors = validate({ parent, name, version, changes, description }, existing);
if (Object.keys(errors).length) {
  for (const e of Object.values(errors)) console.error(`error: ${e}`);
  process.exit(1);
}

const from = path.join(problemsDir, parent);
const to = path.join(problemsDir, name);
const parentToml = fs.readFileSync(path.join(from, "task.toml"), "utf8");
const parentMeta = Object.fromEntries(Object.entries(parse(parentToml).metadata ?? {}).map(([k, v]) => [k, String(v)]));
const newToml = derivedTaskToml(parentToml, parentMeta, parent, { name, version, changes, description });

// Validate before writing anything.
const check = parse(newToml);
if (check.metadata?.parent !== parent || check.metadata?.version !== version || !check.metadata?.changes) {
  console.error("error: generated task.toml failed validation; nothing was written.");
  process.exit(1);
}

if (dryRun) {
  process.stdout.write(newToml);
  process.exit(0);
}

fs.cpSync(from, to, {
  recursive: true,
  errorOnExist: true,
  force: false,
  filter: (src) => {
    const rel = path.relative(from, src);
    return !rel.split(path.sep).includes("__pycache__") && rel !== path.join("controls", "results.json");
  },
});
fs.writeFileSync(path.join(to, "task.toml"), newToml);

// The requirements contract names its problem; the copy must name itself. Everything else stays the parent's.
const reqFile = path.join(to, "tests", "requirements.json");
if (fs.existsSync(reqFile)) {
  const req = JSON.parse(fs.readFileSync(reqFile, "utf8"));
  req.problem = { ...req.problem, name, version };
  fs.writeFileSync(reqFile, JSON.stringify(req, null, 2) + "\n");
}

console.log(`Created problems/${name} from problems/${parent}: a copy with new task.toml metadata and its own name in tests/requirements.json.

Next:
  1. Make each listed change in problems/${name}: instruction.md, environment/, tests/, solution/.
     In tests/requirements.json, give new or changed requirements an origin naming the change (e.g. "variation-1"),
     then check it:  python3 scripts/check_result.py problems/${name}/tests/requirements.json
  2. Add or update controls/<case>/expected.json so every changed requirement has a control that should fail it.
  3. Validate the grader:  python3 scripts/check_controls.py problems/${name}
  4. Review the full difference:  git diff --no-index problems/${parent} problems/${name}`);
