"""Grade the anti-aliasing filter design package against trusted parameters.

Instruments: a trusted ngspice testbench built from the submitted BOM (not the submitted netlist), the
analytical transfer function, an extreme-value tolerance analysis, and a re-run of the submitted netlist.
"""
import json
import math
import subprocess
import sys
from pathlib import Path

from evalkit import Fail, Grader, Unmeasured
import filter_model as fm

DELIV, OUT = map(Path, sys.argv[1:3])
HERE = Path(__file__).resolve().parent
g = Grader(HERE)
spec = json.loads((HERE / "parameters.json").read_text())
FILES = {"bom": "design/bom.csv", "netlist": "sim/filter.cir", "response": "sim/response.csv", "summary": "report/summary.json"}
paths = {k: DELIV / name for k, name in FILES.items()}
EDGE = 0.01  # slack at the ends of the stated 10 Hz-100 kHz coverage, for sweep grids that miss them exactly


def require(condition, message):
    if not condition:
        raise Fail(message)


def text(key):
    path = paths[key]
    if not path.is_file():
        raise Unmeasured(f"{path.relative_to(DELIV)} is missing")
    return path.read_text(errors="replace")


def check_limit(rid, measured, reference=None):
    limit = g.limit(rid)
    require(g.compare(measured, limit, reference), f"{measured:.6g} outside {limit}")


state = {}


def deliverables():
    missing = [FILES[k] for k, p in paths.items() if not (p.is_file() and p.stat().st_size)]
    require(not missing, f"missing or empty: {', '.join(missing)}")


def bom():
    try:
        state["bom"] = fm.read_bom(text("bom"))
    except ValueError as exc:
        raise Fail(f"bom.csv: {exc}") from exc


def preferred_values():
    bad = []
    for d, value in state["bom"].items():
        series, (low, high) = ((spec["resistor_series"], spec["resistor_range_ohm"]) if d[0] == "R"
                               else (spec["capacitor_series"], spec["capacitor_range_f"]))
        if not fm.preferred(value, series, low, high):
            bad.append(f"{d}={value:g}")
    require(not bad, f"not a preferred value in range: {', '.join(bad)}")


g.stage("deliverables", deliverables)
g.stage("bom_conforms", bom)
g.stage("preferred_values", preferred_values)
values = state.get("bom")

# --- independent instruments on the BOM design ------------------------------------------------------
sim = analytic = None
instrument_error = None
if values:
    try:
        freqs, gains = fm.run_ngspice(fm.testbench(values, spec["opamp_model"], spec["sweep"]))
        f3 = fm.table_f3db(freqs, gains)
        sim = {"freqs": freqs, "gains": gains, "f3": f3, "peak": max(gains),
               "g4k": fm.interp(freqs, gains, spec["stopband_hz"]),
               "pass_min": min(gv for fv, gv in zip(freqs, gains) if fv <= spec["passband_edge_hz"] * (1 + 1e-9))}
        if f3 is None:
            instrument_error = "trusted simulation never reaches -3 dB below 100 kHz"
    except (RuntimeError, ValueError, OSError, subprocess.TimeoutExpired) as exc:
        instrument_error = f"trusted ngspice testbench failed: {exc}"
    a_f3 = fm.analytic_f3db(values)
    band = fm.worst_case_f3db(values, spec["resistor_tolerance_rel"], spec["capacitor_tolerance_rel"])
    analytic = {"f3": a_f3, "g4k": fm.analytic_db(spec["stopband_hz"], values), "band": band}
    agree = spec["instrument_agreement"]
    if sim and sim["f3"] and a_f3 and not instrument_error:
        if not (fm.relclose(sim["f3"], a_f3, agree["f3db_rel"]) and abs(sim["g4k"] - analytic["g4k"]) <= agree["gain_db"]):
            instrument_error = (f"instruments disagree: ngspice f3 {sim['f3']:.2f} Hz vs analytical {a_f3:.2f} Hz; "
                                f"4 kHz gain {sim['g4k']:.2f} vs {analytic['g4k']:.2f} dB")
    g.diagnostics["stages"] = fm.stage_q_f0(values)
    if instrument_error:
        g.diagnostics["instrument_error"] = instrument_error

ok_sim = sim is not None and not instrument_error


def need_sim():
    if not ok_sim:
        raise Unmeasured(instrument_error or "BOM design could not be simulated")


g.measure("sim_f3db", "f3db", sim["f3"] if ok_sim else None, "Hz", "ngspice trusted testbench from bom.csv")
g.measure("analytic_f3db", "f3db", analytic["f3"] if analytic else None, "Hz", "analytical cascade transfer function")
g.measure("sim_peak_gain", "peak_gain", sim["peak"] if ok_sim else None, "dB", "ngspice trusted testbench, 1 Hz-100 kHz")
g.measure("sim_passband_min", "passband_min_gain", sim["pass_min"] if ok_sim else None, "dB",
          "ngspice trusted testbench, up to the passband edge")
g.measure("sim_gain_4k", "gain_at_4khz", sim["g4k"] if ok_sim else None, "dB", "ngspice trusted testbench")
band = analytic["band"] if analytic else None
g.measure("worst_case_low", "worst_case_f3db", band[0] if band else None, "Hz", "extreme-value analysis, 256 corners")
g.measure("worst_case_high", "worst_case_f3db", band[1] if band else None, "Hz", "extreme-value analysis, 256 corners")
if ok_sim:
    g.reference("simulated_f3db", "f3db", sim["f3"], "Hz", "tool-reproduction", "ngspice testbench from bom.csv")
    g.reference("simulated_gain_4k", "gain_at_4khz", sim["g4k"], "dB", "tool-reproduction", "ngspice testbench from bom.csv")
if analytic and analytic["f3"]:
    g.reference("analytical_f3db", "f3db", analytic["f3"], "Hz", "analytical", "ideal op-amp Sallen-Key cascade")
if band:
    g.reference("worst_case_band", "worst_case_f3db", list(band), "Hz", "analytical", "extreme-value corners, R 1%, C 5%")


def cutoff():
    need_sim()
    check_limit("cutoff", sim["f3"])


def passband():
    need_sim()
    require(sim["pass_min"] >= spec["passband_min_gain_db"],
            f"gain falls to {sim['pass_min']:.3f} dB at or below {spec['passband_edge_hz']:g} Hz")
    require(sim["peak"] <= spec["max_peaking_db"], f"peaking {sim['peak']:.3f} dB exceeds {spec['max_peaking_db']:g} dB")


def stopband():
    need_sim()
    check_limit("stopband", sim["g4k"])


def tolerance_band():
    need_sim()
    if band is None:
        raise Fail("some tolerance corner never reaches -3 dB below 100 kHz")
    low, high = spec["worst_case_band_hz"]
    require(low <= band[0] and band[1] <= high, f"worst case {band[0]:.1f}-{band[1]:.1f} Hz outside {low:g}-{high:g} Hz")


g.stage("cutoff", cutoff, "ngspice testbench from bom.csv, cross-checked analytically",
        measurements=["sim_f3db", "analytic_f3db"], references=["analytical_f3db"])
g.stage("passband", passband, measurements=["sim_passband_min", "sim_peak_gain"])
g.stage("stopband", stopband, measurements=["sim_gain_4k"], references=["simulated_gain_4k"])
g.stage("tolerance_band", tolerance_band, "extreme-value analysis of the BOM design",
        measurements=["worst_case_low", "worst_case_high"], references=["worst_case_band"])

# --- the submitted netlist and response table --------------------------------------------------------
submitted = {}


def netlist_consistent():
    need_sim()
    source = text("netlist")
    try:
        nv = fm.netlist_values(source)
    except ValueError as exc:
        raise Fail(f"filter.cir: {exc}") from exc
    off = [f"{d} {nv[d]:g} vs {values[d]:g}" for d in fm.DESIGNATORS
           if not fm.relclose(nv[d], values[d], spec["netlist_value_rel"])]
    require(not off, f"netlist values differ from bom.csv: {'; '.join(off)}")
    try:
        freqs, gains = fm.run_ngspice(source)
    except subprocess.TimeoutExpired as exc:
        raise Fail("filter.cir did not finish within 120 s") from exc
    except (RuntimeError, ValueError) as exc:
        raise Fail(f"filter.cir does not simulate to a readable v(out): {exc}") from exc
    submitted.update(freqs=freqs, gains=gains)
    low, high = spec["response_coverage_hz"]
    require(freqs[0] <= low * (1 + EDGE) and freqs[-1] >= high * (1 - EDGE),
            f"filter.cir sweep does not cover {low:g}-{high:g} Hz")
    worst = 0.0
    for f, gain in zip(freqs, gains):
        if low <= f <= high:
            worst = max(worst, abs(fm.interp(sim["freqs"], sim["gains"], f) - gain))
    g.diagnostics["netlist_max_deviation_db"] = worst
    require(worst <= spec["netlist_response_db"], f"filter.cir response deviates {worst:.3f} dB from the BOM design")


g.stage("netlist_consistent", netlist_consistent, "values parsed and ngspice re-run of filter.cir")
deviation = None


def response_reproducible():
    global deviation
    try:
        freqs, gains = fm.read_response(text("response"))
    except ValueError as exc:
        raise Fail(f"response.csv: {exc}") from exc
    low, high = spec["response_coverage_hz"]
    require(freqs[0] <= low * (1 + EDGE) and freqs[-1] >= high * (1 - EDGE), f"response.csv must cover {low:g}-{high:g} Hz")
    inside = [f for f in freqs if low / (1 + EDGE) <= f <= high * (1 + EDGE)]
    needed = spec["response_min_points_per_decade"] * math.log10(high / low)
    require(len(inside) >= needed, f"{len(inside)} points in range; at least {needed:.0f} required")
    deviation = 0.0
    for f, gain in zip(freqs, gains):
        if f in inside:
            other = fm.interp(submitted["freqs"], submitted["gains"], f)
            if other is None:
                if low <= f <= high:
                    raise Unmeasured(f"filter.cir sweep does not reach {f:g} Hz")
                continue
            deviation = max(deviation, abs(other - gain))
    check_limit("response_reproducible", deviation)


g.stage("response_reproducible", response_reproducible, "response.csv vs re-run of filter.cir",
        measurements=["response_deviation"])
g.measure("response_deviation", "response_max_deviation", deviation, "dB", "response.csv vs ngspice re-run of filter.cir")

# --- summary ----------------------------------------------------------------------------------------
report = {}


def summary_format():
    try:
        report.update(fm.read_summary(text("summary")))
    except (ValueError, json.JSONDecodeError) as exc:
        raise Fail(f"summary.json: {exc}") from exc


g.stage("summary_format", summary_format)
g.measure("reported_f3db", "f3db", report.get("f_3db_hz"), "Hz", "summary.json")
g.measure("reported_peak_gain", "peak_gain", report.get("peak_gain_db"), "dB", "summary.json")
g.measure("reported_gain_4k", "gain_at_4khz", report.get("gain_at_4khz_db"), "dB", "summary.json")
reported_band = report.get("worst_case_f_3db_hz")
g.measure("reported_worst_low", "worst_case_f3db", reported_band[0] if reported_band else None, "Hz", "summary.json")
g.measure("reported_worst_high", "worst_case_f3db", reported_band[1] if reported_band else None, "Hz", "summary.json")


def cutoff_report():
    need_sim()
    check_limit("cutoff_report", report["f_3db_hz"], sim["f3"])


def gain_report():
    need_sim()
    tol = spec["report_gain_db"]
    require(abs(report["peak_gain_db"] - sim["peak"]) <= tol,
            f"peak gain {report['peak_gain_db']:g} dB vs simulated {sim['peak']:.3f} dB")
    require(abs(report["gain_at_4khz_db"] - sim["g4k"]) <= tol,
            f"4 kHz gain {report['gain_at_4khz_db']:g} dB vs simulated {sim['g4k']:.3f} dB")


def tolerance_report():
    if band is None:
        raise Unmeasured("no worst-case band: a corner never reaches -3 dB")
    rel = spec["report_band_rel"]
    require(all(fm.relclose(r, b, rel) for r, b in zip(reported_band, band)),
            f"reported {reported_band[0]:g}-{reported_band[1]:g} Hz vs verified {band[0]:.1f}-{band[1]:.1f} Hz")


g.stage("cutoff_report", cutoff_report, measurements=["reported_f3db", "sim_f3db"], references=["simulated_f3db"])
g.stage("gain_report", gain_report, measurements=["reported_peak_gain", "sim_peak_gain", "reported_gain_4k", "sim_gain_4k"])
g.stage("tolerance_report", tolerance_report, measurements=["reported_worst_low", "reported_worst_high"],
        references=["worst_case_band"])
g.write(OUT)
