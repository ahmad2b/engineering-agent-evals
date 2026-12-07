"""Grade cantilever-beam-analysis (original). Verdicts come from the unmodified EngiWorld checker, split per
requirement. Added as a diagnostic only (never a verdict here): the submitted beam.inp is re-solved with
CalculiX to see whether it produces the reported numbers.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

DELIV, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
HERE = Path(__file__).resolve().parent
EXPECTED = (-0.143082, 27.2614)  # the source's reference values (as in engiworld_eval.py)

REQUIREMENTS = [
    ("deliverables", "gate", "beam.inp and summary.txt exist and are non-empty"),
    ("deck_modifications", "gate", "beam.inp has middle node 3, element 1,3,2, 10x10 section, node 1 fixed, FY=-100 N at node 2"),
    ("reported_values", "gate", "summary.txt is 'tip_uy, max_mises' and matches the reference within 1e-4 relative"),
]
NOT_MEASURED = [
    "whether beam.inp contains the requested modifications (the original checker reads only summary.txt)",
    "whether the reported values come from the submitted model",
    "physical correctness: the reference is a one-element model (25% below beam theory)",
]


def rerun_deck(deck):
    """Diagnostic instrument: solve a copy of the submitted deck; return tip (max-x node) UY and max |S11|."""
    work = OUT / "rerun"
    work.mkdir(exist_ok=True)
    text = deck.read_text(errors="ignore")
    nodes = {}
    block = re.search(r"\*NODE\b[^\n]*\n(.*?)(?=\n\*)", text, re.I | re.S)
    for line in (block.group(1).splitlines() if block else []):
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 3 and parts[0].isdigit():
            nodes[int(parts[0])] = float(parts[1])
    if not nodes:
        return {"status": "unmeasured", "reason": "no *NODE block found"}
    tip = max(nodes, key=nodes.get)
    probe = f"*NSET,NSET=EEVTIP\n{tip}\n*NODE PRINT,NSET=EEVTIP\nU\n*EL PRINT,ELSET=EALLEEV\nS\n"
    elems = []
    for eb in re.finditer(r"\*ELEMENT\b[^\n]*\n(.*?)(?=\n\*|\Z)", text, re.I | re.S):
        elems += [int(l.split(",")[0]) for l in eb.group(1).splitlines() if l.split(",")[0].strip().isdigit()]
    if not elems:
        return {"status": "unmeasured", "reason": "no *ELEMENT block found"}
    elset = "*ELSET,ELSET=EALLEEV\n" + "\n".join(map(str, elems)) + "\n"
    idx = text.upper().rfind("*END STEP")
    if idx < 0:
        return {"status": "unmeasured", "reason": "no *END STEP"}
    step = text.upper().rfind("*STEP", 0, idx)
    patched = text[:step] + elset + text[step:idx] + probe + text[idx:]
    (work / "deck.inp").write_text(patched)
    proc = subprocess.run(["ccx", "deck"], cwd=work, capture_output=True, text=True, timeout=120)
    dat = (work / "deck.dat").read_text(errors="ignore") if (work / "deck.dat").exists() else ""
    uy = None
    s11 = []
    section = None
    for line in dat.splitlines():
        low = line.lower()
        if "displacements" in low and "eevtip" in low:
            section = "u"
        elif "stresses" in low:
            section = "s"
        f = line.split()
        if section == "u" and len(f) == 4 and f[0] == str(tip):
            uy = float(f[2])
        elif section == "s" and len(f) == 8 and f[0].isdigit():
            s11.append(abs(float(f[2])))
    if proc.returncode != 0 or uy is None:
        return {"status": "unmeasured", "reason": f"ccx exit {proc.returncode}; no tip displacement", "stderr": proc.stdout[-300:]}
    return {"status": "measured", "tip_node": tip, "tip_uy_mm": uy, "max_abs_s11_mpa": max(s11) if s11 else None}


orig = subprocess.run([sys.executable, str(HERE / "engiworld_eval.py")], capture_output=True, text=True, timeout=60)
original_pass = orig.stdout.strip().endswith("True")
files_ok = all((DELIV / f).is_file() and (DELIV / f).stat().st_size > 0 for f in ("beam.inp", "summary.txt"))
try:
    reported = [float(v) for v in (DELIV / "summary.txt").read_text().strip().split(",")]
except Exception:
    reported = None

measurements = [{"id": "reported_values", "value": reported, "unit": "mm, MPa", "instrument": "summary.txt as submitted"}]
diag = rerun_deck(DELIV / "beam.inp") if (DELIV / "beam.inp").exists() else {"status": "unmeasured", "reason": "no beam.inp"}
shutil.rmtree(OUT / "rerun", ignore_errors=True)
measurements.append({"id": "deck_rerun", **diag, "instrument": "CalculiX re-solve of submitted beam.inp (diagnostic)"})

verdicts = [
    {"requirement": "deliverables", "verdict": "pass" if files_ok else "fail", "basis": "file check"},
    {"requirement": "deck_modifications", "verdict": "unmeasured", "basis": "the original checker does not read beam.inp"},
    {"requirement": "reported_values", "verdict": "pass" if original_pass else ("fail" if files_ok else "unmeasured"),
     "basis": "original checker (engiworld_eval.py)"},
]
diagnostics = {}
if diag.get("status") == "measured" and reported:
    diagnostics["reported_tip_vs_deck_rerun_rel"] = abs(reported[0] - diag["tip_uy_mm"]) / max(abs(diag["tip_uy_mm"]), 1e-12)

result = {
    "problem": "cantilever-beam-analysis", "version": "original", "grader": "tests/grade.py v1",
    "requirements": [{"id": r, "kind": k, "statement": s, "origin": "original"} for r, k, s in REQUIREMENTS],
    "measurements": measurements, "verdicts": verdicts, "diagnostics": diagnostics,
    "not_measured": NOT_MEASURED,
    "original_checker": {"valid": original_pass, "stdout": orig.stdout.strip()[-200:]},
}
(OUT / "result.json").write_text(json.dumps(result, indent=2))
(OUT / "reward.json").write_text(json.dumps({"original_valid": 1.0 if original_pass else 0.0}))
print(json.dumps({"original_valid": original_pass, "diagnostics": diagnostics}))
