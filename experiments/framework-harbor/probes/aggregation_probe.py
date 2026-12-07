"""How Harbor's default Mean metric aggregates multidimensional rewards with missing dimensions.

Inputs are the actual reward dicts from the oracle, nop and fabricated-summary trials.
Run: <harbor venv>/bin/python probes/aggregation_probe.py
"""
import glob, json
from harbor.metrics.mean import Mean

def rewards(job):
    f = glob.glob(f"jobs/{job}/*/result.json")[0]
    return json.load(open(f))["verifier_result"]["rewards"]

trials = {j: rewards(j) for j in ("oracle-1", "nop-1", "scripted-fabricated")}
agg = Mean().compute(list(trials.values()))
for k in ("valid", "task_score", "req_min_I", "claims_consistent", "proxy_stiffness_per_volume"):
    print(f"{k:28s}", {j: r.get(k, "MISSING") for j, r in trials.items()}, "-> mean", agg.get(k))
