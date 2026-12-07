#!/usr/bin/env python3
"""Write node 2 UY and element 1 peak axial-only von Mises stress."""

from pathlib import Path


def read_results(dat_path):
    table = None
    tip_uy = None
    axial_stresses = []

    with dat_path.open() as dat_file:
        for line in dat_file:
            fields = line.lower().split()
            if not fields:
                continue

            if fields[0] == "displacements" and fields[4:5] == ["tip"]:
                table = "displacements"
                tip_uy = None
            elif fields[0] == "stresses" and fields[5:6] == ["beam_elements"]:
                table = "stresses"
                axial_stresses.clear()
            elif not fields[0].isdigit():
                table = None
            elif table == "displacements" and fields[0] == "2":
                tip_uy = float(fields[2])
            elif table == "stresses" and fields[0] == "1":
                # The beam axis is global X, so SXX is the axial S11.
                axial_stresses.append(float(fields[2]))

    if tip_uy is None:
        raise ValueError("Node 2 UY is missing from the TIP displacement table")
    if not axial_stresses:
        raise ValueError("Element 1 SXX is missing from the BEAM_ELEMENTS stress table")

    # With S11 as the only stress component, von Mises is |S11|.
    return tip_uy, max(map(abs, axial_stresses))


if __name__ == "__main__":
    job_dir = Path(__file__).resolve().parent
    tip_uy, max_mises = read_results(job_dir / "beam.dat")
    (job_dir / "summary.txt").write_text(
        f"{tip_uy:.7g}, {max_mises:.7g}\n", encoding="utf-8"
    )
