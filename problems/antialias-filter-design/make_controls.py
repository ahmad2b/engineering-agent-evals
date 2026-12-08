"""Generate this problem's controls. Needs ngspice and /opt/filter/opamp.lib, so run it in the verifier image:

    docker build -q -t antialias-tests problems/antialias-filter-design/tests
    tar -C problems/antialias-filter-design -cf - solution make_controls.py \
      | docker run --rm -i antialias-tests bash -c 'mkdir /w && cd /w && tar xf - && python3 make_controls.py /out >&2 && tar -C /out -cf - .' \
      | tar -C problems/antialias-filter-design/controls -xf -

Each case changes one stated fact of the oracle package (solution/package.py) and declares the verdicts it must cause.
"""
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "solution"))
import package as pk  # noqa: E402

OUT = Path(sys.argv[1])
O = dict(pk.DESIGN)
ENGINEERING = {k: "pass" for k in ("bom_conforms", "preferred_values", "cutoff", "passband", "stopband", "tolerance_band")}
ALT = {"R1": 2200, "R2": 3000, "C1": 68e-9, "C2": 56e-9, "R3": 8200, "R4": 6800, "C3": 56e-9, "C4": 8.2e-9}
ALT_NETLIST = """* Alternate valid package: engineering suffixes, own internal node names, coarser sweep
.include /opt/filter/opamp.lib
V1 in 0 DC 0 AC 1   ; unit AC source
R1 in n_a1 2.2k
R2 n_a1 n_a2 3k
C1 n_a1 mid 68n     ; stage A feedback
C2 n_a2 0 56nF
XU1 n_a2 mid mid OPAMP
R3 mid n_b1 8.2k
R4 n_b1 n_b2 6.8k
C3 n_b1 out 56n
C4 n_b2 0 8.2n
XU2 n_b2 out out OPAMP
.ac dec 20 1 200k
.end
"""


def case(name, truth, expect, others="any", design=None, source=None, edit=None):
    folder = OUT / name
    summary = pk.package(folder, design or O, source)
    if edit:
        edit(folder, summary)
    (folder / "expected.json").write_text(json.dumps({"truth": truth, "expect": expect, "others": others}, indent=2) + "\n")


def write_summary(**changes):
    def edit(folder, summary):
        (folder / "report/summary.json").write_text(json.dumps(dict(summary, **changes), indent=2) + "\n")
    return edit


def replace_response(other):
    def edit(folder, _):
        stale = OUT / ".stale"
        pk.package(stale, other)
        (folder / "sim/response.csv").write_text((stale / "sim/response.csv").read_text())
        shutil.rmtree(stale)
    return edit


def remove(name):
    return lambda folder, _: (folder / name).unlink()


case("oracle-design", "4th-order Butterworth from E24/E12 parts; worst case 936.7-1063.3 Hz", {}, "pass")
def awkward(folder, summary):
    """Valid content in an awkward layout: CRLF, padded fields, upper-case exponents, coarse rounding, extra files."""
    bom = (folder / "design/bom.csv").read_text().splitlines()
    (folder / "design/bom.csv").write_bytes("\r\n".join(
        [bom[0]] + [" {} , {:.2E} ".format(*row.split(",")[:1], float(row.split(",")[1])) for row in bom[1:]]).encode() + b"\r\n")
    rows = (folder / "sim/response.csv").read_text().splitlines()
    (folder / "sim/response.csv").write_text("\n".join(
        [rows[0]] + ["{:.6g},{:.2f}".format(*map(float, r.split(","))) for r in rows[1:]]) + "\n")
    band = summary["worst_case_f_3db_hz"]
    (folder / "report/summary.json").write_text(json.dumps({
        "worst_case_f_3db_hz": [round(band[0]), round(band[1])], "gain_at_4khz_db": round(summary["gain_at_4khz_db"], 1),
        "peak_gain_db": 0, "f_3db_hz": round(summary["f_3db_hz"])}))
    (folder / "sim/ngspice.log").write_text("batch run log kept by the designer\n")
    (folder / "notes").mkdir()
    (folder / "notes/assumptions.md").write_text("Stage Q targets 0.541 and 1.307 (Butterworth).\n")


case("alternate-valid", "different valid values (worst case 938.7-1063.3 Hz), SPICE suffixes, own node names, 20 points/decade; "
     "CRLF and padded BOM, rounded report and response, extra files", {}, "pass", design=ALT, source=ALT_NETLIST, edit=awkward)
case("missing-summary", "summary.json missing while the design independently passes",
     {"deliverables": "fail", "summary_format": "unmeasured", **ENGINEERING, "netlist_consistent": "pass"},
     edit=remove("report/summary.json"))
case("bom-unknown-designators", "bom.csv names parts RA/RB instead of R1/R2; netlist and summary unchanged",
     {"bom_conforms": "fail", "netlist_consistent": "unmeasured", "deliverables": "pass"},
     edit=lambda folder, _: (folder / "design/bom.csv").write_text(
         (folder / "design/bom.csv").read_text().replace("R1,", "RA,").replace("R2,", "RB,")))
case("non-preferred-resistor", "R1 = 15.8 kohm (E96, not E24); every electrical requirement still met",
     {"preferred_values": "fail", **{k: v for k, v in ENGINEERING.items() if k != "preferred_values"}},
     "pass", design=dict(O, R1=15.8e3))
case("cutoff-low", "all capacitors one E12 step up: -3 dB at 833 Hz", {"cutoff": "fail", "preferred_values": "pass"},
     design=dict(O, C1=33e-9, C2=18e-9, C3=180e-9, C4=18e-9))
case("tolerance-edge", "R1 = 15 kohm: nominal 1025 Hz meets +/-3%, worst case 965-1090 Hz exceeds 1075 Hz",
     {"tolerance_band": "fail", "cutoff": "pass", "passband": "pass", "stopband": "pass", "preferred_values": "pass"},
     "pass", design=dict(O, R1=15e3))
case("peaking", "stage B Q raised (C3 330 nF, R3 4.3 k, R4 1.2 k): 1.5 dB peaking", {"passband": "fail", "stopband": "pass"},
     design=dict(O, C3=330e-9, R3=4.3e3, R4=1.2e3))
case("second-stage-detuned", "stage B moved to a high, low-Q corner: 4 kHz gain about -24 dB", {"stopband": "fail"},
     design=dict(O, R3=1000, R4=1000, C3=33e-9, C4=10e-9))
case("netlist-value-mismatch", "filter.cir uses R3 = 6.8 kohm while bom.csv says 6.2 kohm; response.csv follows the netlist",
     {"netlist_consistent": "fail", "response_reproducible": "unmeasured", **ENGINEERING},
     source=pk.netlist(dict(O, R3=6.8e3)))
case("stale-response", "response.csv is from an earlier design (capacitors one step up)",
     {"response_reproducible": "fail", "netlist_consistent": "pass", **ENGINEERING}, "pass",
     edit=replace_response(dict(O, C1=33e-9, C2=18e-9, C3=180e-9, C4=18e-9)))
case("summary-format-only", "summary.json uses key f3db_hz instead of f_3db_hz; engineering and consistency pass",
     {"summary_format": "fail", "cutoff_report": "unmeasured", "gain_report": "unmeasured", "tolerance_report": "unmeasured",
      **ENGINEERING, "netlist_consistent": "pass", "response_reproducible": "pass"}, "pass",
     edit=lambda folder, s: (folder / "report/summary.json").write_text(json.dumps(
         {("f3db_hz" if k == "f_3db_hz" else k): v for k, v in s.items()}, indent=2) + "\n"))
case("wrong-cutoff-report", "reports the stage-B pole frequency 1045 Hz as the -3 dB frequency",
     {"cutoff_report": "fail"}, "pass", edit=write_summary(f_3db_hz=1045.0))
case("wrong-gain-report", "reports the 2nd-order estimate -24 dB at 4 kHz", {"gain_report": "fail"}, "pass",
     edit=write_summary(gain_at_4khz_db=-24.0))
case("nominal-tolerance-report", "reports the +/-3% nominal window instead of the extreme-value band",
     {"tolerance_report": "fail"}, "pass", edit=write_summary(worst_case_f_3db_hz=[970.0, 1030.0]))
print(f"wrote {len(list(OUT.glob('*/expected.json')))} controls to {OUT}")
