# Research notes

Initial research: 7 December 2026. This is a working document, not a specification or a claim of novelty. See [README.md](README.md) for the project's purpose and principles.

## Evidence status

- **Primary page inspected:** the source documentation was opened and read for the stated point.
- **Indexed primary source:** the claim is supported by search excerpts from an official project, dataset or paper page. The full source and underlying artifacts still need inspection.
- **Lead:** retained from earlier research; verify the link, full source and relevant claim before relying on it.

No dataset samples, native hosts, benchmark runners or evaluators have been executed or independently validated for these notes. A published dataset or paper licence is not necessarily permission to redistribute every artifact or use it for training. Check terms, provenance and third-party rights at the asset level.

## 1. Reference workflows: Vector OS

Sources: [website](https://vectoros.one/), [workflow gallery](https://vectoros.one/gallery), [Ask, Plan and Build](https://vectoros.one/tutorials/ask-plan-build).

Earlier public-site research identified the following examples. The gallery and tutorial pages could not be reopened during this pass; reconfirm the examples, exact wording and status before relying on them.

| Domain | Reported public examples | Evaluation questions to investigate |
| --- | --- | --- |
| Naval and ship structure | From hull to structural geometry; hull to working drawings; flat and curved double bottom; parametric hull definition; structural framing | Geometry preservation, section dimensions, spacing, connectivity, drawing consistency, stated structural constraints |
| Façades | Curtain wall from DWG; VP02 panel; façade component; marine enclosure and glazing panel | Panel dimensions, openings, tolerances, relationships and protected geometry |
| Mechanical | Component detail to assembly review; two-chamber mould and tooling assembly | Feature edits, assembly relationships, clearances and functional constraints |
| Architecture and structures | Mushroom canopy; Revit reference layout | Spatial constraints, consistency between model and documentation, quantities and structural assumptions |

Earlier research reported references to Rhino, Blender, Revit and Maxsurf, and Grasshopper/Dynamo development. Connector availability, maturity and actual workflow support are unverified here. Public examples may be concept studies rather than production workflows. Reported failed or incomplete reviews could inspire negative cases, but are not usable labelled examples without the underlying artifacts, requirements, permissions and independent checks.

A useful distinction reported in the public material is between a model response, verified native execution and engineering acceptance. Treat this as a question to investigate across systems, not evidence that Vector OS lacks an evaluator or training pipeline. Do not infer its internal architecture or business needs from public descriptions.

## 2. Existing benchmarks and evaluation methods

### Strong initial candidates

| Source | Evidence status | What to investigate |
| --- | --- | --- |
| [EngiWorld task dataset](https://huggingface.co/datasets/HongchengGao/EngiWorld-Tasks) · [repository](https://github.com/Hongcheng-Gao/EngiWorld) · [project page](https://ttanddd.github.io/engiworld-homepage/) | Indexed primary source | 1,301 tasks, 26 engineering software platforms and six domains. The updated main experiment selects 306 tasks. Task instructions, metadata and verifiers are advertised. Inspect individual task files, software requirements, verification and licences. Strong candidate for reusing an existing task instead of inventing one. |
| [BenchCAD 1.0 repository](https://github.com/BenchCAD/BenchCAD-main) · [dataset](https://huggingface.co/datasets/BenchCAD/BenchCAD) | Primary README inspected; indexed dataset card | 17,900 execution-verified CadQuery programs across 106 part families; code generation, editing and numerical QA. Repository declares MIT code and CC BY 4.0 data. Geometry similarity and numerical accuracy are useful, but do not establish every functional requirement. Check actual assets and split design. |
| [CADWorld](https://cad-world.github.io/) · [paper](https://arxiv.org/abs/2609.16251) | Indexed primary source | FreeCAD computer-use tasks scored on saved engineering state, including constraints, model structure and downstream outputs. Examine task-specific executable checks and feasibility of running a representative task. |
| [neuralCAD-Edit](https://autodeskailab.github.io/neuralCAD-Edit/) · [code](https://github.com/AutodeskAILab/neuralCAD-Edit) | Indexed primary source | 192 multimodal edit requests and 384 edits from ten CAD designers. Useful for instruction following, alternative acceptable solutions and human acceptance. Verify data rights separately from paper rights. |
| [CADGenBench](https://github.com/huggingface/cadgenbench/) · [data](https://huggingface.co/datasets/HuggingAI4Engineering/cadgenbench-data) | Indexed primary source | Artifact-based CAD generation and editing; STEP/BREP scoring and local submission checks. Investigate how the metrics handle non-identical but valid solutions. |
| [BlenderWorld](https://github.com/QwenLM/BlenderWorld) · [project](https://blenderworld.github.io/) | Indexed primary source | 223 tasks across nine categories, with native Blender projects and rendered outputs. Useful for evaluating tool operation and multimodal instructions, not by itself proof of structural engineering correctness. |

### Additional leads from earlier research (unread in this pass)

- [CAD-bench, ICML 2026](https://icml.cc/virtual/2026/77860): investigate the reported discrepancy between successful gearbox construction and functional requirements. Earlier search suggested roughly 97% versus 4%; do not quote those numbers before checking definitions and the paper.
- [Done Is Not Correct](https://arxiv.org/abs/2611.10063): investigate silent CAD failures, independent grading and reference-solution validation.
- [CADAgentBench](https://arxiv.org/abs/2612.06015) · [project](https://cadagentbench.github.io/): investigate solver-in-the-loop evaluation and reported overfitting to exposed checks.
- [ENGDESIGN](https://arxiv.org/abs/2509.16204): reported 101 tasks across nine engineering domains; investigate grading, commercial software dependencies and reproducibility.
- [Text2CAD-Bench](https://arxiv.org/abs/2605.18430), [CADTestBench](https://arxiv.org/abs/2605.07807), [RealCADBench](https://arxiv.org/abs/2609.03773): compare geometric similarity, executable tests and design-intent evaluation.
- [DesignQA](https://arxiv.org/abs/2404.07917): rulebook- and document-grounded engineering QA; potential model-only evaluation approach.
- [CivilCADBench](https://arxiv.org/abs/2611.28853): civil engineering drawing understanding, reconstruction and design; inspect data and grading.
- [Parametric CAD Bench](https://cadbench.ai/): inspect tasks, native modelling history and constraint metrics.

Do not claim that existing benchmarks only measure geometry or that no naval, authority or recovery benchmark exists. The literature search is incomplete. The goal is to reuse and extend what is useful, not prove novelty at this stage.

## 3. Domain data and engineering references

These are candidate inputs, not ready-made agent evaluations. A usable task still needs explicit requirements and a justified oracle.

| Source | Evidence status | Value and limitations |
| --- | --- | --- |
| [MiDShip](https://github.com/noahbagz/MiDShip_Dataset) · [paper](https://arxiv.org/abs/2610.02214) | Indexed primary source | 12,753 synthetic cargo-hold structural designs; reported parametric geometry, structural properties, constraint evaluations and drawings. Potentially relevant to structural framing and drawing tasks. The repository directs commercial licensing enquiries to the author; verify terms before reuse, redistribution or commercial training. Inspect the actual data and constraint assumptions. Synthetic research designs are not certified vessels. |
| [Ship-D](https://github.com/noahbagz/shipd) · [paper](https://arxiv.org/abs/2305.08279) | Lead | Reported 30,000 parametric hulls with geometry and calculated drag characteristics. Useful for numerical reasoning or constrained geometry changes if the source assumptions hold. Research hulls may not represent practical ships; verify the physics and licence. |
| [TU Delft: Data-Driven Ship Design](https://doi.org/10.4121/240dcd4f-d238-4d05-aa30-46311382e16b) · [university record](https://research.tudelft.nl/en/datasets/data-collection-underlying-the-doctoral-thesis-data-driven-ship-d/) | Indexed primary source | Research data associated with CFD-based hull optimisation. Inspect parameters, hydrostatics, stability and resistance outputs before selecting any task; distinguish computed reference values from measured physical results. |
| [TU Delft: multi-fidelity vessel design](https://research.tudelft.nl/en/datasets/data-underlying-chapter-4-of-the-phd-dissertation-multi-fidelity-/) | Indexed primary source | Advertises Rhino/Grasshopper parametric model, simulation data and analysed cases. Candidate for a reproducible model-to-analysis task if required software and data rights permit. |
| [SIMMAN ship data](https://simman2020.kr/contents/Ship_data_summary.php) | Lead | Benchmark hulls and hydrodynamic experiments; investigate access, data use and appropriate comparison tolerances. |
| [University of Leeds structural shell data](https://archive.researchdata.leeds.ac.uk/1281/) | Lead | Earlier research reported Grasshopper definitions, analysis artifacts and scripts. Verify contents, licensing and runnable dependencies. Could extend beyond naval work. |
| Analytical hull forms (e.g. Wigley hull) | Hypothesis | Analytically tractable dimensions, displacement and hydrostatics could provide exact references for carefully defined tasks. Derive or source equations, units and domain assumptions independently before using them. |

Search mechanical, façade, building and other engineering domains before committing if a better task is available. No discipline has yet been selected.

## 4. Tools and independent artifact inspection

- [rhino3dm](https://github.com/mcneel/rhino3dm) · [official overview](https://www.rhino3d.com/en/features/developer/rhino3dm/) (**indexed primary source**): cross-platform Python library for reading, creating and writing native `.3dm` files without Rhino. It may permit artifact generation and independent geometric checks on Linux. It is not full Rhino, Grasshopper or Maxsurf execution. Check supported geometry operations and metadata against actual files.
- [FreeCAD](https://www.freecad.org/), [CadQuery](https://cadquery.readthedocs.io/) and [Blender Python API](https://docs.blender.org/api/current/) (**leads**): candidate environments for reproducible geometry creation, editing or inspection. Select by workflow, not convenience alone. A reference host experiment cannot establish another host's behaviour or qualify Vector OS's connectors.
- Native saved artifacts are preferable where relevant, but an interchangeable format or a numerical oracle may be enough for a specific question. Do not assume geometric correctness establishes load capacity, compliance or engineering approval.

## 5. Generating task variations and learning from executions

Related software-engineering work retained as leads:

- [SWE-smith](https://arxiv.org/abs/2504.21798): investigate generating solvable tasks around existing test oracles.
- [SWE-Gym](https://arxiv.org/abs/2412.21139): investigate real issue-based tasks and executable environments.
- [SWE-rebench and SWE-Bench++ research lead](https://arxiv.org/abs/2512.17419): investigate contamination controls and time-based splits; verify the exact paper and its claims.

Engineering hypotheses to test, not requirements:

- Start with one reference task. Vary parameters, constraints, context completeness, revisions or faults only where the expected behaviour remains independently justified.
- Establish both valid and deliberately invalid artifacts. Include cases with several acceptable solutions, missing information, conflicting requirements and protected geometry where relevant.
- Test whether checkers accept positive controls and reject negative controls. Avoid common-mode errors where the same faulty generator produces both answer and grader. Use independently derived properties, numerical references or expert review as appropriate.
- Distinguish what the agent sees from hidden verification criteria. Public instructions must still state all material acceptance requirements; hidden checks should test them, not invent secret requirements.
- If comparing models, hold tools, context, task conditions and budgets constant where possible; repeat trials and retain failures. Distinguish model-only experiments from end-to-end agent experiments. Attribute failures only where traces and controlled interventions support the inference.
- Collect the minimum useful records: task and source versions, model and harness configuration, permitted context, relevant actions and tool outcomes, artifacts, per-criterion verdicts, cost/latency if available, and limitations. No mandatory schema yet.
- Some verified trajectories and labelled failures may become learning candidates after rights, privacy, quality and representativeness review. Evaluation records are not automatically training examples. Keep held-out task families, near-duplicates and their traces out of tuning and training. Split before generating variants; investigate contamination from public benchmarks.

## 6. Selecting the first experiment

Compare candidates with actual artifacts rather than paper descriptions:

| Candidate | First feasibility question |
| --- | --- |
| Existing EngiWorld task | Can a relevant task and its verifier run independently with accessible software and suitable permissions? |
| MiDShip structural task | Can we inspect a representative model, derive a justified acceptance check, and obtain the necessary usage rights? |
| Native CAD edit | Can an independent reader verify changed and protected geometry, including alternate valid results? |
| Analytical engineering task | Can we independently derive numerical answers and tolerances without relying on unverified engineering assumptions? |
| Existing mechanical, civil or façade task | Does it offer a better combination of realism, meaningful verification, reuse rights and reproducibility? |

For the strongest candidate, inspect the actual files and source terms, reproduce a reference result, test its verifier with deliberate errors and establish a minimal repeatable experiment. Expand task variations or execution experiments only once that foundation holds.

## 7. Open questions

- What is the smallest meaningful task whose correctness we can establish independently?
- Which checks require an engineering specialist, a solver, proprietary software or external experimental evidence?
- Can we reuse existing benchmark tasks instead of creating equivalents?
- How can we separate model reasoning, orchestration, runtime execution and engineering outcome without claiming unsupported causal attribution?
- How can the same task specification work with different systems while preserving comparable evaluation conditions?
- What makes generated variations distinct and representative rather than near-duplicates?
- Which artifacts and traces can be shared or used for learning, and under what terms?

Update this document as sources are read and experiments performed. Record contrary evidence, rejected approaches and unresolved limitations. No claims of compatibility, performance, structural safety or production readiness should be made without supporting evidence.
