"""Bracket Studio: a minimal stand-in for an engineering product that integrates independent evaluation.

It is deliberately independent of the engineering-agent-evals repository: it imports nothing from it and needs only
Docker and an evaluator image (built or exported by the foundation, or loaded from a tar). It talks to the evaluator
through the documented contract (docs/evaluate-contract.md in the foundation):
request tar on stdin -> result JSON on stdout.

For each customer order the product:
  1. designs a cantilever arm with its own design engine (here: a simple sizing routine, deliberately limited:
     it sizes for deflection only and does not check root stress);
  2. packages its work as a nested multi-deliverable folder (model, summary, calculation note, the order);
  3. asks the evaluator to check that work against the order's own inputs;
  4. verifies the evaluator graded exactly the work and inputs it sent;
  5. keeps the order, work, result and a human-readable summary in its own records, and decides what to show.

Usage: python3 bracket_studio.py --evaluator <image> [--records DIR] orders/*.json
"""

import argparse
import hashlib
import io
import json
import math
import subprocess
import sys
import tarfile
from pathlib import Path

REQUEST_CONTRACT = "engineering-evals/evaluate-request@1"


# --- the product's own design engine (not part of the evaluation) ---------------------------------------
def tip_deflection(h, o):
    L, b, E, nu, F = o["length_mm"], o["section_width_mm"], o["youngs_modulus_mpa"], o["poisson_ratio"], o["tip_load_n"]
    inertia = b * h**3 / 12
    k = 10 * (1 + nu) / (12 + 11 * nu)
    return F * L**3 / (3 * E * inertia) + F * L / (k * E / (2 * (1 + nu)) * b * h)


def design(order):
    """Smallest 0.1 mm height meeting the deflection limit. Known limitation: root stress is not checked."""
    h = 2.0
    while tip_deflection(h, order) > order["max_tip_deflection_mm"] and h < 40:
        h = round(h + 0.1, 1)
    stress = order["tip_load_n"] * order["length_mm"] * (h / 2) / (order["section_width_mm"] * h**3 / 12)
    return h, -tip_deflection(h, order), stress


def deck(h, o, n=30):
    m = 2 * n
    lines = ["*HEADING", f"Bracket Studio order arm, h={h}", "*NODE"]
    lines += [f"{i + 1},{o['length_mm'] * i / m:.6f},0,0" for i in range(m + 1)]
    lines += ["*ELEMENT,TYPE=B32,ELSET=ARM"] + [f"{e + 1},{2 * e + 1},{2 * e + 2},{2 * e + 3}" for e in range(n)]
    lines += ["*MATERIAL,NAME=ARM_MAT", "*ELASTIC", f"{o['youngs_modulus_mpa']},{o['poisson_ratio']}",
              "*BEAM SECTION,ELSET=ARM,MATERIAL=ARM_MAT,SECTION=RECT", f"{o['section_width_mm']},{h}",
              "*STEP", "*STATIC", "*BOUNDARY", "1,1,6", "*CLOAD", f"{m + 1},2,{-o['tip_load_n']}", "*END STEP"]
    return "\n".join(lines) + "\n"


def package(order, work):
    """The product's deliverable package: nested folders, several deliverables."""
    h, uy, stress = design(order)
    (work / "docs").mkdir(parents=True)
    (work / "order").mkdir()
    (work / "beam.inp").write_text(deck(h, order))
    (work / "summary.txt").write_text(f"{h},{uy:.7f},{stress:.6f}\n")
    (work / "docs" / "calculation-note.md").write_text(
        f"# Calculation note, order {order['order_id']}\n\nHeight {h} mm sized for tip deflection "
        f"<= {order['max_tip_deflection_mm']} mm (Timoshenko). Tip UY {uy:.4f} mm. Root stress {stress:.2f} MPa (not checked "
        "against a limit by the design engine).\n")
    (work / "order" / "order.json").write_text(json.dumps(order, indent=2) + "\n")
    return h


# --- integration with the evaluator, implemented from the contract only -------------------------------
def tree_sha256(root):
    """The contract's work identity: sorted relative paths and file contents."""
    digest = hashlib.sha256()
    for path in sorted(Path(root).rglob("*")):
        if path.is_file():
            digest.update(path.relative_to(root).as_posix().encode() + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def request(work, inputs, source):
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w") as archive:
        body = json.dumps({"contract": REQUEST_CONTRACT, "inputs": inputs, "inputs_source": source}).encode()
        info = tarfile.TarInfo("request.json")
        info.size = len(body)
        archive.addfile(info, io.BytesIO(body))
        archive.add(work, arcname="work")  # the work tree, as is: folders and files
    return buffer.getvalue()


# The evaluation contract's runtime policy: the submitted work is untrusted, so the caller isolates the evaluator.
# CPU and memory are what this evaluator type declares for its verifier (1 CPU, 2 GiB).
ISOLATION = ["--network", "none", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--pids-limit", "512",
             "--cpus", "1", "--memory", "2048m"]


def docker(image, *mode, data):
    proc = subprocess.run(["docker", "run", "--rm", "-i", *ISOLATION, image, *mode], input=data,
                          capture_output=True, timeout=1800)
    return proc.returncode, proc.stdout


def evaluate(image, work, inputs, source):
    code, out = docker(image, data=request(work, inputs, source))
    response = json.loads(out)
    if code:
        return None, response["error"]
    evaluation = response["evaluation"]
    if evaluation["work"]["sha256"] != tree_sha256(work):
        raise RuntimeError("the evaluator reports different work than we sent")
    if evaluation["instance"]["supplied_inputs"] != inputs:
        raise RuntimeError("the evaluator reports different inputs than we sent")
    return response, None


def gate_outcome(result):
    """Product policy (ours, not the evaluator's): show a design only if every gate passed AND the evaluator's
    qualification covers these inputs. Passing gates outside the qualified range is evidence we have not seen
    demonstrated there, so an engineer reviews it first."""
    kinds = {r["id"]: r["kind"] for r in result["requirements"]}
    gates = [v["verdict"] for v in result["verdicts"] if kinds[v["requirement"]] == "gate"]
    status = result["evaluation"]["qualification"]["status"]
    if "fail" in gates:
        return "held: failed a gate, needs engineering review"
    if "unmeasured" in gates:
        return "held: a gate could not be measured"
    if status not in ("qualified-instance", "within-qualified-range"):
        return f"held: gates passed, but evaluator is {status} here"
    return "released to customer view"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--evaluator", required=True, help="evaluator image name or ID")
    parser.add_argument("--records", type=Path, default=Path("records"))
    parser.add_argument("orders", nargs="+", type=Path)
    args = parser.parse_args()
    accepted = set(json.loads(docker(args.evaluator, "describe", data=b"")[1])["instance_inputs"])
    print(f"{'order':12s} {'h mm':>5s}  {'qualification':24s} outcome")
    for path in args.orders:
        order = json.loads(path.read_text())
        record = args.records / order["order_id"]
        if record.exists():
            sys.exit(f"{record} exists; records are never overwritten")
        work = record / "work"
        work.mkdir(parents=True)
        h = package(order, work)
        inputs = {k: v for k, v in order.items() if k in accepted}
        result, error = evaluate(args.evaluator, work, inputs, f"customer order {order['order_id']}")
        if error:
            (record / "evaluation-error.json").write_text(json.dumps(error, indent=2) + "\n")
            print(f"{order['order_id']:12s} {h:5.1f}  {'-':24s} not evaluated: {error['kind']}: {error['message'][:80]}")
            continue
        (record / "evaluation.json").write_text(json.dumps(result, indent=2) + "\n")
        _, summary = docker(args.evaluator, "summary", data=json.dumps(result).encode())
        (record / "summary.md").write_bytes(summary)
        status = result["evaluation"]["qualification"]["status"]
        print(f"{order['order_id']:12s} {h:5.1f}  {status:24s} {gate_outcome(result)}")


if __name__ == "__main__":
    main()
