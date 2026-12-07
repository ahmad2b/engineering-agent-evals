// Engineering views: maps a problem family's own files onto recurring information types
// (parameters, geometry, limits, measured quantities). Every value is read from a file in the problem or run;
// each adapter only knows *where* a family keeps them. Families without an adapter get the generic view.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { ROOT, type GraderRecord, type Problem, type Trial } from "./repo";

// ---------- information types ----------

export type Param = { label: string; value: number; unit?: string; source: string; group?: string };

/** max: value ≤ limit · min: value ≥ limit · range: low ≤ value ≤ high · target: |value/target − 1| ≤ tolerance */
export type Limit =
  | { kind: "max"; value: number; source: string }
  | { kind: "min"; value: number; source: string }
  | { kind: "range"; low: number; high: number; source: string }
  | { kind: "target"; target: number; tolerance: number; source: string };

export type Reading = {
  instrument: string;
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
  limit?: Limit;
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
    return fs.readFileSync(path.join(ROOT, rel), "utf8");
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
const pyConst = (src: string | null, name: string) => {
  const m = src?.match(new RegExp(`^${name}\\s*=\\s*(-?[\\d.]+(?:e-?\\d+)?)`, "m"));
  return m ? Number(m[1]) : undefined;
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
  const gradeRel = `problems/${p.name}/tests/grade.py`;
  const feLimit = pyConst(read(gradeRel), "LIMIT");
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
          limit: recordedLimit(g, "proxy_deflection") ?? recordedLimit(g, "physical_deflection") ?? { kind: "max", value: sp.max_center_deflection_mm ?? feLimit, source: envRel },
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
  const tpl = readDeck(read(tplRel));
  if (!tpl) return null;
  const solRel = `problems/${p.name}/solution/beam.inp`;
  const sol = readDeck(read(solRel));
  const gradeRel = `problems/${p.name}/tests/grade.py`;
  const gsrc = read(gradeRel);
  const length = Math.max(...tpl.nodes.map((n) => n.x));
  const load = sol?.loads[0];
  const [E, nu] = tpl.elastic ?? [];
  const [b, h] = tpl.section ?? [];

  // Reference values: the corrected grader defines TIP_REF / STRESS_REF; the original uses the source's EXPECTED pair.
  const expected = gsrc?.match(/^EXPECTED\s*=\s*\((-?[\d.]+),\s*(-?[\d.]+)\)/m);
  const corrected = pyConst(gsrc, "TIP_REF") !== undefined;
  const tipRef = corrected ? pyConst(gsrc, "TIP_REF") : expected ? Number(expected[1]) : undefined;
  const stressRef = corrected ? pyConst(gsrc, "STRESS_REF") : expected ? Number(expected[2]) : undefined;

  const params: Param[] = [
    { label: "Length", value: length, unit: "mm", source: tplRel, group: "Geometry" },
    { label: "Section width", value: b, unit: "mm", source: tplRel, group: "Geometry" },
    { label: "Section depth", value: h, unit: "mm", source: tplRel, group: "Geometry" },
    { label: "Young's modulus", value: E, unit: "MPa", source: tplRel, group: "Material" },
    { label: "Poisson's ratio", value: nu, source: tplRel, group: "Material" },
    ...(load ? [{ label: "Tip load", value: Math.abs(load.value), unit: "N", source: solRel, group: "Load case" }] : []),
    ...(tipRef !== undefined ? [{ label: "Reference tip deflection", value: tipRef, unit: "mm", source: gradeRel, group: "Limits" }] : []),
    ...(stressRef !== undefined ? [{ label: corrected ? "Reference root stress" : "Reference 'Mises' stress", value: stressRef, unit: "MPa", source: gradeRel, group: "Limits" }] : []),
  ].filter((x) => typeof x.value === "number" && Number.isFinite(x.value));

  const schematic = (nodes?: number[]): Schematic => ({
    support: "cantilever",
    length,
    supports: [0],
    loadN: load ? Math.abs(load.value) : NaN,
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
    quantities: (g) => {
      const reported = corrected
        ? [num(meas(g, "reported_tip_uy_mm")?.value), num(meas(g, "reported_max_stress_mpa")?.value)]
        : ((meas(g, "reported_values")?.value as number[] | undefined) ?? []).map(num);
      const deck = meas(g, "deck_rerun");
      const tipReq = corrected ? "tip_deflection" : "reported_values";
      // References and tolerances as recorded with the run where the record holds them.
      const recTip = num(meas(g, "tip_reference_mm")?.value);
      const recStress = num(meas(g, "stress_reference_mpa")?.value);
      const tipTarget = recTip ?? tipRef;
      const stressTarget = recStress ?? stressRef;
      const tipTol = corrected ? tolerancePct(g, p, "tip_deflection") : 1e-4;
      const stressTol = corrected ? tolerancePct(g, p, "root_stress") : 1e-4;
      const stressReq = corrected ? "root_stress" : "reported_values";
      return [
        {
          id: "tip",
          label: "Tip deflection",
          unit: "mm",
          role: "constraint",
          limit: tipTarget !== undefined && tipTol !== undefined ? { kind: "target", target: tipTarget, tolerance: tipTol, source: recTip !== undefined ? RECORDED : gradeRel } : undefined,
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
          limit: stressTarget !== undefined && stressTol !== undefined ? { kind: "target", target: stressTarget, tolerance: stressTol, source: recStress !== undefined ? RECORDED : gradeRel } : undefined,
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
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      const rel = path.relative(dir, abs);
      if (e.isDirectory()) {
        if (e.name !== "__pycache__" && e.name !== "controls") walk(abs);
        continue;
      }
      if (!/\.(md|json|py|scad|inp|sh|txt|toml)$/i.test(e.name) || fs.statSync(abs).size > 512 * 1024) continue;
      fs.readFileSync(abs, "utf8")
        .split("\n")
        .forEach((text, i) => {
          if (re.test(text) && out.length < 40) out.push({ file: rel, line: i + 1, text: text.trim().slice(0, 160) });
        });
    }
  };
  walk(dir);
  return out;
}
