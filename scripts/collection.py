"""Collections and system runs: the development-time journey on top of the evaluation operation.

A collection is a manifest (collection.json, contract engineering-evals/collection@1) listing problem entries, each
a problem folder (anywhere: the public library, a private repository) and optionally a caller instance. Records are
written beside the manifest unless it says otherwise, so a private collection keeps its problems, results and history
in its owner's directory. The foundation never writes into its own tree for a collection.

  collection.py check    <collection.json>                                   entries, evaluators, qualification status
  collection.py evaluate <collection.json> --system NAME --version V --outputs DIR [--conditions FILE] [--run-id ID]
  collection.py report   <run dir>                                           per-entry and per-tag evidence, no averages
  collection.py compare  <baseline run dir> <candidate run dir> [--policy FILE] [--out FILE]
  collection.py outputs-from-harbor <harbor job dir> ... --to DIR            agent workspaces and trajectories as outputs

Outputs DIR holds one folder per entry id: work/ (the deliverables) and optionally evidence/ (trajectory, logs). An absent work folder records no output; an explicitly empty work folder is graded.
compare exits 1 when the policy is violated and 0 otherwise. Evaluation errors and lost evidence fail the default policy.
"""
import argparse
import json
import re
import subprocess
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from check_result import check
from evaluate import build, docker, entry, identity_errors, invoke, request_tar
from evidence import runtime_fingerprints

COLLECTION = "engineering-evals/collection@1"
RUN = "engineering-evals/run@1"
COMPARISON = "engineering-evals/comparison@1"
DEFAULT_POLICY = {"fail_on": ["gate-regression", "missing-entry", "gate-not-comparable", "condition-mismatch", "entry-not-evaluated"],
                  "conditions_must_match": []}
POLICY_EVENTS = set(DEFAULT_POLICY["fail_on"]) | {"no-output", "new-entry"}


def component(value, label):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", value):
        raise ValueError(f"invalid {label}: {value!r}")
    return value


def read_object(path):
    data = json.loads(Path(path).read_text())
    if not isinstance(data, dict):
        raise ValueError(f"{path}: expected a JSON object")
    return data


def load_collection(manifest):
    manifest = Path(manifest).resolve()
    data = read_object(manifest)
    if data.get("contract") != COLLECTION:
        raise ValueError(f"{manifest}: not a {COLLECTION} manifest")
    if not isinstance(data.get("name"), str) or not data["name"].strip():
        raise ValueError("collection needs a name")
    if not isinstance(data.get("entries"), list) or not data["entries"]:
        raise ValueError("collection needs a nonempty entries list")
    entries, seen = [], set()
    for item in data["entries"]:
        if not isinstance(item, dict) or not isinstance(item.get("problem"), str) or not item["problem"]:
            raise ValueError("each entry needs a problem path")
        problem = (manifest.parent / item["problem"]).resolve()
        if not all((problem / f).is_file() for f in ("task.toml", "tests/requirements.json", "tests/Dockerfile")):
            raise ValueError(f"{item['problem']} is not an executable problem folder")
        eid = component(item.get("id", problem.name), "entry id")
        if eid in seen:
            raise ValueError(f"duplicate entry id {eid}")
        seen.add(eid)
        inputs = item.get("inputs")
        if isinstance(inputs, str):
            inputs = read_object(manifest.parent / inputs)
        tags = item.get("tags", [])
        if inputs is not None and (not isinstance(inputs, dict) or not inputs):
            raise ValueError(f"{eid}: inputs must be a nonempty object")
        if not isinstance(tags, list) or any(not isinstance(t, str) or not t.strip() for t in tags):
            raise ValueError(f"{eid}: tags must be nonempty strings")
        source = item.get("inputs_source")
        if source is not None and (not isinstance(source, str) or not source.strip()):
            raise ValueError(f"{eid}: inputs_source must be a nonempty string")
        entries.append({"id": eid, "problem": problem, "inputs": inputs, "tags": list(dict.fromkeys(tags)),
                        "inputs_source": source})
    records = (manifest.parent / data.get("records", "records")).resolve()
    return data, entries, records


def requirement_digest(requirement):
    """A requirement's definition: statement, kind, limit and dependencies. Verdicts compare only under equal digests."""
    return entry.canonical_sha256({k: requirement.get(k) for k in ("id", "kind", "statement", "limit", "depends_on", "measurable")})


def image_for(problem, images):
    if problem not in images:
        image, verifier = build(problem)
        images[problem] = image, verifier
    return images[problem]


def cmd_check(args):
    data, entries, records = load_collection(args.collection)
    print(f"collection {data['name']}: {len(entries)} entries; records -> {records}")
    bad = False
    images = {}
    for e in entries:
        image, _ = image_for(e["problem"], images)
        if e["inputs"] is None:
            status = json.loads(docker("run", "--rm", "--network", "none", image, "describe"))["qualification"]["status"]
        else:
            with tempfile.TemporaryDirectory() as tmp:
                payload, _ = request_tar(Path(tmp), e["inputs"], e["inputs_source"] or "collection check")
                code, response, _ = invoke(image, payload, problem=e["problem"])
            status = response["evaluation"]["qualification"]["status"] if not code else f"refused: {response['error']['message']}"
        print(f"  {e['id']:44s} {status:24s} tags={','.join(e['tags'])}")
        bad |= status not in {"qualified-instance", "within-qualified-range"}
    return int(bad)


def write_json(path, data):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, indent=2, allow_nan=False) + "\n")
    temporary.replace(path)


def evaluate_entry(e, row, source, target, images, collection, unavailable=frozenset()):
    work, evidence = source / "work", source / "evidence"
    if e["id"] in unavailable:
        # Re-evaluation of a run whose work for this entry was not retained: say so, never "no output".
        row.update(delivered=True, outcome="not-evaluated",
                   error={"kind": "work-unavailable", "message": "the source run did not retain this entry's submitted work"})
        return
    row["delivered"] = work.is_dir()
    if not row["delivered"]:
        row["outcome"] = "no-output"
        return
    target.mkdir()
    # Retain what was submitted, so any copy of this run can be re-evaluated from its own files.
    shutil.copytree(work, target / "submission" / "work", symlinks=True)
    if evidence.is_dir():
        shutil.copytree(evidence, target / "submission" / "evidence", symlinks=True)
    evidence = evidence if evidence.is_dir() else None
    try:
        payload, request = request_tar(work, e["inputs"], e["inputs_source"] or f"collection {collection}", evidence)
        image, verifier = image_for(e["problem"], images)
        code, response, log = invoke(image, payload, problem=e["problem"])
        (target / "verifier-log.txt").write_bytes(log[-200000:])
        if code or response.get("contract") == entry.ERROR_CONTRACT:
            row.update(outcome="not-evaluated", error=response["error"])
            write_json(target / "error.json", response)
            return
        path = target / "result.json"
        write_json(path, response)
        errors = check(path) + identity_errors(e["problem"], response, work, request, evidence)
        if errors:
            row["identity_errors"] = errors
            raise ValueError("evaluation failed contract or identity validation")
        if response["evaluation"]["problem"].get("verifier_image_id") != verifier:
            raise ValueError("evaluation reports a different verifier image")
        (target / "summary.md").write_text(entry.summary(response))
        runtime = runtime_fingerprints({"verifier": verifier})["verifier"]
        row.update(outcome="evaluated", evaluator_sha256=response["evaluation"]["evaluator_sha256"],
                   verifier_runtime_sha256=runtime,
                   parameters_sha256=response["evaluation"]["instance"]["parameters_sha256"],
                   qualification=response["evaluation"]["qualification"]["status"])
    except (OSError, ValueError, KeyError, SystemExit, subprocess.SubprocessError) as exc:
        kind = "evaluator-failure"
        details = getattr(exc, "stderr", None) or str(exc)
        if isinstance(details, bytes):
            details = details.decode(errors="replace")
        row.update(outcome="not-evaluated", error={"kind": kind, "message": details.strip()[-2000:]})
        write_json(target / "error.json", {"contract": entry.ERROR_CONTRACT, "error": row["error"]})


def cmd_evaluate(args):
    data, entries, records = load_collection(args.collection)
    if not args.outputs.is_dir():
        raise ValueError("outputs must be an existing directory")
    conditions = read_object(args.conditions) if args.conditions else {}
    run_id = component(args.run_id or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ"), "run id")
    run = records / component(args.system, "system") / component(args.version, "version") / run_id
    conditions_hash = entry.canonical_sha256(conditions)
    rows = [{"id": e["id"], "problem": e["problem"].name, "tags": e["tags"],
             "delivered": False, "outcome": "pending"} for e in entries]
    meta = {"contract": RUN, "collection": {"name": data["name"], "manifest_sha256": entry.canonical_sha256(data)},
            "system": {"name": args.system, "version": args.version}, "conditions": conditions,
            "conditions_sha256": conditions_hash, "run_id": run_id,
            "date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "foundation_version": entry.FOUNDATION_VERSION, "entries": rows}
    if getattr(args, "attempt", None):
        meta["attempt"] = component(str(args.attempt), "attempt")
    if getattr(args, "reevaluates", None):
        meta["reevaluates"] = args.reevaluates
    run.mkdir(parents=True)  # atomically refuse an existing run
    write_json(run / "run.json", meta)
    images = {}
    for e, row in zip(entries, rows):
        evaluate_entry(e, row, args.outputs / e["id"], run / e["id"], images, data["name"],
                       getattr(args, "unavailable", frozenset()))
        write_json(run / "run.json", meta)
        print(f"  {e['id']:44s} {row['outcome']:14s} {row.get('qualification', '')}")
    write_report(run)
    print(f"run -> {run}")
    return int(any(row["outcome"] != "evaluated" and row["outcome"] != "no-output" for row in rows))


def load_run(run):
    run = Path(run).resolve()
    meta = read_object(run / "run.json")
    if meta.get("contract") != RUN:
        raise ValueError(f"{run}: unsupported run contract")
    results = {}
    for row in meta["entries"]:
        eid = component(row["id"], "recorded entry id")
        if eid in results:
            raise ValueError(f"duplicate recorded entry id {eid}")
        path = run / eid / "result.json"
        results[eid] = (read_object(path) if path.is_file() and row["outcome"] == "evaluated"
                        and not row.get("identity_errors") else None)
    return run, meta, results


def outcome(result):
    if result is None:
        return "not-evaluated"
    kinds = {r["id"]: r["kind"] for r in result["requirements"]}
    gates = [v["verdict"] for v in result["verdicts"] if kinds[v["requirement"]] == "gate"]
    if not gates:
        return "no-gates"
    return "gate-failed" if "fail" in gates else "gate-unmeasured" if "unmeasured" in gates else "gates-passed"


def write_report(run):
    run, meta, results = load_run(run)
    rows, by_tag = [], {}
    for row in meta["entries"]:
        result = results[row["id"]]
        o = outcome(result) if result else (row["outcome"] if row["outcome"] in {"pending", "no-output"} else "not-evaluated")
        kinds = {r["id"]: r["kind"] for r in result["requirements"]} if result else {}
        counts = {}
        for v in (result or {}).get("verdicts", []):
            counts.setdefault(kinds[v["requirement"]], {}).setdefault(v["verdict"], 0)
            counts[kinds[v["requirement"]]][v["verdict"]] += 1
        rows.append({"id": row["id"], "problem": row["problem"], "outcome": o, "tags": row["tags"],
                     "qualification": row.get("qualification", "not-checked"), "delivered": row["delivered"], "counts": counts,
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
    lines += ["", "| Entry | Outcome | Gates pass/fail/unmeasured | Reporting pass/fail/unmeasured | Process pass/fail/unmeasured | Qualification | Failed | Not measured |",
              "| --- | --- | --- | --- | --- | --- | --- | --- |"]
    for r in rows:
        counts = ["-"] * 3 if not r["counts"] else [
            "/".join(str(r["counts"].get(kind, {}).get(v, 0)) for v in ("pass", "fail", "unmeasured"))
            for kind in ("gate", "reporting", "process")]
        lines.append(f"| {r['id']} | {r['outcome']} | {' | '.join(counts)} | {r['qualification']} | "
                     f"{', '.join(r['failed']) or '-'} | {', '.join(r['unmeasured']) or '-'} |")
    columns = ["gates-passed", "gate-failed", "gate-unmeasured", "no-gates", "no-output", "not-evaluated", "pending"]
    lines += ["", "| Tag | " + " | ".join(columns) + " |", "| --- |" + " --- |" * len(columns)]
    lines += [f"| {t} | " + " | ".join(str(c.get(k, 0)) for k in columns) + " |"
              for t, c in sorted(by_tag.items())]
    lines += ["", f"_{report['note']}_", ""]
    (run / "report.md").write_text("\n".join(lines))
    return report


def cmd_report(args):
    write_report(args.run)
    print((Path(args.run) / "report.md").read_text())
    return 0


def compare_entry(base, cand, blockers=()):
    """Return per-requirement transitions only for like-for-like evidence."""
    notes = list(blockers)
    eb, ec = base["evaluation"], cand["evaluation"]
    for key in ("evaluator_sha256", "entry_sha256"):
        if not eb.get(key) or eb.get(key) != ec.get(key):
            notes.append(f"{key} differs or is missing")
    if eb.get("problem", {}).get("identity") != ec.get("problem", {}).get("identity"):
        notes.append("problem version differs")
    if eb["instance"]["parameters_sha256"] != ec["instance"]["parameters_sha256"]:
        notes.append("different problem instance")
    if eb["qualification"]["status"] != ec["qualification"]["status"]:
        notes.append("qualification status differs")
    defs_b = {r["id"]: r for r in base["requirements"]}
    defs_c = {r["id"]: r for r in cand["requirements"]}
    vb = {v["requirement"]: v["verdict"] for v in base["verdicts"]}
    vc = {v["requirement"]: v["verdict"] for v in cand["verdicts"]}
    rows = []
    for rid in sorted(set(defs_b) | set(defs_c)):
        b, c = defs_b.get(rid), defs_c.get(rid)
        first, second = vb.get(rid), vc.get(rid)
        if notes or not b or not c or requirement_digest(b) != requirement_digest(c) or first is None or second is None:
            change = "not-comparable"
        elif first == second:
            change = "unchanged"
        elif first == "pass":
            change = "regression"
        elif second == "pass":
            change = "improvement"
        else:
            change = "changed"
        kind = "gate" if any(r and r["kind"] == "gate" for r in (b, c)) else (c or b)["kind"]
        rows.append({"requirement": rid, "kind": kind, "baseline": first, "candidate": second, "change": change})
    return rows, notes


def compare_runs(mb, rb, mc, rc, policy):
    violations, entries = [], []
    blockers = []
    if mb["collection"]["name"] != mc["collection"]["name"]:
        blockers.append("runs are from different collections")
        violations.extend(blockers)
    cb, cc = mb["conditions"], mc["conditions"]
    differing = sorted(k for k in cb.keys() | cc.keys()
                       if k not in cb or k not in cc or entry.canonical_sha256(cb[k]) != entry.canonical_sha256(cc[k]))
    for key in policy["conditions_must_match"]:
        if key in differing or key not in cb or cb[key] is None:
            message = f"condition {key!r} differs or is missing"
            blockers.append(message)
            if "condition-mismatch" in policy["fail_on"]:
                violations.append(message)

    rows_b = {r["id"]: r for r in mb["entries"]}
    rows_c = {r["id"]: r for r in mc["entries"]}
    for eid in sorted(rb.keys() | rc.keys()):
        base, cand = rb.get(eid), rc.get(eid)
        b = rows_b.get(eid, {}).get("outcome")
        c = rows_c.get(eid, {}).get("outcome")
        if c is None or (base is not None and c == "no-output"):
            status, event = "missing-in-candidate", "missing-entry"
        elif (b is not None and base is None and b != "no-output") or (cand is None and c != "no-output"):
            status, event = "not-evaluated", "entry-not-evaluated"
        elif c == "no-output":
            status, event = "no-output", "no-output"
        elif b is None or b == "no-output":
            status, event = "new-in-candidate", "new-entry"
        else:
            left, right = (rows[eid].get("verifier_runtime_sha256") for rows in (rows_b, rows_c))
            reasons = blockers if left and left == right else [*blockers, "verifier runtime differs or is missing"]
            rows, notes = compare_entry(base, cand, reasons)
            status = "not-comparable" if notes or any(r["change"] == "not-comparable" for r in rows) else "compared"
            entries.append({"id": eid, "status": status, "notes": notes, "requirements": rows})
            for r in rows:
                event = f"gate-{r['change']}"
                if r["kind"] == "gate" and event in policy["fail_on"]:
                    violations.append(f"{eid}: {r['requirement']} {r['change']} ({r['baseline']} -> {r['candidate']})")
            continue
        entries.append({"id": eid, "status": status, "baseline_outcome": b, "candidate_outcome": c})
        if event in policy["fail_on"]:
            violations.append(f"{eid}: {status}")
    return {"contract": COMPARISON, "baseline": {"system": mb["system"], "run_id": mb["run_id"], "conditions": cb},
            "candidate": {"system": mc["system"], "run_id": mc["run_id"], "conditions": cc},
            "differing_conditions": differing, "policy": policy, "entries": entries,
            "violations": violations, "verdict": "fail" if violations else "pass"}


def compare_versions(side_a, side_b):
    """Compare two attempt groups (lists of (run meta, results)) requirement by requirement.

    A version is identified by its declarer; its runs are attempts. Conditions may differ between the two sides (a
    different agent is a valid comparison) and are reported, never blocking. Evaluation comparability is enforced:
    every result of an entry must be like for like with the first one (compare_entry), and evaluated on one recorded
    runtime. Per requirement it reports pass counts (k of n) and a class:
      consistent-improvement / consistent-regression  one side never passes, the other always does
      partial-improvement / partial-regression        pass counts differ otherwise
      unchanged                                       every attempt on both sides has the same verdict
      variable                                        equal pass counts with mixed outcomes
      values                                          objectives: measured values per attempt, never a verdict
      not-comparable                                  the evaluation is not like for like
    No statistical significance is claimed."""
    def conditions(side):
        return [m.get("conditions", {}) for m, _ in side]
    ca, cb = conditions(side_a), conditions(side_b)
    keys = sorted({k for c in ca + cb for k in c})
    differing = [k for k in keys if len({entry.canonical_sha256(c.get(k)) for c in ca + cb}) > 1]
    entry_ids = sorted({eid for side in (side_a, side_b) for _, results in side for eid in results})
    entries = []
    for eid in entry_ids:
        def tally(side):
            rows = [next((r for r in m["entries"] if r["id"] == eid), None) for m, _ in side]
            outs = [results.get(eid) for _, results in side]
            return {"attempts": sum(1 for r in rows if r), "evaluated": sum(1 for o in outs if o),
                    "no_output": sum(1 for r in rows if r and r.get("outcome") == "no-output"),
                    "not_evaluated": sum(1 for r, o in zip(rows, outs) if r and not o and r.get("outcome") != "no-output")}, \
                   [o for o in outs if o], [r.get("verifier_runtime_sha256") for r, o in zip(rows, outs) if r and o]
        ta, ra, rta = tally(side_a)
        tb, rb, rtb = tally(side_b)
        allres = ra + rb
        notes, incomparable = [], set()
        if allres:
            ref = allres[0]
            for other in allres[1:]:
                rows, n = compare_entry(ref, other)
                notes.extend(x for x in n if x not in notes)
                incomparable.update(r["requirement"] for r in rows if r["change"] == "not-comparable")
            if len({x for x in rta + rtb if x} ) > 1 or (any(x is None for x in rta + rtb) and any(rta + rtb)):
                notes.append("verifier runtime differs or is missing")
        defs = {r["id"]: r for res in allres for r in res["requirements"]}
        requirements = []
        for rid, req in defs.items():
            def verdicts(results):
                return [next((v["verdict"] for v in res["verdicts"] if v["requirement"] == rid), None) for res in results]
            va, vb = verdicts(ra), verdicts(rb)
            row = {"requirement": rid, "kind": req["kind"], "statement": req.get("statement"),
                   "a": {"attempts": len(va), "passed": va.count("pass"), "verdicts": va},
                   "b": {"attempts": len(vb), "passed": vb.count("pass"), "verdicts": vb}}
            if notes or rid in incomparable:
                row["change"] = "not-comparable"
            elif req["kind"] == "objective":
                def values(results):
                    out = []
                    for res in results:
                        v = next((x for x in res["verdicts"] if x["requirement"] == rid), {})
                        ms = {m["id"]: m for m in res.get("measurements", [])}
                        cited = [ms[i].get("value") for i in v.get("measurements", []) if i in ms]
                        out.append(cited[0] if cited else None)
                    return out
                row.update(change="values", direction=(req.get("limit") or {}).get("direction"))
                row["a"]["values"], row["b"]["values"] = values(ra), values(rb)
            elif not va or not vb:
                row["change"] = "not-evaluated"
            else:
                pa, pb = row["a"]["passed"] / len(va), row["b"]["passed"] / len(vb)
                if len(set(va + vb)) == 1:
                    row["change"] = "unchanged"
                elif pa == 0 and pb == 1:
                    row["change"] = "consistent-improvement"
                elif pa == 1 and pb == 0:
                    row["change"] = "consistent-regression"
                elif pb > pa:
                    row["change"] = "partial-improvement"
                elif pb < pa:
                    row["change"] = "partial-regression"
                else:
                    row["change"] = "variable"
            requirements.append(row)
        entries.append({"id": eid, "status": "not-comparable" if notes else "compared" if allres else "not-evaluated",
                        "notes": notes, "a": ta, "b": tb, "requirements": requirements})
    side = lambda s: {"systems": sorted({f"{m['system']['name']} {m['system']['version']}" for m, _ in s}),  # noqa: E731
                      "runs": [m["run_id"] for m, _ in s]}
    return {"contract": "engineering-evals/version-comparison@1", "a": side(side_a), "b": side(side_b),
            "differing_conditions": differing, "entries": entries,
            "note": "Pass counts per side; no statistical significance is claimed. Objectives are values, not verdicts."}


def cmd_compare_versions(args):
    side_a = [load_run(r)[1:] for r in args.a]
    side_b = [load_run(r)[1:] for r in args.b]
    print(json.dumps(compare_versions(side_a, side_b), indent=2))
    return 0


def cmd_compare(args):
    policy = {**DEFAULT_POLICY, **(read_object(args.policy) if args.policy else {})}
    if policy.keys() != DEFAULT_POLICY.keys() or any(
        not isinstance(values, list) or any(not isinstance(v, str) or not v for v in values)
        for values in policy.values()
    ):
        raise ValueError("policy expects fail_on and conditions_must_match lists")
    if not set(policy["fail_on"]) <= POLICY_EVENTS:
        raise ValueError("policy contains an unknown fail_on event")
    baseline, mb, rb = load_run(args.baseline)
    candidate, mc, rc = load_run(args.candidate)
    comparison = compare_runs(mb, rb, mc, rc, policy)
    if args.out:
        if any(args.out.resolve().is_relative_to(run) for run in (baseline, candidate)):
            raise ValueError("comparison output must be outside both runs")
        with args.out.open("x") as f:
            json.dump(comparison, f, indent=2)
            f.write("\n")
    if comparison["differing_conditions"]:
        print("conditions that differ:", ", ".join(comparison["differing_conditions"]))
    for e in comparison["entries"]:
        changes = [f"{r['requirement']}:{r['change']}" for r in e.get("requirements", []) if r["change"] != "unchanged"]
        print(f"  {e['id']:44s} {e['status']:20s} {', '.join(changes)} {'; '.join(e.get('notes', []))}")
    print("policy:", comparison["verdict"].upper())
    for violation in comparison["violations"]:
        print("  -", violation)
    return int(comparison["verdict"] == "fail")


def cmd_outputs_from_harbor(args):
    trials = [p.parent for job in args.jobs for p in sorted(job.glob("*/config.json"))]
    if not trials or (args.entry_id and len(trials) != 1):
        raise ValueError("need Harbor trials; --entry-id requires exactly one")
    outputs = {}
    for trial in trials:
        config = read_object(trial / "config.json")
        name = component(args.entry_id or Path(config["task"]["path"]).name, "entry id")
        target = args.to / name
        if name in outputs or target.exists():
            raise ValueError(f"{target} already has a trial; choose one trial per entry")
        outputs[name] = trial
    args.to.mkdir(parents=True, exist_ok=True)
    for name, trial in outputs.items():
        target = args.to / name
        workspace = trial / "artifacts" / "workspace"
        if workspace.is_dir():
            shutil.copytree(workspace, target / "work", symlinks=True)
        trajectory = trial / "agent" / "trajectory.json"
        if trajectory.is_file():
            (target / "evidence").mkdir(parents=True, exist_ok=True)
            shutil.copyfile(trajectory, target / "evidence" / "trajectory.json")
        print(f"  {name}: {trial.name}" + ("" if workspace.is_dir() else " (no workspace)"))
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
    e.add_argument("--attempt", help="adopter-defined attempt identity, recorded with the run")
    sub.add_parser("report").add_argument("run", type=Path)
    c = sub.add_parser("compare")
    c.add_argument("baseline", type=Path)
    c.add_argument("candidate", type=Path)
    c.add_argument("--policy", type=Path)
    c.add_argument("--out", type=Path, help="write a new comparison JSON file")
    v = sub.add_parser("compare-versions", help="attempt groups: pass counts and change classes per requirement (JSON)")
    v.add_argument("--a", nargs="+", type=Path, required=True, help="runs of the first version (its attempts)")
    v.add_argument("--b", nargs="+", type=Path, required=True, help="runs of the second version")
    h = sub.add_parser("outputs-from-harbor")
    h.add_argument("jobs", nargs="+", type=Path)
    h.add_argument("--entry-id", help="map a single trial to a named collection entry")
    h.add_argument("--to", type=Path, required=True)
    args = parser.parse_args()
    return {"check": cmd_check, "evaluate": cmd_evaluate, "report": cmd_report, "compare": cmd_compare, "compare-versions": cmd_compare_versions,
            "outputs-from-harbor": cmd_outputs_from_harbor}[args.command](args) or 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, KeyError, subprocess.SubprocessError) as exc:
        print(f"collection: {exc}", file=sys.stderr)
        sys.exit(2)
