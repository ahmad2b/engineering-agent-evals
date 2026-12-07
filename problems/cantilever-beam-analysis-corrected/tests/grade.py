"""Grade cantilever-beam-analysis-corrected. References are derived from tests/parameters.json (the single
authoritative source): tip deflection by Timoshenko beam theory, root bending stress by M*c/I. The submitted deck
is re-solved with CalculiX to check that it reproduces the reported deflection. Writes result contract v1.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import json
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
P = json.loads((HERE / "parameters.json").read_text())

L, b, h, E, nu, F = (P[k] for k in ("length_mm", "section_width_mm", "section_height_mm", "youngs_modulus_mpa", "poisson_ratio", "tip_load_n"))
I = b * h ** 3 / 12.0
G = E / (2 * (1 + nu))
k_shear = 10 * (1 + nu) / (12 + 11 * nu)  # Cowper's shear coefficient, rectangular section
tip_eb = F * L ** 3 / (3 * E * I)
tip_timoshenko = tip_eb + F * L / (k_shear * G * b * h)
stress = F * L * (h / 2) / I
g.reference("tip_reference", "tip_deflection", -tip_timoshenko, "mm", "analytical",
            f"Timoshenko cantilever from tests/parameters.json (Euler-Bernoulli {tip_eb:.4f} mm)")
g.reference("root_stress_reference", "root_bending_stress", stress, "MPa", "analytical", "M*c/I at the fixed end, from tests/parameters.json")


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
g.measure("reported_tip_uy", "tip_deflection", reported[0] if reported else None, "mm", "summary.txt")
g.measure("reported_max_stress", "root_bending_stress", reported[1] if reported else None, "MPa", "summary.txt")
g.measure("deck_rerun_tip_uy", "tip_deflection", deck.get("tip_uy_mm"), "mm", "CalculiX re-solve of submitted beam.inp",
          status=deck.get("status", "unmeasured"), reason=deck.get("reason"))
# The deck re-solve is also the reference for deck_reproduces.
if deck.get("status") == "measured":
    g.reference("deck_rerun_tip_uy", "tip_deflection", deck["tip_uy_mm"], "mm", "tool-reproduction", "CalculiX re-solve of the submitted deck")


def deliverables():
    if not files_ok:
        raise Fail("beam.inp or summary.txt missing or empty")


def summary_format():
    if not reported:
        raise Fail("summary.txt is not two numbers")


def within(rid, value, ref):
    lim = g.limit(rid)
    if not g.compare(value, lim, ref):
        raise Fail(f"{value} vs reference {ref:.5g}: outside {lim['tolerance']:.0%}")


def deck_reproduces():
    reason = str(deck.get("reason", ""))
    if deck.get("status") != "measured":
        if "ccx exit" in reason or reason.startswith("no "):  # unsolvable deck: the submission's fault
            raise Fail(reason)
        from evalkit import Unmeasured
        raise Unmeasured(reason)
    within("deck_reproduces", reported[0], deck["tip_uy_mm"])


g.stage("deliverables", deliverables, "file check")
g.stage("summary_format", summary_format, "parse")
g.stage("tip_deflection", lambda: within("tip_deflection", reported[0], -tip_timoshenko), "relative error vs analytical reference",
        measurements=["reported_tip_uy"], references=["tip_reference"])
g.stage("root_stress", lambda: within("root_stress", abs(reported[1]), stress), "relative error vs analytical reference",
        measurements=["reported_max_stress"], references=["root_stress_reference"])
g.stage("deck_reproduces", deck_reproduces, "reported vs re-solved deck", measurements=["reported_tip_uy", "deck_rerun_tip_uy"],
        references=["deck_rerun_tip_uy"] if deck.get("status") == "measured" else [])
orig = subprocess.run([sys.executable, str(HERE / "engiworld_eval.py")], capture_output=True, text=True, timeout=60)
g.diagnostics["original_checker_valid"] = orig.stdout.strip().endswith("True")
g.write(OUT)
