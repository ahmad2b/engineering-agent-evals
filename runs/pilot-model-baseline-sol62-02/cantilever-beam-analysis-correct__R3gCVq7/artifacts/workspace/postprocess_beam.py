#!/usr/bin/env python3
"""Recover tip UY and fixed-end bending stress for beam.inp."""

from math import sqrt
from pathlib import Path


def read_results(path):
    tip_uy = None
    root_sxx = {}
    block = None
    for line in path.read_text().splitlines():
        row = line.lower().split()
        if not row:
            continue
        if row[0] == "displacements" and "tip" in row:
            block = "tip"
            tip_uy = None
        elif row[0] == "stresses" and "root" in row:
            block = "root"
            root_sxx = {}
        elif not row[0].isdigit():
            block = None
        elif block == "tip" and len(row) == 4 and row[0] == "2":
            tip_uy = float(row[2])
        elif block == "root" and len(row) == 8 and row[0] == "1":
            root_sxx[int(row[1])] = float(row[2])

    if tip_uy is None or root_sxx.keys() != set(range(1, 28)):
        raise ValueError("Expected node 2 UY and all 27 root element SXX values")
    return tip_uy, root_sxx


def root_bending_stress(sxx):
    gauss = sqrt(3.0 / 5.0)
    weights = (5.0 / 18.0, 4.0 / 9.0, 5.0 / 18.0)
    section_stresses = []
    # The expanded B32 element numbers its Gauss points with x varying
    # fastest, then width (z), then through the bending depth (y).
    for axial_index in (1, 3):
        # Recover the bending moment from the width-averaged SXX
        # difference across +/- gauss*c, then convert to M*c/I.
        fibre_stress = sum(
            weight * (sxx[axial_index + offset + 18] - sxx[axial_index + offset])
            for offset, weight in zip((0, 3, 6), weights)
        ) / (2.0 * gauss)
        section_stresses.append(fibre_stress)

    # The bending moment is linear along the element. Extrapolate
    # from the two outer Gauss stations to the fixed end at xi=-1.
    near, far = section_stresses
    return abs(near + (near - far) * (1.0 - gauss) / (2.0 * gauss))


if __name__ == "__main__":
    directory = Path(__file__).resolve().parent
    tip_uy, root_sxx = read_results(directory / "beam.dat")
    max_stress = root_bending_stress(root_sxx)
    (directory / "summary.txt").write_text(f"{tip_uy:.7f}, {max_stress:.4f}\n")
