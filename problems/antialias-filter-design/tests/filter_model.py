"""Instruments for the anti-aliasing filter problem (Python standard library only).

- Analytical: two cascaded unity-gain Sallen-Key low-pass biquads with an ideal op-amp.
- ngspice: run a netlist in batch mode and read v(out) from an ASCII rawfile.
- Readers for the submitted BOM, netlist, response table and summary.
"""
import cmath
import csv
import io
import itertools
import json
import math
import os
import re
import subprocess
import tempfile
from pathlib import Path

DESIGNATORS = ("R1", "R2", "C1", "C2", "R3", "R4", "C3", "C4")
E_SERIES = {
    "E12": (1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2),
    "E24": (1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0,
            3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1),
}
SUFFIX = {"t": 1e12, "g": 1e9, "meg": 1e6, "k": 1e3, "m": 1e-3, "u": 1e-6, "n": 1e-9, "p": 1e-12, "f": 1e-15}
MINUS_3DB = -10 * math.log10(2)


def relclose(a, b, rel):
    return abs(a - b) <= rel * max(abs(a), abs(b))


# --- analytical instrument ------------------------------------------------------------------------
def stage_gain(f, r_in, r_mid, c_feedback, c_ground):
    s = 2j * math.pi * f
    return 1 / (s * s * r_in * r_mid * c_feedback * c_ground + s * c_ground * (r_in + r_mid) + 1)


def analytic_gain(f, v):
    """Complex gain of the cascade; v maps designators to SI values."""
    return (stage_gain(f, v["R1"], v["R2"], v["C1"], v["C2"])
            * stage_gain(f, v["R3"], v["R4"], v["C3"], v["C4"]))


def analytic_db(f, v):
    return 20 * math.log10(abs(analytic_gain(f, v)))


def analytic_f3db(v, start=1.0, stop=1e5):
    """Lowest frequency where the gain falls to -3.0103 dB relative to the gain at `start`."""
    ref = analytic_db(start, v)
    f = start
    while f < stop:
        nxt = f * 1.02
        if analytic_db(nxt, v) - ref <= MINUS_3DB:
            lo, hi = f, nxt
            for _ in range(60):
                mid = math.sqrt(lo * hi)
                if analytic_db(mid, v) - ref <= MINUS_3DB:
                    hi = mid
                else:
                    lo = mid
            return math.sqrt(lo * hi)
        f = nxt
    return None


def stage_q_f0(v):
    out = {}
    for name, (ra, rb, cf, cg) in {"A": ("R1", "R2", "C1", "C2"), "B": ("R3", "R4", "C3", "C4")}.items():
        prod = v[ra] * v[rb] * v[cf] * v[cg]
        out[name] = {"f0_hz": 1 / (2 * math.pi * math.sqrt(prod)), "q": math.sqrt(prod) / (v[cg] * (v[ra] + v[rb]))}
    return out


def worst_case_f3db(v, r_tol, c_tol):
    """Extreme-value analysis: every component independently at nominal x (1 +/- tolerance)."""
    values = []
    for signs in itertools.product((-1, 1), repeat=len(DESIGNATORS)):
        corner = {d: v[d] * (1 + s * (r_tol if d[0] == "R" else c_tol)) for d, s in zip(DESIGNATORS, signs)}
        values.append(analytic_f3db(corner))
    if any(x is None for x in values):
        return None
    return min(values), max(values)


# --- ngspice instrument ---------------------------------------------------------------------------
def parse_value(text):
    m = re.fullmatch(r"([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(meg|[tgkmunpf])?[a-zA-Z]*", text.strip(), re.I)
    if not m:
        raise ValueError(f"unreadable SPICE value {text!r}")
    return float(m.group(1)) * SUFFIX.get((m.group(2) or "").lower(), 1.0)


def read_raw(path):
    """(frequencies, gains in dB) of v(out) from an ASCII ngspice rawfile."""
    text = Path(path).read_text()
    head, _, values = text.partition("Values:")
    values = values.split("Title:")[0]
    names, nvars = [], None
    for line in head.splitlines():
        if line.startswith("No. Variables:"):
            nvars = int(line.split(":")[1])
    variables = head.split("Variables:")[-1].strip().splitlines()
    names = [ln.split()[1].lower() for ln in variables[:nvars]]
    if "v(out)" not in names:
        raise ValueError("no v(out) in the simulation output")
    k = names.index("v(out)")
    tokens = values.split()
    freqs, gains = [], []
    step = nvars + 1
    for i in range(0, len(tokens) - step + 1, step):
        point = tokens[i + 1:i + 1 + nvars]
        f = float(point[0].split(",")[0])
        re_, im = map(float, point[k].split(","))
        freqs.append(f)
        gains.append(20 * math.log10(abs(complex(re_, im))))
    if len(freqs) < 2:
        raise ValueError("simulation output has fewer than two points")
    return freqs, gains


def run_ngspice(netlist_text, timeout=120):
    with tempfile.TemporaryDirectory() as directory:
        work = Path(directory)
        (work / "filter.cir").write_text(netlist_text)
        env = dict(os.environ, SPICE_ASCIIRAWFILE="1")
        run = subprocess.run(["ngspice", "-b", "-r", "out.raw", "filter.cir"], cwd=work, env=env,
                             capture_output=True, text=True, timeout=timeout)
        raw = work / "out.raw"
        if run.returncode != 0 or not raw.is_file():
            raise RuntimeError(f"ngspice exit {run.returncode}: {(run.stderr or run.stdout)[-300:]}")
        return read_raw(raw)


def testbench(v, model, sweep):
    lines = ["* trusted testbench built from the submitted BOM", f".include {model}", "V1 in 0 DC 0 AC 1",
             f"R1 in a {v['R1']!r}", f"R2 a b {v['R2']!r}", f"C1 a s1 {v['C1']!r}", f"C2 b 0 {v['C2']!r}",
             "XU1 b s1 s1 OPAMP",
             f"R3 s1 c {v['R3']!r}", f"R4 c d {v['R4']!r}", f"C3 c out {v['C3']!r}", f"C4 d 0 {v['C4']!r}",
             "XU2 d out out OPAMP",
             f".ac dec {sweep['points_per_decade']} {sweep['start_hz']} {sweep['stop_hz']}", ".end"]
    return "\n".join(lines) + "\n"


def interp(freqs, gains, f):
    """Gain at f, linear in log-frequency; None outside the table."""
    if f < freqs[0] * (1 - 1e-9) or f > freqs[-1] * (1 + 1e-9):
        return None
    for i in range(1, len(freqs)):
        if freqs[i] >= f:
            a, b = math.log(freqs[i - 1]), math.log(freqs[i])
            t = 0.0 if b == a else (math.log(f) - a) / (b - a)
            return gains[i - 1] + t * (gains[i] - gains[i - 1])
    return gains[-1]


def table_f3db(freqs, gains):
    ref = gains[0]
    for i in range(1, len(freqs)):
        if gains[i] - ref <= MINUS_3DB:
            a, b = math.log(freqs[i - 1]), math.log(freqs[i])
            ga, gb = gains[i - 1] - ref, gains[i] - ref
            return math.exp(a + (MINUS_3DB - ga) / (gb - ga) * (b - a))
    return None


# --- deliverable readers --------------------------------------------------------------------------
def read_bom(text):
    rows = list(csv.reader(io.StringIO(text)))
    rows = [r for r in rows if any(c.strip() for c in r)]
    if not rows or [c.strip().lower() for c in rows[0]] != ["designator", "value"]:
        raise ValueError("header must be exactly designator,value")
    values = {}
    for row in rows[1:]:
        if len(row) != 2:
            raise ValueError(f"row {row} must have two fields")
        name, value = row[0].strip().upper(), float(row[1])
        if name in values:
            raise ValueError(f"duplicate designator {name}")
        if not (math.isfinite(value) and value > 0):
            raise ValueError(f"{name} value must be positive and finite")
        values[name] = value
    if set(values) != set(DESIGNATORS):
        raise ValueError(f"designators must be exactly {', '.join(DESIGNATORS)}; got {', '.join(sorted(values))}")
    return values


def preferred(value, series, low, high):
    if not (low * (1 - 1e-9) <= value <= high * (1 + 1e-9)):
        return False
    decade = 10 ** math.floor(math.log10(value) + 1e-9)
    mantissa = value / decade
    return any(relclose(mantissa, m, 1e-6) for m in E_SERIES[series]) or relclose(mantissa, 10.0, 1e-6)


def netlist_values(text):
    """Values of the eight designated elements in a netlist; also rejects .control blocks."""
    values = {}
    for raw in text.splitlines():
        line = raw.split(";")[0].strip()
        if not line or line.startswith("*"):
            continue
        if line.lower().startswith((".control", ".endc")):
            raise ValueError("the netlist must not contain a .control block")
        fields = line.split()
        name = fields[0].upper()
        if name in DESIGNATORS:
            if len(fields) < 4:
                raise ValueError(f"element {name} has no value")
            if name in values:
                raise ValueError(f"element {name} appears twice")
            values[name] = parse_value(fields[3])
    missing = set(DESIGNATORS) - set(values)
    if missing:
        raise ValueError(f"netlist lacks {', '.join(sorted(missing))}")
    return values


def read_response(text):
    rows = [r for r in csv.reader(io.StringIO(text)) if any(c.strip() for c in r)]
    if not rows or [c.strip().lower() for c in rows[0]] != ["frequency_hz", "gain_db"]:
        raise ValueError("header must be exactly frequency_hz,gain_db")
    freqs, gains = [], []
    for row in rows[1:]:
        if len(row) != 2:
            raise ValueError(f"row {row} must have two fields")
        f, g = float(row[0]), float(row[1])
        if not (math.isfinite(f) and math.isfinite(g) and f > 0):
            raise ValueError("values must be finite with positive frequency")
        if freqs and f <= freqs[-1]:
            raise ValueError("frequencies must increase")
        freqs.append(f)
        gains.append(g)
    return freqs, gains


SUMMARY_KEYS = ("f_3db_hz", "peak_gain_db", "gain_at_4khz_db", "worst_case_f_3db_hz")


def read_summary(text):
    data = json.loads(text)
    if not isinstance(data, dict) or set(data) != set(SUMMARY_KEYS):
        raise ValueError(f"keys must be exactly {', '.join(SUMMARY_KEYS)}")
    out = {}
    for key in SUMMARY_KEYS[:3]:
        value = data[key]
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise ValueError(f"{key} must be a finite number")
        out[key] = float(value)
    band = data["worst_case_f_3db_hz"]
    if (not isinstance(band, list) or len(band) != 2
            or any(isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x) for x in band)
            or not 0 < band[0] <= band[1]):
        raise ValueError("worst_case_f_3db_hz must be [low, high] with 0 < low <= high")
    out["worst_case_f_3db_hz"] = (float(band[0]), float(band[1]))
    return out
