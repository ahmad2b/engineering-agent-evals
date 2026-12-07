"""Grade a generated cantilever sizing problem. Everything is derived from tests/parameters.json: the closed-form
deflection and stress at the reported height, and the minimum feasible height h* (verified against CalculiX when the
problem was generated). The submitted deck is re-solved; many designs are valid, so the grader checks constraints and
near-minimality, never similarity to the oracle. Writes result contract v1.

Usage: python3 grade.py <deliverables dir> <output dir>
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from evalkit import Fail, Grader, Unmeasured

DELIV, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
P = json.loads((HERE / "parameters.json").read_text())
GT = P["ground_truth"]


def deflection(h):
    L, b, E, nu, F = P["length_mm"], P["section_width_mm"], P["youngs_modulus_mpa"], P["poisson_ratio"], P["tip_load_n"]
    I, G, k = b * h ** 3 / 12, E / (2 * (1 + nu)), 10 * (1 + nu) / (12 + 11 * nu)
    return F * L ** 3 / (3 * E * I) + F * L / (k * G * b * h)


def stress(h):
    return P["tip_load_n"] * P["length_mm"] * (h / 2) / (P["section_width_mm"] * h ** 3 / 12)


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



g.reference("minimum_height", "section_height", GT["minimum_height_mm"], "mm", "analytical",
            f"closed form, {GT['governing_constraint']}-governed; CalculiX oracle {GT['oracle_tip_deflection_mm']:.5f} mm at h*")
files_ok = all((DELIV / f).is_file() and (DELIV / f).stat().st_size > 0 for f in ("beam.inp", "summary.txt"))
try:
    rep = [float(v) for v in (DELIV / "summary.txt").read_text().strip().split(",")]
    rep = rep if len(rep) == 3 and rep[0] > 0 else None
except Exception:
    rep = None
deck = rerun_deck(DELIV / "beam.inp") if (DELIV / "beam.inp").exists() else {"status": "unmeasured", "reason": "no beam.inp"}
shutil.rmtree(OUT / "rerun", ignore_errors=True)
h = rep[0] if rep else None
g.measure("reported_height", "section_height", h, "mm", "summary.txt")
g.measure("reported_tip_uy", "tip_deflection", rep[1] if rep else None, "mm", "summary.txt")
g.measure("deck_rerun_tip_uy", "tip_deflection", deck.get("tip_uy_mm"), "mm", "CalculiX re-solve of submitted beam.inp",
          status=deck.get("status", "unmeasured"), reason=deck.get("reason"))
if deck.get("status") == "measured":
    g.reference("deck_rerun_tip_uy", "tip_deflection", deck["tip_uy_mm"], "mm", "tool-reproduction", "CalculiX re-solve of the submitted deck")
    g.measure("deck_tip_magnitude", "tip_deflection_magnitude", abs(deck["tip_uy_mm"]), "mm", "CalculiX re-solve of submitted beam.inp")
if h:
    g.reference("closed_form_tip_at_reported_h", "tip_deflection", -deflection(h), "mm", "analytical", "Timoshenko at the reported height")
    g.measure("stress_at_reported_h", "root_bending_stress", stress(h), "MPa", "M*c/I at the reported height (closed form)")
    g.measure("height_excess", "height_excess_ratio", (h - GT["minimum_height_mm"]) / GT["minimum_height_mm"], "ratio", "reported h vs minimum h*")


def need_deck():
    if deck.get("status") != "measured":
        reason = str(deck.get("reason", ""))
        if "ccx exit" in reason or reason.startswith("no "):
            raise Fail(reason)
        raise Unmeasured(reason)


def within(rid, value, ref):
    if not g.compare(value, g.limit(rid), ref):
        raise Fail(f"{value:.5g} vs {ref:.5g}")


def limit(rid, mid):
    v = next(m["value"] for m in g.measurements if m["id"] == mid)
    if not g.compare(v, g.limit(rid)):
        raise Fail(f"{v:.5g} vs {g.limit(rid)['op']} {g.limit(rid)['value']}")


def deliverables():
    if not files_ok:
        raise Fail("beam.inp or summary.txt missing or empty")


def summary_format():
    if not rep:
        raise Fail("summary.txt is not three numbers h_mm, tip_uy_mm, max_stress_mpa")


g.stage("deliverables", deliverables, "file check")
g.stage("summary_format", summary_format, "parse")
g.stage("deck_reproduces", lambda: (need_deck(), within("deck_reproduces", rep[1], deck["tip_uy_mm"])), "reported vs re-solved",
        measurements=["reported_tip_uy", "deck_rerun_tip_uy"])
g.stage("deck_uses_reported_height", lambda: (need_deck(), within("deck_uses_reported_height", deck["tip_uy_mm"], -deflection(h))),
        "re-solve vs closed form at reported h", measurements=["deck_rerun_tip_uy", "reported_height"], references=["closed_form_tip_at_reported_h"] if h else [])
g.stage("deflection_limit", lambda: (need_deck(), limit("deflection_limit", "deck_tip_magnitude")), "re-solved deck", measurements=["deck_tip_magnitude"])
g.stage("stress_limit", lambda: limit("stress_limit", "stress_at_reported_h"), "closed form at reported h", measurements=["stress_at_reported_h"])
g.stage("near_minimal", lambda: limit("near_minimal", "height_excess"), "vs h*", measurements=["height_excess"], references=["minimum_height"])
g.diagnostics["governing_constraint"] = GT["governing_constraint"]
g.write(OUT)
