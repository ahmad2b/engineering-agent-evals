"""Validate requirements.json and result.json files against contract v1 (docs/result-contract.md).

Usage: python3 scripts/check_result.py <file.json> [...]    (requirements.json or result.json; type detected)
       python3 scripts/check_result.py --all                 (every problems/*/tests/requirements.json)
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KINDS = {"gate", "reporting", "process", "objective"}
OPS = {"<=", ">=", "<", ">", "between", "within"}
BASIS_TYPES = {"source-document", "standard", "calculation", "expert", "assumption"}
REF_KINDS = {"analytical", "numerical", "rule", "tool-reproduction", "expert"}


def check_requirements(reqs, errs, where):
    ids = set()
    for r in reqs:
        for k in ("id", "kind", "statement", "origin"):
            if k not in r:
                errs.append(f"{where}: requirement missing '{k}': {r.get('id')}")
        if r.get("kind") not in KINDS:
            errs.append(f"{where}: {r.get('id')} kind {r.get('kind')!r}")
        basis = r.get("basis")
        if basis is not None and not (isinstance(basis, dict) and isinstance(basis.get("source"), str) and basis["source"].strip()
                                      and basis.get("type") in BASIS_TYPES):
            errs.append(f"{where}: {r.get('id')} basis needs a type ({', '.join(sorted(BASIS_TYPES))}) and a non-empty source")
        lim = r.get("limit")
        if lim is not None:
            if r.get("kind") == "objective":
                if lim.get("direction") not in ("maximize", "minimize"):
                    errs.append(f"{where}: objective {r['id']} needs limit.direction")
            elif lim.get("op") not in OPS:
                errs.append(f"{where}: {r['id']} limit op {lim.get('op')!r}")
            elif lim["op"] == "between" and not {"low", "high"} <= lim.keys():
                errs.append(f"{where}: {r['id']} between needs low/high")
            elif lim["op"] == "within" and not {"reference", "tolerance"} <= lim.keys():
                errs.append(f"{where}: {r['id']} within needs reference/tolerance")
            elif lim["op"] in ("<=", ">=", "<", ">") and "value" not in lim:
                errs.append(f"{where}: {r['id']} needs limit.value")
        ids.add(r.get("id"))
    for r in reqs:
        for d in r.get("depends_on", []):
            if d not in ids:
                errs.append(f"{where}: {r['id']} depends on unknown {d}")
    return ids


def check(path):
    errs = []
    d = json.loads(Path(path).read_text())
    contract = d.get("contract")
    if contract == "engineering-evals/requirements@1":
        check_requirements(d.get("requirements", []), errs, path)
        if not {"name", "version"} <= d.get("problem", {}).keys():
            errs.append(f"{path}: problem needs name and version")
        prob_dir = Path(path).resolve().parent.parent
        toml = prob_dir / "task.toml"
        if toml.exists() and prob_dir.parent.name == "problems" and d["problem"].get("name") != prob_dir.name:
            errs.append(f"{path}: problem.name {d['problem'].get('name')!r} != folder {prob_dir.name!r}")
    elif contract == "engineering-evals/result@1":
        ids = check_requirements(d.get("requirements", []), errs, path)
        kinds = {r["id"]: r["kind"] for r in d.get("requirements", [])}
        mids = {m.get("id") for m in d.get("measurements", [])}
        rids = {x.get("id") for x in d.get("references", [])}
        for m in d.get("measurements", []):
            if m.get("status") not in ("measured", "unmeasured"):
                errs.append(f"{path}: measurement {m.get('id')} status {m.get('status')!r}")
            if m.get("status") == "unmeasured" and m.get("value") not in (None,):
                errs.append(f"{path}: unmeasured measurement {m.get('id')} has a value")
        for x in d.get("references", []):
            if x.get("kind") not in REF_KINDS:
                errs.append(f"{path}: reference {x.get('id')} kind {x.get('kind')!r}")
        seen = set()
        for v in d.get("verdicts", []):
            rid = v.get("requirement")
            seen.add(rid)
            if rid not in ids:
                errs.append(f"{path}: verdict for unknown requirement {rid}")
                continue
            allowed = {"measured", "unmeasured"} if kinds[rid] == "objective" else {"pass", "fail", "unmeasured"}
            if v.get("verdict") not in allowed:
                errs.append(f"{path}: {rid} verdict {v.get('verdict')!r} not allowed for {kinds[rid]}")
            for m in v.get("measurements", []):
                if m not in mids:
                    errs.append(f"{path}: {rid} cites unknown measurement {m}")
            for x in v.get("references", []):
                if x not in rids:
                    errs.append(f"{path}: {rid} cites unknown reference {x}")
        for rid in ids - seen:
            errs.append(f"{path}: no verdict for {rid}")
    else:
        errs.append(f"{path}: unknown or missing contract {contract!r}")
    return errs


if __name__ == "__main__":
    paths = [str(p) for p in sorted(ROOT.glob("problems/*/tests/requirements.json"))] if "--all" in sys.argv else sys.argv[1:]
    errors = [e for p in paths for e in check(p)]
    print("\n".join(errors) if errors else f"ok: {len(paths)} file(s)")
    sys.exit(1 if errors else 0)
