#!/usr/bin/env bash
# Regenerate the engineering-failure controls of sensor-pod-enclosure-corrected.
# Each control is the reference deliverable set with ONE geometric change applied consistently:
# SCAD edited -> STL rendered by OpenSCAD 2021.01 -> FreeCAD 1.1.0 assembly rebuilt (enclosure solid replaced from the
# STL; board and component solids kept from the reference). Other deliverables (reports, logs, Blender) stay the
# reference's, so reporting/process requirements may also fail; each control's expectation names only its target.
# Requires the problem's environment image: docker build -t sensor-pod-enclosure-env:local environment
set -euo pipefail
cd "$(dirname "$0")/.."
IMG=${IMG:-sensor-pod-enclosure-env:local}
REF=solution/reference/02_openscad_enclosure.scad
ONLY=${1:-}

make() {  # name sed-expression truth expect-json
  local name=$1 expr=$2 truth=$3 expect=$4 d=controls/$1
  if [[ -n "$ONLY" && "$ONLY" != "$name" ]]; then return; fi
  mkdir -p "$d"
  sed "$expr" "$REF" > "$d/02_openscad_enclosure.scad"
  cmp -s "$REF" "$d/02_openscad_enclosure.scad" && { echo "$name: edit did not apply"; exit 1; }
  # stdin: tar of the SCAD + reference assembly; stdout: tar of STL + new assembly
  tar -C "$d" -cf - 02_openscad_enclosure.scad -C ../../solution/reference 03_freecad_assembly.step \
  | docker run --rm -i --user root --entrypoint bash "$IMG" -c '
      set -e; mkdir -p /w && cd /w && tar -xf -
      openscad -o 02_openscad_enclosure.stl 02_openscad_enclosure.scad >/dev/null 2>&1
      cat > /w/asm.py <<PY
import FreeCAD as App, Import, Mesh, Part
doc = App.newDocument("a"); Import.insert("/w/03_freecad_assembly.step", "a")
solids = [o for o in doc.Objects if hasattr(o, "Shape") and o.Shape.Volume > 0 and len(o.Shape.Solids) == 1]
enclosure = max(solids, key=lambda o: o.Shape.Volume)
mesh = Mesh.Mesh("/w/02_openscad_enclosure.stl")
shape = Part.Shape(); shape.makeShapeFromMesh(mesh.Topology, 0.05)
new = doc.addObject("Part::Feature", "Enclosure"); new.Shape = Part.Solid(Part.Shell(shape.Faces)).removeSplitter()
keep = [new] + [o for o in solids if o is not enclosure]
Import.export(keep, "/w/03_freecad_assembly.step")
PY
      freecadcmd /w/asm.py >/dev/null 2>&1
      tar -cf - 02_openscad_enclosure.stl 03_freecad_assembly.step' \
  | tar -C "$d" -xf -
  printf '{\n  "truth": "%s",\n  "base": "../../solution/reference",\n  "expect": %s,\n  "others": "any"\n}\n' "$truth" "$expect" > "$d/expected.json"
  echo "$name: $(ls "$d" | tr '\n' ' ')"
}

make low-u1-consistent 's/cavity = \[94.000, 62.000, 12.800\];/cavity = [94.000, 62.000, 9.000];/' \
  "cavity ceiling lowered 3.8 mm consistently in SCAD, STL and assembly: U1 lid clearance about 3.3 mm" \
  '{"geometry_measured": "pass", "deliverables_consistent": "pass", "u1_lid_clearance": "fail"}'
make narrow-cavity 's/cavity = \[94.000, 62.000, 12.800\];/cavity = [90.000, 58.000, 12.800];/' \
  "cavity 4 mm narrower in X and Y (5 mm walls): PCB side clearance 2 mm" \
  '{"geometry_measured": "pass", "deliverables_consistent": "pass", "side_clearance": "fail"}'
make lid-interference '/^    shell();$/a\    translate([-19, 3, 7.7]) cube([2, 2, 8.6]); // Boss beneath lid, inside U1' \
  "A local 2 mm square lid boss penetrates U1 by 1 mm while preserving the hollow enclosure." \
  '{"openscad_reproducible": "pass", "geometry_measured": "pass", "deliverables_consistent": "pass", "no_interference": "fail"}'
make j1-window-too-small 's/    cube(\[4.000, 13.000, 6.000\]);/    cube([4.000, 13.000, 4.600]);/' \
  "J1 window 4.6 mm high (the connector body height) instead of 6.0 mm (body + 2 x 0.7 mm margin)" \
  '{"geometry_measured": "pass", "deliverables_consistent": "pass", "apertures": "fail"}'
