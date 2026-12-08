// Engineering views: maps a problem family's own files onto recurring information types
// (parameters, geometry, limits, measured quantities). Every value is read from a file in the problem or run;
// each adapter only knows *where* a family keeps them. Families without an adapter get the generic view.
import "server-only";
import { fileStat, listDirectory, readFile } from "./sources";
import path from "node:path";
import { ROOT, isContract, type ContractLimit, type GraderRecord, type Measurement, type Problem, type Trial } from "./repo";

// ---------- information types ----------

export type Param = { label: string; value: number; unit?: string; source: string; group?: string };

/**
 * max: value ≤ limit (< if strict) · min: value ≥ limit (> if strict) · range: low ≤ value ≤ high ·
 * target: |value/target − 1| ≤ tolerance, or |value − target| ≤ tolerance when absolute.
 */
export type Limit =
  | { kind: "max"; value: number; strict?: boolean; source: string }
  | { kind: "min"; value: number; strict?: boolean; source: string }
  | { kind: "range"; low: number; high: number; source: string }
  | { kind: "target"; target: number; tolerance: number; absolute?: boolean; reference?: string; source: string };

export type Reading = {
  instrument: string;
  label?: string; // row label when several readings share an instrument (e.g. one per side)
  value?: number; // undefined = unmeasured
  requirement?: string; // the requirement this reading decides, if any (otherwise diagnostic)
  verdict?: string;
  conflict?: boolean;
  note?: string;
};

export type Quantity = {
  id: string;
  label: string;
  unit: string;
  role: "constraint" | "objective";
  direction?: "maximize" | "minimize";
  limit?: Limit;
  note?: string; // e.g. a reference the record does not hold
  /** Applies only to readings from the named instrument: a proxy reference says nothing about an FE value. */
  reference?: { value: number; label: string; source: string; instrument: string };
  readings: Reading[];
};

export type Schematic = {
  support: "simply-supported" | "cantilever";
  length: number; // overall, mm
  supports: number[]; // x positions, mm
  loadN: number;
  loadAt: number; // x, mm
  height?: number; // max height / section depth, mm
  heightLabel?: string;
  section?: string;
  nodes?: number[]; // x positions of model nodes, when a deliverable defines a mesh
};

export type ProblemView = {
  discipline: string[];
  title: string;
  schematic?: Schematic;
  params: Param[];
  quantities: (g: GraderRecord | null) => Quantity[];
  /** Geometry derived from a run's deliverables, e.g. the submitted mesh. */
  runSchematic?: (t: Trial) => Schematic | undefined;
};

// ---------- small file helpers ----------

const read = (rel: string) => {
  try {
    return readFile(path.join(ROOT, rel));
  } catch {
    return null;
  }
};
const json = (rel: string) => {
  const s = read(rel);
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};
const meas = (g: GraderRecord | null, id: string) => g?.measurements.find((m) => m.id === id);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const verdictOf = (g: GraderRecord | null, req: string) => g?.verdicts.find((v) => v.requirement === req);
const declares = (g: GraderRecord | null, p: Problem, req: string) =>
  (g ? g.requirements : p.requirements ?? []).some((r) => r.id === req);

function reading(g: GraderRecord | null, p: Problem, r: Omit<Reading, "verdict" | "conflict">): Reading {
  const req = r.requirement && declares(g, p, r.requirement) ? r.requirement : undefined;
  const v = req ? verdictOf(g, req) : undefined;
  return { ...r, requirement: req, verdict: v?.verdict, conflict: v?.conflict };
}

/** The statement of a requirement as recorded with the run, else as currently declared. */
const statementOf = (g: GraderRecord | null, p: Problem, req: string) =>
  (g?.requirements ?? p.requirements ?? []).find((r) => r.id === req)?.statement ?? "";
export const RECORDED = "recorded with the run";

/** A limit declared in the problem's current tests/requirements.json, labelled as such. */
function declaredLimit(p: Problem, req: string): Limit | undefined {
  const l = p.requirements?.find((r) => r.id === req)?.limit;
  return l ? toLimit(l, `problems/${p.name}/tests/requirements.json`) : undefined;
}

function toLimit(l: ContractLimit, source: string, refValue?: number): Limit | undefined {
  switch (l.op) {
    case "<=": case "<": return { kind: "max", value: l.value, strict: l.op === "<", source };
    case ">=": case ">": return { kind: "min", value: l.value, strict: l.op === ">", source };
    case "between": return { kind: "range", low: l.low, high: l.high, source };
    case "within":
      return refValue === undefined ? undefined : { kind: "target", target: refValue, tolerance: l.tolerance, absolute: l.tolerance_kind === "absolute", reference: l.reference, source };
    default: return undefined;
  }
}

const humanize = (id: string) => id.replace(/[_:]+/g, " ").trim().replace(/^\w/, (c) => c.toUpperCase());

/** Row labels: the instrument, or each measurement's own id when several share one instrument. */
function rowLabels(ms: Measurement[]): (string | undefined)[] {
  const instruments = ms.map((m) => m.instrument ?? "");
  if (new Set(instruments).size === ms.length) return ms.map(() => undefined);
  let prefix = ms[0].id;
  for (const m of ms) while (!m.id.startsWith(prefix)) prefix = prefix.slice(0, -1);
  const cut = Math.max(prefix.lastIndexOf(":"), prefix.lastIndexOf("@")) + 1;
  return ms.map((m) => m.id.slice(cut) || m.id);
}

/**
 * Quantities straight from a contract-v1 record: one block per requirement that declares a limit, drawn from the
 * measurements its verdict cites, against the limit and references recorded with the run. Nothing is inferred:
 * uncited measurements stay in the measurement tables, and a limited requirement with nothing measured is drawn as
 * an unmeasured row.
 */
export function contractQuantities(g: GraderRecord): Quantity[] {
  const byId = new Map(g.measurements.map((m) => [m.id, m]));
  const refs = new Map((g.references ?? []).map((r) => [r.id, r]));
  const out: Quantity[] = [];
  for (const r of g.requirements) {
    const l = r.limit;
    if (!l) continue;
    const v = g.verdicts.find((x) => x.requirement === r.id);
    const cited = (v?.measurements ?? []).map((id) => byId.get(id)).filter((m): m is Measurement => !!m);
    const members = cited.length || !l.quantity ? cited : g.measurements.filter((m) => m.quantity === l.quantity);
    const quantity = l.quantity ?? members[0]?.quantity ?? r.id;
    const objective = l.op === undefined;
    const ref = l.op === "within" ? refs.get(l.reference) : undefined;
    const labels = members.length ? rowLabels(members) : [];
    const readings: Reading[] = members.map((m, i) => ({
      instrument: m.instrument ?? "unspecified instrument",
      label: labels[i],
      value: m.status === "unmeasured" ? undefined : num(m.value),
      requirement: r.id,
      verdict: v?.verdict,
      conflict: v?.conflict,
      note: m.status === "unmeasured" ? (m.reason ?? undefined) : undefined,
    }));
    if (!readings.length) readings.push({ instrument: "no measurement recorded", requirement: r.id, verdict: v?.verdict, note: v?.basis ?? (v ? undefined : "no verdict") });
    const objRef = objective ? (v?.references ?? []).map((id) => refs.get(id)).find((x) => x && (!x.quantity || x.quantity === quantity)) : undefined;
    out.push({
      id: `${r.id}|${quantity}`,
      label: humanize(quantity),
      unit: l.unit ?? members[0]?.unit ?? "",
      role: objective ? "objective" : "constraint",
      direction: objective ? l.direction : undefined,
      limit: toLimit(l, RECORDED, ref?.value),
      note: l.op === "within" && !ref ? `reference ${l.reference} not recorded with the run` : undefined,
      reference: objRef ? { value: objRef.value, label: objRef.id.replace(/_/g, " "), source: objRef.source ?? RECORDED, instrument: readings[0].instrument } : undefined,
      readings,
    });
  }
  // Two requirements on one quantity (e.g. tip deflection vs theory, and vs the re-solved deck) get distinct labels.
  const dup = new Set(out.map((q) => q.label).filter((l, i, all) => all.indexOf(l) !== i));
  for (const q of out) if (dup.has(q.label)) q.label += ` · ${q.id.split("|")[0]}`;
  return out;
}

/** Contract-v1 records are drawn from the record alone; legacy records through the family adapter, if any. */
export function quantitiesFor(view: ProblemView | null, g: GraderRecord | null): Quantity[] {
  if (!g) return [];
  if (isContract(g)) return contractQuantities(g);
  return view?.quantities(g) ?? [];
}

/** Parse "within 2%" from a requirement statement. */
function tolerancePct(g: GraderRecord | null, p: Problem, req: string) {
  const m = statementOf(g, p, req).match(/within\s+([\d.]+)\s*%/);
  return m ? Number(m[1]) / 100 : undefined;
}

/**
 * A limit stated in a graded run's own requirement ("<= 0.03 mm", ">= 75000", "between 52000 and 98000").
 * Historical runs are drawn against the limit they were graded with, not the problem's current files.
 */
function recordedLimit(g: GraderRecord | null, req: string): Limit | undefined {
  const s = g?.requirements.find((r) => r.id === req)?.statement;
  if (!s) return undefined;
  const between = s.match(/between\s+([\d.]+)\s+and\s+([\d.]+)/i);
  if (between) return { kind: "range", low: Number(between[1]), high: Number(between[2]), source: RECORDED };
  const le = s.match(/(?:<=|≤)\s*([\d.]+)/);
  if (le) return { kind: "max", value: Number(le[1]), source: RECORDED };
  const ge = s.match(/(?:>=|≥)\s*([\d.]+)/);
  if (ge) return { kind: "min", value: Number(ge[1]), source: RECORDED };
  return undefined;
}

/** Minimal CalculiX deck reader: node x positions, first beam section, elastic constants, concentrated loads. */
export function readDeck(src: string | null) {
  if (!src) return null;
  const lines = src.split(/\r?\n/);
  const nodes: { id: number; x: number }[] = [];
  let block = "";
  let section: number[] | undefined;
  let elastic: number[] | undefined;
  const loads: { node: number; dof: number; value: number }[] = [];
  let elements = 0;
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || l.startsWith("**")) continue;
    if (l.startsWith("*")) {
      block = l.split(",")[0].toLowerCase();
      continue;
    }
    const f = l.split(",").map((s) => s.trim());
    if (block === "*node") nodes.push({ id: Number(f[0]), x: Number(f[1]) });
    else if (block === "*element") elements++;
    else if (block === "*beam section" && !section) section = f.map(Number);
    else if (block === "*elastic" && !elastic) elastic = f.map(Number);
    else if (block === "*cload") loads.push({ node: Number(f[0]), dof: Number(f[1]), value: Number(f[2]) });
  }
  return { nodes, section, elastic, loads, elements };
}

// ---------- adapters ----------

function bridgeView(p: Problem): ProblemView | null {
  const envRel = `problems/${p.name}/environment/constraints.json`;
  const c = json(envRel);
  if (!c) return null;
  const evalRel = `problems/${p.name}/tests/engiworld_eval.py`;
  const evalSrc = read(evalRel);
  const refStiffness = Number(evalSrc?.match(/"reference_metrics":\s*\{[\s\S]*?"calculated_stiffness_per_volume":\s*([\d.]+)/)?.[1]);
  const lc = c.load_case ?? {};
  const env = c.envelope_bounds_mm?.max ?? [];
  const sp = c.section_proxy ?? {};
  const mat = c.material_proxy ?? {};
  const loadX = lc.load_patches_mm?.[0]?.x ? (lc.load_patches_mm[0].x[0] + lc.load_patches_mm[0].x[1]) / 2 : env[0] / 2;

  const params: Param[] = [
    { label: "Centre load", value: lc.center_load_n, unit: "N", source: envRel, group: "Load case" },
    { label: "Span between supports", value: lc.span_mm, unit: "mm", source: envRel, group: "Load case" },
    { label: "Young's modulus (proxy)", value: mat.youngs_modulus_n_per_mm2, unit: "MPa", source: envRel, group: "Material" },
    { label: "Allowable bending stress", value: mat.allowable_bending_stress_mpa, unit: "MPa", source: envRel, group: "Limits" },
    { label: "Maximum deflection", value: sp.max_center_deflection_mm, unit: "mm", source: envRel, group: "Limits" },
    { label: "Minimum I_y", value: sp.min_effective_I_y_mm4, unit: "mm⁴", source: envRel, group: "Limits" },
    { label: "Volume, minimum", value: c.min_volume_mm3, unit: "mm³", source: envRel, group: "Limits" },
    { label: "Volume, maximum", value: c.max_volume_mm3, unit: "mm³", source: envRel, group: "Limits" },
    { label: "Envelope length", value: env[0], unit: "mm", source: envRel, group: "Envelope" },
    { label: "Envelope width", value: env[1], unit: "mm", source: envRel, group: "Envelope" },
    { label: "Envelope height", value: env[2], unit: "mm", source: envRel, group: "Envelope" },
  ].filter((x) => typeof x.value === "number");

  return {
    discipline: ["Structural", "Design optimisation"],
    title: "Cable-tray bridge",
    schematic: {
      support: "simply-supported",
      length: env[0],
      supports: lc.support_positions_x_mm ?? [0, env[0]],
      loadN: lc.center_load_n,
      loadAt: loadX,
      height: env[2],
      heightLabel: "max",
    },
    params,
    quantities: (g) => {
      const fine = num(meas(g, "fe_midspan_deflection_mm@maxvol3")?.value);
      const coarse = num(meas(g, "fe_midspan_deflection_mm@maxvol6")?.value);
      const feNote = !declares(g, p, "physical_deflection") ? "not measured by this version's grader" : undefined;
      return [
        {
          id: "deflection",
          label: "Mid-span deflection",
          unit: "mm",
          role: "constraint",
          limit: recordedLimit(g, "proxy_deflection") ?? recordedLimit(g, "physical_deflection") ?? (sp.max_center_deflection_mm !== undefined ? { kind: "max", value: sp.max_center_deflection_mm, source: envRel } : declaredLimit(p, "physical_deflection")),
          readings: [
            reading(g, p, { instrument: "Beam-theory proxy", value: num(meas(g, "predicted_center_deflection_mm")?.value), requirement: "proxy_deflection" }),
            reading(g, p, { instrument: "3D FE, fine mesh", value: fine, requirement: "physical_deflection", note: feNote }),
            ...(coarse !== undefined ? [reading(g, p, { instrument: "3D FE, coarse mesh", value: coarse })] : []),
          ],
        },
        {
          id: "stress",
          label: "Bending stress",
          unit: "MPa",
          role: "constraint",
          limit: recordedLimit(g, "proxy_stress") ?? { kind: "max", value: mat.allowable_bending_stress_mpa, source: envRel },
          readings: [reading(g, p, { instrument: "Beam-theory proxy", value: num(meas(g, "predicted_max_bending_stress_mpa")?.value), requirement: "proxy_stress" })],
        },
        {
          id: "inertia",
          label: "Minimum section I_y",
          unit: "mm⁴",
          role: "constraint",
          limit: recordedLimit(g, "min_I") ?? { kind: "min", value: sp.min_effective_I_y_mm4, source: envRel },
          readings: [reading(g, p, { instrument: "1 mm raster sections", value: num(meas(g, "effective_I_y_mm4")?.value), requirement: "min_I" })],
        },
        {
          id: "volume",
          label: "Material volume",
          unit: "mm³",
          role: "constraint",
          limit: recordedLimit(g, "volume_range") ?? { kind: "range", low: c.min_volume_mm3, high: c.max_volume_mm3, source: envRel },
          readings: [reading(g, p, { instrument: "1 mm raster", value: num(meas(g, "volume_mm3")?.value), requirement: "volume_range" })],
        },
        {
          id: "stiffness",
          label: "Stiffness per volume",
          unit: "N/mm per mm³",
          role: "objective",
          reference: Number.isFinite(refStiffness) ? { value: refStiffness, label: "source reference", source: evalRel, instrument: "Beam-theory proxy" } : undefined,
          readings: [
            reading(g, p, { instrument: "Beam-theory proxy", value: num(meas(g, "calculated_stiffness_per_volume")?.value), requirement: "stiffness_per_volume" }),
            reading(g, p, { instrument: "3D FE", value: num(verdictOf(g, "physical_stiffness_per_volume")?.value), requirement: "physical_stiffness_per_volume", note: feNote }),
          ],
        },
      ];
    },
  };
}

function cantileverView(p: Problem): ProblemView | null {
  const tplRel = `problems/${p.name}/environment/beam_rect.inp`;
  // Sizing variations have no template deck: their stated inputs and limits are in tests/parameters.json.
  const tpl = readDeck(read(tplRel)) ?? { nodes: [], section: undefined, elastic: undefined, loads: [], elements: [] };
  const solRel = `problems/${p.name}/solution/beam.inp`;
  const sol = readDeck(read(solRel));
  // Variations declare their inputs in tests/parameters.json; earlier versions only in the decks.
  const parRel = `problems/${p.name}/tests/parameters.json`;
  const par = json(parRel);
  const fromPar = (k: string) => (typeof par?.[k] === "number" ? par[k] : undefined);
  const length = fromPar("length_mm") ?? (tpl.nodes.length ? Math.max(...tpl.nodes.map((n) => n.x)) : undefined);
  if (length === undefined || !Number.isFinite(length)) return null;
  const load = sol?.loads[0];
  const loadN = fromPar("tip_load_n") ?? (load ? Math.abs(load.value) : undefined);
  const E = fromPar("youngs_modulus_mpa") ?? tpl.elastic?.[0];
  const nu = fromPar("poisson_ratio") ?? tpl.elastic?.[1];
  const b = fromPar("section_width_mm") ?? tpl.section?.[0];
  const h = fromPar("section_height_mm") ?? tpl.section?.[1];
  const src = (k: string, fallback: string) => (fromPar(k) !== undefined ? parRel : fallback);

  const params = ([
    { label: "Length", value: length, unit: "mm", source: src("length_mm", tplRel), group: "Geometry" },
    { label: "Section width", value: b, unit: "mm", source: src("section_width_mm", tplRel), group: "Geometry" },
    { label: "Section depth", value: h, unit: "mm", source: src("section_height_mm", tplRel), group: "Geometry" },
    { label: "Young's modulus", value: E, unit: "MPa", source: src("youngs_modulus_mpa", tplRel), group: "Material" },
    { label: "Poisson's ratio", value: nu, source: src("poisson_ratio", tplRel), group: "Material" },
    { label: "Tip load", value: loadN, unit: "N", source: src("tip_load_n", solRel), group: "Load case" },
    { label: "Maximum tip deflection", value: fromPar("max_tip_deflection_mm"), unit: "mm", source: parRel, group: "Limits" },
    { label: "Maximum root stress", value: fromPar("max_root_stress_mpa"), unit: "MPa", source: parRel, group: "Limits" },
  ] as (Omit<Param, "value"> & { value?: number })[]).filter((x): x is Param => typeof x.value === "number" && Number.isFinite(x.value));

  const schematic = (nodes?: number[]): Schematic => ({
    support: "cantilever",
    length,
    supports: [0],
    loadN: loadN ?? NaN,
    loadAt: length,
    height: h,
    heightLabel: "depth",
    section: b && h ? `${b} × ${h} mm` : undefined,
    nodes,
  });

  return {
    discipline: ["Structural", "Finite-element analysis"],
    title: "Cantilever beam analysis",
    schematic: schematic(),
    params,
    // Legacy records only (contract-v1 records are drawn by contractQuantities). Each is drawn against the
    // references it recorded; the original version recorded none, so its values are drawn without a limit.
    quantities: (g) => {
      const corrected = !!meas(g, "reported_tip_uy_mm");
      const reported = corrected
        ? [num(meas(g, "reported_tip_uy_mm")?.value), num(meas(g, "reported_max_stress_mpa")?.value)]
        : ((meas(g, "reported_values")?.value as number[] | undefined) ?? []).map(num);
      const deck = meas(g, "deck_rerun");
      const tipReq = corrected ? "tip_deflection" : "reported_values";
      const tipTarget = num(meas(g, "tip_reference_mm")?.value);
      const stressTarget = num(meas(g, "stress_reference_mpa")?.value);
      const tipTol = tolerancePct(g, p, "tip_deflection");
      const stressTol = tolerancePct(g, p, "root_stress");
      const stressReq = corrected ? "root_stress" : "reported_values";
      const noRef = corrected ? undefined : "reference not recorded with this run";
      return [
        {
          id: "tip",
          label: "Tip deflection",
          unit: "mm",
          role: "constraint",
          limit: tipTarget !== undefined && tipTol !== undefined ? { kind: "target", target: tipTarget, tolerance: tipTol, source: RECORDED } : undefined,
          note: noRef,
          readings: [
            reading(g, p, { instrument: "Reported", value: reported[0], requirement: tipReq }),
            reading(g, p, { instrument: "Re-solve of submitted deck", value: num(deck?.tip_uy_mm), requirement: corrected ? "deck_reproduces" : undefined }),
          ],
        },
        {
          id: "stress",
          label: corrected ? "Root bending stress" : "Reported stress ('Mises from S11')",
          unit: "MPa",
          role: "constraint",
          limit: stressTarget !== undefined && stressTol !== undefined ? { kind: "target", target: stressTarget, tolerance: stressTol, source: RECORDED } : undefined,
          note: noRef,
          readings: [
            reading(g, p, { instrument: "Reported", value: reported[1] !== undefined ? Math.abs(reported[1]!) : undefined, requirement: stressReq }),
            reading(g, p, { instrument: "Re-solve, max |S11| at integration points", value: num(deck?.max_abs_s11_mpa) }),
          ],
        },
      ];
    },
    runSchematic: (t) => {
      const f = t.deliverables.find((d) => d.name === "beam.inp");
      const deck = f ? readDeck(read(f.rel)) : null;
      return deck?.nodes.length ? schematic(deck.nodes.map((n) => n.x).sort((a, b) => a - b)) : undefined;
    },
  };
}

const ADAPTERS: Record<string, (p: Problem) => ProblemView | null> = {
  "cable-tray-bridge": bridgeView,
  "cantilever-beam-analysis": cantileverView,
};

export function problemView(p: Problem): ProblemView | null {
  try {
    return ADAPTERS[p.family]?.(p) ?? null;
  } catch {
    return null; // A family whose files changed shape falls back to the generic view.
  }
}

export function humanTitle(p: Problem, v: ProblemView | null) {
  return v?.title ?? p.name.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

// ---------- parameter trace (for deriving versions) ----------

export type Mention = { file: string; line: number; text: string };

/**
 * Every line in a problem's text files that mentions a parameter's value. A parameter is usually stated in several
 * places (instruction, inputs, grader constants, reference solution); a real variant has to change all of them.
 */
export function traceValue(p: Problem, value: number): Mention[] {
  const dir = path.join(ROOT, "problems", p.name);
  const lit = String(value).replace(".", "\\.");
  const re = Number.isInteger(value) ? new RegExp(`(?<![\\d.])${lit}(?:\\.0+)?(?![\\d])`) : new RegExp(`(?<![\\d.])${lit}0*(?![\\d])`);
  const out: Mention[] = [];
  const walk = (d: string) => {
    for (const e of listDirectory(d)) {
      const abs = path.join(d, e.name);
      const rel = path.relative(dir, abs);
      if (e.isDirectory()) {
        if (e.name !== "__pycache__" && e.name !== "controls") walk(abs);
        continue;
      }
      if (!/\.(md|json|py|scad|inp|sh|txt|toml)$/i.test(e.name) || (fileStat(abs)?.size ?? Infinity) > 512 * 1024) continue;
      (readFile(abs) ?? "")
        .split("\n")
        .forEach((text, i) => {
          if (re.test(text) && out.length < 40) out.push({ file: rel, line: i + 1, text: text.trim().slice(0, 160) });
        });
    }
  };
  walk(dir);
  return out;
}
