// Shared by the Derive page (preview) and scripts/derive.mjs (the only code that writes a problem).
// A derived version is a new problem folder that names its parent and lists its changes; the parent is never touched.

export const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** ["a", "b"] -> "1) a; 2) b", the format existing task.toml files use. */
export function formatChanges(changes) {
  return changes.map((c, i) => `${i + 1}) ${c.trim().replace(/;+$/, "")}`).join("; ");
}

/** Field errors for a derive request; empty when it can proceed. */
export function validate({ parent, name, version, changes, description }, existing) {
  const errors = {};
  if (!description || !description.trim()) errors.description = "Describe the new problem in one sentence; the parent's description no longer fits.";
  if (!name) errors.name = "Enter a name for the new problem.";
  else if (!NAME_RE.test(name)) errors.name = "Use lowercase words separated by hyphens, e.g. cable-tray-bridge-wide.";
  else if (existing.includes(name)) errors.name = `problems/${name} already exists. Choose another name.`;
  if (!version) errors.version = "Enter a version label, e.g. corrected-2 or variant-1.";
  else if (!/^[a-z0-9][a-z0-9.-]*$/.test(version)) errors.version = "Use lowercase letters, digits, dots and hyphens.";
  if (!changes.filter((c) => c.trim()).length) errors.changes = "List at least one change. A copy without changes is not a new problem.";
  if (!existing.includes(parent)) errors.parent = `Parent problems/${parent} does not exist.`;
  return errors;
}

/** The metadata the new problem will carry. Family, split, source and licence are inherited from the parent. */
export function derivedMetadata(parentMeta, parentName, { version, changes }) {
  const md = { ...parentMeta };
  md.family = parentMeta.family ?? parentName;
  md.version = version;
  md.parent = parentName;
  md.changes = formatChanges(changes.filter((c) => c.trim()));
  // Statements about the parent's files no longer hold for the copy until someone re-checks them.
  delete md.preserved;
  md.known_limits = parentMeta.known_limits ? `Inherited from ${parentName}, not yet re-assessed: ${parentMeta.known_limits}` : undefined;
  if (md.known_limits === undefined) delete md.known_limits;
  return md;
}

const tomlString = (v) => JSON.stringify(String(v));

/**
 * Set keys in one [section] of a TOML document, preserving everything else byte-for-byte.
 * Removes keys whose value is null.
 */
export function setTomlKeys(src, section, values) {
  const lines = src.split("\n");
  const start = lines.findIndex((l) => l.trim() === `[${section}]`);
  if (start < 0) throw new Error(`task.toml has no [${section}] section`);
  let end = lines.findIndex((l, i) => i > start && /^\s*\[/.test(l));
  if (end < 0) end = lines.length;
  for (const [key, value] of Object.entries(values)) {
    const re = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*=`);
    const idx = lines.findIndex((l, i) => i > start && i < end && re.test(l));
    if (value === null || value === undefined) {
      if (idx >= 0) {
        lines.splice(idx, 1);
        end--;
      }
      continue;
    }
    const line = `${key} = ${tomlString(value)}`;
    if (idx >= 0) lines[idx] = line;
    else {
      let at = end;
      while (at - 1 > start && lines[at - 1].trim() === "") at--;
      lines.splice(at, 0, line);
      end++;
    }
  }
  return lines.join("\n");
}

/** Exact text of the new task.toml, given the parent's. */
export function derivedTaskToml(parentToml, parentMeta, parentName, input) {
  const md = derivedMetadata(parentMeta, parentName, input);
  let out = setTomlKeys(parentToml, "task", {
    name: `engineering-evals/${input.name}`,
    description: input.description,
  });
  const keys = Object.fromEntries(Object.keys({ ...parentMeta, ...md }).map((k) => [k, md[k] ?? null]));
  out = setTomlKeys(out, "metadata", keys);
  return out;
}
