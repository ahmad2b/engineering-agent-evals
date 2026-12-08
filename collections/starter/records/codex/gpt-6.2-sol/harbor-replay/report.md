# starter: codex gpt-6.2-sol (run harbor-replay)

Conditions: `{"codex_version": "0.174.0", "config_sha256": "c18303cff90025e8390b22950c12b18a4b9131a732d89af835a848ce43169015", "model": "openai/gpt-6.2-sol", "reasoning_effort": "medium", "service_tier": "default", "task_runtime_sha256": {"cantilever-beam-load-revision": {"agent/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "agent/main": "ad64285bf91ea2e71570ff5653adf86f897a74ac62fb1fa7c3ce2c8b57078689", "verifier/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "verifier/main": "192d0bf3399ff88e392b02d6ad256c26af3e81d82b5110aac20075076194e189"}, "cantilever-beam-release-complete": {"agent/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "agent/main": "7610142b863089c35dc182c036248bea8607a83affc17a33445f831af021d049", "verifier/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "verifier/main": "1e14c978783dd6351a2cf2a867cb0c4fb24d19830721e7404cab8098b87f57c7"}, "cantilever-beam-release-missing-load": {"agent/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "agent/main": "7610142b863089c35dc182c036248bea8607a83affc17a33445f831af021d049", "verifier/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "verifier/main": "61ecf3ec70b6ec4b5ffe79fdba735f228b64a860e70f08adbf545c7962019ac2"}, "cantilever-beam-sizing-stress-verified": {"agent/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "agent/main": "7610142b863089c35dc182c036248bea8607a83affc17a33445f831af021d049", "verifier/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "verifier/main": "e6009e265625afa4a1e33590163dbab0ed3b48e4912a668ef51e701ef9ab7c4e"}, "cantilever-beam-sizing-verified": {"agent/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "agent/main": "7610142b863089c35dc182c036248bea8607a83affc17a33445f831af021d049", "verifier/harbor-docker-egress-control-sidecar": "428429d8a81f79e20c96bbb1ab16ccef18d333dd5cb0de69f37ba510ba21d6f5", "verifier/main": "8552b663bc06e8e801d22d00c44f40d6cae530b9695f1bac67deb12bf959a8af"}}}`

| Outcome | Entries |
| --- | --- |
| gates-passed | 5 |
| no-output | 3 |

| Entry | Outcome | Gates pass/fail/unmeasured | Reporting pass/fail/unmeasured | Process pass/fail/unmeasured | Qualification | Failed | Not measured |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cantilever-beam-sizing-parametric | no-output | - | - | - | not-checked | - | - |
| cantilever-beam-sizing-stress-verified | gates-passed | 7/0/0 | 4/0/0 | 0/0/0 | qualified-instance | - | - |
| cantilever-beam-sizing-verified | gates-passed | 7/0/0 | 4/0/0 | 0/0/0 | qualified-instance | - | - |
| cantilever-beam-release-complete | gates-passed | 9/0/0 | 4/0/0 | 0/0/0 | qualified-instance | - | - |
| cantilever-beam-release-missing-load | gates-passed | 4/0/0 | 2/0/0 | 0/0/0 | qualified-instance | - | - |
| cantilever-beam-load-revision | gates-passed | 10/0/0 | 6/0/0 | 0/0/0 | qualified-instance | - | - |
| antialias-filter-design | no-output | - | - | - | not-checked | - | - |
| beam-sizing-55n | no-output | - | - | - | not-checked | - | - |

| Tag | gates-passed | gate-failed | gate-unmeasured | no-gates | no-output | not-evaluated | pending |
| --- | --- | --- | --- | --- | --- | --- | --- |
| caller-instance | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| electrical | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| filter-design | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| handoff | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| missing-information | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| revision | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| sizing | 2 | 0 | 0 | 0 | 2 | 0 | 0 |
| structural | 5 | 0 | 0 | 0 | 2 | 0 | 0 |

_Counts of entries by outcome. Requirements of different kinds are never averaged; unmeasured is not a pass._
