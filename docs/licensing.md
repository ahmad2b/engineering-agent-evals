# Licensing and distribution review

Reviewed 8 December 2026. [Apache-2.0](../LICENSE) applies to original project code, documentation and self-authored problems to the extent the project can license them. [NOTICE](../NOTICE) preserves identified notices for included third-party source. Provider records, imported assets and image dependencies retain their own rights and terms. This is an engineering review of provenance and distribution obligations. The conclusions marked as interpretations need legal review before release.

**External readiness remains blocked for a full checkout, raw execution records and prebuilt images.** These are three separate distribution decisions. A clean, source-only release can be reviewed without relying on clearance of every historical asset or shipping prebuilt images. See [release blockers](#release-blockers).

## Evidence in this repository

Keeping evidence for reproducibility is a different decision from distributing it. Git history alone does not
resolve either: the repository is public, so anything committed is already distributed, and removing a file from
the current tree does not withdraw it.

| Evidence | Holds | Status |
| --- | --- | --- |
| Summaries: [FINDINGS](../FINDINGS.md) and `experiments/04`–`07` `RESULTS.md` | Project-authored accounts of runs, with measurements, timings and token counts; no transcripts | Public |
| Starter and self-authored problems, with their samples and qualification records | Briefs, graders, trusted inputs and samples written by the project | Public, under Apache-2.0 (see [starter collection](#starter-collection)) |
| Fixture and replay demonstrations (`collections/demo`, `collections/model-upgrade`, `examples/demo/`) | Prepared work and replayed outputs, with no new model calls | Public where the replayed work is project-owned; replays of model output follow the run records' row |
| Raw run records: `runs/`, `collections/starter/records/`, `experiments/03-codex-pilot/run-01/`, `experiments/framework-harbor/jobs/` | Model outputs, prompts, trajectories, logs, copies of task inputs, container paths; one console log holds a maintainer's local path | **Review required:** provider terms, privacy scrub and the rights in copied inputs ([execution records](#execution-records-and-model-training)) |
| Historical packages and audit material: `experiments/01`, `02`, `framework-harbor/tasks`, the EngiWorld-derived problems, `submissions/` | Imported checkers, decks, STLs, CAD and scene assets | **Review required:** see [historical packages](#historical-problem-packages) and [release blockers](#release-blockers) |

What the findings claim can be reproduced from public material: the library problems and their samples, the
evaluator and the documented commands. Raw records are kept as provenance for those claims, not as material to
reuse.

## Starter collection

The [manifest](../collections/starter/collection.json) selects seven packages and eight entries. The standing 55 N caller instance is the second use of the parameterised package. A package includes its brief, supplied inputs, evaluator, oracle and controls. CI and generated problem cards inherit the provenance of the inputs or text they reproduce.

| Problem / entry | Source and changes | Repository distribution, evaluation and training |
| --- | --- | --- |
| [cantilever-beam-sizing-parametric](../problems/cantilever-beam-sizing-parametric), including `beam-sizing-55n` | [EngiWorld beam ancestry][ew-beam]. [Generated type](../problems/cantilever-beam-analysis-corrected/make_sizing_type.py) adds declared inputs, derives the reference inside the verifier, and adds instance controls. The manifest’s inline inputs are project-authored. | Project-authored additions under Apache-2.0. Keep the EngiWorld lineage and MIT notice with any reused material. Same public-corpus conditions below. |
| [cantilever-beam-sizing-stress-verified](../problems/cantilever-beam-sizing-stress-verified) | [EngiWorld beam ancestry][ew-beam]. [Sizing generator](../problems/cantilever-beam-analysis-corrected/make_sizing.py) writes a new brief and decks; the current grader verifies physical-model conformance and uses the stress-governing reference. | Same generated-beam disposition. |
| [cantilever-beam-sizing-verified](../problems/cantilever-beam-sizing-verified) | Same [known ancestor][ew-beam] and generator; deflection governs, with new instructions, decks and verified limits. | Same generated-beam disposition. |
| [cantilever-beam-release-complete](../problems/cantilever-beam-release-complete) | [EngiWorld beam ancestry][ew-beam]. [Release generator](../problems/cantilever-beam-analysis-corrected/make_release.py) adds a release protocol and positive release case. | Same generated-beam disposition. |
| [cantilever-beam-release-missing-load](../problems/cantilever-beam-release-missing-load) | [EngiWorld beam ancestry][ew-beam]. Same generator withholds the force and adds conditional or unresolved release checks and fixtures. | Same generated-beam disposition. |
| [cantilever-beam-load-revision](../problems/cantilever-beam-load-revision) | [EngiWorld beam ancestry][ew-beam]. [Revision generator](../problems/cantilever-beam-analysis-corrected/make_revision.py) packages the earlier sizing work as revision A and supplies new handoff and verification for B. | Same generated-beam disposition. |
| [antialias-filter-design](../problems/antialias-filter-design) | Self-authored brief, behavioral op-amp in environment and verifier, calculations, circuits, nested output and controls. Package history starts at `8282225`; `71abdb9` adds the nested layout and awkward valid control. The op-amp file is project-authored and ngspice is installed from Ubuntu. | Apache-2.0 for package source and fixtures. The linked package sources and their binaries have separate terms. |

**Generated beam disposition.** EngiWorld explicitly applies MIT to its original code and retains separate terms for bundled material. Its beam task points to Martin Kraska’s MIT CalculiX-Examples repository but gives no file or commit for the secondary input. The two directly imported EngiWorld beam decks do not match a blob in the checked 1,042-file CalculiX-Examples tree at `316273e9105e44ce7e3ee05059dac1bc3f256a69`. An adapted or earlier source is still possible. The six starter beam folders have no exact copies of the five EngiWorld beam blobs checked, and the generators show how briefs, decks and control data were produced. This is evidence of new files, with attribution retained for the task lineage. It does not resolve the origins of the historical imported decks. [EngiWorld task manifest][ew-beam-json] · [EngiWorld MIT notice][ew-license] · [EngiWorld scope and component notices][ew-notices] · [CalculiX-Examples tree][ccx-examples-tree] · [CalculiX-Examples MIT notice][ccx-examples-license]

## Historical problem packages

| Problem | Source and local changes | Repository distribution |
| --- | --- | --- |
| [cantilever-beam-analysis](../problems/cantilever-beam-analysis) | [EngiWorld beam task][ew-beam]. Extracted task instruction; exact upstream `environment/beam_rect.inp`, `tests/engiworld_eval.py`, solution deck and summary. Reference deck duplicated in multiple controls. Project adds harness and controls. | EngiWorld MIT notice required. Same unresolved secondary deck provenance for the imported/copied decks. |
| [cantilever-beam-analysis-corrected](../problems/cantilever-beam-analysis-corrected) | [EngiWorld beam task][ew-beam]. Retains original instruction text, deck, checker and the one-element model in controls; extends the brief, re-solves work, and adds mesh and physical limits plus local generation tooling. | Same imported-deck blocker. Rights in the new verifier do not clear retained inputs. |
| [cantilever-beam-aluminium-long](../problems/cantilever-beam-aluminium-long) | [EngiWorld beam task][ew-beam]. Carries the original brief in its lineage and exact upstream checker. The [variant generator](../problems/cantilever-beam-analysis-corrected/make_variant.py) changes geometry, material and load and regenerates decks. | Preserve MIT for the copied checker and text. The old deck provenance gap follows exact or adapted copies of the imported deck wherever retained. |
| [cantilever-beam-sizing](../problems/cantilever-beam-sizing) | [EngiWorld beam ancestry][ew-beam]. Generated early deflection-governed sizing package. | Same generated-beam disposition as starter. |
| [cantilever-beam-sizing-stress](../problems/cantilever-beam-sizing-stress) | [EngiWorld beam ancestry][ew-beam]. Generated early stress-governed sizing package. | Same generated-beam disposition as starter. |
| [cable-tray-bridge](../problems/cable-tray-bridge) | [EngiWorld OpenSCAD task][ew-bridge]. Exact starter SCAD, baseline STL, constraints, proxy checker, reference SCAD, and upstream reference STL in fixtures. The local wrapper and controls extend the task. | MIT plus notice for identifiable original code. The manifest links to tools and documentation; the scope of that MIT grant for STLs and other non-code task material is unverified. Hold these assets and their copies pending clearance. |
| [cable-tray-bridge-corrected](../problems/cable-tray-bridge-corrected) | [EngiWorld OpenSCAD task][ew-bridge]. Retains inputs, checker and exact reference STL in controls; adds summary schema and 3D FE requirements plus a local reference design. | Same source and geometry disposition. Apply the separate [TetGen](#engine-and-toolchain-licences) review before distributing the corrected verifier. |
| [sensor-pod-enclosure](../problems/sensor-pod-enclosure) | [EngiWorld sensor task][ew-sensor]. Exact PCB, keepouts, mechanical inputs, SCAD seed and handoff notes; exact checker and 16 upstream reference deliverables, including STEP, STL, OBJ, BLEND and PNG. Five inputs are copied to `tests/trusted/`. | MIT plus notice for identifiable original code. Hold external distribution of CAD and scene assets pending the asset-specific rights review below. |
| [sensor-pod-enclosure-corrected](../problems/sensor-pod-enclosure-corrected) | [EngiWorld sensor task][ew-sensor]. Same imported assets, plus the upstream export in `tests/trusted/`. Adds explicit handoff/schema/scene requirements and remeasurement. | Same embedded CAD, render and scene hold, including copies in controls, outputs and images. |

The pinned Git tree matches 7 bridge files in the original package and 6 in the corrected one, including the upstream reference STL in both packages' controls. It matches 27 sensor files in the original package and 28 in the corrected one, including input duplicates and the corrected verifier's trusted export. The reference board also matches after the task's declared CRLF checkout conversion. The run log records a CRLF input whose line-normalized content matches the committed LF input. The conversion before that run is unrecorded. The original instructions match the source manifest text after trimming surrounding whitespace. Corrected and long-beam instructions retain that source text as a prefix. [EngiWorld sensor task][ew-sensor] · [Sensor source line-ending policy][ew-sensor-eol]

The sensor PCB embeds four `MountingHole:MountingHole_3.2mm` pads and five `Engiworld:*` entries with no `(model …)` references. Published generation scripts copy the PCB, build component proxies as FreeCAD boxes, and construct Blender materials around the exported assembly. This supports a procedural origin for the reference geometry and render. KiCad's design exception can cover eligible embedded library data and generated outputs. A grant covering the distributed task assets remains to be confirmed. [Sensor generation scripts][ew-sensor-scripts] · [KiCad library terms][kicad-lib]

For original project source and fixtures, Apache-2.0 contains no evaluation- or training-specific prohibition. MIT grants broad reuse including copying and modification with notice retention. These statements apply to identifiable material within each licensor's grant. They do not extend to other rights or to generated corpus records. Keep attribution with training-source copies; review any redistributable derived dataset, memorized content and applicable contract terms separately. [Apache-2.0][apache] · [EngiWorld MIT][ew-license] · [CalculiX-Examples MIT][ccx-examples-license]

[apache]: https://www.apache.org/licenses/LICENSE-2.0.txt
[ew-license]: https://github.com/Hongcheng-Gao/EngiWorld/blob/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/LICENSE
[ew-notices]: https://github.com/Hongcheng-Gao/EngiWorld/blob/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/THIRD_PARTY_NOTICES.md
[ew-beam]: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/calculix/task-01
[ew-beam-json]: https://github.com/Hongcheng-Gao/EngiWorld/blob/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/calculix/task-01/task-01.json
[ew-bridge]: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/design-optimization/cli/openscad/task-03
[ew-sensor]: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/cross-software-coordination/cli/kicad--openscad--freecad--blender/task-01
[ew-sensor-eol]: https://github.com/Hongcheng-Gao/EngiWorld/blob/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/cross-software-coordination/cli/kicad--openscad--freecad--blender/task-01/.gitattributes
[ew-sensor-scripts]: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/cross-software-coordination/cli/kicad--openscad--freecad--blender/task-01/_internal
[ccx-examples-tree]: https://github.com/calculix/CalculiX-Examples/tree/316273e9105e44ce7e3ee05059dac1bc3f256a69
[ccx-examples-license]: https://github.com/calculix/CalculiX-Examples/blob/316273e9105e44ce7e3ee05059dac1bc3f256a69/LICENSE

## Engine and toolchain licences

The recipes install upstream binaries and add project wrappers, inputs or configuration. No solver executable or container archive was found among tracked files. The table names the principal direct dependencies, observes installed versions where available, and points to first-party terms. It is not a manifest of all packages shipped in a particular image. Inspect both base and derived layers before distributing a concrete build.

| Component | Used by and verified source | Obligations on redistribution |
| --- | --- | --- |
| Ubuntu Noble base, pinned by manifest digest `168a88cc…` | All starter images and bridge images. The sampled beam and filter verifiers report Ubuntu 24.04.5. Docker identifies Canonical as maintainer. [Official image][ubuntu-image] · [Canonical IP policy][ubuntu-ip] | Preserve the applicable per-package terms, sources and notices. Assess Canonical's trademark policy for a modified image. A base digest is a provenance identifier, not a uniform licence. |
| Debian Trixie base via KiCad, pinned digest `770e2fa0…` | Sensor agent and verifier. Local image identification names Debian 13 and the KiCad CI image source. [KiCad image recipe][kicad-image] · [Debian licences][debian-licenses] | Audit image layers, OS package versions, Debian copyright files and corresponding sources. |
| Python 3.12 slim Bookworm base, pinned digest `44cf1793…` | Authoring template, both agent and verifier. Python is PSF-licensed with historical notices. [Python 3.12.3 licence][python] · [Official Python image][python-image] | Preserve Python and bundled Debian notices and corresponding sources for each copyleft dependency. A Bookworm image is more than CPython. |
| CalculiX CrunchiX `2.21-1` | Beam and corrected-bridge images; GPL-2 per the Ubuntu package copyright file. This is the solver, distinct from MIT CalculiX-Examples. [Exact Ubuntu source descriptor][ccx-pkg] · [Solver source][ccx-source] | GPL-2.0-only obligations for the packaged executable, including matching corresponding source for distribution, or a valid alternative under §3. Preserve distro patches, licences and build materials. |
| ngspice `42+ds-3build1`; Debian `44.2+ds-1` observed in sensor image | Electrical agent/verifier and possibly inherited by KiCad builds. The observed Ubuntu package says main files are BSD-3-Clause. The Debian package also lists other terms, including LGPL-2, GPL-2+, CC BY-SA and public-domain sections. Tarball source includes/excludes different material than the binary. [Exact Ubuntu source descriptor][spice-pkg] · [ngspice licensing notes][spice] | Preserve BSD and other notices. Determine which additional components are conveyed and comply with those terms and any source obligations. The package’s per-file licences control over a shorthand “BSD” label. |
| OpenSCAD | Bridge agent and sensor agent/verifier. Debian `2021.01-8` observed; package copyright says GPL-2-or-later with CGAL exception and additional per-file terms. [2021.01 upstream licence][openscad] · [Debian package source][openscad-pkg] | Retain notices, exception and matching source for shipped packages. Assess libraries separately. OpenSCAD's licence alone does not assign the licence of input SCAD or output meshes. |
| TetGen and trimesh | Bridge. Corrected verifier imports `tetgen==0.8.4`; observed wheel licence contains MIT text for PyVista wrapper and a separate AGPL-3.0-or-later/commercial dual licence for bundled TetGen. `trimesh==5.2.2` carries MIT, Michael Dawson-Haggerty. [TetGen 0.8.4 release][tetgen] · [Native TetGen licence][tetgen-core] · [trimesh 5.2.2][trimesh] | Preserve notices and deliver matching source for AGPL-covered code. The in-process bridge import needs a combined-work review before shipping an Apache-only verifier, and AGPL §13 should be reviewed for a modified program offered over a network. Obtain a commercial licence, replace the dependency, or distribute a reviewed compliant combination. |
| KiCad 10.0.4 and stock libraries | Sensor agent/verifier. Image labels identify KiCad, GPL-3.0-or-later and stock symbols/footprints. App terms include file exceptions. Library collections are CC BY-SA 4.0 with the design exception. [KiCad image recipe][kicad-image] · [Tagged licence][kicad-tag] · [Program and library terms][kicad] · [Library exception][kicad-lib] | Preserve software notices and supply corresponding source for GPL components. For bundled library collections retain CC terms, attribution and notices. Verify separate 3D models and add-ons by package; the design exception addresses designs and their generated files. |
| FreeCAD 1.1.0 AppImage | Sensor agent/verifier extract the AppImage and add a wrapper. The upstream release asset digest `ef85f171…` matches the recipe, and the tag’s main licence file is LGPL-2.1. The extracted tree includes other package licences, including VTK and SDL. [Release asset metadata][freecad-release] · [Tag licence][freecad] | Preserve component notices, provide matching sources as applicable, and satisfy LGPL replacement/relinking obligations where applicable. Audit bundled Qt, OpenCASCADE, Python and other dependencies from the actual artifact; the main project licence is insufficient. |
| Blender 5.2.0 Linux archive | Sensor agent/verifier, extracted without source changes. Vendor checksum `96f6c181…` matches. Upstream COPYING points to GPL text; inspected binary's licence manifest identifies Blender as GPL-3.0-or-later and lists third-party components. [Tag COPYING][blender] · [Release checksums][blender-sha] · [Tag third-party notices][blender-notices] | Preserve notices and corresponding source for the exact build and its redistributable components. Determine render and model provenance separately. |
| Python and scientific/runtime helpers | Ubuntu/Debian Python, NumPy (BSD-3-Clause), pip (MIT) and distro dependencies. The bridge verifier’s installed Ubuntu NumPy is `1:1.26.4+ds-6ubuntu1`; the sensor’s Debian package is `1:2.2.4+ds-1`. [CPython][python] · [NumPy 1.26.4][numpy] · [pip 24.0][pip] | Preserve upstream and packaging notices. Audit bundled NumPy components, numerical libraries (such as BLAS) and runtime/compiler dependencies as part of the exact image. |
| Agent CLI tooling and certificates | Node.js (MIT and component terms), npm (Artistic-2.0 and dependencies), curl (curl licence), ripgrep (MIT or Unlicense for upstream code), distro CA bundle and xz-tools. Sensor installs Debian graphics/GL/X11 libraries as well. [Node.js][node] · [npm][npm] · [curl][curl] · [ripgrep][ripgrep] · [CA package][ca] · [XZ][xz] · [Mesa][mesa] | Apply packaging and transitive terms to shipped files. Use installed package copyright files and matched sources for the GL/X stack (including Mesa), certificate data, compression libraries and any additional packages actually present. |
| OpenAI Codex CLI `0.174.0` and Harbor `0.28.0` | Codex is installed by agent recipes and has an Apache-2.0 tagged licence. Harbor is an optional host tool, Apache-2.0, with no tracked package binaries. Recipes use them without changing their source. [Codex tag licence][codex] · [Harbor release metadata][harbor] | Retain notices and audit shipped platform binaries and transitive components if packaging these tools. CLI licences convey no service rights or model output licences. |
| Historical Gmsh, CadQuery, FEniCS and BRL-CAD | Frozen experiment tooling only. Historical bridge verifier recipe installs Ubuntu `python3-gmsh`; experiment scripts also use CadQuery and upstream FEniCS/BRL-CAD examples. The inspected project-level licences are [Gmsh][gmsh], [CadQuery][cadquery], [DOLFIN/FEniCS][fenics] and [BRL-CAD][brlcad]. | These source links identify projects, not the exact old binary content or imported example rights. Exclude unaudited historical images and raw bundles from a release. |

Running a tool for evaluation is separate from redistributing its code, image, input assets or output data. These software licences do not supply a licence for unrelated tool output or an imported design. Commercial use under a copyleft licence is possible subject to its terms. Interpretation: keeping an unmodified solver executable beside an independently authored CLI wrapper can be aggregation. Importing a native extension into the verifier is a materially different case. No conclusion here licenses an AGPL/GPL derivative under Apache-2.0. [Apache/GPL compatibility guidance][apache-gpl] · [GPL-2.0 §3][gpl2] · [GPL-3.0 §§5–6][gpl3] · [AGPL-3.0 §13][agpl]

[ubuntu-image]: https://hub.docker.com/_/ubuntu
[ubuntu-ip]: https://canonical.com/legal/intellectual-property-policy
[kicad-image]: https://gitlab.com/kicad/kicad-ci/kicad-cli-docker
[debian-licenses]: https://www.debian.org/legal/licenses/
[python]: https://github.com/python/cpython/blob/v3.12.3/LICENSE
[python-image]: https://hub.docker.com/_/python
[ccx-pkg]: https://archive.ubuntu.com/ubuntu/pool/universe/c/calculix-ccx/calculix-ccx_2.21-1.dsc
[ccx-source]: https://github.com/Dhondtguido/CalculiX
[spice-pkg]: https://archive.ubuntu.com/ubuntu/pool/universe/n/ngspice/ngspice_42+ds-3build1.dsc
[spice]: https://ngspice.sourceforge.io/devel.html
[openscad]: https://github.com/openscad/openscad/blob/openscad-2021.01/COPYING
[openscad-pkg]: https://sources.debian.org/src/openscad/2021.01-8/debian/copyright/
[tetgen]: https://pypi.org/project/tetgen/0.8.4/
[tetgen-core]: https://github.com/TetGen/TetGen/blob/main/README.md
[trimesh]: https://pypi.org/project/trimesh/5.2.2/
[kicad]: https://www.kicad.org/about/licenses/
[kicad-tag]: https://gitlab.com/kicad/code/kicad/-/blob/10.0.4/LICENSE
[kicad-lib]: https://www.kicad.org/libraries/license/
[freecad-release]: https://api.github.com/repos/FreeCAD/FreeCAD/releases/tags/1.1.0
[freecad]: https://github.com/FreeCAD/FreeCAD/blob/1.1.0/LICENSE
[blender]: https://github.com/blender/blender/blob/v5.2.0/COPYING
[blender-sha]: https://download.blender.org/release/Blender5.2/blender-5.2.0.sha256
[blender-notices]: https://github.com/blender/blender/blob/v5.2.0/release/license/license.md
[numpy]: https://github.com/numpy/numpy/blob/v1.26.4/LICENSE.txt
[pip]: https://github.com/pypa/pip/blob/24.0/LICENSE.txt
[node]: https://github.com/nodejs/node/blob/v20.19.2/LICENSE
[npm]: https://github.com/npm/cli/blob/v9.2.0/LICENSE
[curl]: https://github.com/curl/curl/blob/curl-8_14_1/COPYING
[ripgrep]: https://github.com/BurntSushi/ripgrep/blob/14.1.1/COPYING
[ca]: https://packages.ubuntu.com/noble/ca-certificates
[xz]: https://www.tukaani.org/xz/
[mesa]: https://docs.mesa3d.org/license.html
[codex]: https://github.com/openai/codex/blob/rust-v0.174.0/LICENSE
[harbor]: https://pypi.org/project/harbor/0.28.0/
[gmsh]: https://gmsh.info/dev/doc/texinfo/gmsh.pdf#page=433
[cadquery]: https://github.com/CadQuery/cadquery/blob/master/LICENSE
[fenics]: https://bitbucket.org/fenics-project/dolfin/src/master/COPYING
[brlcad]: https://github.com/BRL-CAD/brlcad/blob/main/COPYING
[apache-gpl]: https://www.apache.org/licenses/GPL-compatibility.html
[gpl2]: https://spdx.org/licenses/GPL-2.0-only.html
[gpl3]: https://spdx.org/licenses/GPL-3.0-only.html
[agpl]: https://spdx.org/licenses/AGPL-3.0-only.html

## Export and distribute an evaluator image

A Dockerfile conveys the recipe and any source files that accompany it. An exported image conveys binaries in every included layer, plus the verifier's copied `tests/`, foundation entry and checker, and the packaged qualification record. A verifier image generally omits the agent's workspace and model CLI. Sensor verifiers nevertheless copy upstream trusted assets under `tests/`. Deleting a file in a later layer does not remove its bytes from an exported earlier layer. [Verifier build and export](../scripts/evaluate.py)

In the sampled antialias evaluator, `/usr/share/doc/ngspice/copyright` exists, while the foundation layer contains neither the project licence nor the project notice. The current export creates a Docker archive only. It does not create notices, supply source or verify rights in its payload.

For redistribution to another organisation:

1. Identify the exact image digest, OS/architecture, base and layer digests. Inventory installed packages with versions and source package IDs, vendored files, exact Python and Node artifacts, and archived binaries. Include dependencies from the base and from bundled AppImage, wheels and archives. Compare against the resolved artifacts; some installs are snapshot-based or unpinned.
2. Audit any copied inputs and qualification data. Exclude held material and verify that it never appears in prior layers. Ship [LICENSE](../LICENSE), [NOTICE](../NOTICE), per-component licences and required credits alongside the image (and preferably also inside it). Keep licence files supplied by upstream.
3. Supply the complete corresponding source and required build and installation materials for the particular binaries, including base/distro patches and bundled packages. Use the distribution mechanism allowed by each licence: for example, deliver matching source alongside the binary, or use a valid offer where its licence allows it. A generic link to project HEAD, a package name or an image digest does not by itself meet that obligation. Review LGPL replacement/relinking rights and installation information where applicable. Verify that any forwarded offer is valid for the distributor and recipient. [GPL-2.0 §3][gpl2] · [GPL-3.0 §6][gpl3] · [LGPL-2.1 §§4–6][lgpl2] · [AGPL-3.0][agpl]
4. Review image branding and any combination or network obligations before distribution. Keep an artifact-specific manifest, notices and matched source alongside each release. A reviewed source and recipe distribution, with adopters building images locally, avoids shipping those binaries. The included source and assets still need their own clearance.

[lgpl2]: https://spdx.org/licenses/LGPL-2.1-only.html

## Other included and generated material

| Material | Evidence and disposition |
| --- | --- |
| Workspace source | The shadcn `base-nova` scaffold was added in `485f8b0`. Its four tracked UI components match the upstream styled registry content apart from end-of-file normalization; registry source at the `4.24.1` tag has the same structure with style placeholders. Preserve upstream MIT terms in [NOTICE](../NOTICE). Project-authored views and modifications use Apache-2.0 where applicable. [shadcn tag licence][shadcn] · [Pinned registry source][shadcn-pinned] · [Styled registry][shadcn-registry] |
| Workspace dependency and browser build | `ui/package-lock.json` pins npm dependencies. Artifacts include Geist (SIL OFL 1.1, fonts bundled on build), Lucide icons (ISC, with Feather icons under MIT), `caniuse-lite` data (CC BY 4.0), and optional Sharp/libvips native packages with LGPL-3.0-or-later and other licences. No font files or build bundle are tracked. Inspect the actual client, server and platform artifacts before publishing a compiled distribution, and include the licences, icon/font/data credits and native source where required. [Geist OFL][geist] · [Lucide terms][lucide] · [caniuse-lite][caniuse] · [Sharp binary packaging][sharp] · [libvips licence][vips] |
| Project-authored examples, scaffolds and fixtures | Bracket Studio code and synthetic order inputs, generated UI walkthrough fixtures and screenshots, the authoring template and original scripts and documentation can follow the project licence where owned. Copies of task materials, screenshots rendering them, and any derived record retain the rights of what they reproduce. The shared grading helper's vendored copies are project code. |
| Historical experiment files | `experiments/01-verifier-controls/raw/` preserves the EngiWorld beam answer deck and checker and the FreeCAD task-14 checker. `experiments/02-openscad-bridge/` and `experiments/framework-harbor/` include the OpenSCAD task's inputs, checker and reference copies. Comparing nonempty blobs from these tasks found 44 exact copies under experiments and 41 under runs (including the sensor sample). `experiments/03-codex-pilot/run-01/` also has model output and prompts. Carry known upstream notices with retained files and withhold any assets of unverified provenance. [EngiWorld licence][ew-license] · [FreeCAD task-14][ew-freecad] |
| External manual submission | [Provenance](../submissions/cantilever-beam-aluminium-long/external-manual-01/PROVENANCE.md) says it is licensed as the repository and describes hand-authored work by a maintainer's assistant. The final outward grant and permissions for that contribution are not independently verified. Confirm the grant and any applicable service terms, or omit the submission. |
| Research sources mentioned by reference | Research references to repos, datasets, manuals or papers do not cause those projects' licences to apply to this checkout. Only identified copies are included in this review. Check an exact version and rights before copying a referenced asset, adding it to the benchmark or using it for training. |

[shadcn]: https://github.com/shadcn-ui/ui/blob/a3ba5d44947e53034ac124f728e20b3b5b20e53f/LICENSE.md
[shadcn-pinned]: https://github.com/shadcn-ui/ui/tree/a3ba5d44947e53034ac124f728e20b3b5b20e53f/apps/v4/registry/bases/base/ui
[shadcn-registry]: https://ui.shadcn.com/r/styles/base-nova/button.json
[geist]: https://github.com/vercel/geist-font/blob/main/OFL.txt
[lucide]: https://lucide.dev/license
[caniuse]: https://github.com/browserslist/caniuse-lite/blob/main/LICENSE
[sharp]: https://sharp.pixelplumbing.com/install/#prebuilt-binaries
[vips]: https://github.com/libvips/libvips/blob/master/LICENSE
[ew-freecad]: https://github.com/Hongcheng-Gao/EngiWorld/tree/e10788b0d6e90adb3e4aa9d26cca1989df77b4a6/task/single-software-execution/cli/freecad/task-14

## Execution records and model training

`runs/`, the saved starter reports and replays under `collections/starter/records/`, and historical experiments mix harness metadata, solver readings, model outputs, prompts, trajectories, logs and copied task inputs. A generated file may reproduce the upstream input. Oracle work produced by project-owned code can be assessed separately, retaining the terms of copied inputs. The project licence alone grants no rights to an intact third-party run archive.

- The current OpenAI individual terms assign rights in output as between the parties to the extent permitted by law, and prohibit using output to develop competing models. The business agreement has a similar restriction with specified exceptions. These references establish the general terms reviewed, not which agreement, geography, account or negotiated exceptions applied to every run. Check the agreement that governed the run, the intended use and any permission to pass material downstream. Reject blanket evaluation, distillation and commercial dataset grants based solely on an output-ownership sentence. [Individual terms][openai-terms] · [Business agreement][openai-business]
- Provider policies allow some reviewed sharing and require appropriate attribution or AI-origin disclosure in covered cases. Research publication and distribution of raw prompts, logs or a training corpus are separate decisions. Confirm provider, model, plan, applicable terms and output authorship for each proposed record. [OpenAI publishing policy][openai-sharing]
- Review privacy and confidentiality in parallel with copyright. Sanitize prompts, tool outputs, logs, source/input copies, user identifiers, host paths, and any credentials or customer material; inspect history in the proposed distribution too. An aggregate report or re-created synthetic fixture can reduce the payload. Trace row/source lineage if records later become training candidates.

[openai-terms]: https://openai.com/policies/terms-of-use/
[openai-business]: https://openai.com/policies/services-agreement/
[openai-sharing]: https://openai.com/policies/sharing-publication-policy/

## Release blockers

| Blocks | Unresolved item | Options |
| --- | --- | --- |
| Publishing the full repository, including history | EngiWorld's scoped MIT notice establishes terms for original code. Two directly imported beam decks lack a verified secondary source path/revision; bridge STLs and other non-code task assets have no verified grant for this release. Exact copies exist in controls, runs and experiments. | Obtain source-file attribution and an applicable grant, replace with independently authored equivalents in new problem versions, or omit affected paths, copies and history from a curated distribution. |
| Publishing sensor CAD/scene material | All reference deliverables trace to EngiWorld, including the PCB line-ending conversion. Rights to each incorporated component, model and scene asset are unresolved. | Confirm the component and scene asset inventory and grants; use the KiCad exception for eligible designs and outputs; recreate with project-authored/licensed geometry and assets, or omit these packages and their copies. |
| Publishing unchecked historical material | Frozen experiments include imported checkers and task copies, raw session and results data, and an external submission has an unconfirmed grant. | Clear provenance and permissions per artifact or exclude these paths and historical copies. Publish audited summaries separately. |
| Distributing raw execution records / preparing training data | No per-run provider/copyright/privacy clearance covers the mixed archives. | Publish reviewed aggregates or synthetic replays; get applicable provider and contributor rights, review other inputs and scrub the exact proposed release. Keep training selection separate. |
| Sharing image archives or registries | Missing artifact-specific notice/source bundles and an unreviewed TetGen-linked bridge combination; image content can copy sensor inputs. | Build locally from cleared source and recipes, or assemble and review the source/notice packages; replace or license TetGen, or publish a compliant combination after legal review. |
| Shipping a prebuilt workspace bundle | A build can redistribute dependency code, fonts, data and optional native modules. The lockfile and source notices do not describe the shipped bundle. | Publish reviewed source with build instructions, or inventory the built artifacts and ship their required notices, licence texts and matching source. |

A path excluded from an archive can still exist in Git history, an inherited Docker layer, a test fixture or a replay. Validate the actual artifact to be distributed. Keep the original research evidence in its controlled location. Decide release scope, third-party permissions and any legal interpretations with the responsible maintainer and counsel.
