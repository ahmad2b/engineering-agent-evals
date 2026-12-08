"""Oracle: 4th-order Butterworth (stage Q 0.541 and 1.307) from E24/E12 parts; writes the four deliverables.

Usage: python3 package.py <output dir> [designator=value ...]   (values override the oracle design)
"""
import cmath
import itertools
import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ORDER = ("R1", "R2", "C1", "C2", "R3", "R4", "C3", "C4")
DESIGN = {"R1": 16e3, "R2": 3.9e3, "C1": 27e-9, "C2": 15e-9, "R3": 6.2e3, "R4": 1.8e3, "C3": 150e-9, "C4": 15e-9}


def netlist(v, points=50):
    return f"""* Anti-aliasing filter: two unity-gain Sallen-Key low-pass stages
.include /opt/filter/opamp.lib
V1 in 0 DC 0 AC 1
R1 in a {v['R1']:g}
R2 a b {v['R2']:g}
C1 a s1 {v['C1']:g}
C2 b 0 {v['C2']:g}
XU1 b s1 s1 OPAMP
R3 s1 c {v['R3']:g}
R4 c d {v['R4']:g}
C3 c out {v['C3']:g}
C4 d 0 {v['C4']:g}
XU2 d out out OPAMP
.ac dec {points} 1 100k
.end
"""


def simulate(source):
    with tempfile.TemporaryDirectory() as work:
        Path(work, "filter.cir").write_text(source)
        subprocess.run(["ngspice", "-b", "-r", "out.raw", "filter.cir"], cwd=work, check=True, capture_output=True,
                       env=dict(os.environ, SPICE_ASCIIRAWFILE="1"))
        text = Path(work, "out.raw").read_text()
    head, _, values = text.partition("Values:")
    lines = head.split("Variables:")[-1].strip().splitlines()
    nvars = int([ln for ln in head.splitlines() if ln.startswith("No. Variables:")][0].split(":")[1])
    k = [ln.split()[1] for ln in lines[:nvars]].index("v(out)")
    tokens, rows = values.split(), []
    for i in range(0, len(tokens) - nvars, nvars + 1):
        f = float(tokens[i + 1].split(",")[0])
        re_, im = map(float, tokens[i + 1 + k].split(","))
        rows.append((f, 20 * math.log10(abs(complex(re_, im)))))
    return rows


def crossing(rows):
    ref = rows[0][1]
    for (fa, ga), (fb, gb) in zip(rows, rows[1:]):
        if gb - ref <= -10 * math.log10(2):
            t = (-10 * math.log10(2) - (ga - ref)) / (gb - ga)
            return math.exp(math.log(fa) + t * (math.log(fb) - math.log(fa)))


def at(rows, f):
    for (fa, ga), (fb, gb) in zip(rows, rows[1:]):
        if fa <= f <= fb:
            return ga + (math.log(f) - math.log(fa)) / (math.log(fb) - math.log(fa)) * (gb - ga)


def analytic_f3(v):
    def gain(f):
        s, h = 2j * math.pi * f, 1
        for ra, rb, cf, cg in (("R1", "R2", "C1", "C2"), ("R3", "R4", "C3", "C4")):
            h /= s * s * v[ra] * v[rb] * v[cf] * v[cg] + s * v[cg] * (v[ra] + v[rb]) + 1
        return 20 * math.log10(abs(h))
    lo, hi = 1.0, 1e5
    for _ in range(80):
        mid = math.sqrt(lo * hi)
        lo, hi = (mid, hi) if gain(mid) > -10 * math.log10(2) else (lo, mid)
    return lo


def package(out, v, source=None):
    """Write the four deliverables for design v; source overrides the netlist text. Returns the summary."""
    for sub in ("design", "sim", "report"):
        (out / sub).mkdir(parents=True, exist_ok=True)
    (out / "design/bom.csv").write_text("designator,value\n" + "".join(f"{d},{v[d]:g}\n" for d in ORDER))
    source = source or netlist(v)
    (out / "sim/filter.cir").write_text(source)
    rows = simulate(source)
    rows = [r for r in rows if r[0] >= 10 * (1 - 1e-6)]
    (out / "sim/response.csv").write_text("frequency_hz,gain_db\n" + "".join(f"{f:.6g},{gdb:.6f}\n" for f, gdb in rows))
    full = simulate(netlist(v, 200))
    corners = []
    for signs in itertools.product((-1, 1), repeat=8):
        corners.append(analytic_f3({d: v[d] * (1 + s * (0.01 if d[0] == "R" else 0.05)) for d, s in zip(ORDER, signs)}))
    summary = {"f_3db_hz": round(crossing(full), 3), "peak_gain_db": round(max(g for _, g in full), 4),
               "gain_at_4khz_db": round(at(full, 4000), 3),
               "worst_case_f_3db_hz": [round(min(corners), 2), round(max(corners), 2)]}
    (out / "report/summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    return summary


if __name__ == "__main__":
    design = dict(DESIGN, **{k: float(x) for k, x in (a.split("=") for a in sys.argv[2:])})
    print(json.dumps(package(Path(sys.argv[1]), design)))
