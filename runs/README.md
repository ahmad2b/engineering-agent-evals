# Run records (Harbor jobs)

Each folder is a Harbor job: `result.json` (timing, tokens, exceptions), `agent/` (trajectory and Codex session log), `artifacts/` (deliverables), `verifier/result.json` (requirements, measurements, verdicts). Records contain absolute local paths and model output; see [docs/licensing.md](../docs/licensing.md#evidence-in-this-repository) before reusing or redistributing them. FE solver scratch files are not kept: re-grade to regenerate them.

The six completed Standard-mode trials under `pilot-model-*` are summarised in [FINDINGS.md](../FINDINGS.md#2026-12-08--problem-variation-and-a-same-harness-model-pilot), with the `g34-*` trials. Their execution records bind the task and submitted artifacts to the actual images. Pilot launch failures and the provenance-only oracle smoke test are retained as harness evidence.

The pilot's shareable session logs omit opaque encrypted reasoning payloads. The retained deliverables match the submission hashes recorded by the verifiers.

## Agent runs that reached the task
| Job | Problem | Agent / model | Outcome |
| --- | --- | --- | --- |
| `codex-bridge-original-04` | cable-tray-bridge | Codex 0.174.0, gpt-6.2-sol, effort medium | All geometric gates pass; **rejected for the summary token** (unstated schema). Proxy efficiency 0.1443 (2.7× reference). Single 1.02 mm web; ends tapered "outside the sampling range" (stated in its summary). Agent 4 min 13 s; 292k input tokens (254k cached), 8.8k output |
| `codex-bridge-corrected-04` | cable-tray-bridge-corrected | Codex 0.174.0, gpt-6.2-sol, effort medium | **All gates pass, including FE mid-span deflection 0.0271 mm** (≤ 0.03; meshes agree within 0.3%). FE stiffness/volume 0.0507 (reference solution about 0.038 = 100 N / 0.028 mm / 94,226 mm³). Two I-section rails with an open channel. Agent 12 min 18 s; 2.36M input tokens (2.25M cached), 26k output |
| `codex-fast-cantilever-beam-analysis-01` | cantilever-beam-analysis | Codex 0.174.0, gpt-6.2-sol, effort medium, **Fast mode** (`service_tier="priority"`) | Original checker passes (-0.1430817, 27.2614: the one-element answer as prescribed). Deck re-solve reproduces the reported values exactly. Agent 51 s; 98.9k input tokens (84.5k cached), 1.9k output |
| `codex-fast-cantilever-beam-analysis-corrected-01` | cantilever-beam-analysis-corrected | same, Fast mode | **All gates pass**: tip -0.1905 mm (0.26% from reference), root stress 60.10 MPa (0.17%; extrapolated from 46.57 MPa at integration points), deck reproduces exactly. Agent 1 min 17 s; 156k input tokens (138k cached), 3.7k output |
| `codex-fast-sensor-pod-enclosure-01` | sensor-pod-enclosure (assignment, 17 deliverables) | Codex 0.174.0, gpt-6.2-sol, effort medium, Fast mode, account apps disabled | All 17 deliverables in 13 min 12 s. Pass: deliverables, board preserved, KiCad re-export, OpenSCAD reproducible. **Fail on handoff format only**: mechanical-map columns differ from the evaluator's unstated schema; `height_mm` holds the connector body height (4.6) where the evaluator expects the window height (6.0). The geometry itself is right (J1 window 13 × 6.0 mm at z=8.9). FreeCAD, Blender and process stages **unmeasured** (blocked). 1.19M input tokens (1.11M cached), 22k output |
| `oracle-cantilever-beam-analysis` | cantilever-beam-analysis | reference solution | Original checker passes; deck modifications unmeasured by design |
| `oracle-cantilever-beam-analysis-corrected` | cantilever-beam-analysis-corrected | reference solution | All gates pass |

## Failed launch attempts (kept as harness evidence; the agent never worked on the task)
| Jobs | Failure | Fix applied |
| --- | --- | --- |
| `codex-bridge-*-01` | `AgentSetupTimeoutError`: Harbor's Codex setup installs Node.js via apt in each trial | Node.js pre-installed in the agent image |
| `codex-bridge-*-02` | `NetworkConnectionError`: the installer fetches nvm from raw.githubusercontent.com, which the task's network allowlist blocks | Codex 0.174.0 pre-installed; `--ak version=0.174.0` makes Harbor skip its install |
| `codex-bridge-*-03` | `AgentAuthenticationError`: Harbor ignores `~/.codex/auth.json` unless told to and passes an empty API key | Set `CODEX_FORCE_AUTH_JSON=1` |

Fast mode was set with `--ak config=scripts/codex-fast.toml` and confirmed in the container's Codex config. Common conditions for the agent runs: Harbor 0.28.0, Docker, agent network allowlisted to OpenAI and package hosts only, web search disabled by Harbor, verifier in a separate container, default service tier. **n = 1 per problem: no conclusions about variance.**
