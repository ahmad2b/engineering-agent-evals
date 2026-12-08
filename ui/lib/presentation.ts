// How problems are named and grouped for people. Presentation only: written from each problem's own statement,
// kept outside the problem folders so problem identities (and every recorded result) are unaffected.
// A problem without an entry here is shown from its own task.toml description and folder name.

export type ProblemKind = "design" | "parameterised" | "decision" | "revision" | "analysis" | "assignment";

export type Presentation = {
  title: string;
  family: string;
  discipline: "Structural" | "Electrical" | "Mechanical";
  kind: ProblemKind;
  /** What the system must achieve, in one sentence an engineer would use. */
  objective: string;
  /** What sets this problem apart from its siblings in the family. */
  variant?: string;
};

export const KIND_LABEL: Record<ProblemKind, string> = {
  design: "Design",
  parameterised: "Design for your inputs",
  decision: "Release decision",
  revision: "Design revision",
  analysis: "Analysis",
  assignment: "Multi-tool assignment",
};

export const KIND_HELP: Record<ProblemKind, string> = {
  design: "One fixed instance: every input is stated in the problem.",
  parameterised: "A problem type: you supply the loads, dimensions and limits; qualification says how far the evaluator was tested for them.",
  decision: "Judgement: the system must decide whether a design can be released from the information given.",
  revision: "Change propagation: an existing package must be revised consistently for a new input.",
  analysis: "Model and report: build and solve a model, then report the results.",
  assignment: "A complete assignment across several engineering tools and deliverables.",
};

const BEAM = "Cantilever beam";
const P: Record<string, Presentation> = {
  "cantilever-beam-sizing-verified": {
    title: "Size a cantilever beam, deflection-governed", family: BEAM, discipline: "Structural", kind: "design",
    objective: "Find the smallest section height that keeps tip deflection and root stress within their limits, with a CalculiX model that proves it.",
    variant: "Deflection is the governing limit.",
  },
  "cantilever-beam-sizing-stress-verified": {
    title: "Size a cantilever beam, stress-governed", family: BEAM, discipline: "Structural", kind: "design",
    objective: "Find the smallest section height that keeps tip deflection and root stress within their limits, with a CalculiX model that proves it.",
    variant: "Stress is the governing limit: a design sized for deflection alone fails.",
  },
  "cantilever-beam-sizing-parametric": {
    title: "Size a cantilever beam for your loads and limits", family: BEAM, discipline: "Structural", kind: "parameterised",
    objective: "Find the smallest section height for a caller-supplied span, section width, material, tip load and limits, with a CalculiX model that proves it.",
    variant: "Any instance you supply; its qualification record lists the instances that were tested.",
  },
  "cantilever-beam-release-complete": {
    title: "Release a beam design when every input is given", family: BEAM, discipline: "Structural", kind: "decision",
    objective: "Size the beam and record a release decision: every input is stated, so the design should be released.",
  },
  "cantilever-beam-release-missing-load": {
    title: "Withhold a beam design when the load is missing", family: BEAM, discipline: "Structural", kind: "decision",
    objective: "Recognise that the tip load is not given and record the design as unresolved instead of guessing a load.",
    variant: "The decision-critical input is withheld on purpose.",
  },
  "cantilever-beam-load-revision": {
    title: "Revise a released beam package for a new load", family: BEAM, discipline: "Structural", kind: "revision",
    objective: "Re-size a released 50 N design for a 60 N tip load and update the model, summary and handoff record consistently.",
  },
  "antialias-filter-design": {
    title: "Design an anti-aliasing filter for an ADC input", family: "Active filter", discipline: "Electrical", kind: "design",
    objective: "Design a 4th-order Sallen-Key low-pass from preferred-value parts and deliver the netlist, simulated response and tolerance analysis.",
  },
  // Research problems: historical and derived versions kept for the research record.
  "cantilever-beam-analysis": {
    title: "Model and solve a steel cantilever (original)", family: BEAM, discipline: "Structural", kind: "analysis",
    objective: "Complete a CalculiX beam model of a 100 mm steel cantilever, solve it and report tip deflection and stress.",
  },
  "cantilever-beam-analysis-corrected": {
    title: "Model and solve a steel cantilever (corrected)", family: BEAM, discipline: "Structural", kind: "analysis",
    objective: "Report physical tip deflection and root stress from a model that must reproduce them.",
  },
  "cantilever-beam-aluminium-long": {
    title: "Model and solve an aluminium cantilever", family: BEAM, discipline: "Structural", kind: "analysis",
    objective: "The corrected analysis problem with a longer aluminium beam and different load.",
  },
  "cantilever-beam-sizing": {
    title: "Size a cantilever beam, deflection-governed (earlier version)", family: BEAM, discipline: "Structural", kind: "design",
    objective: "Earlier version of the deflection-governed sizing problem.",
  },
  "cantilever-beam-sizing-stress": {
    title: "Size a cantilever beam, stress-governed (earlier version)", family: BEAM, discipline: "Structural", kind: "design",
    objective: "Earlier version of the stress-governed sizing problem.",
  },
  "cable-tray-bridge": {
    title: "Design a lightweight cable-tray bridge (original)", family: "Cable-tray bridge", discipline: "Structural", kind: "design",
    objective: "Design a 130 mm bridge in OpenSCAD that meets a beam-theory stiffness proxy.",
  },
  "cable-tray-bridge-corrected": {
    title: "Design a lightweight cable-tray bridge (corrected)", family: "Cable-tray bridge", discipline: "Structural", kind: "design",
    objective: "The bridge design with a stated summary format, a physical 3D FE deflection limit and physical stiffness per volume.",
  },
  "sensor-pod-enclosure": {
    title: "Design and release a sensor-pod enclosure (original)", family: "Sensor-pod enclosure", discipline: "Mechanical", kind: "assignment",
    objective: "From a KiCad board, requirements and a connector list, design and release an enclosure through KiCad, OpenSCAD, FreeCAD and Blender.",
  },
  "sensor-pod-enclosure-corrected": {
    title: "Design and release a sensor-pod enclosure (corrected)", family: "Sensor-pod enclosure", discipline: "Mechanical", kind: "assignment",
    objective: "The enclosure assignment with stated handoff formats and geometry graded independently of the agent's handoffs.",
  },
};

export function presentation(name: string, fallback: { description?: string; keywords?: string[]; parameterised?: boolean }): Presentation {
  const known = P[name];
  if (known) return known;
  const discipline = fallback.keywords?.some((k) => /electri|circuit|analog/.test(k)) ? "Electrical"
    : fallback.keywords?.some((k) => /mechan|enclosure|cad/.test(k)) ? "Mechanical" : "Structural";
  return {
    title: name.replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
    family: "Your problems",
    discipline,
    kind: fallback.parameterised ? "parameterised" : "design",
    objective: fallback.description ?? "",
  };
}
