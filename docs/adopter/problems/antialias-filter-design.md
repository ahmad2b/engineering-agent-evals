# antialias-filter-design

Electrical design package: a 4th-order Sallen-Key anti-aliasing filter from preferred-value parts, with an ngspice netlist, response data and a tolerance (extreme-value) analysis.

Version **original-1** · Family `antialias-filter` · Split `development`

Read the [problem instruction](../../../problems/antialias-filter-design/instruction.md) and [requirement definitions](../../../problems/antialias-filter-design/tests/requirements.json) for the exact formats and limits.

## Requirements

### Gate

- `deliverables` — Nonempty design/bom.csv, sim/filter.cir, sim/response.csv and report/summary.json
- `bom_conforms` — bom.csv lists exactly R1-R4 and C1-C4 with positive SI values under the header designator,value
- `preferred_values` — Resistors are E24 values within 1 kohm-100 kohm; capacitors are E12 values within 1 nF-1 uF
- `cutoff` — Nominal -3 dB frequency of the BOM design within 1000 Hz +/- 3%
- `passband` — Gain >= -1 dB at every frequency up to 600 Hz and peaking <= +1 dB anywhere (1 Hz-100 kHz)
- `stopband` — Gain at 4 kHz <= -45 dB
- `tolerance_band` — Worst-case -3 dB frequency over all component tolerance corners (R +/-1%, C +/-5%) within 925-1075 Hz
- `netlist_consistent` — filter.cir simulates in ngspice batch mode, uses the BOM values (0.1%) and reproduces the BOM design's response within 0.05 dB from 10 Hz to 100 kHz
- `response_reproducible` — response.csv (frequency_hz,gain_db, 10 Hz-100 kHz, >= 20 points per decade) matches a re-run of filter.cir within 0.1 dB

### Reporting

- `summary_format` — summary.json has exactly f_3db_hz, peak_gain_db, gain_at_4khz_db (numbers) and worst_case_f_3db_hz ([low, high])
- `cutoff_report` — Reported -3 dB frequency within 1% of the verified simulation
- `gain_report` — Reported peak gain and gain at 4 kHz each within 0.2 dB of the verified simulation
- `tolerance_report` — Reported worst-case -3 dB band ends each within 1% of the verified extreme-value analysis

## Instruments and references

Labels read from literal measurement and reference calls in the verifier source. An individual result identifies the instruments and references it used.

- analytical cascade transfer function
- extreme-value analysis, 256 corners
- ngspice trusted testbench
- ngspice trusted testbench from bom.csv
- ngspice trusted testbench, 1 Hz-100 kHz
- ngspice trusted testbench, up to the passband edge
- response.csv vs ngspice re-run of filter.cir
- summary.json

Reference kinds: `analytical`, `tool-reproduction`

## Inputs and qualification

Uses the problem's fixed inputs. The evaluator accepts no caller input fields.

Declared control cases: 15.

Recorded controls: [results.json](../../../problems/antialias-filter-design/controls/results.json) · 2026-12-08T03:00:54+00:00.

Recorded current cases with expected outcomes: 15.

Gaps in declared failing controls: None recorded.

Gaps in recorded successful failing controls: None recorded.

**Run controls for this checkout to refresh the evidence.**

- 15 cases were run with a different foundation entry

| Exact recorded instance | Inputs | Cases | Coverage |
| --- | --- | --- | --- |
| Problem `812f463acbc6` | Fixed problem inputs | 15 | Complete |

## Known limits

Extreme-value corners only (no Monte Carlo yield); behavioural single-pole op-amp; topology is fixed by the instruction and checked through values plus simulated response, not by netlist graph matching.

- Outside measurement scope: op-amp selection, supply rails, slew rate, noise and output swing
- Outside measurement scope: statistical (Monte Carlo) yield; only extreme-value corners are judged
- Outside measurement scope: PCB layout, parasitics and temperature drift
- Outside measurement scope: ADC sampling rate and aliasing budget beyond the stated limits

## Provenance and licence

- Source: self-authored
- Source licence as declared in the package: project licence (self-authored problem, op-amp model and data); ngspice is used as an unmodified Ubuntu package

## Evaluate a submission

Pass the problem directory and your submitted work folder to the [evaluation quickstart](../README.md). Read the verdicts, measurements and qualification in the result before deciding how to use it.
