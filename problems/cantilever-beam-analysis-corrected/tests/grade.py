"""Grade cantilever-beam-analysis-corrected. Reported values are compared with independent references
(converged 40-element B32 model and beam theory); the submitted deck is re-solved with CalculiX to check
that it reproduces the reported tip deflection. The original checker runs as a diagnostic only.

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
TIP_REF = -0.1910   # mm: 40 B32 elements -0.19095; Euler-Bernoulli 0.1905, Timoshenko 0.1920 (magnitudes)
STRESS_REF = 60.0   # MPa: M*c/I = (100 N * 100 mm) * 5 mm / (10^4/12 mm^4)

REQUIREMENTS = [
    ("deliverables", "gate", "beam.inp and summary.txt exist and are non-empty", "original"),
    ("summary_format", "reporting", "summary.txt holds two numbers: tip_uy, max_stress", "original"),
    ("tip_deflection", "gate", "Reported tip deflection within 2% of the physical cantilever's (-0.1910 mm)", "correction-1"),
    ("root_stress", "gate", "Reported root extreme-fibre bending stress within 5% of 60 MPa", "correction-2"),
    ("deck_reproduces", "gate", "Re-solving the submitted beam.inp gives the reported tip deflection within 1%", "correction-3"),
]
NOT_MEASURED = ["whether beam.inp's inputs (geometry, material, loads) match the problem, beyond what its solution shows"]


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



files_ok = all((DELIV / f).is_file() and (DELIV / f).stat().st_size > 0 for f in ("beam.inp", "summary.txt"))
try:
    reported = [float(v) for v in (DELIV / "summary.txt").read_text().strip().split(",")]
    reported = reported if len(reported) == 2 else None
except Exception:
    reported = None
deck = rerun_deck(DELIV / "beam.inp") if (DELIV / "beam.inp").exists() else {"status": "unmeasured", "reason": "no beam.inp"}
shutil.rmtree(OUT / "rerun", ignore_errors=True)
orig = subprocess.run([sys.executable, str(HERE / "engiworld_eval.py")], capture_output=True, text=True, timeout=60)

measurements = [
    {"id": "reported_tip_uy_mm", "value": reported[0] if reported else None, "unit": "mm", "instrument": "summary.txt"},
    {"id": "reported_max_stress_mpa", "value": reported[1] if reported else None, "unit": "MPa", "instrument": "summary.txt"},
    {"id": "deck_rerun", **deck, "instrument": "CalculiX re-solve of submitted beam.inp"},
    {"id": "tip_reference_mm", "value": TIP_REF, "unit": "mm", "instrument": "converged 40xB32 model; agrees with beam theory within 0.8%"},
    {"id": "stress_reference_mpa", "value": STRESS_REF, "unit": "MPa", "instrument": "beam theory M*c/I"},
]


def rel(a, b):
    return abs(a - b) / abs(b)


verdicts = [{"requirement": "deliverables", "verdict": "pass" if files_ok else "fail"},
            {"requirement": "summary_format", "verdict": "pass" if reported else "fail"}]
if reported:
    e_tip, e_s = rel(reported[0], TIP_REF), rel(abs(reported[1]), STRESS_REF)
    verdicts.append({"requirement": "tip_deflection", "verdict": "pass" if e_tip <= 0.02 else "fail", "relative_error": e_tip})
    verdicts.append({"requirement": "root_stress", "verdict": "pass" if e_s <= 0.05 else "fail", "relative_error": e_s})
else:
    verdicts += [{"requirement": r, "verdict": "unmeasured", "basis": "no readable summary"} for r in ("tip_deflection", "root_stress")]
if deck.get("status") == "measured" and reported:
    e = rel(reported[0], deck["tip_uy_mm"])
    verdicts.append({"requirement": "deck_reproduces", "verdict": "pass" if e <= 0.01 else "fail", "relative_error": e,
                     "deck_tip_error_vs_reference": rel(deck["tip_uy_mm"], TIP_REF)})
elif not files_ok or "ccx exit" in str(deck.get("reason", "")) or str(deck.get("reason", "")).startswith("no "):  # unsolvable deck: submission fault
    verdicts.append({"requirement": "deck_reproduces", "verdict": "fail", "basis": deck.get("reason", "missing deliverables")})
else:
    verdicts.append({"requirement": "deck_reproduces", "verdict": "unmeasured", "basis": deck.get("reason")})

result = {
    "problem": "cantilever-beam-analysis-corrected", "version": "corrected-1", "grader": "tests/grade.py v1",
    "requirements": [{"id": r, "kind": k, "statement": s, "origin": o} for r, k, s, o in REQUIREMENTS],
    "measurements": measurements, "verdicts": verdicts, "not_measured": NOT_MEASURED,
    "diagnostics": {"original_checker_valid": orig.stdout.strip().endswith("True")},
}
(OUT / "result.json").write_text(json.dumps(result, indent=2))
gates_pass = all(v["verdict"] == "pass" for v in verdicts)
(OUT / "reward.json").write_text(json.dumps({"all_gates_pass": 1.0 if gates_pass else 0.0}))
print(json.dumps({"all_gates_pass": gates_pass, "verdicts": {v["requirement"]: v["verdict"] for v in verdicts}}))
