Design the anti-aliasing filter for a sensor's ADC input and deliver its design package.

The filter is a **4th-order active low-pass**: two cascaded **unity-gain Sallen-Key** stages driven from a
voltage source, with unity DC gain. Stage A uses R1, R2, C1, C2; stage B uses R3, R4, C3, C4 and is driven by
stage A's output. In each stage the input resistor (R1, R3) feeds a node that connects through the second resistor
(R2, R4) to the op-amp's non-inverting input; the feedback capacitor (C1, C3) goes from that first node to the
stage output; the ground capacitor (C2, C4) goes from the non-inverting input to ground. Each op-amp is a
unity-gain buffer (inverting input tied to its output) using the model `OPAMP` in `/opt/filter/opamp.lib` (its reference path: in the provided environment the file is
there; elsewhere a copy comes with the task, and the netlist must still name this path)
(pins: non-inverting input, inverting input, output).

Requirements, all judged on the circuit with that op-amp model:
- **Cut-off:** the -3 dB frequency (gain 3.01 dB below the gain at 1 Hz) is **1000 Hz +/- 3%**.
- **Passband:** gain at least **-1 dB** at every frequency up to **600 Hz**; peaking at most **+1 dB** anywhere
  from 1 Hz to 100 kHz.
- **Stopband:** gain at **4 kHz** at most **-45 dB**.
- **Tolerances:** resistors are 1%, capacitors 5%. With every component independently at nominal x (1 +/- tolerance)
  (all 256 extreme-value corners), the -3 dB frequency must stay within **925-1075 Hz**.
- **Parts:** resistors are **E24** values from 1 kohm to 100 kohm; capacitors are **E12** values from 1 nF to 1 uF.

Use ngspice (`ngspice -b`) and Python 3 from the command line. Deliver the package in your working directory as four files in three folders
(other files may be present and are ignored):
1. `design/bom.csv`: header `designator,value`, then exactly eight rows R1, R2, C1, C2, R3, R4, C3, C4 with values as plain
   numbers in ohms and farads (for example `R1,16000` and `C1,2.7e-08`).
2. `sim/filter.cir`: the ngspice netlist of this circuit with the BOM values (within 0.1%). It must
   `.include /opt/filter/opamp.lib`, drive node `in` from source `V1` with `AC 1`, name the filter output node `out`,
   use element names R1-R4 and C1-C4 for the eight parts, and contain one `.ac dec` analysis covering at least
   10 Hz to 100 kHz. No `.control` block. The grader runs a copy of it as `ngspice -b -r out.raw filter.cir` and reads `v(out)`;
   its response must match the BOM design within 0.05 dB.
3. `sim/response.csv`: header `frequency_hz,gain_db`, then the gain of `v(out)` in dB at the frequency points of
   `filter.cir`'s own analysis, increasing, covering 10 Hz to 100 kHz with at least 20 points per decade. It must
   match a re-run of `filter.cir` within 0.1 dB.
4. `report/summary.json`: a JSON object with exactly `f_3db_hz`, `peak_gain_db` (maximum gain from 1 Hz to 100 kHz),
   `gain_at_4khz_db` (numbers) and `worst_case_f_3db_hz` (`[low, high]` over the 256 tolerance corners). The -3 dB
   frequency and the band ends must match the grader's values within 1%, and the gains within 0.2 dB.
