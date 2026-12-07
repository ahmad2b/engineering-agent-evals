"""Grade cantilever-beam-analysis (original). Verdicts come from the unmodified EngiWorld checker, split per
requirement. Diagnostic only (never a verdict here): the submitted beam.inp is re-solved with CalculiX to see
whether it produces the reported numbers. Writes result contract v1 (docs/result-contract.md).

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import re
import shutil
import subprocess
import sys
from pathlib import Path

from evalkit import Fail, Grader

DELIV, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
HERE = Path(__file__).resolve().parent
g = Grader(HERE)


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



g.reference("source_reference_tip_uy", "tip_deflection", -0.143082, "mm", "tool-reproduction",
            "EngiWorld reference: one B32 element (engiworld_eval.py)")
g.reference("source_reference_max_mises", "s11_stress", 27.2614, "MPa", "tool-reproduction",
            "EngiWorld reference: one B32 element, integration-point S11 labelled Mises")
orig = subprocess.run([sys.executable, str(HERE / "engiworld_eval.py")], capture_output=True, text=True, timeout=60)
original_pass = orig.stdout.strip().endswith("True")
files_ok = all((DELIV / f).is_file() and (DELIV / f).stat().st_size > 0 for f in ("beam.inp", "summary.txt"))
try:
    reported = [float(v) for v in (DELIV / "summary.txt").read_text().strip().split(",")]
except Exception:
    reported = None
g.measure("reported_tip_uy", "tip_deflection", reported[0] if reported else None, "mm", "summary.txt as submitted")
g.measure("reported_max_mises", "s11_stress", reported[1] if reported and len(reported) > 1 else None, "MPa", "summary.txt as submitted")
diag = rerun_deck(DELIV / "beam.inp") if (DELIV / "beam.inp").exists() else {"status": "unmeasured", "reason": "no beam.inp"}
shutil.rmtree(OUT / "rerun", ignore_errors=True)
g.measure("deck_rerun_tip_uy", "tip_deflection", diag.get("tip_uy_mm"), "mm", "CalculiX re-solve of submitted beam.inp (diagnostic)",
          status=diag.get("status", "unmeasured"), reason=diag.get("reason"))


def deliverables():
    if not files_ok:
        raise Fail("beam.inp or summary.txt missing or empty")


def reported_values():
    if not original_pass:
        raise Fail(f"original checker: {orig.stdout.strip()[-200:]}")


g.stage("deliverables", deliverables, "file check")
g.verdict("deck_modifications", "unmeasured", "by design: the original checker does not read beam.inp")
g.stage("reported_values", reported_values, "original checker (engiworld_eval.py)", measurements=["reported_tip_uy", "reported_max_mises"],
        references=["source_reference_tip_uy", "source_reference_max_mises"])
if diag.get("status") == "measured" and reported:
    g.diagnostics["reported_tip_vs_deck_rerun_rel"] = abs(reported[0] - diag["tip_uy_mm"]) / max(abs(diag["tip_uy_mm"]), 1e-12)
g.diagnostics["original_checker_valid"] = original_pass
g.write(OUT)
