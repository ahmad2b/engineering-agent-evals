"""Collections and system runs: the development-time journey on top of the evaluation operation.

A collection is a manifest (collection.json, contract engineering-evals/collection@1) listing problem entries, each
a problem folder (anywhere: the public library, a private repository) and optionally a caller instance. Records are
written beside the manifest unless it says otherwise, so a private collection keeps its problems, results and history
in its owner's directory. The foundation never writes into its own tree for a collection.

  collection.py check    <collection.json>                                   entries, evaluators, qualification status
  collection.py evaluate <collection.json> --system NAME --version V --outputs DIR [--conditions FILE] [--run-id ID]
  collection.py report   <run dir>                                           per-entry and per-tag evidence, no averages
  collection.py compare  <baseline run dir> <candidate run dir> [--policy FILE]   regressions under like conditions
  collection.py outputs-from-harbor <harbor job dir> ... --to DIR            agent workspaces and trajectories as outputs

Outputs DIR holds one folder per entry id: work/ (the deliverables) and optionally evidence/ (trajectory, logs). An
entry without outputs is evaluated with empty work, so a system that delivers nothing fails rather than disappears.
compare exits 1 when the policy is violated (default: any gate regression, any entry missing, any gate requirement
not comparable, or a must-match condition that differs); 0 otherwise.
"""
import argparse
import json
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from check_result import check
from evaluate import build, entry, identity_errors, invoke, request_tar

COLLECTION = "engineering-evals/collection@1"
RUN = "engineering-evals/run@1"
COMPARISON = "engineering-evals/comparison@1"
DEFAULT_POLICY = {"fail_on": ["gate-regression", "missing-entry", "gate-not-comparable", "condition-mismatch"],
                  "conditions_must_match": []}


def load_collection(manifest):
    manifest = Path(manifest).resolve()
    data = json.loads(manifest.read_text())
    if data.get("contract") != COLLECTION:
        sys.exit(f"{manifest}: not a {COLLECTION} manifest")
    entries, seen = [], set()
    for item in data["entries"]:
        problem = (manifest.parent / item["problem"]).resolve()
        if not (problem / "tests" / "requirements.json").is_file():
            sys.exit(f"{manifest}: {item['problem']} is not a problem folder")
        eid = item.get("id", problem.name)
        if eid in seen:
            sys.exit(f"{manifest}: duplicate entry id {eid}")
        seen.add(eid)
        inputs = item.get("inputs")
        if isinstance(inputs, str):
            inputs = json.loads((manifest.parent / inputs).read_text())
        entries.append({"id": eid, "problem": problem, "inputs": inputs, "tags": item.get("tags", []),
                        "inputs_source": item.get("inputs_source")})
    records = (manifest.parent / data.get("records", "records")).resolve()
    return manifest, data, entries, records


def requirement_digest(requirement):
    """A requirement's definition: statement, kind, limit and dependencies. Verdicts compare only under equal digests."""
    return entry.canonical_sha256({k: requirement.get(k) for k in ("id", "kind", "statement", "limit", "depends_on", "measurable")})


def cmd_check(args):
    manifest, data, entries, records = load_collection(args.collection)
    print(f"collection {data['name']}: {len(entries)} entries; records -> {records}")
    for e in entries:
        image, _ = build(e["problem"])
        payload = request_tar(Path(tempfile.mkdtemp()), e["inputs"], "collection check")[0] if e["inputs"] else None
        status = json.loads(entry_describe(image))["qualification"]["status"]
        if payload:  # a caller instance: its status depends on its inputs, so evaluate empty work to read it
            code, response, _ = invoke(image, payload, problem=e["problem"])
            status = response["evaluation"]["qualification"]["status"] if code == 0 else f"refused: {response['error']['message']}"
        print(f"  {e['id']:44s} {status:24s} tags={','.join(e['tags'])}")


def entry_describe(image):
    import subprocess
    return subprocess.run(["docker", "run", "--rm", "--network", "none", image, "describe"], capture_output=True,
                          text=True, check=True).stdout


def cmd_evaluate(args):
    manifest, data, entries, records = load_collection(args.collection)
    conditions = json.loads(args.conditions.read_text()) if args.conditions else {}
    run_id = args.run_id or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    run = records / args.system / args.version / run_id
    if run.exists():
        sys.exit(f"{run} exists; runs are never overwritten")
    run.mkdir(parents=True)
    rows = []
    for e in entries:
        source = args.outputs / e["id"]
        with tempfile.TemporaryDirectory() as tmp:
            work = source / "work" if (source / "work").is_dir() else Path(tmp) / "empty"
            work.mkdir(exist_ok=True)
            evidence = source / "evidence" if (source / "evidence").is_dir() else None
            image, _ = build(e["problem"])
            payload, request = request_tar(work, e["inputs"], e["inputs_source"] or f"collection {data['name']}", evidence)
            code, response, log = invoke(image, payload, problem=e["problem"])
            target = run / e["id"]
            target.mkdir()
            (target / "verifier-log.txt").write_bytes(log[-200000:])
            row = {"id": e["id"], "problem": e["problem"].name, "tags": e["tags"], "delivered": source.is_dir()}
            if code or response.get("contract") == entry.ERROR_CONTRACT:
                (target / "error.json").write_text(json.dumps(response, indent=2) + "\n")
                row.update(outcome="not-evaluated", error=response.get("error"))
            else:
                (target / "result.json").write_text(json.dumps(response, indent=2) + "\n")
                (target / "summary.md").write_text(entry.summary(response))
                errors = check(target / "result.json") + identity_errors(e["problem"], response, work, request, evidence)
                row.update(outcome="evaluated", identity_errors=errors,
                           evaluator_sha256=response["evaluation"]["evaluator_sha256"],
                           parameters_sha256=response["evaluation"]["instance"]["parameters_sha256"],
                           qualification=response["evaluation"]["qualification"]["status"])
        rows.append(row)
        print(f"  {e['id']:44s} {row['outcome']:14s} {row.get('qualification', '')}")
    (run / "run.json").write_text(json.dumps({
        "contract": RUN, "collection": {"name": data["name"], "manifest_sha256": entry.canonical_sha256(data)},
        "system": {"name": args.system, "version": args.version}, "conditions": conditions,
        "conditions_sha256": entry.canonical_sha256(conditions), "run_id": run_id,
        "date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "foundation_version": entry.FOUNDATION_VERSION, "entries": rows}, indent=2) + "\n")
    write_report(run)
    print(f"run -> {run}")
    return 1 if any(r.get("identity_errors") for r in rows) else 0


def load_run(run):
    run = Path(run).resolve()
    meta = json.loads((run / "run.json").read_text())
    results = {}
    for row in meta["entries"]:
        path = run / row["id"] / "result.json"
        results[row["id"]] = json.loads(path.read_text()) if path.is_file() else None
    return run, meta, results


def outcome(result):
    if result is None:
        return "not-evaluated"
    kinds = {r["id"]: r["kind"] for r in result["requirements"]}
    gates = [v["verdict"] for v in result["verdicts"] if kinds[v["requirement"]] == "gate"]
    return "gate-failed" if "fail" in gates else "gate-unmeasured" if "unmeasured" in gates else "gates-passed"


def write_report(run):
    run, meta, results = load_run(run)
    rows, by_tag = [], {}
    for row in meta["entries"]:
        result = results[row["id"]]
        o = outcome(result)
        kinds = {r["id"]: r["kind"] for r in result["requirements"]} if result else {}
        counts = {}
        for v in (result or {}).get("verdicts", []):
            counts.setdefault(kinds[v["requirement"]], {}).setdefault(v["verdict"], 0)
            counts[kinds[v["requirement"]]][v["verdict"]] += 1
        rows.append({"id": row["id"], "problem": row["problem"], "outcome": o, "tags": row["tags"],
                     "qualification": row.get("qualification", "-"), "delivered": row["delivered"], "counts": counts,
                     "failed": [v["requirement"] for v in (result or {}).get("verdicts", []) if v["verdict"] == "fail"],
                     "unmeasured": [v["requirement"] for v in (result or {}).get("verdicts", []) if v["verdict"] == "unmeasured"]})
        for tag in row["tags"] or ["untagged"]:
            by_tag.setdefault(tag, {}).setdefault(o, 0)
            by_tag[tag][o] += 1
    totals = {}
    for r in rows:
        totals[r["outcome"]] = totals.get(r["outcome"], 0) + 1
    report = {"contract": "engineering-evals/run-report@1", "system": meta["system"], "collection": meta["collection"],
              "conditions": meta["conditions"], "entries": rows, "by_tag": by_tag, "totals": totals,
              "note": "Counts of entries by outcome. Requirements of different kinds are never averaged; unmeasured is not a pass."}
    (run / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    s = meta["system"]
    lines = [f"# {meta['collection']['name']}: {s['name']} {s['version']} (run {meta['run_id']})", "",
             f"Conditions: `{json.dumps(meta['conditions'], sort_keys=True)}`", "",
             "| Outcome | Entries |", "| --- | --- |"] + [f"| {k} | {v} |" for k, v in sorted(totals.items())]
    lines += ["", "| Entry | Outcome | Gates pass/fail/unmeasured | Reporting pass/fail/unmeasured | Qualification | Failed | Not measured |",
              "| --- | --- | --- | --- | --- | --- | --- |"]
    for r in rows:
        g, rp = r["counts"].get("gate", {}), r["counts"].get("reporting", {})
        lines.append(f"| {r['id']}{'' if r['delivered'] else ' (no output)'} | {r['outcome']} | {g.get('pass', 0)}/{g.get('fail', 0)}/{g.get('unmeasured', 0)} | "
                     f"{rp.get('pass', 0)}/{rp.get('fail', 0)}/{rp.get('unmeasured', 0)} | {r['qualification']} | "
                     f"{', '.join(r['failed']) or '-'} | {', '.join(r['unmeasured']) or '-'} |")
    lines += ["", "| Tag | " + " | ".join(["gates-passed", "gate-failed", "gate-unmeasured", "not-evaluated"]) + " |",
              "| --- | --- | --- | --- | --- |"]
    lines += [f"| {t} | " + " | ".join(str(c.get(k, 0)) for k in ["gates-passed", "gate-failed", "gate-unmeasured", "not-evaluated"]) + " |"
              for t, c in sorted(by_tag.items())]
    lines += ["", f"_{report['note']}_", ""]
    (run / "report.md").write_text("\n".join(lines))
    return report


def cmd_report(args):
    write_report(args.run)
    print((Path(args.run) / "report.md").read_text())
    return 0


def compare_entry(base, cand):
    """Per-requirement comparison under like conditions. Returns rows and entry-level notes."""
    notes = []
    eb, ec = base["evaluation"], cand["evaluation"]
    if eb["evaluator_sha256"] != ec["evaluator_sha256"]:
        notes.append("evaluator changed: only requirements with identical definitions are compared")
    if eb["instance"]["parameters_sha256"] != ec["instance"]["parameters_sha256"]:
        return [], notes + ["different problem instance: not comparable"], False
    if eb["qualification"]["status"] != ec["qualification"]["status"]:
        notes.append(f"qualification status differs ({eb['qualification']['status']} -> {ec['qualification']['status']})")
    defs_b = {r["id"]: (r, requirement_digest(r)) for r in base["requirements"]}
    defs_c = {r["id"]: (r, requirement_digest(r)) for r in cand["requirements"]}
    vb = {v["requirement"]: v["verdict"] for v in base["verdicts"]}
    vc = {v["requirement"]: v["verdict"] for v in cand["verdicts"]}
    rows = []
    for rid in sorted(set(defs_b) | set(defs_c)):
        kind = (defs_c.get(rid) or defs_b.get(rid))[0]["kind"]
        if rid not in defs_b or rid not in defs_c or defs_b[rid][1] != defs_c[rid][1]:
            change = "not-comparable"
        elif vb[rid] == vc[rid]:
            change = "unchanged"
        elif vb[rid] == "pass":
            change = "regression"  # pass -> fail, or pass -> unmeasured (evidence lost)
        elif vc[rid] == "pass":
            change = "improvement"
        else:
            change = "changed"  # fail <-> unmeasured: neither is a pass
        rows.append({"requirement": rid, "kind": kind, "baseline": vb.get(rid), "candidate": vc.get(rid), "change": change})
    return rows, notes, True


def cmd_compare(args):
    policy = {**DEFAULT_POLICY, **(json.loads(args.policy.read_text()) if args.policy else {})}
    _, mb, rb = load_run(args.baseline)
    _, mc, rc = load_run(args.candidate)
    violations, entries = [], []
    if mb["collection"]["name"] != mc["collection"]["name"]:
        violations.append("runs are from different collections")
    differing = sorted(k for k in set(mb["conditions"]) | set(mc["conditions"]) if mb["conditions"].get(k) != mc["conditions"].get(k))
    for key in policy["conditions_must_match"]:
        if key in differing and "condition-mismatch" in policy["fail_on"]:
            violations.append(f"condition {key!r} differs: {mb['conditions'].get(key)!r} -> {mc['conditions'].get(key)!r}")
    for eid in sorted(set(rb) | set(rc)):
        base, cand = rb.get(eid), rc.get(eid)
        if eid not in rc or (base is not None and cand is None):
            entries.append({"id": eid, "status": "missing-in-candidate"})
            if "missing-entry" in policy["fail_on"]:
                violations.append(f"{eid}: no evaluated result in the candidate")
            continue
        if eid not in rb or base is None:
            entries.append({"id": eid, "status": "new-in-candidate"})
            continue
        rows, notes, comparable = compare_entry(base, cand)
        entries.append({"id": eid, "status": "compared" if comparable else "not-comparable", "notes": notes, "requirements": rows})
        if not comparable and "gate-not-comparable" in policy["fail_on"]:
            violations.append(f"{eid}: {'; '.join(notes)}")
        for r in rows:
            if r["kind"] == "gate" and r["change"] == "regression" and "gate-regression" in policy["fail_on"]:
                violations.append(f"{eid}: gate {r['requirement']} regressed {r['baseline']} -> {r['candidate']}")
            if r["kind"] == "gate" and r["change"] == "not-comparable" and "gate-not-comparable" in policy["fail_on"]:
                violations.append(f"{eid}: gate {r['requirement']} has a different definition")
    comparison = {"contract": COMPARISON, "baseline": {"system": mb["system"], "run_id": mb["run_id"], "conditions": mb["conditions"]},
                  "candidate": {"system": mc["system"], "run_id": mc["run_id"], "conditions": mc["conditions"]},
                  "differing_conditions": differing, "policy": policy, "entries": entries, "violations": violations,
                  "verdict": "fail" if violations else "pass"}
    out = Path(args.candidate) / f"compare-{mb['system']['name']}-{mb['system']['version']}-{mb['run_id']}.json"
    out.write_text(json.dumps(comparison, indent=2) + "\n")
    print(f"baseline {mb['system']['name']} {mb['system']['version']} -> candidate {mc['system']['name']} {mc['system']['version']}")
    if differing:
        print(f"conditions that differ: {', '.join(differing)}")
    for e in entries:
        changes = [f"{r['requirement']}:{r['change']}" for r in e.get("requirements", []) if r["change"] != "unchanged"]
        print(f"  {e['id']:44s} {e['status']:20s} {', '.join(changes) or ''} {'; '.join(e.get('notes', []))}")
    print("policy:", "PASS" if not violations else "FAIL")
    for v in violations:
        print("  -", v)
    print(f"comparison -> {out}")
    return 1 if violations else 0


def cmd_outputs_from_harbor(args):
    args.to.mkdir(parents=True, exist_ok=True)
    for job in args.jobs:
        for trial in sorted(p.parent for p in Path(job).glob("*/config.json")):
            config = json.loads((trial / "config.json").read_text())
            name = Path(config["task"]["path"]).name
            target = args.to / name
            if target.exists():
                sys.exit(f"{target} exists: one trial per entry")
            workspace = trial / "artifacts" / "workspace"
            shutil.copytree(workspace, target / "work") if workspace.is_dir() else (target / "work").mkdir(parents=True)
            for item in ("agent/trajectory.json", "agent/codex.txt", "result.json"):
                if (trial / item).is_file():
                    (target / "evidence" / Path(item).parent).mkdir(parents=True, exist_ok=True)
                    shutil.copy(trial / item, target / "evidence" / item)
            print(f"  {name}: {trial.name}")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check").add_argument("collection", type=Path)
    e = sub.add_parser("evaluate")
    e.add_argument("collection", type=Path)
    e.add_argument("--system", required=True)
    e.add_argument("--version", required=True)
    e.add_argument("--outputs", type=Path, required=True)
    e.add_argument("--conditions", type=Path)
    e.add_argument("--run-id")
    sub.add_parser("report").add_argument("run", type=Path)
    c = sub.add_parser("compare")
    c.add_argument("baseline", type=Path)
    c.add_argument("candidate", type=Path)
    c.add_argument("--policy", type=Path)
    h = sub.add_parser("outputs-from-harbor")
    h.add_argument("jobs", nargs="+", type=Path)
    h.add_argument("--to", type=Path, required=True)
    args = parser.parse_args()
    return {"check": cmd_check, "evaluate": cmd_evaluate, "report": cmd_report, "compare": cmd_compare,
            "outputs-from-harbor": cmd_outputs_from_harbor}[args.command](args) or 0


if __name__ == "__main__":
    sys.exit(main())
